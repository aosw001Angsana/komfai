import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createChandelier } from './chandelier.js';
import { createRoom, ROOM } from './room.js';

// ── Renderer & Scene ───────────────────────────────────────────────────────
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#14110e');

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

// ── Camera & Controls ──────────────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 80);
camera.position.set(2.05, 1.72, 2.55);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.85, -0.45);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.7;
controls.maxDistance = 4.6;
controls.maxPolarAngle = Math.PI * 0.86;
controls.minPolarAngle = 0.14;

// ── Build Room & Chandelier ────────────────────────────────────────────────
const room = createRoom();
scene.add(room.group);

const chandelier = createChandelier(ROOM.h);
scene.add(chandelier.group);

// ── Daylight / Window Lighting ─────────────────────────────────────────────
const sunLight = new THREE.DirectionalLight('#ffd3a0', 2.8);
sunLight.position.set(-4.2, 4.0, -11.5);
sunLight.target.position.set(0.3, 0.7, 0.3);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -4.8;
sunLight.shadow.camera.right = 4.8;
sunLight.shadow.camera.top = 4.8;
sunLight.shadow.camera.bottom = -2.2;
sunLight.shadow.camera.near = 2.0;
sunLight.shadow.camera.far = 26.0;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.022;
scene.add(sunLight, sunLight.target);

// Soft skylight bounce entering from the two tall windows
const windowFill = new THREE.PointLight('#dce9ff', 4.0, 11, 1.6);
windowFill.position.set(0, 2.0, -2.55);
scene.add(windowFill);

const hemiLight = new THREE.HemisphereLight('#c5d8f0', '#3d2c1e', 0.38);
scene.add(hemiLight);

// ── Time of Day Presets ────────────────────────────────────────────────────
const TIMES = {
  morning: {
    sunPos: [5.2, 4.6, -11.5], sunCol: '#ffe2be', sunInt: 2.9,
    fillCol: '#d5e8ff', fillInt: 4.5, hemiSky: '#c8def7', hemiGnd: '#473628', hemiInt: 0.45,
    skyTop: '#3e77b8', skyHor: '#f4d9be', sunGlow: 1.0, beamOp: 0.055, beamCol: '#fff0d6',
    env: 0.34, garden: '#466842',
  },
  midday: {
    sunPos: [1.5, 8.2, -10.5], sunCol: '#fff8ec', sunInt: 3.3,
    fillCol: '#e4f0ff', fillInt: 5.5, hemiSky: '#dceaff', hemiGnd: '#504032', hemiInt: 0.56,
    skyTop: '#2f6fc0', skyHor: '#c9dff5', sunGlow: 0.85, beamOp: 0.04, beamCol: '#ffffff',
    env: 0.40, garden: '#4e7349',
  },
  golden: {
    sunPos: [-5.6, 3.2, -11.2], sunCol: '#ffb975', sunInt: 3.1,
    fillCol: '#ffd0a1', fillInt: 3.6, hemiSky: '#98a6c8', hemiGnd: '#3f2818', hemiInt: 0.34,
    skyTop: '#2b4f82', skyHor: '#f3a668', sunGlow: 1.25, beamOp: 0.085, beamCol: '#ffcf96',
    env: 0.28, garden: '#3a4e33',
  },
  dusk: {
    sunPos: [-6.0, 1.4, -12.0], sunCol: '#b789b8', sunInt: 0.75,
    fillCol: '#7b92c7', fillInt: 2.2, hemiSky: '#506494', hemiGnd: '#221812', hemiInt: 0.24,
    skyTop: '#162040', skyHor: '#87576e', sunGlow: 0.45, beamOp: 0.015, beamCol: '#b89ec9',
    env: 0.18, garden: '#212d24',
  },
  night: {
    sunPos: [3.5, 5.2, -12.0], sunCol: '#7aa0d6', sunInt: 0.28,
    fillCol: '#4b689c', fillInt: 0.9, hemiSky: '#253554', hemiGnd: '#15100c', hemiInt: 0.14,
    skyTop: '#060a14', skyHor: '#131d33', sunGlow: 0.22, beamOp: 0.0, beamCol: '#88aadd',
    env: 0.11, garden: '#101815',
  },
};

// ── Camera Viewpoint Presets ───────────────────────────────────────────────
const VIEWS = {
  room:       { pos: [2.05, 1.72, 2.55],  target: [0.0, 1.85, -0.45] },
  chandelier: { pos: [1.18, 2.48, 1.18],  target: [0.0, 2.66, 0.0] },
  window:     { pos: [-1.85, 1.62, 1.35], target: [0.65, 1.82, -2.55] },
  up:         { pos: [0.05, 1.28, 1.55],  target: [0.0, 2.88, -0.15] },
};

// ── State & Smooth Transitions ─────────────────────────────────────────────
const state = {
  on: true,
  color: '#ffb86c',
  brightness: 1.0,
  metal: 'brass',
  wall: '#dfd8cb',
  curtains: false,
  time: 'golden',
};

let camAnim = null;
function goView(name) {
  const v = VIEWS[name];
  if (!v) return;
  camAnim = {
    t: 0,
    p0: camera.position.clone(),
    p1: new THREE.Vector3(...v.pos),
    t0: controls.target.clone(),
    t1: new THREE.Vector3(...v.target),
  };
  document.querySelectorAll('#views .pill').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
}
controls.addEventListener('start', () => { camAnim = null; });

const curSunPos = new THREE.Vector3(...TIMES.golden.sunPos);
const curSunCol = new THREE.Color(TIMES.golden.sunCol);
const curFillCol = new THREE.Color(TIMES.golden.fillCol);
const curHemiSky = new THREE.Color(TIMES.golden.hemiSky);
const curHemiGnd = new THREE.Color(TIMES.golden.hemiGnd);
const curSkyTop = new THREE.Color(TIMES.golden.skyTop);
const curSkyHor = new THREE.Color(TIMES.golden.skyHor);
const curBeamCol = new THREE.Color(TIMES.golden.beamCol);
const curGarden = new THREE.Color(TIMES.golden.garden);
let curSunInt = TIMES.golden.sunInt;
let curFillInt = TIMES.golden.fillInt;
let curHemiInt = TIMES.golden.hemiInt;
let curEnv = TIMES.golden.env;
let curBeamOp = TIMES.golden.beamOp;
let curSunGlow = TIMES.golden.sunGlow;

function updateAtmosphere(dt) {
  const T = TIMES[state.time];
  const a = Math.min(1, dt * 3.8);
  const curtainFactor = state.curtains ? 0.45 : 1.0;

  curSunPos.lerp(new THREE.Vector3(...T.sunPos), a);
  curSunCol.lerp(new THREE.Color(T.sunCol), a);
  curFillCol.lerp(new THREE.Color(T.fillCol), a);
  curHemiSky.lerp(new THREE.Color(T.hemiSky), a);
  curHemiGnd.lerp(new THREE.Color(T.hemiGnd), a);
  curSkyTop.lerp(new THREE.Color(T.skyTop), a);
  curSkyHor.lerp(new THREE.Color(T.skyHor), a);
  curBeamCol.lerp(new THREE.Color(T.beamCol), a);
  curGarden.lerp(new THREE.Color(T.garden), a);

  curSunInt = THREE.MathUtils.lerp(curSunInt, T.sunInt * curtainFactor, a);
  curFillInt = THREE.MathUtils.lerp(curFillInt, T.fillInt * curtainFactor, a);
  curHemiInt = THREE.MathUtils.lerp(curHemiInt, T.hemiInt, a);
  curEnv = THREE.MathUtils.lerp(curEnv, T.env + (state.on ? 0.08 : 0), a);
  curBeamOp = THREE.MathUtils.lerp(curBeamOp, T.beamOp * curtainFactor, a);
  curSunGlow = THREE.MathUtils.lerp(curSunGlow, T.sunGlow, a);

  sunLight.position.copy(curSunPos);
  sunLight.color.copy(curSunCol);
  sunLight.intensity = curSunInt;

  windowFill.color.copy(curFillCol);
  windowFill.intensity = curFillInt;

  hemiLight.color.copy(curHemiSky);
  hemiLight.groundColor.copy(curHemiGnd);
  hemiLight.intensity = curHemiInt;

  scene.environmentIntensity = curEnv;

  room.skyUniforms.uTop.value.copy(curSkyTop);
  room.skyUniforms.uHorizon.value.copy(curSkyHor);
  room.skyUniforms.uSunDir.value.copy(curSunPos).normalize();
  room.skyUniforms.uSunColor.value.copy(curSunCol);
  room.skyUniforms.uSunGlow.value = curSunGlow;
  room.gardenMat.color.copy(curGarden);

  room.beamMat.color.copy(curBeamCol);
  room.beamMat.opacity = curBeamOp;
  room.beams.visible = curBeamOp > 0.004;
  // Angle sunbeams slightly toward the opposite side of the sun
  room.beams.children.forEach((b) => {
    b.rotation.z = THREE.MathUtils.clamp(-curSunPos.x * 0.04, -0.25, 0.25);
  });
}

// ── UI Bindings ────────────────────────────────────────────────────────────
const $ = (s) => document.querySelector(s);
const toggleBtn = $('#toggle');

function applyChandelier() {
  chandelier.setLight(state);
  toggleBtn.classList.toggle('on', state.on);
  toggleBtn.setAttribute('aria-pressed', String(state.on));
  toggleBtn.textContent = state.on ? 'เปิดแชนเดอเลียร์อยู่' : 'ปิดแชนเดอเลียร์อยู่';
}
const toggleLight = () => { state.on = !state.on; applyChandelier(); };
toggleBtn.addEventListener('click', toggleLight);

function pickColor(hex, el) {
  state.color = hex;
  document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s === el));
  applyChandelier();
}
document.querySelectorAll('.swatch[data-color]').forEach((b) =>
  b.addEventListener('click', () => pickColor(b.dataset.color, b))
);
const customColor = $('#color');
customColor.addEventListener('input', () => {
  customColor.parentElement.style.setProperty('--c', customColor.value);
  pickColor(customColor.value, customColor.parentElement);
});

const brightEl = $('#bright'), bvEl = $('#bv');
brightEl.addEventListener('input', () => {
  state.brightness = +brightEl.value;
  bvEl.textContent = `${Math.round(state.brightness * 100)}%`;
  applyChandelier();
});

document.querySelectorAll('.chip[data-metal]').forEach((b) =>
  b.addEventListener('click', () => {
    state.metal = b.dataset.metal;
    chandelier.setMetal(state.metal);
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
  })
);

function pickWall(hex, el) {
  state.wall = hex;
  room.setWallColor(hex);
  document.querySelectorAll('.dot').forEach((d) => d.classList.toggle('active', d === el));
}
document.querySelectorAll('.dot[data-wall]').forEach((b) =>
  b.addEventListener('click', () => pickWall(b.dataset.wall, b))
);
const customWall = $('#wall-color');
customWall.addEventListener('input', () => {
  customWall.parentElement.style.setProperty('--c', customWall.value);
  customWall.parentElement.style.background = customWall.value;
  pickWall(customWall.value, customWall.parentElement);
});

const curtainBtn = $('#curtains');
curtainBtn.addEventListener('click', () => {
  state.curtains = !state.curtains;
  room.setCurtains(state.curtains);
  curtainBtn.setAttribute('aria-pressed', String(state.curtains));
  curtainBtn.textContent = state.curtains ? 'ปิดม่านอยู่' : 'เปิดม่านอยู่';
});

document.querySelectorAll('#times .pill').forEach((b) =>
  b.addEventListener('click', () => {
    state.time = b.dataset.time;
    document.querySelectorAll('#times .pill').forEach((p) => p.classList.toggle('active', p === b));
  })
);

document.querySelectorAll('#views .pill').forEach((b) =>
  b.addEventListener('click', () => goView(b.dataset.view))
);

const hideBtn = $('#hide-ui');
function toggleUI() {
  const hidden = document.body.classList.toggle('ui-hidden');
  hideBtn.setAttribute('aria-pressed', String(hidden));
  hideBtn.textContent = hidden ? 'แสดงเมนู' : 'ซ่อนเมนู';
  hideBtn.setAttribute('aria-label', hidden ? 'แสดงเมนู' : 'ซ่อนเมนู');
}
hideBtn.addEventListener('click', toggleUI);

// Click directly on the chandelier to toggle it (ignoring drags)
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (ray.intersectObject(chandelier.group, true).length) toggleLight();
});

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'l' || e.key === 'L') toggleLight();
  if (e.key === 'h' || e.key === 'H') toggleUI();
  if (e.key === '1') goView('room');
  if (e.key === '2') goView('chandelier');
  if (e.key === '3') goView('window');
  if (e.key === '4') goView('up');
});

// ── Resize & Render Loop ───────────────────────────────────────────────────
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
applyChandelier();

// Keep camera cleanly inside room walls
function clampCamera() {
  const pad = 0.35;
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -ROOM.w / 2 + pad, ROOM.w / 2 - pad);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -ROOM.d / 2 + pad, ROOM.d / 2 - pad);
  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.45, ROOM.h - 0.25);
}

let prev = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (camAnim) {
    camAnim.t = Math.min(1, camAnim.t + dt * 1.9);
    const e = 1 - Math.pow(1 - camAnim.t, 3);
    camera.position.lerpVectors(camAnim.p0, camAnim.p1, e);
    controls.target.lerpVectors(camAnim.t0, camAnim.t1, e);
    if (camAnim.t >= 1) camAnim = null;
  }

  controls.update();
  clampCamera();
  room.update(dt);
  updateAtmosphere(dt);

  renderer.render(scene, camera);
});
