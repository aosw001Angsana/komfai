import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ── renderer, scene, camera ────────────────────────────────────────────────
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#14110e');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.25;

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
camera.position.set(1.6, 1.25, 2.1);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.55, 0);
controls.enableDamping = true;
controls.minDistance = 0.9;
controls.maxDistance = 5;
controls.maxPolarAngle = Math.PI * 0.49;

// ── room: floor, back wall, table ──────────────────────────────────────────
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: '#3b3029', roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: '#cfc4b2', roughness: 0.95 }));
wall.position.set(0, 3, -1.2);
wall.receiveShadow = true;
scene.add(wall);

const wood = new THREE.MeshStandardMaterial({ color: '#6d4128', roughness: 0.55 });
const table = new THREE.Group();
const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 64), wood);
top.position.y = 0.5;
table.add(top);
for (let i = 0; i < 3; i++) {
  const a = (i / 3) * Math.PI * 2;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.5, 16), wood);
  leg.position.set(Math.cos(a) * 0.32, 0.25, Math.sin(a) * 0.32);
  table.add(leg);
}
table.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
scene.add(table);

// ── the lamp ───────────────────────────────────────────────────────────────
const LAMP = { baseR: 0.09, stemH: 0.32, shadeH: 0.2, shadeTop: 0.07, shadeBottom: 0.15 };
const brass = new THREE.MeshStandardMaterial({ color: '#e9c27a', metalness: 1, roughness: 0.22 });
const lamp = new THREE.Group();
lamp.position.y = 0.52;

const base = new THREE.Mesh(new THREE.CylinderGeometry(LAMP.baseR * 0.8, LAMP.baseR, 0.03, 48), brass);
base.position.y = 0.015;
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, LAMP.stemH, 16), brass);
stem.position.y = 0.03 + LAMP.stemH / 2;

const bulbMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffb46b', emissiveIntensity: 3 });
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 32, 16), bulbMat);
const shadeY = 0.03 + LAMP.stemH;
bulb.position.y = shadeY - 0.02;

// open-ended cone, lit from inside: inner face glows, outer face is fabric
const shadeGeo = new THREE.CylinderGeometry(LAMP.shadeTop, LAMP.shadeBottom, LAMP.shadeH, 64, 1, true);
const shadeOut = new THREE.MeshStandardMaterial({ color: '#f3ead8', roughness: 0.95, side: THREE.FrontSide, emissive: '#ffb46b', emissiveIntensity: 0.35 });
const shadeIn = new THREE.MeshStandardMaterial({ color: '#fff4e2', roughness: 1, side: THREE.BackSide, emissive: '#ffb46b', emissiveIntensity: 1.2 });
const shade = new THREE.Group();
shade.add(new THREE.Mesh(shadeGeo, shadeOut), new THREE.Mesh(shadeGeo, shadeIn));
shade.position.y = shadeY;

lamp.add(base, stem, bulb, shade);
lamp.traverse((m) => { if (m.isMesh && m !== bulb) m.castShadow = true; });
scene.add(lamp);

// light: a downward spot through the shade + a soft point for the room
const spot = new THREE.SpotLight('#ffb46b', 6, 4, Math.atan(LAMP.shadeBottom / (LAMP.shadeH / 2)) * 1.15, 0.6, 2);
spot.position.set(0, lamp.position.y + bulb.position.y, 0);
spot.target.position.set(0, 0, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(1024, 1024);
spot.shadow.bias = -0.0005;
const glow = new THREE.PointLight('#ffb46b', 1.2, 6, 2);
glow.position.copy(spot.position);
glow.castShadow = true;
glow.shadow.mapSize.set(512, 512);
glow.shadow.bias = -0.002;
scene.add(spot, spot.target, glow);

const ambient = new THREE.HemisphereLight('#8aa0c8', '#20160f', 0.06);
scene.add(ambient);

// ── state & UI ─────────────────────────────────────────────────────────────
const state = { on: true, color: '#ffb46b', bright: 1 };
const $ = (s) => document.querySelector(s);
const toggleBtn = $('#toggle');

function apply() {
  const c = new THREE.Color(state.color), k = state.on ? state.bright : 0;
  spot.color.copy(c); glow.color.copy(c);
  spot.intensity = 6 * k; glow.intensity = 1.2 * k;
  bulbMat.emissive.copy(c); bulbMat.emissiveIntensity = 3 * k;
  shadeOut.emissive.copy(c); shadeOut.emissiveIntensity = 0.35 * k;
  shadeIn.emissive.copy(c); shadeIn.emissiveIntensity = 1.2 * k;
  ambient.intensity = state.on ? 0.06 : 0.12;
  scene.environmentIntensity = state.on ? 0.25 : 0.12;
  toggleBtn.classList.toggle('on', state.on);
  toggleBtn.setAttribute('aria-pressed', String(state.on));
  toggleBtn.textContent = state.on ? 'เปิดไฟอยู่' : 'ปิดไฟอยู่';
}
const toggle = () => { state.on = !state.on; apply(); };
toggleBtn.addEventListener('click', toggle);

function pickColour(hex, el) {
  state.color = hex;
  document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s === el));
  apply();
}
document.querySelectorAll('.swatch[data-color]').forEach((b) => b.addEventListener('click', () => pickColour(b.dataset.color, b)));
const custom = $('#color');
custom.addEventListener('input', () => { custom.parentElement.style.setProperty('--c', custom.value); pickColour(custom.value, custom.parentElement); });

const bright = $('#bright'), bv = $('#bv');
bright.addEventListener('input', () => { state.bright = +bright.value; bv.textContent = `${Math.round(state.bright * 100)}%`; apply(); });

document.querySelectorAll('.shade').forEach((b) => b.addEventListener('click', () => {
  shadeOut.color.set(b.dataset.shade);
  document.querySelectorAll('.shade').forEach((s) => s.classList.toggle('active', s === b));
}));

// click the lamp itself to switch it (ignore drags)
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (ray.intersectObject(lamp, true).length) toggle();
});
addEventListener('keydown', (e) => { if (e.key === 'l' || e.key === 'L') toggle(); });

// ── loop ───────────────────────────────────────────────────────────────────
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
apply();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
