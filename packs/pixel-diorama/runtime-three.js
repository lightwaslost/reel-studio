// pixel-diorama 3D layer. Deterministic: every frame is a pure function of HyperFrames time (hf-seek).
// Two renderers share one camera: BACK (room, laptop lid + screen plane, sofa set) and FRONT (desk,
// keyboard, lamp, creature, pet). The HTML screen UI sits between them and is perspective-mapped onto
// the 3D screen plane each frame, so the creature and pet occlude it like real objects.
import * as THREE from "three";
import { RoundedBoxGeometry } from "./assets/RoundedBoxGeometry.js";

const R = window.REEL;
const T = R.theme;
const W = 1080;
const H = 1920;
const SOFA_X = 30;

// ---------- deterministic helpers ----------
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(42);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1 });
function rb(w, h, d, r, material, cast = true) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.001)), material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
function box(w, h, d, material, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const at = (m, x, y, z) => (m.position.set(x, y, z), m);

// ---------- renderers ----------
function renderer(id, clear) {
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById(id), antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.4;
  if (clear === null) r.setClearColor(0x000000, 0);
  else r.setClearColor(clear, 1);
  return r;
}
const back = renderer("gl-back", T.wallDeep);
const front = renderer("gl-front", null);
const sceneB = new THREE.Scene();
const sceneF = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 80);

// ---------- lights (one rig per scene so both layers are lit identically) ----------
function rig(scene) {
  const hemi = new THREE.HemisphereLight(0x9fb2ff, 0x3a2a3e, 1.25);
  const key = new THREE.DirectionalLight(0xe2e8ff, 1.9);
  key.position.set(3.5, 7, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -0.0008;
  const lamp = new THREE.PointLight(0xffb067, 34, 11, 1.7);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.002;
  const glow = new THREE.PointLight(0x5d7cff, 7, 5, 2);
  scene.add(hemi, key, key.target, lamp, glow);
  return { hemi, key, lamp, glow };
}
const rigB = rig(sceneB);
const rigF = rig(sceneF);

// ---------- materials ----------
const M = {
  wall: mat(T.wall, { rough: 0.95 }),
  wallDeep: mat(T.wallDeep, { rough: 0.95 }),
  panel: mat(0x222c60, { rough: 0.9 }),
  wood: mat(0x7c4a30, { rough: 0.7 }),
  woodDark: mat(0x4f2c1d, { rough: 0.75 }),
  floor: mat(0x3a2418, { rough: 0.85 }),
  laptop: mat(0x2a3156, { rough: 0.45, metal: 0.2 }),
  laptopEdge: mat(0x3b4475, { rough: 0.5, metal: 0.25 }),
  key: mat(0x1a1f3d, { rough: 0.6 }),
  screen: new THREE.MeshBasicMaterial({ color: T.screenBg }),
  notch: mat(0x05060c, { rough: 0.4 }),
  creature: mat(T.creature, { rough: 0.72, emissive: T.creature, ei: 0.14 }),
  creatureTop: mat(T.creatureTop, { rough: 0.8, emissive: T.creatureTop, ei: 0.12 }),
  eye: mat(0x16110f, { rough: 0.35 }),
  pet: mat(T.pet, { rough: 0.6, emissive: T.pet, ei: 0.18 }),
  cheek: mat(0xff9db0, { rough: 0.8 }),
  lampShade: mat(0x2d6b5f, { rough: 0.6 }),
  bulb: mat(0xffe0b0, { emissive: 0xffc27a, ei: 2.4 }),
  metal: mat(0x9aa3b8, { rough: 0.35, metal: 0.6 }),
  chair: mat(0x2f52b8, { rough: 0.8 }),
  rug: mat(0x1f8a8a, { rough: 0.95 }),
  windowSky: mat(0x2b4c9b, { emissive: 0x3f63c9, ei: 0.55 }),
  frame: mat(0xd9cfb8, { rough: 0.8 }),
  phone: mat(0x0d0f18, { rough: 0.3 }),
};
const bookColors = [0xe0603c, 0xf0c04a, 0x3f7fd9, 0x53b88a, 0xd9d2c3, 0x9a5bd6, 0xe48aa8];

// ---------- room builders (BACK) ----------
function room(x0) {
  const g = new THREE.Group();
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(26, 16), M.wall), x0, 3.5, -3.2));
  g.children[0].receiveShadow = true;
  // wainscot panels along the lower wall
  for (let k = -6; k <= 6; k++) g.add(at(rb(1.7, 1.5, 0.12, 0.04, M.panel, false), x0 + k * 1.85, -1.55, -3.12));
  g.add(at(box(26, 0.12, 0.2, M.wallDeep, false), x0, -0.72, -3.1));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(at(floor, x0, -2.45, 2));
  // window with night sky + frame cross
  g.add(at(rb(1.9, 2.3, 0.12, 0.05, M.frame, false), x0 - 3.3, 3.0, -3.12));
  g.add(at(box(1.62, 2.02, 0.06, M.windowSky, false), x0 - 3.3, 3.0, -3.04));
  g.add(at(box(1.62, 0.08, 0.08, M.frame, false), x0 - 3.3, 3.0, -3.0));
  g.add(at(box(0.08, 2.02, 0.08, M.frame, false), x0 - 3.3, 3.0, -3.0));
  // bookshelf
  const sx = x0 + 3.35;
  g.add(at(rb(1.9, 3.6, 0.7, 0.05, M.woodDark), sx, 1.7, -2.85));
  for (let s = 0; s < 4; s++) {
    const y = 0.15 + s * 0.85;
    g.add(at(box(1.72, 0.06, 0.6, M.wood), sx, y, -2.75));
    let bx = sx - 0.78;
    while (bx < sx + 0.7) {
      const w = 0.09 + rand() * 0.09;
      const h = 0.45 + rand() * 0.25;
      g.add(at(box(w, h, 0.42, mat(bookColors[Math.floor(rand() * bookColors.length)], { rough: 0.9 })), bx + w / 2, y + 0.03 + h / 2, -2.72));
      bx += w + 0.015;
    }
  }
  return g;
}

// ---------- desk set ----------
const desk = { back: new THREE.Group(), front: new THREE.Group() };
desk.back.add(room(0));
const lid = new THREE.Group();
lid.position.set(0, 0.07, -1.28);
lid.rotation.x = -0.16;
lid.add(at(rb(2.98, 1.9, 0.08, 0.06, M.laptop), 0, 0.95, 0));
const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.64), M.screen);
screen.position.set(0, 0.93, 0.045);
lid.add(screen);
lid.add(at(rb(0.62, 0.11, 0.03, 0.03, M.notch, false), 0, 1.76, 0.05));
desk.back.add(lid);

desk.front.add(at(rb(7.6, 0.3, 6.4, 0.06, M.wood), 0, -0.15, 0.85));
desk.front.add(at(box(7.6, 2.2, 0.15, M.woodDark), 0, -1.35, 4.05));
desk.front.add(at(rb(2.98, 0.1, 1.95, 0.05, M.laptopEdge), 0, 0.05, -0.33));
const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.17, 0.04, 0.15, 2, 0.02), M.key, 13 * 4);
let ki = 0;
const dummy = new THREE.Object3D();
for (let r = 0; r < 4; r++)
  for (let c = 0; c < 13; c++) {
    dummy.position.set(-1.14 + c * 0.19, 0.12, -1.0 + r * 0.19);
    dummy.updateMatrix();
    keys.setMatrixAt(ki++, dummy.matrix);
  }
keys.receiveShadow = true;
desk.front.add(keys);
desk.front.add(at(rb(0.95, 0.03, 0.6, 0.02, M.key, false), 0, 0.11, -0.05)); // trackpad
// desk lamp (left)
const lamp = new THREE.Group();
lamp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.1, 24), M.lampShade), 0, 0.05, 0));
const pole = at(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 12), M.metal), 0.15, 0.95, 0);
pole.rotation.z = -0.15;
lamp.add(pole);
const shade = at(new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 24, 1, true), M.lampShade), 0.42, 1.85, 0);
shade.rotation.z = -0.9;
shade.material.side = THREE.DoubleSide;
lamp.add(shade);
lamp.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.bulb), 0.55, 1.72, 0));
lamp.children.forEach((c) => (c.castShadow = true));
lamp.position.set(-2.75, 0, -0.9);
desk.front.add(lamp);

// ---------- sofa set ----------
const sofa = { back: new THREE.Group(), front: new THREE.Group() };
sofa.back.add(room(SOFA_X));
const rug = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), M.rug);
rug.rotation.x = -Math.PI / 2;
rug.receiveShadow = true;
sofa.back.add(at(rug, SOFA_X, -2.43, 0.4));
const chair = new THREE.Group();
chair.add(at(rb(2.5, 0.75, 2.1, 0.14, M.chair), 0, -1.75, 0.1));
chair.add(at(rb(2.5, 2.0, 0.5, 0.16, M.chair), 0, -0.85, -0.85));
chair.add(at(rb(0.45, 1.25, 2.1, 0.14, M.chair), -1.42, -1.45, 0.1));
chair.add(at(rb(0.45, 1.25, 2.1, 0.14, M.chair), 1.42, -1.45, 0.1));
chair.position.set(SOFA_X, 0, 0);
sofa.back.add(chair);
const floorLamp = new THREE.Group();
floorLamp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.1, 24), M.lampShade), 0, -2.4, 0));
floorLamp.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.2, 12), M.metal), 0, -0.3, 0));
const fshade = at(new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.7, 24, 1, true), M.lampShade), 0.1, 1.85, 0);
fshade.material = fshade.material.clone();
fshade.material.side = THREE.DoubleSide;
floorLamp.add(fshade);
floorLamp.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), M.bulb), 0.1, 1.7, 0));
floorLamp.position.set(SOFA_X - 2.6, 0, -1.4);
sofa.back.add(floorLamp);
const phone = at(rb(0.36, 0.62, 0.05, 0.04, M.phone), 0, 0, 0);

sceneB.add(desk.back, sofa.back);
sceneF.add(desk.front, sofa.front);

// ---------- characters (FRONT) ----------
const creature = new THREE.Group();
const cBody = new THREE.Group();
cBody.add(at(rb(1.25, 0.92, 1.0, 0.08, M.creature), 0, 0.8, 0));
cBody.add(at(rb(1.3, 0.24, 1.05, 0.06, M.creatureTop), 0, 1.33, 0));
const eyes = [at(box(0.15, 0.24, 0.04, M.eye, false), -0.25, 0.86, 0.5), at(box(0.15, 0.24, 0.04, M.eye, false), 0.25, 0.86, 0.5)];
eyes.forEach((e) => cBody.add(e));
const arms = [at(rb(0.3, 0.2, 0.32, 0.05, M.creature), -0.76, 0.72, 0.05), at(rb(0.3, 0.2, 0.32, 0.05, M.creature), 0.76, 0.72, 0.05)];
arms.forEach((a) => cBody.add(a));
creature.add(cBody);
const legs = [-0.45, -0.15, 0.15, 0.45].map((x) => at(rb(0.17, 0.4, 0.17, 0.05, M.creature), x, 0.2, 0.25));
legs.forEach((l) => creature.add(l));
creature.add(phone);
phone.visible = false;
creature.scale.setScalar(0.58);
sceneF.add(creature);

const pet = new THREE.Group();
pet.add(at(rb(0.74, 0.5, 0.52, 0.2, M.pet), 0, 0, 0));
const petEyes = [at(rb(0.07, 0.12, 0.03, 0.03, M.eye, false), -0.13, 0.04, 0.26), at(rb(0.07, 0.12, 0.03, 0.03, M.eye, false), 0.13, 0.04, 0.26)];
petEyes.forEach((e) => pet.add(e));
pet.add(at(box(0.1, 0.05, 0.02, M.cheek, false), -0.24, -0.06, 0.26), at(box(0.1, 0.05, 0.02, M.cheek, false), 0.24, -0.06, 0.26));
pet.scale.setScalar(0.62);
sceneF.add(pet);

// ---------- cameras ----------
const CAM = {
  medium: { pos: [0, 2.0, 6.9], look: [0, 0.3, -0.8], fov: 40 },
  close: { pos: [0.3, 1.6, 6.1], look: [0, 0.45, -0.9], fov: 40 },
  low: { pos: [-0.5, 1.0, 6.8], look: [0.05, 0.55, -0.9], fov: 40 },
  wide: { pos: [0, 3.0, 11.5], look: [0, 1.2, -1], fov: 40 },
  sofa: { pos: [SOFA_X + 0.3, 1.6, 10.8], look: [SOFA_X, -0.2, -0.4], fov: 40 },
  sofaClose: { pos: [SOFA_X + 1.1, 1.1, 8.8], look: [SOFA_X, -0.15, -0.2], fov: 40 },
};
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ---------- screen mapping (HTML UI → 3D screen plane) ----------
const scr = document.getElementById("screen");
const SW = R.screen.w;
const SH = R.screen.h;
function adj(m) {
  return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
}
function mm(a, b) {
  const c = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c[3 * i + j] = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j];
  return c;
}
const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function basis(p) {
  const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1];
  const v = mv(adj(m), [p[3][0], p[3][1], 1]);
  return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
}
function matrix3d(src, dst) {
  const t = mm(basis(dst), adj(basis(src)));
  for (let i = 0; i < 9; i++) t[i] /= t[8];
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
}
const SRC = [
  [0, 0],
  [SW, 0],
  [0, SH],
  [SW, SH],
];
const corner = new THREE.Vector3();
function mapScreen() {
  screen.updateMatrixWorld(true);
  const pts = [
    [-1.36, 0.82],
    [1.36, 0.82],
    [-1.36, -0.82],
    [1.36, -0.82],
  ].map(([x, y]) => {
    corner.set(x, y, 0).applyMatrix4(screen.matrixWorld).project(camera);
    return [((corner.x + 1) / 2) * W, ((1 - corner.y) / 2) * H];
  });
  scr.style.transform = matrix3d(SRC, pts);
}

// ---------- animation ----------
const frac = (x) => x - Math.floor(x);
const blink = (t, period, offset) => (frac((t + offset) / period) < 0.04 ? 0.12 : 1);
const shotAt = (t) => {
  let s = R.shots[0];
  for (const x of R.shots) if (x.at <= t + 1e-6) s = x;
  return s;
};
const chapterAt = (t) => {
  let c = R.chapters[0];
  for (const x of R.chapters) if (x.start <= t + 1e-6) c = x;
  return c;
};

function renderAt(time) {
  const t = Math.max(0, Math.min(time, R.duration - 1e-3));
  const shot = shotAt(t);
  const ch = chapterAt(t);
  const set = ch.set === "sofa" ? "sofa" : "desk";
  desk.back.visible = desk.front.visible = set === "desk";
  sofa.back.visible = sofa.front.visible = set === "sofa";
  scr.style.display = ch.set === "desk" ? "block" : "none";

  // camera: preset + slow push-in and sway inside each shot
  const c = CAM[shot.cam] || CAM.medium;
  const pos = v3(c.pos);
  const look = v3(c.look);
  const p = t - shot.at;
  const dir = look.clone().sub(pos).normalize();
  pos.addScaledVector(dir, Math.min(p, 8) * 0.06);
  pos.x += Math.sin(t * 0.45) * 0.06;
  pos.y += Math.sin(t * 0.33 + 1) * 0.03;
  camera.fov = c.fov;
  camera.position.copy(pos);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  // lights follow the set
  const lampPos = set === "desk" ? [-2.2, 1.7, -0.9] : [SOFA_X - 2.5, 1.6, -1.4];
  for (const r of [rigB, rigF]) {
    r.lamp.position.set(...lampPos);
    r.glow.position.set(set === "desk" ? 0 : SOFA_X, set === "desk" ? 1.0 : 0.3, set === "desk" ? -0.6 : 0.8);
    r.glow.intensity = set === "desk" ? 7 : 2.5;
    r.key.position.set((set === "desk" ? 0 : SOFA_X) + 3.5, 7, 7);
    r.key.target.position.set(set === "desk" ? 0 : SOFA_X, 0, 0);
    r.hemi.color.set(ch.tint || 0x8ea4ff);
  }

  // creature: bob, sway, blink; sits in the chair on the sofa set
  const bob = Math.abs(Math.sin(t * 2.1)) * 0.035;
  if (set === "desk") {
    creature.position.set(0, bob, 0.4);
    creature.rotation.y = Math.sin(t * 0.6) * 0.1;
    legs.forEach((l) => (l.visible = true));
    phone.visible = false;
  } else {
    creature.position.set(SOFA_X + 0.05, -1.64 + bob * 0.5, 0.25);
    creature.rotation.y = Math.sin(t * 0.5) * 0.06 - 0.08;
    legs.forEach((l) => (l.visible = false));
    phone.visible = true;
    phone.position.set(0.1, 0.38, 0.7);
    phone.rotation.x = -1.0;
  }
  const typing = ch.mood === "typing" || set === "desk";
  arms[0].position.y = 0.72 + (typing ? Math.sin(t * 9) * 0.04 : 0);
  arms[1].position.y = 0.72 + (typing ? Math.sin(t * 9 + 1.7) * 0.04 : 0);
  cBody.position.y = Math.sin(t * 2.1 + 0.6) * 0.02;
  eyes.forEach((e) => (e.scale.y = blink(t, 3.4, 0.7)));

  // pet: perches on the notch (desk) or floats beside the chair (sofa)
  pet.visible = ch.pet !== "hidden";
  if (set === "desk") pet.position.set(0, 2.0 + Math.sin(t * 1.8) * 0.05, -1.5);
  else pet.position.set(SOFA_X + 0.95, 0.75 + Math.sin(t * 1.6) * 0.08, 0.6);
  pet.rotation.z = Math.sin(t * 1.3) * 0.08;
  petEyes.forEach((e) => (e.scale.y = blink(t, 2.7, 1.9)));

  back.render(sceneB, camera);
  front.render(sceneF, camera);
  if (ch.set === "desk") mapScreen();
}

window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady["pixel-diorama"] = Promise.resolve(true);
window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
renderAt(window.__hfThreeTime || 0);
