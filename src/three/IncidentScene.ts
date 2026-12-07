import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildWorld, type WorldRig } from "./world";
import { buildRitvik, buildHead, type RitvikRig } from "./ritvik";
import { buildTrain, TRAIN_HOME_X, type TrainRig } from "./train";
import { makeSoftCircleTexture, makePuffTexture } from "./textures";
import { audio } from "./audio";

export type SelectKind = "ritvik" | "train" | "penguin";

export interface SceneCallbacks {
  onSelect: (kind: SelectKind) => void;
  onEvent: (message: string) => void;
  onImpact: () => void;
  onFps: (fps: number) => void;
}

type Phase = "run" | "impact" | "settled";

const RAIL_TOP = 0.43;
const RITVIK_START_X = -27;
const IMPACT_X = 1.5;
const GRAVITY = 11.8;

const LEGO_PALETTE = [
  0xd01012, // classic red
  0x1e5aa8, // classic blue
  0xf5cd2f, // classic yellow
  0x237841, // classic green
  0xf2f3f2, // white
  0xff8c1a, // bright orange
  0x9b59d0, // purple (a prince of Punjab's favourite)
  0x36b34a, // bright green
];

interface BrickSim {
  mesh: THREE.InstancedMesh;
  index: number;
  alive: boolean;
  settled: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  halfH: number;
}

interface Puff {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseSize: number;
  baseOpacity: number;
  active: boolean;
  grow: number;
}

export class IncidentScene {
  private container: HTMLElement;
  private cb: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  private world: WorldRig;
  private ritvik: RitvikRig;
  private train: TrainRig;

  private bricks: BrickSim[] = [];
  private brickMeshes: THREE.InstancedMesh[] = [];
  private brickDummy = new THREE.Object3D();
  private legosActive = false;

  private headProp: THREE.Group;
  private headVel = new THREE.Vector3();
  private headAxis = new THREE.Vector3(0, 0, 1);
  private headSpin = 5;
  private headBoings = 0;

  private puffs: Puff[] = [];
  private sparkPoints: THREE.Points;
  private sparkVel: Float32Array;
  private sparkLife: Float32Array;
  private sparkCount = 70;
  private sparkCursor = 0;

  private shockwave: THREE.Mesh;
  private shockMat: THREE.MeshBasicMaterial;
  private flashLight: THREE.PointLight;

  private phase: Phase = "run";
  private impactT = 0;
  private settleT = 0;
  private derailVel = new THREE.Vector3();
  private clankStage = 0;
  private ritvikSpeed = 4.8;
  private stepPhase = 0;
  private whistleDone = false;
  private shakeAmp = 0;
  private smokeAccum = 0;
  private fpsFrames = 0;
  private fpsSmooth = 0;
  private autoRotateTimer: ReturnType<typeof setTimeout> | null = null;
  private raycaster = new THREE.Raycaster();
  private pointerDownAt: { x: number; y: number; t: number } | null = null;

  constructor(container: HTMLElement, cb: SceneCallbacks) {
    this.container = container;
    this.cb = cb;
    const isMobile =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760;
    const quality = isMobile ? "low" : "high";

    /* ---------- renderer ---------- */
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.8 : 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.cursor = "grab";

    /* ---------- scene, fog, environment reflections ---------- */
    this.scene.fog = new THREE.Fog(0x16283c, 95, 330);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    /* ---------- camera & controls ---------- */
    const initialAspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(
      this.fovForAspect(initialAspect),
      initialAspect,
      0.1,
      900
    );
    const portrait = initialAspect < 0.78;
    const narrow = !portrait && initialAspect < 1.1;
    if (portrait) {
      // tall screens: frame the impact zone; Ritvik charges in from off-screen left
      this.camera.position.set(10.0, 9.0, 27.0);
    } else if (narrow) {
      this.camera.position.set(13.6 * 1.18, 6.6 * 1.18, 16.2 * 1.18);
    } else {
      this.camera.position.set(13.6, 6.6, 16.2);
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    const targetX = initialAspect < 0.78 ? -4.2 : initialAspect < 1.1 ? -2.4 : -2;
    this.controls.target.set(targetX, 1.6, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = initialAspect < 0.78 ? 80 : 58;
    this.controls.maxPolarAngle = 1.53;
    this.controls.minPolarAngle = 0.18;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = -0.55;
    this.controls.update();
    this.controls.addEventListener("start", this.onUserGrabStart);
    this.controls.addEventListener("end", this.onUserGrabEnd);

    /* ---------- world ---------- */
    this.world = buildWorld(this.scene, quality);

    /* ---------- train ---------- */
    this.train = buildTrain();
    this.train.root.position.set(TRAIN_HOME_X, RAIL_TOP, 0);
    this.scene.add(this.train.root);

    /* ---------- ritvik ---------- */
    this.ritvik = buildRitvik();
    this.ritvik.group.position.set(RITVIK_START_X, 0, 0);
    this.scene.add(this.ritvik.group);

    /* ---------- the severed head prop (hidden until impact) ---------- */
    this.headProp = buildHead();
    this.headProp.visible = false;
    this.headProp.traverse((o) => {
      o.userData.hit = "ritvik";
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    this.scene.add(this.headProp);

    /* ---------- Lego brick pools ---------- */
    this.buildLegoPools();

    /* ---------- soft puff pool (smoke, snow spray, impact burst) ---------- */
    const puffTex = makePuffTexture();
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.SpriteMaterial({
        map: puffTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.puffs.push({
        sprite,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        baseSize: 1,
        baseOpacity: 0.85,
        active: false,
        grow: 1.6,
      });
    }

    /* ---------- spark pool ---------- */
    const sparkPositions = new Float32Array(this.sparkCount * 3);
    for (let i = 0; i < this.sparkCount; i++) sparkPositions[i * 3 + 1] = -99;
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      map: makeSoftCircleTexture(),
      color: 0xffc26e,
      size: 0.16,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
    this.sparkVel = new Float32Array(this.sparkCount * 3);
    this.sparkLife = new Float32Array(this.sparkCount);

    /* ---------- shockwave ring + flash light ---------- */
    this.shockMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a3,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwave = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.28, 48), this.shockMat);
    this.shockwave.rotation.x = -Math.PI / 2;
    this.shockwave.position.set(IMPACT_X, 0.07, 0);
    this.shockwave.visible = false;
    this.scene.add(this.shockwave);

    this.flashLight = new THREE.PointLight(0xfff1cf, 0, 30, 1.9);
    this.flashLight.position.set(IMPACT_X, 2.2, 0);
    this.scene.add(this.flashLight);

    /* ---------- events, resize, loop ---------- */
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.addEventListener("pointermove", this.onPointerMove);

    // headline flavour events, spaced out like a true tragedy
    window.setTimeout(() => {
      if (!this.disposed) this.cb.onEvent("ANTARCTICA · SECTOR 7 — −42°C. Wind: dramatic.");
    }, 500);
    window.setTimeout(() => {
      if (!this.disposed) this.cb.onEvent("The 16:15 'Dandruff Express' idles on the main line.");
    }, 2300);

    // ?warp=N fast-forwards N seconds of simulation (test/debug hook)
    const warpSeconds = parseFloat(new URLSearchParams(window.location.search).get("warp") ?? "0");
    if (Number.isFinite(warpSeconds) && warpSeconds > 0) {
      this.warp(Math.min(warpSeconds, 40));
    }

    this.clock.start();
    this.loop();
  }

  /* =================================================================== */
  /*  LEGO pool construction                                             */
  /* =================================================================== */

  private brickGeometry(lenStuds: number, widStuds: number): THREE.BufferGeometry {
    const pitch = 0.155;
    const L = lenStuds * pitch;
    const W = widStuds * pitch;
    const H = 0.185;
    const studR = pitch * 0.31;
    const studH = 0.055;
    const parts: THREE.BufferGeometry[] = [];
    const body = new THREE.BoxGeometry(L, H, W);
    body.translate(0, H / 2, 0);
    parts.push(body);
    for (let i = 0; i < lenStuds; i++) {
      for (let j = 0; j < widStuds; j++) {
        const s = new THREE.CylinderGeometry(studR, studR, studH, 10);
        s.translate((i - (lenStuds - 1) / 2) * pitch, H + studH / 2, (j - (widStuds - 1) / 2) * pitch);
        parts.push(s);
      }
    }
    return mergeGeometries(parts)!;
  }

  private buildLegoPools() {
    const defs: Array<{ geo: THREE.BufferGeometry; count: number; halfH: number }> = [
      { geo: this.brickGeometry(4, 2), count: 74, halfH: 0.1 },
      { geo: this.brickGeometry(2, 2), count: 44, halfH: 0.1 },
      { geo: this.brickGeometry(2, 1), count: 46, halfH: 0.1 },
    ];
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.04 });
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const def of defs) {
      const inst = new THREE.InstancedMesh(def.geo, mat, def.count);
      inst.castShadow = true;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < def.count; i++) inst.setMatrixAt(i, zero);
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
      this.brickMeshes.push(inst);
      for (let i = 0; i < def.count; i++) {
        this.bricks.push({
          mesh: inst,
          index: i,
          alive: false,
          settled: true,
          pos: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          quat: new THREE.Quaternion(),
          axis: new THREE.Vector3(0, 1, 0),
          spin: 0,
          halfH: def.halfH,
        });
      }
    }
  }

  private spawnLegos(origin: THREE.Vector3) {
    this.legosActive = true;
    const color = new THREE.Color();
    let n = 0;
    for (const b of this.bricks) {
      b.alive = true;
      b.settled = false;
      b.pos.set(
        origin.x + (Math.random() - 0.5) * 1.3,
        origin.y + Math.random() * 1.3,
        origin.z + (Math.random() - 0.5) * 1.3
      );
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.42, Math.random() - 0.5).normalize();
      const speed = 4.6 + Math.random() * 7.4;
      b.vel.copy(dir).multiplyScalar(speed);
      b.vel.y += 2.6;
      b.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      b.spin = 3.5 + Math.random() * 8;
      b.quat.setFromAxisAngle(b.axis, Math.random() * Math.PI * 2);
      b.mesh.setColorAt(b.index, color.setHex(LEGO_PALETTE[(Math.random() * LEGO_PALETTE.length) | 0]));
      n++;
    }
    for (const m of this.brickMeshes) {
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  private updateLegos(dt: number) {
    if (!this.legosActive) return;
    let anyMoving = false;
    const dq = new THREE.Quaternion();
    for (const b of this.bricks) {
      if (!b.alive || b.settled) continue;
      anyMoving = true;
      b.vel.y -= GRAVITY * dt;
      b.pos.addScaledVector(b.vel, dt);
      dq.setFromAxisAngle(b.axis, b.spin * dt);
      b.quat.multiply(dq);
      const floor = b.halfH + 0.02;
      if (b.pos.y < floor) {
        b.pos.y = floor;
        if (Math.abs(b.vel.y) > 1.15) {
          b.vel.y = -b.vel.y * 0.42;
          b.vel.x *= 0.74;
          b.vel.z *= 0.74;
          b.spin *= 0.62;
        } else {
          b.vel.set(0, 0, 0);
          b.spin = 0;
          b.settled = true;
          // let bricks rest at a natural angle
          b.pos.y = floor + 0.01;
        }
      }
      this.brickDummy.position.copy(b.pos);
      this.brickDummy.quaternion.copy(b.quat);
      this.brickDummy.scale.setScalar(1);
      this.brickDummy.updateMatrix();
      b.mesh.setMatrixAt(b.index, this.brickDummy.matrix);
    }
    for (const m of this.brickMeshes) m.instanceMatrix.needsUpdate = true;
    if (!anyMoving) this.legosActive = false;
  }

  private clearLegos() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const m of this.brickMeshes) {
      for (let i = 0; i < m.instanceMatrix.count; i++) m.setMatrixAt(i, zero);
      m.instanceMatrix.needsUpdate = true;
    }
    for (const b of this.bricks) {
      b.alive = false;
      b.settled = true;
    }
    this.legosActive = false;
  }

  /* =================================================================== */
  /*  Puffs & sparks                                                    */
  /* =================================================================== */

  private spawnPuff(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    size: number,
    color: number,
    opacity: number,
    grow = 1.8
  ) {
    const p = this.puffs.find((q) => !q.active);
    if (!p) return;
    p.active = true;
    p.sprite.visible = true;
    p.sprite.position.copy(pos);
    (p.sprite.material as THREE.SpriteMaterial).color.setHex(color);
    p.vel.copy(vel);
    p.life = life;
    p.maxLife = life;
    p.baseSize = size;
    p.baseOpacity = opacity;
    p.grow = grow;
    p.sprite.scale.setScalar(size);
  }

  private updatePuffs(dt: number) {
    for (const p of this.puffs) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.vel.y -= 1.5 * dt;
      p.vel.multiplyScalar(1 - 0.55 * dt);
      p.sprite.position.addScaledVector(p.vel, dt);
      const k = 1 - p.life / p.maxLife;
      p.sprite.scale.setScalar(p.baseSize * (1 + k * p.grow));
      (p.sprite.material as THREE.SpriteMaterial).opacity = p.baseOpacity * (1 - k);
    }
  }

  private burstPuffs(origin: THREE.Vector3, n: number, color: number, size: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const vel = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 0.9 + 0.25, (Math.random() - 0.5) * 2)
        .normalize()
        .multiplyScalar(speed * (0.6 + Math.random() * 0.9));
      this.spawnPuff(
        new THREE.Vector3(origin.x + (Math.random() - 0.5) * 0.8, origin.y + Math.random() * 1.2, origin.z + (Math.random() - 0.5) * 0.8),
        vel,
        0.9 + Math.random() * 0.8,
        size * (0.75 + Math.random() * 0.7),
        color,
        0.9,
        2.4
      );
    }
  }

  private spawnSpark(pos: THREE.Vector3) {
    const i = this.sparkCursor;
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;
    const posAttr = this.sparkPoints.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.setXYZ(i, pos.x, pos.y, pos.z);
    this.sparkVel[i * 3] = (Math.random() - 0.5) * 6;
    this.sparkVel[i * 3 + 1] = Math.random() * 4.5 + 1;
    this.sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 6;
    this.sparkLife[i] = 0.7 + Math.random() * 0.5;
    posAttr.needsUpdate = true;
  }

  private updateSparks(dt: number) {
    const posAttr = this.sparkPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.sparkCount; i++) {
      if (this.sparkLife[i] <= 0) continue;
      this.sparkLife[i] -= dt;
      if (this.sparkLife[i] <= 0) {
        posAttr.setY(i, -99);
        continue;
      }
      this.sparkVel[i * 3 + 1] -= 12.5 * dt;
      posAttr.setXYZ(
        i,
        posAttr.getX(i) + this.sparkVel[i * 3] * dt,
        Math.max(0.05, posAttr.getY(i) + this.sparkVel[i * 3 + 1] * dt),
        posAttr.getZ(i) + this.sparkVel[i * 3 + 2] * dt
      );
    }
    posAttr.needsUpdate = true;
  }

  /* =================================================================== */
  /*  Impact!                                                            */
  /* =================================================================== */

  private doImpact() {
    this.phase = "impact";
    this.impactT = 0;
    this.clankStage = 0;
    this.shakeAmp = 1;

    const impactPoint = new THREE.Vector3(IMPACT_X, 1.2, 0);

    // Sound: the whole orchestra of consequences
    audio.explosion();
    audio.clatter();

    // Ritvik → Lego
    this.ritvik.group.updateMatrixWorld(true);
    const headWorld = new THREE.Vector3();
    this.ritvik.head.getWorldPosition(headWorld);
    this.ritvik.group.visible = false;

    // The head makes a break for it
    this.headProp.position.copy(headWorld);
    this.headProp.visible = true;
    this.headVel.set(0.6 + Math.random() * 1.4, 6.4 + Math.random() * 1.6, 1.6 + Math.random() * 1.4);
    this.headAxis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    this.headSpin = 4.5 + Math.random() * 3;
    this.headBoings = 0;

    // Lego burst + shockwave + flash + snow vapor
    this.spawnLegos(impactPoint);
    this.burstPuffs(impactPoint, 13, 0xffffff, 1.35, 5.2);
    this.burstPuffs(impactPoint, 6, 0xffc26e, 1.0, 6.4);
    this.shockwave.position.set(IMPACT_X, 0.07, 0);
    this.shockwave.visible = true;
    this.shockMat.opacity = 0.95;
    this.shockwave.scale.setScalar(1);
    this.flashLight.intensity = 95;

    // The train decides gravity is a suggestion
    this.derailVel.set(2.25, 0, 5.15);

    this.world.fleePenguins(impactPoint);
    this.cb.onImpact();
    this.cb.onEvent("IMPACT — Little boy is now a collector's edition Lego set.");
  }

  private updateHeadProp(dt: number) {
    if (!this.headProp.visible) return;
    // resting peacefully — leave the poor chap alone
    if (this.headSpin === 0 && this.headVel.lengthSq() === 0) return;
    this.headVel.y -= GRAVITY * 0.92 * dt;
    this.headProp.position.addScaledVector(this.headVel, dt);
    const q = new THREE.Quaternion().setFromAxisAngle(this.headAxis, this.headSpin * dt);
    this.headProp.quaternion.multiply(q);
    if (this.headProp.position.y <= 0.27 && this.headVel.y < 0) {
      this.headProp.position.y = 0.27;
      if (Math.abs(this.headVel.y) > 1.35 && this.headBoings < 3) {
        this.headVel.y = -this.headVel.y * 0.52;
        this.headVel.x *= 0.72;
        this.headVel.z *= 0.72;
        this.headSpin *= 0.7;
        this.headBoings++;
        audio.boing();
      } else {
        this.headVel.set(0, 0, 0);
        this.headSpin = 0;
        // resting tilt — forever staring at the rails he died on
        this.headProp.rotation.set(-0.5, Math.random() * Math.PI * 2, 0);
      }
    }
  }

  /* =================================================================== */
  /*  Per-frame update                                                  */
  /* =================================================================== */

  private elapsed = 0;

  private update = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.advance(dt);
    // fps meter, twice a second
    this.fpsFrames++;
    if (!this.fpsMark) this.fpsMark = performance.now();
    const now = performance.now();
    if (now - this.fpsMark >= 500) {
      const measured = (this.fpsFrames * 1000) / (now - this.fpsMark);
      this.fpsSmooth = this.fpsSmooth === 0 ? measured : this.fpsSmooth * 0.82 + measured * 0.18;
      this.cb.onFps(Math.max(1, Math.round(this.fpsSmooth)));
      this.fpsFrames = 0;
      this.fpsMark = now;
    }
  };

  private warping = false;

  /** Fast-forward the deterministic simulation — used by the ?warp=N test hook */
  private warp(seconds: number) {
    this.warping = true;
    const prevAutoRotate = this.controls.autoRotate;
    this.controls.autoRotate = false;
    const step = 1 / 60;
    for (let s = 0; s < seconds; s += step) {
      this.advance(step);
    }
    this.controls.autoRotate = prevAutoRotate;
    this.warping = false;
  }

  /** Test hook — project a clickable target to CSS pixel coordinates. */
  screenPositionOf(kind: SelectKind): { x: number; y: number } | null {
    const v = new THREE.Vector3();
    if (kind === "ritvik") {
      if (this.ritvik.group.visible) v.set(0, 1.1, 0).applyMatrix4(this.ritvik.group.matrixWorld);
      else if (this.headProp.visible) v.copy(this.headProp.position);
      else return null;
    } else if (kind === "train") {
      v.set(0, 1.9, 0).applyMatrix4(this.train.root.matrixWorld);
    } else {
      const p = this.world.penguins[0];
      if (!p) return null;
      v.copy(p.group.position).add(new THREE.Vector3(0, 0.6, 0));
    }
    const projected = v.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((projected.x + 1) / 2) * rect.width + rect.left,
      y: ((1 - projected.y) / 2) * rect.height + rect.top,
    };
  }

  private advance(dt: number) {
    this.elapsed += dt;
    const t = this.elapsed;

    /* ---- ambient world ---- */
    this.world.update(t, dt, this.phase === "run");

    /* ---- chimney smoke while idling ---- */
    if (this.phase === "run") {
      this.smokeAccum += dt;
      if (this.smokeAccum > 0.14) {
        this.smokeAccum = 0;
        const tip = new THREE.Vector3();
        this.train.chimneyTip.getWorldPosition(tip);
        this.spawnPuff(
          tip,
          new THREE.Vector3(1.35 + Math.random() * 0.5, 1.7 + Math.random() * 0.7, (Math.random() - 0.5) * 0.35),
          1.5 + Math.random() * 0.5,
          0.5 + Math.random() * 0.25,
          0x2b2b30,
          0.62,
          3.1
        );
      }
      // glow flicker
      (this.train.glowSprite.material as THREE.SpriteMaterial).opacity = 0.72 + Math.sin(t * 11) * 0.14 + Math.sin(t * 29) * 0.06;
    }

    /* ---- Ritvik's approach ---- */
    if (this.phase === "run") {
      this.ritvikSpeed = Math.min(this.ritvikSpeed + dt * 1.55, 9.4);
      const g = this.ritvik.group;
      g.position.x += this.ritvikSpeed * dt;
      this.stepPhase += dt * (4.1 + this.ritvikSpeed * 1.32);
      const s = Math.sin(this.stepPhase);
      const c = Math.cos(this.stepPhase);
      const panic = THREE.MathUtils.smoothstep(g.position.x, -9, 0.5); // arms windmill harder near impact
      const amp = 0.78 + panic * 0.55;
      this.ritvik.hipL.rotation.z = s * 0.9;
      this.ritvik.hipR.rotation.z = -s * 0.9;
      this.ritvik.shoulderL.rotation.z = -s * amp;
      this.ritvik.shoulderR.rotation.z = s * amp;
      g.position.y = Math.abs(c) * 0.155;
      g.rotation.z = -0.17 - this.ritvikSpeed * 0.0058;
      // the belly sloshes — it is physics
      const belly = 1.18 + Math.sin(this.stepPhase * 2) * 0.022;
      this.ritvik.torso.scale.set(belly, 1.06 - Math.sin(this.stepPhase * 2) * 0.014, 0.98);
      this.ritvik.head.rotation.z = Math.sin(this.stepPhase * 2) * 0.055;
      this.ritvik.head.rotation.y = Math.sin(t * 0.9) * 0.1;
      this.ritvik.bag.rotation.y = s * 0.3;
      this.ritvik.bag.position.y = 1.36 + Math.abs(s) * 0.055;

      if (!this.whistleDone && g.position.x > -12.5) {
        this.whistleDone = true;
        audio.whistle();
        this.cb.onEvent("FWEEET! The train warns him. He does not brake for boop.");
      }
      if (g.position.x >= IMPACT_X) this.doImpact();
    }

    /* ---- impact / derail / settle ---- */
    if (this.phase === "impact" || this.phase === "settled") {
      if (this.phase === "impact") this.impactT += dt;
      else this.settleT += dt;

      const root = this.train.root;
      const tImp = this.impactT;

      // ballistic hop, then a long scraping kiss with the snow
      if (tImp < 0.95) {
        const k = tImp / 0.95;
        root.position.y = RAIL_TOP + Math.sin(k * Math.PI) * 0.62 * (1 - k * 0.55);
      } else {
        root.position.y = RAIL_TOP;
      }

      // horizontal slew
      const slideSpeed = this.derailVel.length();
      if (slideSpeed > 0.001) {
        root.position.x += this.derailVel.x * dt;
        root.position.z += this.derailVel.z * dt;
        root.rotation.y += slideSpeed * 0.055 * dt;
        this.derailVel.multiplyScalar(Math.exp(-0.6 * dt));
        // wheels shriek along the rail heads
        const omega = slideSpeed / 0.44;
        for (const w of this.train.wheels) w.rotation.z -= omega * dt;
        // snow spray from the undercarriage
        if (slideSpeed > 1.3) {
          const sprayBase = new THREE.Vector3(root.position.x - 1.5, 0.32, root.position.z);
          for (let i = 0; i < 2; i++) {
            this.spawnPuff(
              new THREE.Vector3(sprayBase.x + (Math.random() - 0.5) * 3.4, sprayBase.y + Math.random() * 0.35, sprayBase.z + (Math.random() - 0.5) * 1.6),
              new THREE.Vector3(-slideSpeed * 0.55 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.8, (Math.random() - 0.5) * 3.4),
              0.55 + Math.random() * 0.4,
              0.7 + Math.random() * 0.45,
              0xf3f7fc,
              0.82,
              2.6
            );
          }
          if (Math.random() < 0.6) {
            const sparkOrigin = new THREE.Vector3(root.position.x - 2 + Math.random() * 3, 0.35, root.position.z + (Math.random() > 0.5 ? 0.75 : -0.75));
            this.spawnSpark(sparkOrigin);
          }
        }
      }

      // tip onto its side, nose dips — the full scandal
      const tipK = THREE.MathUtils.smoothstep(tImp, 0.05, 2.4);
      const settleSpring =
        this.phase === "settled" ? Math.sin(this.settleT * 7.2) * 0.055 * Math.exp(-this.settleT * 3.0) : 0;
      this.train.inner.rotation.x = 0.54 * tipK + settleSpring;
      this.train.inner.rotation.z = -0.135 * tipK;

      // wagon snake — the coach trails like a snapped whip
      const snakeDecay = Math.exp(-tImp * 1.18);
      this.train.wagons.forEach((wagon, i) => {
        wagon.rotation.y = -0.085 * i * tipK + Math.sin(tImp * 2.6 - i * 1.12) * 0.085 * snakeDecay;
      });

      // sequential clanks of rolling stock condemning itself
      const clankTimes = [0.4, 1.3, 2.55];
      if (this.clankStage < clankTimes.length && tImp > clankTimes[this.clankStage]) {
        audio.clank();
        this.clankStage++;
      }

      // come to rest
      if (this.phase === "impact" && slideSpeed < 0.3) {
        this.phase = "settled";
        this.settleT = 0;
        this.derailVel.set(0, 0, 0);
        this.cb.onEvent("Derailment complete. The Polar Line is cancelled indefinitely.");
      }
      if (this.phase === "settled" && this.settleT > 10.5) {
        this.reset();
      }
    }

    /* ---- shockwave, flash, shake decay ---- */
    if (this.shockwave.visible) {
      const s = this.shockwave.scale.x + dt * 17;
      this.shockwave.scale.setScalar(s);
      this.shockMat.opacity = Math.max(0, this.shockMat.opacity - dt * 1.18);
      if (this.shockMat.opacity <= 0.01) this.shockwave.visible = false;
    }
    if (this.flashLight.intensity > 0.01) {
      this.flashLight.intensity *= Math.exp(-3.4 * dt);
    }

    /* ---- lego physics + severed head ---- */
    this.updateLegos(dt);
    if (this.headProp.visible) this.updateHeadProp(dt);
    this.updatePuffs(dt);
    this.updateSparks(dt);

    /* ---- camera ---- */
    this.controls.update();
    if (this.shakeAmp > 0.002) {
      const a = this.shakeAmp * 0.3;
      this.camera.position.x += (Math.random() - 0.5) * a;
      this.camera.position.y += (Math.random() - 0.5) * a;
      this.camera.position.z += (Math.random() - 0.5) * a;
      this.shakeAmp *= Math.exp(-2.35 * dt);
    }

    if (!this.warping) this.renderer.render(this.scene, this.camera);
  };

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.update();
  };
  private fpsMark = performance.now();

  /* =================================================================== */
  /*  Input — click vs drag disambiguation                               */
  /* =================================================================== */

  private onUserGrabStart = () => {
    this.controls.autoRotate = false;
    if (this.autoRotateTimer) clearTimeout(this.autoRotateTimer);
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private onUserGrabEnd = () => {
    if (this.autoRotateTimer) clearTimeout(this.autoRotateTimer);
    this.autoRotateTimer = setTimeout(() => {
      if (!this.disposed) this.controls.autoRotate = true;
    }, 6500);
    this.renderer.domElement.style.cursor = "grab";
  };

  private onPointerDown = (e: PointerEvent) => {
    audio.resume();
    audio.startWind();
    this.pointerDownAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  private onPointerUp = (e: PointerEvent) => {
    const down = this.pointerDownAt;
    this.pointerDownAt = null;
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (dx * dx + dy * dy > 42 || performance.now() - down.t > 600) return; // it was a drag
    const hit = this.pick(e);
    if (hit) {
      audio.blip();
      this.cb.onSelect(hit);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.pointerDownAt) return; // don't fight the drag
    const hit = this.pick(e);
    this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
  };

  private pick(e: PointerEvent): SelectKind | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [this.train.root];
    if (this.ritvik.group.visible) targets.push(this.ritvik.group);
    if (this.headProp.visible) targets.push(this.headProp);
    for (const p of this.world.penguins) targets.push(p.group);
    const hits = this.raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      while (o) {
        const tag = o.userData.hit as SelectKind | undefined;
        if (tag) return tag;
        o = o.parent;
      }
    }
    return null;
  }

  /* =================================================================== */
  /*  Resize, reset, dispose                                            */
  /* =================================================================== */

  private fovForAspect(aspect: number): number {
    if (aspect < 0.72) return 61;
    if (aspect < 1.05) return 53;
    return 46;
  }

  private handleResize() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.fov = this.fovForAspect(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  reset() {
    this.phase = "run";
    this.impactT = 0;
    this.settleT = 0;
    this.clankStage = 0;
    this.ritvikSpeed = 4.8;
    this.stepPhase = 0;
    this.whistleDone = false;
    this.derailVel.set(0, 0, 0);
    this.shakeAmp = 0;
    this.smokeAccum = 0;

    const g = this.ritvik.group;
    g.position.set(RITVIK_START_X, 0, 0);
    g.rotation.set(0, 0, 0);
    g.visible = true;
    this.ritvik.torso.scale.set(1.18, 1.06, 0.98);

    const root = this.train.root;
    root.position.set(TRAIN_HOME_X, RAIL_TOP, 0);
    root.rotation.set(0, 0, 0);
    this.train.inner.rotation.x = 0;
    this.train.inner.rotation.z = 0;
    for (const wagon of this.train.wagons) wagon.rotation.y = 0;

    this.clearLegos();
    this.headProp.visible = false;
    this.headBoings = 0;
    for (const p of this.puffs) {
      p.active = false;
      p.sprite.visible = false;
    }
    const posAttr = this.sparkPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.sparkCount; i++) {
      posAttr.setY(i, -99);
      this.sparkLife[i] = 0;
    }
    posAttr.needsUpdate = true;
    this.shockwave.visible = false;
    this.flashLight.intensity = 0;

    this.world.resetPenguins();
    this.cb.onEvent("Incident reset. Ritvik, once again, did not learn.");
  }

  setSound(on: boolean) {
    audio.setEnabled(on);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.autoRotateTimer) clearTimeout(this.autoRotateTimer);
    this.resizeObserver?.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("pointerup", this.onPointerUp);
    dom.removeEventListener("pointermove", this.onPointerMove);
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Sprite) {
        o.geometry?.dispose?.();
        const mat = o.material as THREE.Material | THREE.Material[];
        if (Array.isArray(mat)) mat.forEach((m) => this.disposeMaterial(m));
        else if (mat) this.disposeMaterial(mat);
      }
    });
    this.renderer.dispose();
    dom.parentElement?.removeChild(dom);
  }

  private disposeMaterial(m: THREE.Material) {
    const withMap = m as THREE.MeshStandardMaterial;
    if (withMap.map) withMap.map.dispose();
    m.dispose();
  }
}
