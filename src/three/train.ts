import * as THREE from "three";
import { makeGlowTexture } from "./textures";

/**
 * THE POLAR LINE — Train No. 2441 ("The Dandruff Express")
 * Driverless steam locomotive + coal tender + one passenger coach.
 * Built facing +X locally; the scene rotates the inner rig to face -X.
 */

export interface TrainRig {
  /** World-positioned root (derail transforms applied here) */
  root: THREE.Group;
  /** Local rig rotated PI so the loco faces -X */
  inner: THREE.Group;
  wagons: THREE.Group[];
  /** Axle spin groups — rotate around Z to roll */
  wheels: THREE.Group[];
  chimneyTip: THREE.Object3D;
  glowSprite: THREE.Sprite;
}

export const TRAIN_HOME_X = 4.4;

function plateTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#14161a";
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#d9a72e";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = "#e8c56a";
  ctx.textAlign = "center";
  ctx.font = "700 58px Georgia, serif";
  ctx.fillText(text, 256, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildTrain(): TrainRig {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI; // face -X toward Ritvik
  root.add(inner);

  const wheels: THREE.Group[] = [];
  const green = new THREE.MeshStandardMaterial({ color: 0x173f2c, roughness: 0.42, metalness: 0.18 });
  const blackIron = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.38, metalness: 0.55 });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x10281d, roughness: 0.5, metalness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb3352b, roughness: 0.5, metalness: 0.1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a72e, roughness: 0.28, metalness: 0.95 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.42, metalness: 0.6 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2e3c4, roughness: 0.6 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0x8e2f32, roughness: 0.5, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x57201f, roughness: 0.55 });

  const mkWheel = (radius: number, x: number, parent: THREE.Group, width = 0.16) => {
    const geo = new THREE.CylinderGeometry(radius, radius, width, 22);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, 0.024, 16);
    for (const side of [1, -1]) {
      const axle = new THREE.Group();
      axle.position.set(x, radius, side * 0.83);
      const wheel = new THREE.Mesh(geo, wheelMat);
      wheel.rotation.x = Math.PI / 2;
      axle.add(wheel);
      // brass hub cap on the outer face — spins with the wheel
      const hub = new THREE.Mesh(hubGeo, brass);
      hub.rotation.x = Math.PI / 2;
      hub.position.z = side * (width / 2 + 0.014);
      axle.add(hub);
      parent.add(axle);
      wheels.push(axle);
    }
  };

  // ================= LOCOMOTIVE =================
  const loco = new THREE.Group();

  // chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.32, 1.7), chassisMat);
  chassis.position.set(0, 0.72, 0);
  loco.add(chassis);
  // running boards
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 2.15), blackIron);
  board.position.set(0, 1.06, 0);
  loco.add(board);

  // boiler (big black cylinder along X)
  const boilerGeo = new THREE.CylinderGeometry(0.78, 0.78, 2.9, 26);
  boilerGeo.rotateZ(Math.PI / 2);
  const boiler = new THREE.Mesh(boilerGeo, blackIron);
  boiler.position.set(0.62, 1.66, 0);
  loco.add(boiler);
  // smokebox front
  const smokeboxGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.35, 26);
  smokeboxGeo.rotateZ(Math.PI / 2);
  const smokebox = new THREE.Mesh(smokeboxGeo, new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.35, metalness: 0.6 }));
  smokebox.position.set(2.12, 1.66, 0);
  loco.add(smokebox);
  // boiler bands (brass hoops)
  for (const bx of [0.0, 0.75, 1.5]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.785, 0.035, 6, 26), brass);
    band.rotation.y = Math.PI / 2;
    band.position.set(bx, 1.66, 0);
    loco.add(band);
  }

  // chimney (smokestack)
  const stackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.3, 0.5, 16), blackIron);
  stackBase.position.set(1.72, 2.62, 0);
  loco.add(stackBase);
  const stackFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.2, 0.34, 16), blackIron);
  stackFlare.position.set(1.72, 3.02, 0);
  loco.add(stackFlare);
  const stackLip = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 18), blackIron);
  stackLip.rotation.x = Math.PI / 2;
  stackLip.position.set(1.72, 3.19, 0);
  loco.add(stackLip);
  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.set(1.72, 3.3, 0);
  loco.add(chimneyTip);

  // brass steam dome + sand dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass);
  dome.position.set(0.72, 2.4, 0);
  loco.add(dome);
  const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), blackIron);
  dome2.position.set(-0.15, 2.38, 0);
  loco.add(dome2);

  // cowcatcher (wedge made from a squashed 4-sided cone)
  const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.25, 4), red);
  cowcatcher.rotation.set(0, Math.PI / 4, Math.PI / 2.35);
  cowcatcher.scale.set(1, 1, 0.62);
  cowcatcher.position.set(2.62, 0.62, 0);
  loco.add(cowcatcher);
  // red buffer beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 1.78), red);
  beam.position.set(2.42, 1.08, 0);
  loco.add(beam);

  // cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.55, 1.78), green);
  cab.position.set(-1.42, 1.85, 0);
  loco.add(cab);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 2.0), roofMat);
  cabRoof.position.set(-1.42, 2.7, 0);
  loco.add(cabRoof);
  const cabRoofLip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.98, 8), roofMat);
  cabRoofLip.rotation.x = Math.PI / 2;
  cabRoofLip.position.set(-1.42, 2.76, 0);
  loco.add(cabRoofLip);
  // cab windows (warm, lit — somebody left the light on. Or Ritvik's doom glows.)
  const cabWindowMat = new THREE.MeshStandardMaterial({
    color: 0x2c1f0a,
    emissive: 0xffc65e,
    emissiveIntensity: 1.6,
    roughness: 0.4,
  });
  for (const side of [1, -1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.04), cabWindowMat);
    win.position.set(-1.32, 2.05, side * 0.9);
    loco.add(win);
  }
  const cabFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.7), cabWindowMat);
  cabFront.position.set(-0.66, 2.18, 0);
  loco.add(cabFront);

  // number plate on the smokebox door
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.06, 22),
    new THREE.MeshStandardMaterial({ map: plateTexture("2441"), roughness: 0.4, metalness: 0.4 })
  );
  plate.rotation.z = Math.PI / 2;
  plate.position.set(2.31, 1.66, 0);
  loco.add(plate);

  // headlamp + glow + actual beam
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 14), brass);
  lampBody.rotation.z = Math.PI / 2;
  lampBody.position.set(2.28, 2.42, 0);
  loco.add(lampBody);
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14),
    new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe9a8, emissiveIntensity: 3.2 })
  );
  lens.rotation.z = Math.PI / 2;
  lens.position.set(2.44, 2.42, 0);
  loco.add(lens);
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xffd9a0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  glowSprite.scale.setScalar(1.35);
  glowSprite.position.set(2.55, 2.42, 0);
  loco.add(glowSprite);
  const beamLight = new THREE.SpotLight(0xffd9a8, 55, 17, 0.46, 0.65, 1.7);
  beamLight.position.set(2.4, 2.42, 0);
  const beamTarget = new THREE.Object3D();
  beamTarget.position.set(12, 0.2, 0);
  loco.add(beamTarget);
  beamLight.target = beamTarget;
  loco.add(beamLight);

  // loco wheels (3 big drivers per side)
  mkWheel(0.44, 1.15, loco, 0.2);
  mkWheel(0.44, -0.05, loco, 0.2);
  mkWheel(0.44, -1.28, loco, 0.2);
  // piston rod detail
  for (const side of [1, -1]) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.055, 0.045), new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.25, metalness: 0.95 }));
    rod.position.set(0.06, 0.44, side * 0.95);
    loco.add(rod);
  }
  inner.add(loco);

  // ================= TENDER (coal) =================
  const tender = new THREE.Group();
  tender.position.set(-4.35, 0, 0);
  const tenderBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.15, 1.66), green);
  tenderBody.position.set(0, 1.32, 0);
  tender.add(tenderBody);
  const tenderRim = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 1.74), brass);
  tenderRim.position.set(0, 1.92, 0);
  tender.add(tenderRim);
  // coal pile
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.85, flatShading: true });
  const coalGeo = new THREE.DodecahedronGeometry(0.19, 0);
  const coalSeeds: Array<[number, number, number, number]> = [
    [-0.7, 2.0, 0.3, 1.1],
    [-0.25, 2.06, -0.35, 1.3],
    [0.25, 2.02, 0.28, 1.0],
    [0.68, 2.0, -0.15, 1.15],
    [0.05, 2.1, 0.02, 1.4],
    [-0.5, 1.98, -0.25, 0.9],
  ];
  for (const [cx, cy, cz, s] of coalSeeds) {
    const coal = new THREE.Mesh(coalGeo, coalMat);
    coal.position.set(cx, cy, cz);
    coal.scale.setScalar(s);
    coal.rotation.set(cx * 7, cz * 9, cy * 5);
    tender.add(coal);
  }
  mkWheel(0.34, 0.62, tender);
  mkWheel(0.34, -0.62, tender);
  inner.add(tender);

  // ================= PASSENGER COACH =================
  const coach = new THREE.Group();
  coach.position.set(-8.1, 0, 0);
  const coachBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.35, 1.78), crimson);
  coachBody.position.set(0, 1.55, 0);
  coach.add(coachBody);
  // cream waist band
  const band = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.3, 1.8), cream);
  band.position.set(0, 1.42, 0);
  coach.add(band);
  // curved roof: half-cylinder laid along X
  const roofGeo = new THREE.CylinderGeometry(0.92, 0.92, 3.32, 18, 1, false, 0, Math.PI);
  roofGeo.rotateZ(Math.PI / 2);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(1, 0.42, 1.02);
  roof.position.set(0, 2.22, 0);
  coach.add(roof);
  // windows — three lit, one mysteriously dark
  const litMat = new THREE.MeshStandardMaterial({ color: 0x2c1f0a, emissive: 0xffc65e, emissiveIntensity: 1.7, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.2, metalness: 0.4 });
  for (const side of [1, -1]) {
    const winXs = [-1.15, -0.4, 0.37, 1.12];
    winXs.forEach((wx, i) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.045), i === 2 ? darkMat : litMat);
      win.position.set(wx, 1.78, side * 0.9);
      coach.add(win);
    });
  }
  // gold coach lines + "POLAR LINE" board
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.07, 1.81), new THREE.MeshStandardMaterial({ color: 0xd9a72e, roughness: 0.35, metalness: 0.8 }));
  stripe.position.set(0, 2.1, 0);
  coach.add(stripe);
  const coachPlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.3, 0.05),
    new THREE.MeshStandardMaterial({ map: plateTexture("POLAR LINE"), roughness: 0.5, metalness: 0.25 })
  );
  coachPlate.position.set(0, 2.02, 0.905);
  coach.add(coachPlate);
  mkWheel(0.34, 1.05, coach);
  mkWheel(0.34, -1.05, coach);
  inner.add(coach);

  // shadows for everything solid
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });

  root.position.set(TRAIN_HOME_X, 0.34, 0);
  root.userData.hit = "train";
  return { root, inner, wagons: [loco, tender, coach], wheels, chimneyTip, glowSprite };
  // NOTE: rail top height is handled by the scene setting root.position.y
}
