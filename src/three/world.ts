import * as THREE from "three";
import { makeSoftCircleTexture, makeGlowTexture, makeSignTexture } from "./textures";

/** Seeded RNG so the mountains look the same on every load */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ss = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function groundHeight(x: number, z: number): number {
  const a = Math.sin(x * 0.045 + Math.cos(z * 0.033) * 2.25) * Math.cos(z * 0.039 + Math.sin(x * 0.026) * 1.9);
  const b = Math.sin((x + z) * 0.082 + 1.7) * 0.42;
  const c = Math.cos(Math.hypot(x, z) * 0.021 + 0.6) * 0.55;
  const d = Math.sin(x * 0.35) * Math.sin(z * 0.31) * 0.055;
  const corridor = ss(4.5, 21, Math.abs(z)); // keep the rail corridor flat
  return (a * 2.05 + b + c) * corridor + d;
}

export interface PenguinRig {
  group: THREE.Group;
  flipperL: THREE.Group;
  flipperR: THREE.Group;
  home: THREE.Vector3;
  vel: THREE.Vector3;
  fleeing: boolean;
  phase: number;
  waddleDir: number;
}

export interface WorldRig {
  penguins: PenguinRig[];
  lampLights: THREE.PointLight[];
  update: (t: number, dt: number, running: boolean) => void;
  fleePenguins: (from: THREE.Vector3) => void;
  resetPenguins: () => void;
  snowCount: number;
}

export function buildWorld(scene: THREE.Scene, quality: "high" | "low"): WorldRig {
  const rand = mulberry32(20260209);

  /* ================= SKY DOME — glacial night with aurora ================= */
  const skyUniforms = { uTime: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.08, 1.0);
        vec3 zenith  = vec3(0.012, 0.030, 0.085);
        vec3 mid     = vec3(0.045, 0.115, 0.235);
        vec3 horizon = vec3(0.13, 0.26, 0.36);
        vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.24, h));
        col = mix(col, zenith, smoothstep(0.2, 0.82, h));
        // dying ember of a sun that gave up hours ago
        vec3 sunDir = normalize(vec3(-0.52, 0.055, -0.72));
        float sd = max(dot(d, sunDir), 0.0);
        col += vec3(0.95, 0.42, 0.16) * pow(sd, 22.0) * 0.9;
        col += vec3(0.42, 0.17, 0.09) * pow(sd, 3.2) * 0.5;
        // aurora ribbons — silky, slow, impossibly green
        float t = uTime * 0.32;
        float w1 = d.x * 5.6 + t + sin(d.z * 3.6 + t * 0.72) * 1.55;
        float w2 = d.z * 4.7 - t * 0.85 + sin(d.x * 2.9 - t * 0.6) * 1.3;
        float band1 = smoothstep(0.52, 1.0, sin(w1) * 0.5 + 0.5);
        float band2 = smoothstep(0.58, 1.0, sin(w2) * 0.5 + 0.5);
        float skyMask = smoothstep(0.06, 0.22, h) * (1.0 - smoothstep(0.62, 0.95, h));
        col += vec3(0.16, 1.0, 0.55) * band1 * skyMask * 0.42;
        col += vec3(0.55, 0.34, 1.0) * band2 * skyMask * 0.34;
        // faint violet rim opposite the sun (polar twilight wedge)
        vec3 duskDir = normalize(vec3(0.62, 0.05, 0.55));
        float dd = max(dot(d, duskDir), 0.0);
        col += vec3(0.36, 0.16, 0.42) * pow(dd, 5.0) * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(360, 40, 24), skyMat);
  scene.add(skyDome);

  // stars (they never blink this far from the sun — they shimmer)
  const starCount = quality === "high" ? 750 : 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(1 - rand() * 0.72); // upper dome
    const r = 340;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdfeaff,
    size: 1.55,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // moon — pale witness
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xe8ecf2, emissive: 0xcdd6e4, emissiveIntensity: 1.15, roughness: 1 })
  );
  moon.position.set(128, 96, -196);
  scene.add(moon);

  /* ================= LIGHTING ================= */
  const hemi = new THREE.HemisphereLight(0xbdd6f2, 0xe9edf3, 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd9b0, 2.35);
  sun.position.set(-38, 26, -30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024);
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.5;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0x9fb8d8, 0.55);
  fill.position.set(34, 20, 26);
  scene.add(fill);

  /* ================= SNOWFIELD ================= */
  const groundGeo = new THREE.PlaneGeometry(430, 430, quality === "high" ? 120 : 72, quality === "high" ? 120 : 72);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeight(x, z));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: 0xe9eff7, roughness: 0.94, metalness: 0.02 })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // frozen melt-puddles with a mean gloss
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xb7dcee,
    roughness: 0.07,
    metalness: 0.18,
    emissive: 0x0d1c26,
    emissiveIntensity: 0.4,
  });
  const iceSpots: Array<[number, number, number, number]> = [
    [-14, 8.6, 4.6, 0.66],
    [9, 10.5, 3.1, 0.8],
    [22, -7.8, 5.2, 0.6],
    [-27, -9.4, 3.6, 0.75],
    [1.5, 14.5, 2.5, 0.9],
    [34, 5.5, 2.9, 0.7],
  ];
  for (const [ix, iz, ir, squash] of iceSpots) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(ir, 26), iceMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.set(1, squash, 1);
    puddle.position.set(ix, groundHeight(ix, iz) + 0.035, iz);
    puddle.receiveShadow = true;
    scene.add(puddle);
  }

  /* ================= MOUNTAIN RINGS ================= */
  const mkRange = (radius: number, count: number, hMin: number, hMax: number, colNear: number, colFar: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand() * 0.3;
      const r = radius * (0.86 + rand() * 0.3);
      const h = hMin + rand() * (hMax - hMin);
      const base = (h * (0.5 + rand() * 0.34));
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const peak = new THREE.Color(colNear).lerp(new THREE.Color(colFar), rand());
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(base, h, 5 + Math.floor(rand() * 3), 1),
        new THREE.MeshStandardMaterial({ color: peak, roughness: 0.9, flatShading: true })
      );
      spike.position.set(px, h * 0.42, pz);
      spike.rotation.y = rand() * Math.PI;
      scene.add(spike);
      // snowcap
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(base * 0.42, h * 0.4, 5 + Math.floor(rand() * 3), 1),
        new THREE.MeshStandardMaterial({ color: 0xf4f8fd, roughness: 0.85, flatShading: true })
      );
      cap.position.set(px, h * 0.42 + h * 0.315, pz);
      cap.rotation.y = spike.rotation.y;
      scene.add(cap);
    }
  };
  mkRange(150, 15, 26, 54, 0xc3d2e2, 0x9db1c8);
  mkRange(238, 11, 48, 92, 0x8499b3, 0x5f728d);

  // scattered blue ice boulders
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xd8e8f3, roughness: 0.55, flatShading: true, emissive: 0x1a2a38, emissiveIntensity: 0.5 });
  for (let i = 0; i < 16; i++) {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const side = rand() > 0.5 ? 1 : -1;
    const rx = (rand() - 0.5) * 130;
    const rz = side * (6.5 + rand() * 26);
    const s = 0.4 + rand() * 1.5;
    rock.scale.set(s, s * (0.7 + rand() * 0.5), s);
    rock.position.set(rx, groundHeight(rx, rz) + s * 0.32, rz);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }

  /* ================= THE POLAR LINE TRACK ================= */
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(160, 0.22, 3.5),
    new THREE.MeshStandardMaterial({ color: 0x6b665e, roughness: 1 })
  );
  ballast.position.set(0, 0.11, 0);
  ballast.receiveShadow = true;
  scene.add(ballast);

  // snow dusting on the ballast shoulders
  const shoulder = new THREE.Mesh(
    new THREE.BoxGeometry(160, 0.09, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xdde6ef, roughness: 0.95 })
  );
  shoulder.position.set(0, 0.045, 0);
  shoulder.receiveShadow = true;
  scene.add(shoulder);

  // sleepers
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.1, 2.7);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3a2b1f, roughness: 0.9 });
  const sleeperCount = 116;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const sd = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    sd.position.set(-78 + i * 1.36, 0.27, 0);
    sd.rotation.y = (rand() - 0.5) * 0.03;
    sd.updateMatrix();
    sleepers.setMatrixAt(i, sd.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.receiveShadow = true;
  scene.add(sleepers);

  // rails
  const railMat = new THREE.MeshStandardMaterial({ color: 0xccd6de, roughness: 0.28, metalness: 0.96 });
  for (const rz of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(160, 0.11, 0.13), railMat);
    rail.position.set(0, 0.375, rz);
    scene.add(rail);
  }
  /* ================= FOOTPATH SIGN ================= */
  const sign = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 2.5, 10), new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6, metalness: 0.4 }));
  pole.position.y = 1.25;
  sign.add(pole);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 1.1, 0.07),
    [
      new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ map: makeSignTexture(), roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: makeSignTexture(), roughness: 0.55 }),
    ]
  );
  board.position.y = 2.28;
  sign.add(board);
  sign.position.set(-7.4, 0, 4.35);
  sign.rotation.y = -0.22;
  sign.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(sign);

  /* ================= TRACK LAMP POSTS ================= */
  const lampLights: THREE.PointLight[] = [];
  const lampPosts: Array<[number, number]> = [
    [-19, -3.3],
    [3.5, 3.3],
    [25.5, -3.3],
  ];
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.55, metalness: 0.5 });
  const lampGlow = makeGlowTexture();
  for (const [lx, lz] of lampPosts) {
    const lamp = new THREE.Group();
    const lpole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 3.9, 10), lampMat);
    lpole.position.y = 1.95;
    lamp.add(lpole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.0), lampMat);
    arm.position.set(0, 3.86, lz > 0 ? -0.45 : 0.45);
    lamp.add(arm);
    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.5), lampMat);
    headBox.position.set(0, 3.78, lz > 0 ? -0.88 : 0.88);
    lamp.add(headBox);
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.05, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xffe6ad, emissive: 0xffd27a, emissiveIntensity: 2.6 })
    );
    pane.position.set(0, 3.68, lz > 0 ? -0.88 : 0.88);
    lamp.add(pane);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: lampGlow, color: 0xffd9a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.scale.setScalar(1.6);
    glow.position.set(0, 3.6, lz > 0 ? -0.88 : 0.88);
    lamp.add(glow);
    const pt = new THREE.PointLight(0xffd9a0, 14, 11, 1.9);
    pt.position.set(0, 3.55, lz > 0 ? -0.88 : 0.88);
    lamp.add(pt);
    lampLights.push(pt);
    lamp.position.set(lx, groundHeight(lx, lz), lz);
    lamp.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    scene.add(lamp);
  }

  /* ================= EMPEROR PENGUINS (concerned witnesses) ================= */
  const penguins: PenguinRig[] = [];
  const penguinDefs: Array<[number, number, number]> = [
    // x, z, facing
    [7.6, 5.4, 2.6],
    [10.3, 4.2, 3.4],
    [-3.2, -4.7, 0.7],
    [14.8, 6.3, 2.1],
  ];
  const penguinMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.55 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.6 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe8890c, roughness: 0.55 });
  for (const [px, pz, facing] of penguinDefs) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), penguinMat);
    body.scale.set(0.82, 1.06, 0.72);
    body.position.y = 0.52;
    g.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), bellyMat);
    belly.scale.set(0.66, 0.88, 0.42);
    belly.position.set(0.135, 0.47, 0);
    g.add(belly);
    const headCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), penguinMat);
    headCap.scale.set(0.8, 0.72, 0.78);
    headCap.position.set(0.06, 0.94, 0);
    g.add(headCap);
    for (const side of [1, -1]) {
      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
      eyeWhite.scale.set(0.45, 1, 1);
      eyeWhite.position.set(0.235, 1.0, side * 0.095);
      g.add(eyeWhite);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0x090909, roughness: 0.2 }));
      pupil.position.set(0.263, 1.0, side * 0.095);
      g.add(pupil);
    }
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 10), orangeMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.31, 0.905, 0);
    g.add(beak);
    // little crown tuft
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), orangeMat);
    tuft.position.set(0.02, 1.13, 0);
    tuft.rotation.z = 0.35;
    g.add(tuft);
    for (const side of [1, -1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), orangeMat);
      foot.position.set(0.08, 0.035, side * 0.14);
      g.add(foot);
    }
    const flipperGeo = new THREE.SphereGeometry(0.16, 10, 8);
    flipperGeo.scale(0.32, 1.05, 0.6);
    const mkFlipper = (side: 1 | -1) => {
      const fg = new THREE.Group();
      fg.position.set(0, 0.72, side * 0.34);
      const flip = new THREE.Mesh(flipperGeo, penguinMat);
      flip.position.set(0, -0.14, side * 0.05);
      fg.add(flip);
      g.add(fg);
      return fg;
    };
    const flipperL = mkFlipper(1);
    const flipperR = mkFlipper(-1);

    const gy = groundHeight(px, pz);
    g.position.set(px, gy, pz);
    g.rotation.y = facing;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    g.userData.hit = "penguin";
    scene.add(g);
    penguins.push({
      group: g,
      flipperL,
      flipperR,
      home: new THREE.Vector3(px, gy, pz),
      vel: new THREE.Vector3(),
      fleeing: false,
      phase: rand() * Math.PI * 2,
      waddleDir: rand() > 0.5 ? 1 : -1,
    });
  }

  /* ================= FALLING SNOW ================= */
  const snowCount = quality === "high" ? 900 : 420;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSpeed = new Float32Array(snowCount);
  const snowDrift = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (rand() - 0.5) * 110;
    snowPos[i * 3 + 1] = rand() * 30 + 0.5;
    snowPos[i * 3 + 2] = (rand() - 0.5) * 80;
    snowSpeed[i] = 0.85 + rand() * 1.15;
    snowDrift[i] = rand() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    map: makeSoftCircleTexture(),
    color: 0xffffff,
    size: 0.17,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  scene.add(snow);

  /* ================= per-frame ambient work ================= */
  const update = (t: number, dt: number, _running: boolean) => {
    skyUniforms.uTime.value = t;
    starMat.opacity = 0.72 + 0.28 * Math.sin(t * 1.35) * Math.cos(t * 0.53 + 1.1);

    // snowfall
    const sp = snowGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < snowCount; i++) {
      let y = sp.getY(i) - snowSpeed[i] * dt;
      let x = sp.getX(i) + Math.sin(t * 0.7 + snowDrift[i]) * dt * 0.55;
      if (y < 0.05) {
        y = 26 + rand() * 5;
        x = (rand() - 0.5) * 110;
        sp.setZ(i, (rand() - 0.5) * 80);
      }
      sp.setY(i, y);
      sp.setX(i, x);
    }
    sp.needsUpdate = true;

    // lamp flicker — barely, like a dying sun giving the last spark
    lampLights.forEach((l, i) => {
      l.intensity = 14 + Math.sin(t * 9 + i * 2.4) * 0.9 + Math.sin(t * 23 + i) * 0.5;
    });

    // penguins: idle waddle-in-place or frantic flight
    for (const p of penguins) {
      if (p.fleeing) {
        p.group.position.addScaledVector(p.vel, dt);
        p.group.position.y = groundHeight(p.group.position.x, p.group.position.z) + Math.abs(Math.sin(t * 13 + p.phase)) * 0.09;
        // penguin build faces +X, so yaw = atan2(-vz, vx)
        p.group.rotation.y = Math.atan2(-p.vel.z, p.vel.x);
        p.flipperL.rotation.x = Math.sin(t * 15 + p.phase) * 0.9;
        p.flipperR.rotation.x = -Math.sin(t * 15 + p.phase) * 0.9;
        if (p.group.position.length() > 90) p.fleeing = false; // outran the story
      } else {
        p.group.position.y = p.home.y + Math.sin(t * 1.7 + p.phase) * 0.035;
        p.group.rotation.z = Math.sin(t * 1.15 + p.phase) * 0.045;
        const wave = Math.max(0, Math.sin(t * 0.6 + p.phase * 2.2));
        p.flipperL.rotation.x = 0.25 + wave * 1.5;
        p.flipperR.rotation.x = -(0.12 + Math.sin(t * 1.7 + p.phase) * 0.12);
      }
    }
  };

  const fleePenguins = (from: THREE.Vector3) => {
    for (const p of penguins) {
      const dir = p.home.clone().sub(from);
      dir.y = 0;
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      // sprinkle panic chaos
      const jitter = (rand() - 0.5) * 1.3;
      const rot = new THREE.Vector3(dir.x, 0, dir.z).normalize();
      const cos = Math.cos(jitter);
      const sin = Math.sin(jitter);
      p.vel.set(rot.x * cos - rot.z * sin, 0, rot.x * sin + rot.z * cos).multiplyScalar(5.2 + rand() * 2.1);
      p.fleeing = true;
    }
  };

  const resetPenguins = () => {
    for (const p of penguins) {
      p.group.position.copy(p.home);
      p.group.rotation.set(0, p.waddleDir > 0 ? 2.4 : 0.8, 0);
      p.vel.set(0, 0, 0);
      p.fleeing = false;
      p.flipperL.rotation.x = 0.25;
      p.flipperR.rotation.x = -0.12;
    }
  };

  return { penguins, lampLights, update, fleePenguins, resetPenguins, snowCount };
}
