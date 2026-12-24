import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const gltfLoader = new GLTFLoader();
const objLoader = new OBJLoader();
const fbxLoader = new FBXLoader();
const stlLoader = new STLLoader();

export const SUPPORTED_EXTENSIONS = ['.glb', '.gltf', '.obj', '.fbx', '.stl'];

// Loads a user-uploaded 3D file (.glb, .gltf, .obj, .fbx, .stl) into a normalized Three.js fixture group
// Auto-centers & scales to realistic luxury lighting dimensions, adds a slim brass downrod for ceiling lamps
// so short uploaded pendants hang visibly in the hero view, and embeds an adjustable warm PointLight!
export async function loadUploaded3DFile(file, mount = 'ceiling', metalMat = null) {
  const name = file.name || 'model.glb';
  const buffer = await file.arrayBuffer();
  return loadUploaded3DBuffer(buffer, name, mount, metalMat);
}

export async function loadUploaded3DBuffer(buffer, name = 'model.glb', mount = 'ceiling', metalMat = null) {
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();

  let loaded;
  if (ext === '.glb' || ext === '.gltf') {
    loaded = await new Promise((resolve, reject) => {
      gltfLoader.parse(buffer, '', (gltf) => resolve(gltf.scene), reject);
    });
  } else if (ext === '.obj') {
    const text = new TextDecoder().decode(buffer);
    loaded = objLoader.parse(text);
  } else if (ext === '.fbx') {
    loaded = fbxLoader.parse(buffer, '');
  } else if (ext === '.stl') {
    const geom = stlLoader.parse(buffer);
    geom.computeVertexNormals();
    const mat = metalMat
      ? metalMat.clone()
      : new THREE.MeshStandardMaterial({ color: '#e5be73', metalness: 0.85, roughness: 0.24 });
    loaded = new THREE.Mesh(geom, mat);
  } else {
    throw new Error(`Unsupported format "${ext}". Supported: ${SUPPORTED_EXTENSIONS.join(', ')}`);
  }

  const fallbackMat = new THREE.MeshStandardMaterial({
    color: '#e5be73',
    metalness: 0.65,
    roughness: 0.24,
  });

  // Ensure crisp PBR shading & shadows (upgrade flat untextured default OBJ Phong white to luxury champagne metal)
  loaded.traverse((child) => {
    if (child.isMesh) {
      if (!child.material) {
        child.material = fallbackMat.clone();
      } else if (
        ext === '.obj' &&
        !Array.isArray(child.material) &&
        !child.material.map &&
        child.material.isMeshPhongMaterial &&
        child.material.color?.getHex() === 0xffffff
      ) {
        child.material = fallbackMat.clone();
      }
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData = { thing: 'chandelier', lamp: 'main', movable: 'fixture' };
    }
  });

  // Auto-normalize size & pivot according to mount type
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(loaded);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  const targetSize = mount === 'wall' ? 0.68 : mount === 'floor' ? 1.65 : 1.72;
  const scale = targetSize / maxDim;
  loaded.scale.multiplyScalar(scale);

  // Recompute box after scaling
  loaded.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(loaded);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  const scaledSize = scaledBox.getSize(new THREE.Vector3());

  let extraDrop = 0;
  if (mount === 'ceiling') {
    // Add slim brass ceiling canopy + drop rod if uploaded model is short, so it hangs visibly in double-volume rooms!
    extraDrop = scaledSize.y < 1.8 ? 0.58 : 0.0;
    if (extraDrop > 0) {
      const rodMat = metalMat || fallbackMat;
      const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.04, 24), rodMat);
      canopy.position.set(0, -0.02, 0);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, extraDrop + 0.04, 12), rodMat);
      rod.position.set(0, -extraDrop / 2, 0);
      canopy.userData = { thing: 'chandelier', lamp: 'main', movable: 'fixture' };
      rod.userData = { thing: 'chandelier', lamp: 'main', movable: 'fixture' };
      wrapper.add(canopy, rod);
    }
    loaded.position.set(-scaledCenter.x, -scaledBox.max.y - extraDrop, -scaledCenter.z);
  } else if (mount === 'wall') {
    loaded.position.set(-scaledCenter.x, -scaledCenter.y, -scaledBox.min.z);
  } else {
    loaded.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  }

  wrapper.add(loaded);

  // Realistic warm illumination inside uploaded 3D fixture
  const lightY = mount === 'ceiling'
    ? -(extraDrop + scaledSize.y * 0.55)
    : mount === 'wall'
      ? 0
      : scaledSize.y * 0.72;
  const mainLight = new THREE.PointLight('#ffd39e', 20, 16, 1.7);
  mainLight.position.set(0, lightY, mount === 'wall' ? scaledSize.z * 0.6 : 0);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(512, 512);
  mainLight.shadow.bias = -0.0015;
  mainLight.shadow.normalBias = 0.03;
  mainLight.shadow.radius = 4;
  wrapper.add(mainLight);

  const setLamp = (on, hex, br) => {
    const c = new THREE.Color(hex);
    mainLight.color.copy(c);
    mainLight.intensity = on ? 20 * br : 0;
  };

  return { group: wrapper, setLamp, name, size: scaledSize };
}
