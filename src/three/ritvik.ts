import * as THREE from "three";

/**
 * RITVIK CHADHA — fat Punjabi teenage boy.
 * Brown skin, black hair (aerosol of dandruff), saffron kurta,
 * Patiala salwar, ancient schoolbag, zero fear of oncoming rail traffic.
 * Built entirely from primitives. Faces +X.
 */

const SKIN = 0x8d5524;
const SKIN_LIGHT = 0x9d6530;
const HAIR = 0x14100d;
const KURTA = 0xf26419; // saffron orange
const KURTA_GOLD = 0xf2b705;
const SALWAR = 0xf5e6c8; // cream
const SHOE = 0x3f2a17;
const BAG = 0x5b2136; // maroon schoolbag
const BAG_FLAP = 0x732c44;

function std(color: number, roughness = 0.65, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/** Shared head builder — used by the live Ritvik AND the severed flying head prop. */
export function buildHead(): THREE.Group {
  const head = new THREE.Group();

  const skinMat = std(SKIN, 0.62);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 22), skinMat);
  skull.scale.set(0.94, 1.05, 0.92);
  head.add(skull);

  // ears
  const earGeo = new THREE.SphereGeometry(0.058, 10, 8);
  earGeo.scale(0.55, 1, 0.75);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.0, 0.0, 0.275);
  const earR = earL.clone();
  earR.position.z = -0.275;
  head.add(earL, earR);

  // -------- black hair: cap + poof + side tufts (BLACK hair) --------
  const hairMat = new THREE.MeshStandardMaterial({
    color: HAIR,
    roughness: 0.48,
    metalness: 0.08,
  });
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.306, 26, 18, 0, Math.PI * 2, 0, 1.28),
    hairMat
  );
  cap.scale.set(0.97, 1.02, 0.95);
  cap.position.set(-0.015, 0.035, 0);
  head.add(cap);

  const poof = new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 14), hairMat);
  poof.scale.set(0.9, 0.72, 0.88);
  poof.position.set(-0.02, 0.285, 0);
  head.add(poof);

  const tuftGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const tuftL = new THREE.Mesh(tuftGeo, hairMat);
  tuftL.position.set(0.02, 0.14, 0.235);
  const tuftR = tuftL.clone();
  tuftR.position.z = -0.235;
  const backTuft = new THREE.Mesh(tuftGeo, hairMat);
  backTuft.position.set(-0.245, 0.1, 0);
  backTuft.scale.setScalar(1.25);
  head.add(tuftL, tuftR, backTuft);

  // -------- DANDRUFF: Heavens forgive me --------
  const dandruffGeo = new THREE.DodecahedronGeometry(0.017, 0);
  const dandruffMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    emissive: 0xbbbbbb,
    emissiveIntensity: 0.35,
  });
  const dandruff = new THREE.InstancedMesh(dandruffGeo, dandruffMat, 34);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < 34 && guard < 400) {
    guard++;
    const theta = Math.random() * 1.15 + 0.02; // cap region only
    const phi = Math.random() * Math.PI * 2;
    const r = 0.318;
    const x = Math.sin(theta) * Math.cos(phi) * r * 0.97 - 0.012;
    const y = Math.cos(theta) * r * 1.0 + 0.035;
    const z = Math.sin(theta) * Math.sin(phi) * r * 0.95;
    if (y < 0.02) continue; // only on the visible upper hair
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(0.6 + Math.random() * 0.9);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.updateMatrix();
    dandruff.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  dandruff.instanceMatrix.needsUpdate = true;
  head.add(dandruff);

  // -------- face (looking +X) --------
  const eyeWhiteGeo = new THREE.SphereGeometry(0.056, 12, 10);
  eyeWhiteGeo.scale(0.42, 1, 1);
  const pupilGeo = new THREE.SphereGeometry(0.027, 10, 8);
  pupilGeo.scale(0.5, 1, 1);
  const eyeWhite = std(0xffffff, 0.35);
  const pupilMat = std(0x0d0b09, 0.3);
  for (const side of [1, -1]) {
    const eye = new THREE.Mesh(eyeWhiteGeo, eyeWhite);
    eye.position.set(0.258, 0.055, side * 0.115);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0.279, 0.055, side * 0.115);
    head.add(eye, pupil);
  }
  // worried brows (inner ends raised)
  const browGeo = new THREE.BoxGeometry(0.03, 0.026, 0.098);
  const browMat = std(0x14100d, 0.6);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(0.262, 0.152, 0.118);
  browL.rotation.x = 0.32;
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(0.262, 0.152, -0.118);
  browR.rotation.x = -0.32;
  head.add(browL, browR);
  // nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), std(SKIN_LIGHT, 0.6));
  nose.position.set(0.283, -0.02, 0);
  head.add(nose);
  // screaming open mouth
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.079, 14, 10), std(0x40150c, 0.75));
  mouth.scale.set(0.34, 1.12, 0.82);
  mouth.position.set(0.262, -0.158, 0);
  head.add(mouth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), std(0xd96a6a, 0.7));
  tongue.scale.set(0.32, 0.5, 0.66);
  tongue.position.set(0.272, -0.196, 0);
  head.add(tongue);
  // top teeth
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.075), std(0xfffdf4, 0.4));
  teeth.position.set(0.272, -0.118, 0);
  head.add(teeth);
  // rosy Punjabi cheeks
  const cheekGeo = new THREE.SphereGeometry(0.047, 10, 8);
  cheekGeo.scale(0.32, 0.62, 1);
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xd1703f,
    roughness: 0.7,
    emissive: 0xb84a1e,
    emissiveIntensity: 0.35,
  });
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.set(0.225, -0.065, 0.176);
  const cheekR = cheekL.clone();
  cheekR.position.z = -0.176;
  head.add(cheekL, cheekR);

  return head;
}

export interface RitvikRig {
  /** Root — position on the ground, faces +X */
  group: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Group;
  bag: THREE.Group;
}

export function buildRitvik(): RitvikRig {
  const group = new THREE.Group();

  const skinMat = std(SKIN, 0.62);
  const kurtaMat = std(KURTA, 0.58);
  const goldMat = std(KURTA_GOLD, 0.35, 0.75);
  const salwarMat = std(SALWAR, 0.85);

  // ============ LEGS (Patiala salwar — gloriously baggy) ============
  const legGeo = new THREE.CylinderGeometry(0.155, 0.245, 0.8, 14);
  legGeo.translate(0, -0.4, 0);
  const cuffGeo = new THREE.TorusGeometry(0.205, 0.032, 8, 18);

  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(0, 0.92, side * 0.185);
    const leg = new THREE.Mesh(legGeo, salwarMat);
    hip.add(leg);
    const cuff = new THREE.Mesh(cuffGeo, goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.72;
    hip.add(cuff);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.185), std(SHOE, 0.5));
    shoe.position.set(0.055, -0.845, 0);
    hip.add(shoe);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), goldMat);
    toe.scale.set(1.15, 0.6, 1.05);
    toe.position.set(0.215, -0.87, 0);
    hip.add(toe);
    group.add(hip);
    return hip;
  };
  const hipL = mkLeg(1);
  const hipR = mkLeg(-1);

  // ============ TORSO (the belly precedes the boy) ============
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18), kurtaMat);
  torso.scale.set(1.18, 1.06, 0.98);
  torso.position.set(0, 1.3, 0);
  group.add(torso);

  // kurta hem below belly
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.52, 0.26, 18, 1, true), kurtaMat);
  hem.position.set(0, 1.0, 0);
  group.add(hem);
  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.028, 6, 22), goldMat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.set(0, 0.875, 0);
  group.add(hemRing);

  // gold placket + buttons down the front
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 0.075), goldMat);
  placket.position.set(0.505, 1.34, 0);
  group.add(placket);
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), goldMat);
    btn.position.set(0.522, 1.5 - i * 0.17, 0);
    group.add(btn);
  }

  // ============ ARMS (short kurta sleeves — it is NOT cold elsewhere) ============
  const sleeveGeo = new THREE.CylinderGeometry(0.145, 0.13, 0.34, 12);
  sleeveGeo.translate(0, -0.17, 0);
  const foreGeo = new THREE.CylinderGeometry(0.105, 0.095, 0.36, 12);
  foreGeo.translate(0, -0.18, 0);
  const handGeo = new THREE.SphereGeometry(0.105, 12, 10);

  const mkArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.02, 1.56, side * 0.485);
    const sleeve = new THREE.Mesh(sleeveGeo, kurtaMat);
    shoulder.add(sleeve);
    const fore = new THREE.Mesh(foreGeo, skinMat);
    fore.position.y = -0.32;
    shoulder.add(fore);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.72;
    shoulder.add(hand);
    group.add(shoulder);
    return shoulder;
  };
  const shoulderL = mkArm(1);
  const shoulderR = mkArm(-1);

  // ============ HEAD ============
  const head = buildHead();
  head.position.set(0.06, 1.94, 0);
  group.add(head);

  // ============ SCHOOLBAG (evidence of a lost childhood) ============
  const bag = new THREE.Group();
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.44), std(BAG, 0.6));
  bagBody.position.set(0, 0, 0);
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.46), std(BAG_FLAP, 0.55));
  bagFlap.position.set(0.015, 0.19, 0);
  const bagPocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.24), std(BAG_FLAP, 0.6));
  bagPocket.position.set(-0.2, -0.1, 0);
  const bagStrapGeo = new THREE.TorusGeometry(0.19, 0.032, 6, 14, Math.PI * 0.95);
  const strapL = new THREE.Mesh(bagStrapGeo, std(0x2e1420, 0.7));
  strapL.position.set(0.12, 0.16, 0.16);
  strapL.rotation.set(0, Math.PI / 2, Math.PI * 0.02);
  const strapR = strapL.clone();
  strapR.position.z = -0.16;
  bag.add(bagBody, bagFlap, bagPocket, strapL, strapR);
  // rolled-up economics textbook sticking out
  const book = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 10), std(0x1d4e89, 0.5));
  book.rotation.z = 0.18;
  book.position.set(0, 0.34, 0.09);
  const bookCap = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.07, 10), std(0xf2b705, 0.5));
  bookCap.rotation.z = 0.18;
  bookCap.position.set(0.045, 0.585, 0.09);
  bag.add(book, bookCap);
  bag.position.set(-0.47, 1.36, 0);
  group.add(bag);

  // neck stump
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 10), skinMat);
  neck.position.set(0.03, 1.76, 0);
  group.add(neck);

  // tag everything for the raycaster
  group.traverse((o) => {
    o.userData.hit = "ritvik";
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });

  group.scale.setScalar(0.94);

  return { group, hipL, hipR, shoulderL, shoulderR, torso, head, bag };
}
