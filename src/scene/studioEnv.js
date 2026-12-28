import * as THREE from 'three/webgpu';

// Balanced, gap-free 360° warm-neutral studio environment for PMREM baking.
// Unlike Three.js RoomEnvironment (which has dark unlit horizon boxes and harsh
// 50-100x HDR light spikes that turn polished metallic uploads black/white),
// this dome keeps metallic gold, brass, copper, chrome, and matte finishes
// faithful to desktop 3D viewers (Windows 3D Viewer / Blender) from every angle.
export function createStudioEnvironment() {
  const scene = new THREE.Scene();
  scene.name = 'ShowroomStudioEnvironment';
  scene.background = new THREE.Color('#cfc9bf');

  const domeGeo = new THREE.SphereGeometry(20, 48, 32);
  const pos = domeGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cZenith = new THREE.Color('#ffffff').multiplyScalar(1.28);
  const cUpper = new THREE.Color('#fff9f0').multiplyScalar(1.08);
  const cHoriz = new THREE.Color('#eae4da').multiplyScalar(0.90);
  const cFloor = new THREE.Color('#c6bcad').multiplyScalar(0.68);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 20;
    if (ny >= 0.35) tmp.copy(cUpper).lerp(cZenith, (ny - 0.35) / 0.65);
    else if (ny >= 0) tmp.copy(cHoriz).lerp(cUpper, ny / 0.35);
    else tmp.copy(cHoriz).lerp(cFloor, Math.min(1, -ny * 1.4));
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  scene.add(new THREE.Mesh(domeGeo, domeMat));

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panelMats = [];
  const addSoftbox = (position, scale, color, intensity) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    panelMats.push(mat);
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };

  // Gentle wrap-around studio softboxes (moderate HDR 1.6-2.3, never clipping metals)
  addSoftbox([0, 14, 0], [14, 14, 1], '#fffbf4', 2.2);   // soft overhead ceiling bank
  addSoftbox([10, 6, 10], [10, 8, 1], '#fff6e8', 2.2);   // warm key softbox
  addSoftbox([-11, 5, 8], [11, 8, 1], '#f5f8ff', 1.9);   // cool-neutral fill softbox
  addSoftbox([0, 4, -13], [14, 7, 1], '#fff7ec', 1.9);   // rear rim softbox
  addSoftbox([12, 1, -7], [9, 6, 1], '#fff4e4', 1.65);   // right horizon wrap
  addSoftbox([-12, 1, -7], [9, 6, 1], '#f4f6fa', 1.65);  // left horizon wrap

  scene.dispose = () => {
    domeGeo.dispose();
    domeMat.dispose();
    panelGeo.dispose();
    for (const mat of panelMats) mat.dispose();
  };

  return scene;
}
