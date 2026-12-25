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

// Keep the panorama behind the 3D terrace and trees so they move relative to
// the distant scenery as the viewer walks between the two windows.
export function createOutdoorGarden(oliveTexture, vistaTex) {
  const root = new THREE.Group();

  vistaTex.wrapS = THREE.MirroredRepeatWrapping;
  vistaTex.wrapT = THREE.ClampToEdgeWrapping;
  // Clamp the top sky row above the panorama, keeping the horizon in place
  // even when looking up through the arched window.
  const panoramaHeight = 22;
  const backdropHeight = panoramaHeight * 3;
  vistaTex.repeat.set(3, backdropHeight / panoramaHeight);
  vistaTex.offset.set(0.48, 0);
  vistaTex.anisotropy = 8;

  const vistaMat = new THREE.MeshBasicMaterial({
    map: vistaTex,
    color: new THREE.Color(1.42, 1.42, 1.38),
    side: THREE.BackSide,
    depthWrite: true,
    fog: false,
  });

  // Large panoramic backdrop cylinder centered around the mansion rooms
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, backdropHeight, 64, 1, true), vistaMat);
  cyl.position.y = backdropHeight / 2 - 3.9;
  cyl.rotation.y = 0.68;
  root.add(cyl);

  const lawnTex = createFoliageTexture('#5d8042', '#70944e', '#86a95d', '#496934', 9182);
  lawnTex.repeat.set(18, 18);
  const hedgeTex = createFoliageTexture('#3f642f', '#517a3b', '#6c954c', '#2b4720', 4412);
  hedgeTex.repeat.set(6, 2);
  const cypressTex = createFoliageTexture('#2d4d27', '#3f6734', '#558042', '#1d3519', 7731);
  const sunlitTex = createFoliageTexture('#6e9445', '#88ad53', '#a8c66d', '#4f7132', 8821);

  const grassMat = new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.94 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#dfd6c5', roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.90 });
  const cypressMat = new THREE.MeshStandardMaterial({ map: cypressTex, roughness: 0.92 });
  const sunlitLeafMat = new THREE.MeshStandardMaterial({ map: sunlitTex, roughness: 0.86 });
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
  const sunlitParts = [];
  const barkParts = [];
  const blossomParts = [];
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
      hedgeParts.push(prep(new THREE.IcosahedronGeometry(1, 1), m));
    }
    // Sculpted garden shrubs & white hydrangea blossoms along the terrace border
    for (let fz = -6.5; fz <= 6.6; fz += 2.4) {
      const fx = tx < 0 ? hx + 0.85 : hx - 0.85;
      m.compose(p.set(fx, 0.50, fz), q.setFromEuler(new THREE.Euler(rnd(), rnd(), 0)), s.set(0.45, 0.38, 0.48));
      sunlitParts.push(prep(new THREE.IcosahedronGeometry(1, 1), m));
      for (let k = 0; k < 3; k++) {
        m.compose(
          p.set(fx + (tx < 0 ? 0.16 : -0.16) + (rnd() - 0.5) * 0.16, 0.64 + rnd() * 0.16, fz + (k - 1) * 0.22),
          q.setFromEuler(new THREE.Euler(rnd(), rnd(), 0)),
          s.set(0.14, 0.13, 0.14)
        );
        blossomParts.push(prep(new THREE.IcosahedronGeometry(1, 1), m));
      }
    }
  });

  // Helper: Organic Multi-Tuft Italian Cypress Tree (natural irregular silhouette, never smooth plastic!)
  const addCypress = (x, z, height = 8.4, radius = 0.66) => {
    m.compose(p.set(x, 0.75, z), q.identity(), s.set(1, 1, 1));
    barkParts.push(prep(new THREE.CylinderGeometry(0.10, 0.17, 1.9, 7), m));
    // A tapered canopy keeps the trunk and crown connected from every view.
    const outline = [];
    for (let i = 0; i <= 23; i++) {
      const u = i / 23;
      const r = radius * Math.sin(Math.PI * u ** 0.66) ** 0.6;
      outline.push(new THREE.Vector2(r, 0.95 + u * (height - 0.95)));
    }
    const canopy = new THREE.LatheGeometry(outline, 18);
    const pos = canopy.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const variation = 0.9 + rnd() * 0.21;
      pos.setXYZ(i, pos.getX(i) * variation, pos.getY(i), pos.getZ(i) * variation);
    }
    cypressParts.push(prep(canopy, m.makeTranslation(x, 0, z)));
  };

  // Layer cutout olive trees beyond the terrace, angled toward the windows.
  const oliveLeaves = new THREE.MeshStandardMaterial({
    map: oliveTexture, alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide,
    emissiveMap: oliveTexture, emissive: '#ffffff',
  });
  const addOlive = (x, z, height) => {
    const tree = new THREE.Mesh(new THREE.PlaneGeometry(height * 1.5, height), oliveLeaves);
    tree.position.set(x, height / 2 - 0.32, z);
    tree.rotation.y = Math.atan2(-x, 1.5 - z);
    root.add(tree);
  };
  for (const side of [-1, 1]) {
    addOlive(side * 9.8, -6.9, side < 0 ? 8.6 : 7.3);
    addOlive(side * 13.1, -3.2, 6.7);
    addOlive(side * 10.7, 4.8, 6.1);
  }

  // Left estate garden vista (outside Room 1 arched window & Room 2 left window)
  addCypress(-10.2, 0.4, 8.4, 0.68);
  addCypress(-11.8, 1.8, 7.2, 0.60);
  addCypress(-15.2, -5.2, 9.4, 0.74);
  addCypress(-17.0, 6.0, 8.8, 0.70);

  // Right estate garden vista (directly framed through Room 2's tall window!)
  addCypress(10.8, 0.9, 8.5, 0.66);
  addCypress(12.4, 2.4, 7.2, 0.58);
  addCypress(15.6, -4.6, 9.5, 0.74);
  addCypress(17.2, 5.4, 8.8, 0.70);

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
  emit(sunlitParts, sunlitLeafMat, false);
  emit(blossomParts, blossomMat, false);

  function setTimeOfDay(elevDeg, clouds = 0.22) {
    const day = THREE.MathUtils.smoothstep(elevDeg, -6, 18);
    const golden = Math.exp(-Math.pow((elevDeg - 5.5) / 11.0, 2));
    const cloudDim = 1.0 - clouds * 0.36;

    const r = THREE.MathUtils.lerp(0.013, (1.42 + golden * 0.18) * cloudDim, day);
    const g = THREE.MathUtils.lerp(0.022, (1.40 - golden * 0.14) * cloudDim, day);
    const b = THREE.MathUtils.lerp(0.048, (1.36 - golden * 0.36 + clouds * 0.14) * cloudDim, day);

    vistaMat.color.setRGB(r, g, b);
    oliveLeaves.emissiveIntensity = 1.6 * day * cloudDim;
  }

  return { root, setTimeOfDay };
}
