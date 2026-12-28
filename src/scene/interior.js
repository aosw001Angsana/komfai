import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import oliveUrl from './olive.webp';
import lakeUrl from './lake.webp';
import rugUrl from './oushak.webp';
import { createSurfaceTexture, createTuftedVelvetBump, createWoodGrainTexture, createWovenBump } from './textures.js';

async function loadPrint(url) {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Use the same prints and textile maps for both rooms.
export async function loadRoomTextures() {
  const [landscape, rug, olive, vista] = await Promise.all([
    lakeUrl, rugUrl, oliveUrl, import.meta.env.BASE_URL + 'vista-countryside.jpg',
  ].map(loadPrint));
  return { landscape, rug, olive, vista };
}

export function createInteriorMaterials(textures) {
  const woodGrain = createWoodGrainTexture();
  const weave = createWovenBump();
  const weaveColor = createSurfaceTexture(0.18, 53);
  const fabric = (color, bumpMap = weave) => new THREE.MeshStandardMaterial({
    color, map: weaveColor, roughness: 0.93, bumpMap, bumpScale: 0.002,
  });
  return {
    sconceGlow: new THREE.MeshBasicMaterial({
      map: shade.map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }),
    wood: new THREE.MeshStandardMaterial({ map: woodGrain, color: '#865739', roughness: 0.46, side: THREE.DoubleSide }),
    walnut: new THREE.MeshStandardMaterial({ map: woodGrain, color: '#513124', roughness: 0.48, side: THREE.DoubleSide }),
    antiqueBrass: new THREE.MeshStandardMaterial({ color: '#c99a56', metalness: 0.75, roughness: 0.32 }),
    landscape: new THREE.MeshStandardMaterial({ map: textures.landscape, roughness: 0.87 }),
    rug: new THREE.MeshStandardMaterial({ map: textures.rug, roughness: 1, bumpMap: weave, bumpScale: 0.001 }),
    velvet: fabric('#496151', createTuftedVelvetBump()),
    linen: fabric('#e4d8bd'),
    silk: new THREE.MeshStandardMaterial({
      color: '#f6e4c9', map: weaveColor, roughness: 0.9, side: THREE.DoubleSide,
      emissive: '#ffcf91', emissiveIntensity: 0.45,
    }),
    sage: fabric('#8e9b80'),
    clay: fabric('#ad6044'),
    piping: fabric('#84907a'),
    celadon: new THREE.MeshStandardMaterial({ color: '#77908a', roughness: 0.26 }),
    ink: new THREE.MeshStandardMaterial({ color: '#292d28', roughness: 0.36 }),
    leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, side: THREE.DoubleSide }),
    petal: new THREE.MeshStandardMaterial({ color: '#fff7e5', roughness: 0.8 }),
  };
}

export function place(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function block(parent, material, x, y, z, w, h, d, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 3, radius) : new THREE.BoxGeometry(w, h, d);
  return place(parent, geometry, material, x, y, z);
}

// Soft occlusion at floor level also works with screen-space GI switched off.
function softSpot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0,0,0,0.82)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.61)');
  gradient.addColorStop(0.75, 'rgba(0,0,0,0.16)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const shade = new THREE.MeshBasicMaterial({
  color: '#160f09', map: softSpot(), transparent: true, depthWrite: false,
});
export function addContact(parent, x, z, width, depth, floorY = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), shade);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, floorY + 0.002, z);
  mesh.raycast = () => {};
  parent.add(mesh);
}

export function addRug(group, mats, width, depth, z) {
  const rug = place(group, new THREE.PlaneGeometry(width, depth), mats.rug, 0, 0.008, z);
  rug.rotation.x = -Math.PI / 2;
  rug.castShadow = false;
  rug.userData = { surface: 'floor', tab: 'room' };
}

export function addPainting(parent, mats, x, y, z, width) {
  const height = width / 1.5;
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  block(frame, mats.walnut, 0, 0, 0.03, width + 0.14, height + 0.14, 0.06, 0.015);
  block(frame, mats.antiqueBrass, 0, 0, 0.06, width + 0.08, height + 0.08, 0.028);
  place(frame, new THREE.PlaneGeometry(width, height), mats.landscape, 0, 0, 0.075);
  parent.add(frame);
  return frame;
}

// Wheel-thrown profile with a rolled lip and a recessed mouth.
export function vase(parent, material, x, y, z, radius, height) {
  const profile = [
    [0, 0], [0.56, 0], [0.66, 0.025], [0.92, 0.17], [1, 0.36], [0.96, 0.52],
    [0.77, 0.69], [0.44, 0.8], [0.38, 0.88], [0.4, 0.97], [0.44, 1],
    [0.34, 1], [0.31, 0.88], [0.46, 0.73], [0, 0.61],
  ].map(([r, h]) => new THREE.Vector2(r * radius, h * height));
  return place(parent, new THREE.LatheGeometry(profile, 32), material, x, y, z);
}

export function books(parent, mats, x, y, z) {
  const stack = new THREE.Group();
  stack.position.set(x, y, z);
  for (const [index, cover] of [mats.ink, mats.clay, mats.linen].entries()) {
    const width = 0.33 - index * 0.025;
    const book = new THREE.Group();
    book.rotation.y = index * 0.11 - 0.08;
    book.position.y = index * 0.043;
    block(book, cover, 0, 0.0215, 0, width, 0.043, 0.21, 0.005);
    block(book, mats.ceramic, 0.003, 0.0215, 0.003, width - 0.014, 0.03, 0.208);
    stack.add(book);
  }
  parent.add(stack);
}
