import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function prep(geo, mat4) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (mat4) g.applyMatrix4(mat4);
  return g;
}

// Painterly multi-tone sunlit foliage texture (so tree canopies look organic & leafy, never like smooth plastic!)
function createFoliageTexture(baseHex, midHex, hiHex, darkHex, seedInit = 1234) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  let s = seedInit;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  const palette = [darkHex, darkHex, baseHex, midHex, midHex, hiHex];
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const rx = 3 + rnd() * 7, ry = 1.8 + rnd() * 3.5;
    const rot = rnd() * Math.PI;
    ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

// Procedural lush outdoor European villa garden & rolling Tuscan hills visible outside all windows!
export function createOutdoorGarden() {
  const root = new THREE.Group();

  const lawnTex = createFoliageTexture('#5d8042', '#70944e', '#86a95d', '#496934', 9182);
  lawnTex.repeat.set(18, 18);
  const hedgeTex = createFoliageTexture('#3f642f', '#517a3b', '#6c954c', '#2b4720', 4412);
  hedgeTex.repeat.set(6, 2);
  const cypressTex = createFoliageTexture('#2d4d27', '#3f6734', '#558042', '#1d3519', 7731);
  const oakTex = createFoliageTexture('#4e7536', '#668f43', '#8cb057', '#355424', 5519);
  const sunlitTex = createFoliageTexture('#6e9445', '#88ad53', '#a8c66d', '#4f7132', 8821);

  const grassMat = new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.94 });
  const hillNearMat = new THREE.MeshStandardMaterial({ color: '#789659', roughness: 0.96 });
  const hillFarMat = new THREE.MeshStandardMaterial({ color: '#9ab093', roughness: 0.98 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#dfd6c5', roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.90 });
  const cypressMat = new THREE.MeshStandardMaterial({ map: cypressTex, roughness: 0.88, flatShading: true });
  const canopyMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.88, flatShading: true });
  const sunlitLeafMat = new THREE.MeshStandardMaterial({ map: sunlitTex, roughness: 0.86, flatShading: true });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#553e2b', roughness: 0.94 });
  const blossomMat = new THREE.MeshStandardMaterial({ color: '#f8f4ea', roughness: 0.78 });

  // Vast sunlit estate lawn below window horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  root.add(ground);

  const stoneParts = [];
  const hedgeParts = [];
  const cypressParts = [];
  const canopyParts = [];
  const sunlitParts = [];
  const barkParts = [];
  const blossomParts = [];
  const hillNearParts = [];
  const hillFarParts = [];

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let tSeed = 31337;
  const rnd = () => { tSeed = (tSeed * 1664525 + 1013904223) >>> 0; return tSeed / 4294967296; };

  // Stone garden terrace & classical balustrade flanking both -X and +X window views
  [-5.6, 5.6].forEach((tx) => {
    m.compose(p.set(tx, -0.18, 0), q.identity(), s.set(2.4, 0.28, 16));
    stoneParts.push(prep(new THREE.BoxGeometry(1, 1, 1), m));
    const railX = tx < 0 ? tx - 1.05 : tx + 1.05;
    m.compose(p.set(railX, 0.56, 0), q.identity(), s.set(0.24, 0.10, 15.6));
    stoneParts.push(prep(new THREE.BoxGeometry(1, 1, 1), m));
    m.compose(p.set(railX, 0.04, 0), q.identity(), s.set(0.26, 0.16, 15.6));
    stoneParts.push(prep(new THREE.BoxGeometry(1, 1, 1), m));
    for (let bz = -7.2; bz <= 7.3; bz += 0.65) {
      m.compose(p.set(railX, 0.30, bz), q.identity(), s.set(1, 1, 1));
      stoneParts.push(prep(new THREE.CylinderGeometry(0.045, 0.055, 0.48, 8), m));
    }
    // Manicured boxwood garden hedge with organic rounded top clusters!
    const hx = tx < 0 ? tx - 2.35 : tx + 2.35;
    m.compose(p.set(hx, 0.62, 0), q.identity(), s.set(1.10, 1.32, 22));
    hedgeParts.push(prep(new THREE.BoxGeometry(1, 1, 1), m));
    for (let hz = -9.5; hz <= 9.6; hz += 1.35) {
      m.compose(p.set(hx + (rnd() - 0.5) * 0.2, 1.24, hz), q.setFromEuler(new THREE.Euler(rnd(), rnd(), 0)), s.set(0.62, 0.32, 0.78));
      hedgeParts.push(prep(new THREE.IcosahedronGeometry(1, 0), m));
    }
    // Sculpted garden shrubs & white hydrangea blossoms along the terrace border
    for (let fz = -6.5; fz <= 6.6; fz += 2.4) {
      const fx = tx < 0 ? hx + 0.85 : hx - 0.85;
      m.compose(p.set(fx, 0.50, fz), q.setFromEuler(new THREE.Euler(rnd(), rnd(), 0)), s.set(0.45, 0.38, 0.48));
      sunlitParts.push(prep(new THREE.IcosahedronGeometry(1, 0), m));
      for (let k = 0; k < 3; k++) {
        m.compose(
          p.set(fx + (tx < 0 ? 0.16 : -0.16) + (rnd() - 0.5) * 0.16, 0.64 + rnd() * 0.16, fz + (k - 1) * 0.22),
          q.setFromEuler(new THREE.Euler(rnd(), rnd(), 0)),
          s.set(0.14, 0.13, 0.14)
        );
        blossomParts.push(prep(new THREE.IcosahedronGeometry(1, 0), m));
      }
    }
  });

  // Helper: Organic Multi-Tuft Italian Cypress Tree (natural irregular silhouette, never smooth plastic!)
  const addCypress = (x, z, height = 8.4, radius = 0.66) => {
    m.compose(p.set(x, 0.75, z), q.identity(), s.set(1, 1, 1));
    barkParts.push(prep(new THREE.CylinderGeometry(0.10, 0.17, 1.9, 7), m));
    const layers = 14;
    for (let i = 0; i < layers; i++) {
      const u = i / (layers - 1);
      const y = 1.45 + u * (height - 1.55);
      const env = Math.sin(Math.pow(1 - u, 0.68) * Math.PI * 0.88 + 0.12) * (1 - u * 0.58);
      const r = Math.max(0.14, radius * env);
      const tufts = u > 0.82 ? 1 : 3;
      for (let k = 0; k < tufts; k++) {
        const a = (k / tufts) * Math.PI * 2 + i * 1.3;
        const off = tufts === 1 ? 0 : r * 0.32;
        m.compose(
          p.set(x + Math.cos(a) * off, y + (rnd() - 0.5) * 0.18, z + Math.sin(a) * off),
          q.setFromEuler(new THREE.Euler(rnd() * 2, rnd() * 2, rnd())),
          s.set(r * (0.78 + rnd() * 0.3), 0.58 + (1 - u) * 0.35, r * (0.78 + rnd() * 0.3))
        );
        (u > 0.55 && k === 0 ? sunlitParts : cypressParts).push(prep(new THREE.IcosahedronGeometry(1, 0), m));
      }
    }
  };

  // Helper: Lush Organic Broadleaf Olive / Oak Tree (22 irregular dappled leaf clusters + forked branches!)
  const addCanopyTree = (x, z, scale = 1.0) => {
    const trunkH = 2.75 * scale;
    m.compose(p.set(x, trunkH / 2 - 0.25, z), q.setFromEuler(new THREE.Euler(0.03, rnd() * 3, -0.02)), s.set(scale, scale, scale));
    barkParts.push(prep(new THREE.CylinderGeometry(0.15, 0.28, 3.0, 8), m));
    // Two organic upper limbs
    [-0.45, 0.48].forEach((ang, idx) => {
      q.setFromEuler(new THREE.Euler(idx === 0 ? 0.2 : -0.18, idx * 2.1, ang));
      m.compose(p.set(x + Math.sin(-ang) * 0.6 * scale, 2.65 * scale, z + (idx === 0 ? 0.2 : -0.2) * scale), q, s.set(scale, scale, scale));
      barkParts.push(prep(new THREE.CylinderGeometry(0.08, 0.13, 1.5, 6), m));
    });
    // 22 dappled organic leaf clusters forming a rich, airy Mediterranean canopy!
    const clusters = 22;
    for (let i = 0; i < clusters; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / clusters));
      const theta = i * 2.39996;
      const rad = (0.75 + rnd() * 1.15) * scale;
      const ox = Math.sin(phi) * Math.cos(theta) * rad * 1.25;
      const oy = (3.45 + Math.cos(phi) * 0.95 + rnd() * 0.45) * scale;
      const oz = Math.sin(phi) * Math.sin(theta) * rad * 1.20;
      const sz = (0.52 + rnd() * 0.48) * scale;
      m.compose(
        p.set(x + ox, oy, z + oz),
        q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)),
        s.set(sz * 1.15, sz * 0.86, sz * 1.08)
      );
      (oy > 3.85 * scale ? sunlitParts : canopyParts).push(prep(new THREE.IcosahedronGeometry(1, 0), m));
    }
  };

  // Left estate garden vista (outside Room 1 arched window & Room 2 left window)
  addCanopyTree(-11.5, -2.6, 1.25);
  addCanopyTree(-13.8, 3.4, 1.12);
  addCypress(-10.2, 0.4, 8.4, 0.68);
  addCypress(-11.8, 1.8, 7.2, 0.60);
  addCypress(-15.2, -5.2, 9.4, 0.74);
  addCypress(-17.0, 6.0, 8.8, 0.70);
  addCanopyTree(-20.5, -0.5, 1.55);

  // Right estate garden vista (directly framed through Room 2's tall window!)
  addCanopyTree(12.2, -1.8, 1.22);
  addCanopyTree(13.8, 3.8, 1.16);
  addCypress(10.8, 0.9, 8.5, 0.66);
  addCypress(12.4, 2.4, 7.2, 0.58);
  addCypress(15.6, -4.6, 9.5, 0.74);
  addCypress(17.2, 5.4, 8.8, 0.70);
  addCanopyTree(21.2, 0.4, 1.58);

  // Midground & distant rolling sunlit Tuscan hills surrounding the estate
  const hillDefs = [
    [-32, -8, 14, 5.2, 24, true],
    [-36, 16, 15, 6.0, 26, true],
    [32, -6, 14, 5.4, 24, true],
    [36, 14, 15, 5.8, 26, true],
    [-56, 4, 22, 11.5, 48, false],
    [56, 2, 22, 11.8, 48, false],
    [0, -54, 48, 10.5, 22, false],
    [0, 54, 48, 10.0, 22, false],
  ];
  hillDefs.forEach(([hx, hz, rx, ry, rz, near]) => {
    m.compose(p.set(hx, -0.6, hz), q.identity(), s.set(rx, ry, rz));
    (near ? hillNearParts : hillFarParts).push(prep(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m));
  });

  const emit = (arr, mat, shadow = false) => {
    if (!arr.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(arr, false), mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    root.add(mesh);
    arr.forEach((g) => g.dispose());
  };

  emit(stoneParts, stoneMat, false);
  emit(hedgeParts, hedgeMat, true);
  emit(barkParts, barkMat, false);
  emit(cypressParts, cypressMat, true);
  emit(canopyParts, canopyMat, true);
  emit(sunlitParts, sunlitLeafMat, false);
  emit(blossomParts, blossomMat, false);
  emit(hillNearParts, hillNearMat, false);
  emit(hillFarParts, hillFarMat, false);

  return root;
}
