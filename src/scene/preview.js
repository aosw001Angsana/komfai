import * as THREE from 'three/webgpu';
import { createStudioEnvironment } from './studioEnv.js';

// A single transparent contact sheet contains 24 azimuths at three elevations.
// The viewer never receives vertices, materials, source textures or file names.
const STEPS = 24;
const COLS = 9;
const ROWS = 8;
const TILE = 384;
const TAU = Math.PI * 2;
const elevations = mount => mount === 'ceiling' ? [-62, -26, 4] : [-25, 0, 32];
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function encodeImage(image) {
  return new Promise((resolve, reject) => image.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('preview_failed'));
  }, 'image/webp', 0.94));
}

export async function renderTurntable(fixture, mount) {
  const { group, size } = fixture;
  const side = size.length() * 1.045;
  if (!Number.isFinite(side) || side <= 0) throw new Error('preview_failed');
  const sheet = canvas(COLS * TILE, ROWS * TILE);
  const ctx = sheet.getContext('2d');
  const stage = new THREE.Scene();
  const copy = group.clone();
  const center = new THREE.Box3().setFromObject(copy).getCenter(new THREE.Vector3());
  copy.position.sub(center);
  const flat = Math.min(size.x, size.y, size.z) < side * 0.001;
  const clonedMaterials = [];
  const prepareMaterial = material => {
    if (!material) return material;
    const clone = material.clone();
    // Detach any envMap created by the main showroom renderer so this offscreen
    // renderer uses its own context's studio PMREM without cross-context errors.
    if (clone.envMap) clone.envMap = null;
    if ('envMapIntensity' in clone) clone.envMapIntensity = 1;
    if (flat) clone.side = THREE.DoubleSide;
    clonedMaterials.push(clone);
    return clone;
  };
  copy.traverse(obj => {
    if (obj.isLight) obj.visible = false;
    if (obj.isMesh && obj.material) {
      obj.material = Array.isArray(obj.material)
        ? obj.material.map(prepareMaterial)
        : prepareMaterial(obj.material);
    }
  });
  const key = new THREE.DirectionalLight(0xfff4e2, 1.45);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(0xfff9f2, 1.2);
  rim.position.set(-4, 1, -3);
  stage.add(copy, key, rim, new THREE.HemisphereLight(0xfff9f0, 0xc7baa8, 0.85));
  const half = side / 2;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 20);
  const renderer = new THREE.WebGPURenderer({
    canvas: canvas(TILE, TILE), forceWebGL: true, alpha: true, antialias: true,
  });
  let pmrem, env, studio;
  try {
    await renderer.init();
    renderer.setSize(TILE, TILE, false);
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    pmrem = new THREE.PMREMGenerator(renderer);
    studio = createStudioEnvironment();
    env = pmrem.fromScene(studio, 0.06);
    stage.environment = env.texture;
    stage.environmentIntensity = 0.95;
    const angles = elevations(mount);
    for (let i = 0; i < COLS * ROWS; i++) {
      const azimuth = TAU * (i % STEPS) / STEPS;
      const elevation = THREE.MathUtils.degToRad(angles[Math.floor(i / STEPS)]);
      camera.position.setFromSphericalCoords(5, Math.PI / 2 - elevation, azimuth);
      camera.lookAt(0, 0, 0);
      renderer.render(stage, camera);
      ctx.drawImage(renderer.domElement, (i % COLS) * TILE, Math.floor(i / COLS) * TILE);
      if (i % 8 === 7) await new Promise(resolve => setTimeout(resolve, 0));
    }
    const thumb = canvas(256, 256);
    const coverCtx = thumb.getContext('2d', { willReadFrequently: true });
    // Try another angle for edge-on objects. Never replace a product with an empty render.
    let visible = false;
    for (const start of [STEPS, STEPS * 1.25, 0, STEPS * 2]) {
      coverCtx.clearRect(0, 0, 256, 256);
      coverCtx.drawImage(sheet, (start % COLS) * TILE, Math.floor(start / COLS) * TILE,
        TILE, TILE, 0, 0, 256, 256);
      const pixels = coverCtx.getImageData(0, 0, 256, 256).data;
      visible = pixels.some((value, i) => i % 4 === 3 && value > 5);
      if (visible) break;
    }
    if (!visible) throw new Error('preview_failed');
    const [atlas, cover] = await Promise.all([encodeImage(sheet), encodeImage(thumb)]);
    return { atlas, cover, size: size.toArray() };
  } finally {
    for (const mat of clonedMaterials) mat.dispose();
    env?.dispose();
    studio?.dispose();
    pmrem?.dispose();
    renderer.dispose();
    sheet.width = 0;
  }
}

export async function loadTurntable(preview, mount) {
  const texture = await new THREE.TextureLoader().loadAsync(preview.url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.repeat.set(1 / COLS, 1 / ROWS);
  const size = new THREE.Vector3().fromArray(preview.size);
  const side = size.length() * 1.045;
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, alphaTest: 0.02, depthWrite: false, toneMapped: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(side, side), material);
  plane.userData = { lamp: 'main', movable: 'fixture' };
  if (mount === 'ceiling') plane.position.y = -size.y / 2;
  if (mount === 'floor') plane.position.y = size.y / 2;
  if (mount === 'wall') plane.position.z = size.z / 2;
  const intensity = mount === 'wall' ? 0.65 : 20;
  const light = new THREE.PointLight('#ffd39e', intensity, 16, 1.7);
  light.position.copy(plane.position);
  if (mount === 'wall') light.position.z = Math.max(0.12, size.z);
  group.add(plane, light);
  const angles = elevations(mount);
  const direction = new THREE.Vector3();
  let frame = -1;
  return {
    group, size,
    updateView(camera) {
      group.worldToLocal(direction.copy(camera.position)).sub(plane.position).normalize();
      const yaw = Math.atan2(direction.x, direction.z);
      const pitch = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1)));
      const level = angles.reduce((best, a, i) =>
        Math.abs(a - pitch) < Math.abs(angles[best] - pitch) ? i : best, 0);
      const index = level * STEPS + (Math.round(yaw * STEPS / TAU) + STEPS) % STEPS;
      if (index !== frame) {
        texture.offset.set((index % COLS) / COLS, 1 - (Math.floor(index / COLS) + 1) / ROWS);
        frame = index;
      }
      if (mount !== 'wall') plane.lookAt(camera.position);
    },
    setLamp(on, hex, brightness) {
      light.color.set(hex);
      light.intensity = on ? intensity * brightness : 0;
      material.color.set('#ffffff').lerp(light.color, on ? 0.19 : 0).multiplyScalar(on ? 0.8 + 0.2 * brightness : 0.58);
    },
    dispose() { texture.dispose(); plane.geometry.dispose(); material.dispose(); },
  };
}
