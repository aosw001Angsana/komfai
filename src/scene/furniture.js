import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWovenBump, createTuftedVelvetBump, createWoodGrainTexture } from './textures.js';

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

// Sculpted square pinched-corner luxury cushion geometry (plush center + realistic pinched seams & corner ears!)
function createSculptedPillowGeo(w = 0.42, h = 0.40, d = 0.16) {
  const g = new THREE.BoxGeometry(w, h, d, 12, 12, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = x / (w * 0.5); // -1..1
    const ny = y / (h * 0.5); // -1..1
    // Soft plump inflation at center, pinched thin along outer seam edges
    const bulge = Math.cos(nx * Math.PI * 0.48) * Math.cos(ny * Math.PI * 0.48);
    const seamPinch = 0.14 + 0.96 * Math.pow(Math.max(0, bulge), 0.72);
    z *= seamPinch;
    // Slight inward pull along middle of edges -> authentic soft tailored pillow corner ears
    const edgePull = 1.0 - 0.055 * (1 - nx * nx) * (ny * ny) - 0.055 * (1 - ny * ny) * (nx * nx);
    x *= edgePull;
    y *= edgePull;
    // Gentle organic slump crease across center
    z += Math.sin(nx * 2.2) * 0.008 * bulge;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Procedural monochrome botanical etching canvas (Room 2 left upper wall artwork, photo #1)
function createMonochromeArtTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f0ede6';
  ctx.fillRect(0, 0, 512, 384);
  // Subtle cream gallery mat border
  ctx.strokeStyle = 'rgba(40,38,35,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 336);

  ctx.strokeStyle = '#1f1f1f';
  ctx.fillStyle = '#262626';
  let s = 3321;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // Delicate ink botanical etching (palm fronds, cypress silhouettes & garden balustrade)
  for (let i = 0; i < 26; i++) {
    const bx = 56 + rnd() * 400, by = 320 + rnd() * 30;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    const tx = bx + (rnd() - 0.5) * 140, ty = 55 + rnd() * 160;
    ctx.quadraticCurveTo((bx + tx) / 2, ty + 45, tx, ty);
    ctx.lineWidth = 1.2 + rnd() * 1.6;
    ctx.stroke();
    for (let l = 0; l < 12; l++) {
      const u = 0.22 + (l / 12) * 0.74;
      const lx = bx + (tx - bx) * u, ly = by + (ty - by) * u;
      ctx.beginPath();
      ctx.ellipse(lx + (l % 2 ? 12 : -12), ly, 16, 4.2, (l % 2 ? 0.55 : -0.55), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural warm classical European arched wall mural (Room 1 upper-left mural, photo #2)
function createArchedMuralTexture() {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#5a432c');
  g.addColorStop(0.42, '#ba8e5a');
  g.addColorStop(0.75, '#8c653e');
  g.addColorStop(1, '#4f3823');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 384, 512);
  [
    ['#e0ba82', 192, 160, 140],
    ['#4f6336', 85, 145, 110],
    ['#ebd0a4', 215, 290, 120],
    ['#b56649', 140, 355, 88],
    ['#d9a870', 260, 385, 92],
  ].forEach(([col, x, y, r]) => {
    const rg = ctx.createRadialGradient(x, y, 8, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Realistic Arching Feathered Kentia / Parlor Palm (curved stems + slender drooping leaflets, merged for 60 FPS!)
function addRealisticPalm(group, x, y, z, scale, mats) {
  // Ribbed sculptural ceramic planter + dark soil + white decorative pebbles
  const potProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.15 * scale, 0.0),
    new THREE.Vector2(0.18 * scale, 0.14 * scale),
    new THREE.Vector2(0.24 * scale, 0.34 * scale),
    new THREE.Vector2(0.25 * scale, 0.44 * scale),
    new THREE.Vector2(0.22 * scale, 0.46 * scale),
    new THREE.Vector2(0.21 * scale, 0.42 * scale),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 24), mats.whitePot);
  pot.position.set(x, y, z);
  pot.castShadow = true; pot.receiveShadow = true;
  group.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.215 * scale, 0.215 * scale, 0.03 * scale, 18), mats.darkSoil);
  soil.position.set(x, y + 0.42 * scale, z);
  group.add(soil);

  const stemParts = [];
  const leafParts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // Slender tapered lanceolate palm leaflet geometry
  const lfShape = new THREE.Shape();
  lfShape.moveTo(0, 0);
  lfShape.quadraticCurveTo(0.018 * scale, 0.11 * scale, 0, 0.28 * scale);
  lfShape.quadraticCurveTo(-0.018 * scale, 0.11 * scale, 0, 0);
  const leafletBase = new THREE.ShapeGeometry(lfShape, 5);
  leafletBase.rotateX(Math.PI / 2); // extends along +Z

  const frondCount = 11;
  for (let i = 0; i < frondCount; i++) {
    const az = (i / frondCount) * Math.PI * 2 + (i % 3) * 0.24;
    const tier = i % 3;
    const reach = (0.58 + tier * 0.16) * scale;
    const height = (0.76 + (2 - tier) * 0.22) * scale;
    const ca = Math.cos(az), sa = Math.sin(az);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x + ca * 0.03 * scale, y + 0.42 * scale, z + sa * 0.03 * scale),
      new THREE.Vector3(x + ca * reach * 0.35, y + 0.42 * scale + height * 0.68, z + sa * reach * 0.35),
      new THREE.Vector3(x + ca * reach * 0.78, y + 0.42 * scale + height * 0.96, z + sa * reach * 0.78),
      new THREE.Vector3(x + ca * reach * 1.12, y + 0.42 * scale + height * 0.74, z + sa * reach * 1.12),
    ]);
    stemParts.push(prep(new THREE.TubeGeometry(curve, 10, 0.0065 * scale, 5, false)));

    // 10 pairs of gracefully drooping feathered leaflets along each arching palm stem
    const pairs = 10;
    for (let k = 2; k <= pairs; k++) {
      const u = k / (pairs + 0.5);
      const pt = curve.getPoint(u);
      const tang = curve.getTangent(u).normalize();
      const side = new THREE.Vector3().crossVectors(tang, up).normalize();
      const lfScale = Math.sin(u * Math.PI) * 0.85 + 0.25;

      [-1, 1].forEach((sgn) => {
        const dir = side.clone().multiplyScalar(sgn * 0.82).add(tang.clone().multiplyScalar(0.45)).add(new THREE.Vector3(0, -0.34, 0)).normalize();
        q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        m.compose(pt, q, s.set(lfScale, 1, lfScale));
        leafParts.push(prep(leafletBase, m));
      });
    }
  }
  leafletBase.dispose();

  const stems = new THREE.Mesh(mergeGeometries(stemParts, false), mats.stemGreen);
  const foliage = new THREE.Mesh(mergeGeometries(leafParts, false), mats.foliage);
  foliage.castShadow = true; foliage.receiveShadow = true;
  group.add(stems, foliage);
  stemParts.forEach((g) => g.dispose());
  leafParts.forEach((g) => g.dispose());
}

// Realistic Blooming White Rose & Eucalyptus Bouquet in Sculpted Vase
function addRealisticBouquet(group, x, y, z, scale, mats, vaseMat) {
  // Turned vase profile (natural amphora / cylinder contour)
  const vProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.075 * scale, 0.0),
    new THREE.Vector2(0.105 * scale, 0.11 * scale),
    new THREE.Vector2(0.095 * scale, 0.21 * scale),
    new THREE.Vector2(0.078 * scale, 0.27 * scale),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vProfile, 24), vaseMat);
  vase.position.set(x, y, z);
  vase.castShadow = true; vase.receiveShadow = true;
  group.add(vase);

  const flParts = [];
  const lfParts = [];
  const stParts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  // Layered cupped white rose bloom (outer + inner petals)
  const outerCup = new THREE.SphereGeometry(0.044 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const innerBud = new THREE.SphereGeometry(0.026 * scale, 8, 6);
  const leafGeo = new THREE.CircleGeometry(0.042 * scale, 7);
  leafGeo.scale(1.6, 0.65, 1);

  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996;
    const rad = (0.025 + Math.sqrt(i / 13) * 0.145) * scale;
    const h = (0.31 + (1 - i / 16) * 0.13 + (i % 2) * 0.025) * scale;
    const fx = x + Math.cos(a) * rad, fy = y + h, fz = z + Math.sin(a) * rad;

    // Slender green flower stem rising from vase mouth
    const stemCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x + Math.cos(a) * 0.02 * scale, y + 0.22 * scale, z + Math.sin(a) * 0.02 * scale),
      new THREE.Vector3(x + Math.cos(a) * rad * 0.6, y + h * 0.85, z + Math.sin(a) * rad * 0.6),
      new THREE.Vector3(fx, fy, fz)
    );
    stParts.push(prep(new THREE.TubeGeometry(stemCurve, 5, 0.004 * scale, 4, false)));

    q.setFromEuler(new THREE.Euler(0.35 + (i % 3) * 0.18, a, 0, 'YXZ'));
    m.compose(p.set(fx, fy, fz), q, s.set(1, 0.82, 1));
    flParts.push(prep(outerCup, m));
    m.compose(p.set(fx, fy + 0.012 * scale, fz), q, s.set(0.95, 0.95, 0.95));
    flParts.push(prep(innerBud, m));
  }

  // Lush overhanging dark-green leaves around collar of bouquet
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const r = (0.09 + (i % 3) * 0.045) * scale;
    const ly = y + (0.27 + (i % 3) * 0.035) * scale;
    q.setFromEuler(new THREE.Euler(-0.95 + (i % 2) * 0.28, a, 0.2, 'YXZ'));
    m.compose(p.set(x + Math.cos(a) * r, ly, z + Math.sin(a) * r), q, s.set(1, 1, 1));
    lfParts.push(prep(leafGeo, m));
  }

  outerCup.dispose(); innerBud.dispose(); leafGeo.dispose();
  const stems = new THREE.Mesh(mergeGeometries(stParts, false), mats.stemGreen);
  const flowers = new THREE.Mesh(mergeGeometries(flParts, false), mats.whiteBlossom);
  const leaves = new THREE.Mesh(mergeGeometries(lfParts, false), mats.foliage);
  flowers.castShadow = true;
  group.add(stems, leaves, flowers);
  stParts.forEach((g) => g.dispose());
  flParts.forEach((g) => g.dispose());
  lfParts.forEach((g) => g.dispose());
}

// Builds photorealistic luxury furnishings for Room 2 (Grand Living Salon — matching Photo #1!)
export function createLivingFurniture(sharedMats) {
  const group = new THREE.Group();

  const wovenBump = createWovenBump();
  const tuftedBump = createTuftedVelvetBump();
  const woodTex = createWoodGrainTexture();

  const mats = {
    // True Physical Silk-Velvet materials with realistic grazing sheen & Chesterfield diamond tufting!
    oliveVelvet: new THREE.MeshPhysicalMaterial({
      color: '#52602f',
      roughness: 0.84,
      sheen: 0.92,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color('#92a15e'),
      bumpMap: tuftedBump,
      bumpScale: 0.022,
    }),
    oliveSmooth: new THREE.MeshPhysicalMaterial({
      color: '#566432',
      roughness: 0.82,
      sheen: 0.88,
      sheenRoughness: 0.50,
      sheenColor: new THREE.Color('#94a362'),
      bumpMap: wovenBump,
      bumpScale: 0.008,
    }),
    oliveDark: new THREE.MeshStandardMaterial({ color: '#394320', roughness: 0.92, bumpMap: wovenBump, bumpScale: 0.012 }),
    greyVelvet: new THREE.MeshPhysicalMaterial({
      color: '#aaa5ac',
      roughness: 0.82,
      sheen: 0.86,
      sheenRoughness: 0.46,
      sheenColor: new THREE.Color('#e2dee6'),
      bumpMap: wovenBump,
      bumpScale: 0.007,
    }),
    ebonyFrame: new THREE.MeshStandardMaterial({
      color: '#201e21',
      map: woodTex,
      roughness: 0.30,
      metalness: 0.14,
    }),
    pillowBlush: new THREE.MeshPhysicalMaterial({
      color: '#c2a09a',
      roughness: 0.78,
      sheen: 0.78,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#ebd2cc'),
      bumpMap: wovenBump,
      bumpScale: 0.009,
    }),
    pillowTaupe: new THREE.MeshPhysicalMaterial({
      color: '#9c8573',
      roughness: 0.80,
      sheen: 0.72,
      sheenRoughness: 0.50,
      sheenColor: new THREE.Color('#cbb6a3'),
      bumpMap: wovenBump,
      bumpScale: 0.010,
    }),
    pillowIvory: new THREE.MeshPhysicalMaterial({
      color: '#efeae0',
      roughness: 0.74,
      sheen: 0.65,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#ffffff'),
      bumpMap: wovenBump,
      bumpScale: 0.008,
    }),
    pillowGold: new THREE.MeshPhysicalMaterial({
      color: '#b89a6e',
      roughness: 0.66,
      metalness: 0.18,
      sheen: 0.80,
      sheenColor: new THREE.Color('#e8d1a8'),
      bumpMap: wovenBump,
      bumpScale: 0.010,
    }),
    silverLeaf: new THREE.MeshStandardMaterial({ color: '#d8d3c9', metalness: 0.78, roughness: 0.22 }),
    mirrorTop: new THREE.MeshPhysicalMaterial({
      color: '#2b2826',
      metalness: 0.90,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
    }),
    gold: sharedMats.metal,
    stoolSeat: new THREE.MeshPhysicalMaterial({
      color: '#c0b5aa',
      roughness: 0.80,
      sheen: 0.75,
      sheenRoughness: 0.50,
      sheenColor: new THREE.Color('#ebe4dc'),
      bumpMap: wovenBump,
      bumpScale: 0.007,
    }),
    foliage: new THREE.MeshStandardMaterial({ color: '#355c28', roughness: 0.56, side: THREE.DoubleSide }),
    stemGreen: new THREE.MeshStandardMaterial({ color: '#456b32', roughness: 0.72 }),
    whiteBlossom: new THREE.MeshStandardMaterial({ color: '#fbf8f1', roughness: 0.62, side: THREE.DoubleSide }),
    whitePot: new THREE.MeshPhysicalMaterial({ color: '#f2ede4', roughness: 0.26, clearcoat: 0.45, clearcoatRoughness: 0.22 }),
    darkVase: new THREE.MeshPhysicalMaterial({ color: '#2f3331', metalness: 0.30, roughness: 0.24, clearcoat: 0.6 }),
    darkSoil: new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.95 }),
    crystalVase: new THREE.MeshPhysicalMaterial({
      color: '#eef6fc',
      metalness: 0.08,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.46,
    }),
    monoArt: new THREE.MeshStandardMaterial({ map: createMonochromeArtTexture(), roughness: 0.58 }),
    bookCover: new THREE.MeshStandardMaterial({ color: '#3c4d42', roughness: 0.65 }),
  };

  // ── 1. Sculpted Curved Tufted Olive-Green Velvet Center Sofa (Photo #1!) ─
  const sofa = new THREE.Group();
  sofa.position.set(0.0, 0.0, -0.35);

  // Curved crescent seat cushion deck with beveled top edge & pleated corded base skirt
  const seatShape = new THREE.Shape();
  seatShape.absarc(0, 0, 1.44, -Math.PI * 0.08, Math.PI * 1.08, false);
  seatShape.absarc(0, 0, 0.25, Math.PI * 1.08, -Math.PI * 0.08, true);
  seatShape.closePath();
  const seatMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(seatShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 36 }),
    mats.oliveSmooth
  );
  seatMesh.rotation.x = Math.PI / 2;
  seatMesh.scale.set(1.08, 0.86, 1);
  seatMesh.position.set(0, 0.44, 0.0);
  seatMesh.castShadow = true; seatMesh.receiveShadow = true;

  // Pleated velvet fringe base skirt + subtle antique-brass welt piping
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.40, 1.43, 0.21, 40, 1, false, -Math.PI * 0.58, Math.PI * 1.16),
    mats.oliveDark
  );
  skirt.scale.set(1.08, 1, 0.86);
  skirt.position.set(0, 0.105, 0.0);
  skirt.castShadow = true; skirt.receiveShadow = true;

  // Sculpted curved tufted camelback sofa backrest wrapping cleanly BEHIND the seat (-Z, behind the 7 pillows!)
  const backArc = new THREE.Shape();
  backArc.absarc(0, 0, 1.16, Math.PI * 1.16, Math.PI * 1.84, false);
  backArc.absarc(0, 0, 0.82, Math.PI * 1.84, Math.PI * 1.16, true);
  backArc.closePath();
  const backWall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(backArc, { depth: 0.64, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 5, curveSegments: 32 }),
    mats.oliveVelvet
  );
  backWall.rotation.x = Math.PI / 2;
  backWall.scale.set(1.16, 0.72, 1);
  backWall.position.set(0, 1.08, 0.42);
  backWall.castShadow = true; backWall.receiveShadow = true;

  sofa.add(skirt, seatMesh, backWall);

  // 7 sculpted square pinched-corner luxury velvet & silk pillows nestled in FRONT of the curved tufted backrest!
  const pilGeo = createSculptedPillowGeo(0.42, 0.40, 0.16);
  const pillowSpecs = [
    [-0.92, 0.62, 0.34, -0.22, 0.56, 0.08, mats.pillowIvory],
    [-0.60, 0.65, 0.08, -0.18, 0.30, -0.06, mats.pillowTaupe],
    [-0.28, 0.67, -0.04, -0.15, 0.12, 0.05, mats.pillowBlush],
    [0.04,  0.66, -0.06, -0.15, -0.04, -0.05, mats.pillowGold],
    [0.34,  0.66, 0.00, -0.17, -0.20, 0.06, mats.pillowBlush],
    [0.64,  0.64, 0.14, -0.20, -0.38, -0.05, mats.pillowTaupe],
    [0.92,  0.60, 0.38, -0.24, -0.58, 0.07, mats.pillowIvory],
  ];
  pillowSpecs.forEach(([px, py, pz, rx, ry, rz, mat]) => {
    const pl = new THREE.Mesh(pilGeo, mat);
    pl.position.set(px, py, pz);
    pl.rotation.set(rx, ry, rz);
    pl.castShadow = true; pl.receiveShadow = true;
    sofa.add(pl);
  });
  group.add(sofa);

  // ── 2. Round Mirrored & Beaded-Silver Coffee Table + Floral Bouquet & Tray ─
  const ct = new THREE.Group();
  ct.position.set(-0.04, 0, 1.08);
  const ctTop = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.022, 44), mats.mirrorTop);
  ctTop.position.y = 0.46; ctTop.receiveShadow = true;
  const ctRim = new THREE.Mesh(new THREE.TorusGeometry(0.612, 0.032, 12, 48), mats.silverLeaf);
  ctRim.rotation.x = Math.PI / 2; ctRim.position.y = 0.452;
  const ctApron = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.58, 0.075, 44, 1, true), mats.silverLeaf);
  ctApron.position.y = 0.415;
  const ctRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.015, 8, 36), mats.silverLeaf);
  ctRing.rotation.x = Math.PI / 2; ctRing.position.y = 0.14;
  ct.add(ctTop, ctRim, ctApron, ctRing);

  // 6 sculpted turned spindle legs
  const legProf = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.014, 0.0), new THREE.Vector2(0.018, 0.08),
    new THREE.Vector2(0.024, 0.14), new THREE.Vector2(0.016, 0.20), new THREE.Vector2(0.022, 0.36),
    new THREE.Vector2(0.028, 0.43),
  ];
  const legGeo = new THREE.LatheGeometry(legProf, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, mats.silverLeaf);
    leg.position.set(Math.cos(a) * 0.54, 0, Math.sin(a) * 0.54);
    leg.castShadow = true;
    ct.add(leg);
  }

  // Realistic white rose & eucalyptus bouquet in clear glass vase + brushed-gold gallery tray & books!
  addRealisticBouquet(ct, -0.22, 0.47, -0.04, 1.02, mats, mats.crystalVase);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.20, 0.022, 32), mats.gold);
  tray.position.set(0.18, 0.482, 0.08);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.208, 0.012, 8, 32), mats.gold);
  trayRim.rotation.x = Math.PI / 2; trayRim.position.set(0.18, 0.496, 0.08);
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.028, 0.16), mats.pillowIvory);
  book1.position.set(0.18, 0.506, 0.08); book1.rotation.y = 0.26;
  const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.14), mats.bookCover);
  book2.position.set(0.18, 0.531, 0.08); book2.rotation.y = 0.18;
  const jewelBox = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.08), mats.ebonyFrame);
  jewelBox.position.set(0.18, 0.57, 0.08); jewelBox.rotation.y = 0.22;
  const boxKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mats.gold);
  boxKnob.position.set(0.18, 0.602, 0.08);
  ct.add(tray, trayRim, book1, book2, jewelBox, boxKnob);
  group.add(ct);

  // ── 3. Pair of Sculpted French Louis XVI Silver-Grey Velvet Armchairs ────
  const buildArmchair = (x, z, rotY) => {
    const ch = new THREE.Group();
    ch.position.set(x, 0, z);
    ch.rotation.y = rotY;

    // Carved ebony apron & 4 tapered fluted cabriole legs
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.37, 0.09, 24), mats.ebonyFrame);
    apron.scale.set(1.02, 1, 0.94);
    apron.position.set(0, 0.31, 0); apron.castShadow = true;
    [[-0.31, -0.28], [0.31, -0.28], [-0.31, 0.28], [0.31, 0.28]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.ebonyFrame);
      leg.scale.set(1.15, 0.72, 1.15);
      leg.position.set(lx, 0, lz); leg.castShadow = true;
      ch.add(leg);
    });

    // Plush beveled silver-grey velvet seat cushion
    const seatShape = new THREE.Shape();
    seatShape.absellipse(0, 0, 0.35, 0.32, 0, Math.PI * 2, false, 0);
    const seat = new THREE.Mesh(
      new THREE.ExtrudeGeometry(seatShape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4 }),
      mats.greyVelvet
    );
    seat.rotation.x = Math.PI / 2;
    seat.position.set(0, 0.46, 0.02); seat.castShadow = true; seat.receiveShadow = true;

    // Sculpted arched Louis medallion backrest + dark ebony carved surround + brass nailheads!
    const backShape = new THREE.Shape();
    backShape.moveTo(-0.35, 0); backShape.lineTo(0.35, 0);
    backShape.lineTo(0.35, 0.36); backShape.absarc(0, 0.36, 0.35, 0, Math.PI, false); backShape.closePath();
    const bFrame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(backShape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3 }),
      mats.ebonyFrame
    );
    bFrame.position.set(0, 0.36, -0.33); bFrame.rotation.x = -0.13; bFrame.castShadow = true;
    const bPad = new THREE.Mesh(
      new THREE.ExtrudeGeometry(backShape, { depth: 0.075, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4 }),
      mats.greyVelvet
    );
    bPad.scale.set(0.84, 0.86, 1);
    bPad.position.set(0, 0.39, -0.30); bPad.rotation.x = -0.13; bPad.castShadow = true;

    // Soft scrolled armrests resting on turned ebony supports
    [-0.34, 0.34].forEach((ax) => {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax, 0.62, -0.28),
        new THREE.Vector3(ax, 0.60, 0.0),
        new THREE.Vector3(ax, 0.56, 0.24),
      ]);
      const armPad = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.055, 10, false), mats.greyVelvet);
      armPad.castShadow = true;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.24, 10), mats.ebonyFrame);
      post.position.set(ax, 0.44, 0.22);
      ch.add(armPad, post);
    });

    // Tucked square silk lumbar cushion
    const acPil = new THREE.Mesh(pilGeo, mats.pillowTaupe);
    acPil.scale.set(0.76, 0.72, 0.78);
    acPil.position.set(0, 0.60, -0.12); acPil.rotation.x = 0.20;
    ch.add(apron, seat, bFrame, bPad, acPil);
    group.add(ch);
  };
  buildArmchair(-1.72, 1.56, 0.72);
  buildArmchair(1.68, 1.52, -0.82);

  // ── 4. Four Champagne-Gold Swivel Bar Stools + Bar Orchid Vase ───────────
  [-0.95, -0.06, 0.82, 1.72].forEach((sz) => {
    const st = new THREE.Group();
    st.position.set(2.82, 0, sz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.032, 28), mats.gold);
    foot.position.y = 0.016;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.68, 16), mats.gold);
    stem.position.y = 0.36; stem.castShadow = true;
    const fRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.011, 8, 28), mats.gold);
    fRing.rotation.x = Math.PI / 2; fRing.position.y = 0.28;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.08, 28), mats.stoolSeat);
    seat.position.y = 0.72; seat.castShadow = true;
    const seatPipe = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.008, 8, 28), mats.gold);
    seatPipe.rotation.x = Math.PI / 2; seatPipe.position.y = 0.685;
    const backArc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.052, 12, 24, Math.PI * 0.96), mats.stoolSeat);
    backArc.rotation.x = Math.PI / 2;
    backArc.rotation.z = -Math.PI * 0.48;
    backArc.position.set(-0.04, 0.96, 0);
    [-0.14, 0.14].forEach((bz) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.25, 8), mats.gold);
      strut.position.set(-0.18, 0.84, bz);
      st.add(strut);
    });
    st.add(foot, stem, fRing, seat, seatPipe, backArc);
    group.add(st);
  });
  addRealisticBouquet(group, 3.58, 1.10, 0.25, 1.32, mats, mats.darkVase);

  // ── 5. Left Accent Console Table + Botanical Vessels + Framed Etching ────
  const con = new THREE.Group();
  con.position.set(-3.36, 0, 1.72);
  const conTop = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 32), mats.silverLeaf);
  conTop.position.y = 0.78; conTop.castShadow = true;
  const conMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.01, 32), mats.mirrorTop);
  conMirror.position.y = 0.802;
  const conBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.036, 28), mats.silverLeaf);
  conBase.position.y = 0.018;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.76, 10), mats.silverLeaf);
    leg.position.set(Math.cos(a) * 0.26, 0.40, Math.sin(a) * 0.26);
    con.add(leg);
  }
  addRealisticBouquet(con, -0.06, 0.805, 0.04, 1.38, mats, mats.ebonyFrame);
  con.add(conTop, conMirror, conBase);
  group.add(con);

  // Framed monochrome botanical artwork above left staircase (Photo #1!)
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.24, 1.54), mats.ebonyFrame);
  artFrame.position.set(-4.05, 3.35, -2.35);
  const artCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.12, 1.42), mats.monoArt);
  artCanvas.position.set(-4.04, 3.35, -2.35);
  group.add(artFrame, artCanvas);

  // Lush realistic arching Kentia palm in back-right corner beside bar
  addRealisticPalm(group, 3.34, 0, -3.18, 1.42, mats);

  return group;
}

// Builds photorealistic luxury decor & furnishings for Room 1 (Staircase Foyer — matching Photo #2!)
export function createStaircaseFurniture(sharedMats) {
  const group = new THREE.Group();

  const mats = {
    gold: sharedMats.metal,
    bronze: new THREE.MeshStandardMaterial({ color: '#4c3825', metalness: 0.74, roughness: 0.28 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#261710', roughness: 0.32 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#2e5725', roughness: 0.56, side: THREE.DoubleSide }),
    stemGreen: new THREE.MeshStandardMaterial({ color: '#3f632e', roughness: 0.72 }),
    whiteBlossom: new THREE.MeshStandardMaterial({ color: '#faf7f0', roughness: 0.62, side: THREE.DoubleSide }),
    whitePot: new THREE.MeshPhysicalMaterial({ color: '#f2eee6', roughness: 0.26, clearcoat: 0.45 }),
    darkSoil: new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.95 }),
    iron: new THREE.MeshStandardMaterial({ color: '#1b1a1d', metalness: 0.74, roughness: 0.30 }),
    mural: new THREE.MeshStandardMaterial({ map: createArchedMuralTexture(), roughness: 0.60 }),
    trim: new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.34 }),
  };

  // 1. Realistic Arching Parlor Palm in Sculpted White Planter + Ornate Black/Gold Stand (Photo #2!)
  addRealisticPalm(group, 2.02, 0, 0.74, 1.24, mats);
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.72, 18, 1, true), mats.iron);
  standBase.position.set(2.58, 0.36, 1.38);
  const standRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 24), mats.gold);
  standRim.rotation.x = Math.PI / 2; standRim.position.set(2.58, 0.72, 1.38);
  group.add(standBase, standRim);

  // 2. Pair of Turned Brass Candlesticks + Ceramic Orchid Bowl on Left Lacquer Console Altar (Photo #2!)
  const csProf = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.048, 0.0), new THREE.Vector2(0.036, 0.04),
    new THREE.Vector2(0.014, 0.12), new THREE.Vector2(0.024, 0.24), new THREE.Vector2(0.014, 0.32),
    new THREE.Vector2(0.030, 0.36),
  ];
  const csGeo = new THREE.LatheGeometry(csProf, 14);
  [-2.68, -1.96].forEach((cx) => {
    const cs = new THREE.Mesh(csGeo, mats.gold);
    cs.position.set(cx, 0.88, -1.12);
    group.add(cs);
  });
  addRealisticBouquet(group, -2.32, 0.88, -1.12, 0.86, mats, mats.whitePot);

  // 3. Left Foreground Bronze-Framed Glass Gallery Double Doors & Upper Arched Classical Mural (Photo #2!)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 1.65), mats.bronze);
  doorFrame.position.set(-3.75, 1.38, 1.85);
  group.add(doorFrame);
  for (let dz = 1.25; dz <= 2.45; dz += 0.40) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.65, 0.028), mats.gold);
    bar.position.set(-3.74, 1.38, dz);
    group.add(bar);
  }
  const muralFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 1.48), mats.trim);
  muralFrame.position.set(-3.76, 4.35, 1.85);
  const muralCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.96, 1.30), mats.mural);
  muralCanvas.position.set(-3.75, 4.35, 1.85);
  group.add(muralFrame, muralCanvas);

  return group;
}
