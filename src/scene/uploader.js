import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

// Private models must be self-contained. Do not resolve external URLs embedded in uploads.
const manager = new THREE.LoadingManager();
manager.setURLModifier(url => {
  if (/^(data|blob):/i.test(url)) return url;
  throw new Error('preview_external');
});
const gltfLoader = new GLTFLoader(manager);
const objLoader = new OBJLoader();
const fbxLoader = new FBXLoader(manager);
const stlLoader = new STLLoader();

export const SUPPORTED_EXTENSIONS = ['.glb', '.gltf', '.obj', '.fbx', '.stl'];

// Loads a user-uploaded 3D file (.glb, .gltf, .obj, .fbx, .stl) into a normalized Three.js fixture group
// Auto-centers & scales to realistic luxury lighting dimensions, adds a slim brass downrod for ceiling lamps
// so short uploaded pendants hang visibly in the hero view, and embeds an adjustable warm PointLight!
export async function loadUploaded3DFile(file, mount = 'ceiling', metalMat = null, options = {}) {
  const name = file.name || 'model.glb';
  const buffer = await file.arrayBuffer();
  return loadUploaded3DBuffer(buffer, name, mount, metalMat, options);
}

export async function loadUploaded3DBuffer(buffer, name = 'model.glb', mount = 'ceiling', metalMat = null, { envMap = null } = {}) {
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

  // Ensure crisp PBR shading, faithful metallic reflections & shadows
  const processedMats = new Set();
  const pbrEnvTargets = [];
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
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat || processedMats.has(mat)) continue;
        processedMats.add(mat);
        if (mat.isMeshStandardMaterial) {
          // Exact-zero roughness on pure metals turns area-light reflections into harsh white/black bands.
          if (
            !mat.roughnessMap &&
            !mat.transparent &&
            !(mat.transmission > 0) &&
            (mat.metalness ?? 0) >= 0.7 &&
            mat.roughness < 0.06
          ) {
            mat.roughness = 0.06;
          }
          if (envMap && !mat.envMap) {
            const metalWeight = mat.metalnessMap
              ? Math.max(0.7, mat.metalness ?? 1)
              : THREE.MathUtils.clamp(mat.metalness ?? 0, 0, 1);
            const baseIntensity = THREE.MathUtils.lerp(0.50, 1.02, metalWeight);
            mat.envMap = envMap;
            mat.envMapIntensity = baseIntensity;
            pbrEnvTargets.push({ mat, baseIntensity });
          }
        }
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
  if (box.isEmpty() || !Number.isFinite(size.length()) || size.length() === 0) throw new Error('preview_failed');
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  const targetSize = mount === 'wall' ? 0.68 : mount === 'floor' ? 1.65 : 2.05;
  const scale = targetSize / maxDim;
  loaded.scale.multiplyScalar(scale);

  // Recompute box after scaling
  loaded.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(loaded);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  const scaledSize = scaledBox.getSize(new THREE.Vector3());

  if (mount === 'ceiling') {
    // Mount uploaded 3D model directly flush against the ceiling (no extra canopy or drop rod!)
    loaded.position.set(-scaledCenter.x, -scaledBox.max.y, -scaledCenter.z);
  } else if (mount === 'wall') {
    loaded.position.set(-scaledCenter.x, -scaledCenter.y, -scaledBox.min.z);
  } else {
    loaded.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
  }

  wrapper.add(loaded);

  // Realistic warm illumination inside uploaded 3D fixture
  const lightY = mount === 'ceiling'
    ? -scaledSize.y * 0.58
    : mount === 'wall'
      ? 0
      : scaledSize.y * 0.72;
  const intensity = mount === 'wall' ? 0.65 : 20;
  const mainLight = new THREE.PointLight('#ffd39e', intensity, 16, 1.7);
  mainLight.position.set(0, lightY, mount === 'wall' ? Math.max(0.12, scaledSize.z * 0.75) : 0);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(512, 512);
  mainLight.shadow.bias = -0.0015;
  mainLight.shadow.normalBias = 0.03;
  mainLight.shadow.radius = 4;
  wrapper.add(mainLight);

  const setLamp = (on, hex, br) => {
    const c = new THREE.Color(hex);
    mainLight.color.copy(c);
    mainLight.intensity = on ? intensity * br : 0;
    const envScale = on ? 0.86 + 0.16 * br : 0.72;
    for (const entry of pbrEnvTargets) {
      entry.mat.envMapIntensity = entry.baseIntensity * envScale;
    }
  };

  return { group: wrapper, setLamp, name, size: scaledSize };
}
