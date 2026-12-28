import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Exact 8 product categories from https://luxedelier.com/
export const LUXE_CATEGORIES = [
  { id: 'sling',           mount: 'ceiling', url: 'https://luxedelier.com/sling/' },
  { id: 'modern_luxury',   mount: 'ceiling', url: 'https://luxedelier.com/modern-luxury/' },
  { id: 'classic',         mount: 'ceiling', url: 'https://luxedelier.com/classic/' },
  { id: 'modern',          mount: 'ceiling', url: 'https://luxedelier.com/modern/' },
  { id: 'ceiling_crystal', mount: 'ceiling', url: 'https://luxedelier.com/celing-crystal/' },
  { id: 'ceiling',         mount: 'ceiling', url: 'https://luxedelier.com/celing/' },
  { id: 'wall',            mount: 'wall',    url: 'https://luxedelier.com/wall/' },
  { id: 'floortable',      mount: 'floor',   url: 'https://luxedelier.com/floortable/' },
];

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

function makeFixtureMaterials(metalMat) {
  // Fast zero-transmission sparkling K9 crystal (avoids Three.js extra full-scene transmission pass -> 2x FPS!)
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#fffcf5',
    metalness: 0.24,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    iridescence: 0.55,
    iridescenceIOR: 1.5,
    transparent: true,
    opacity: 0.80,
    emissive: new THREE.Color('#ffe0ad'),
    emissiveIntensity: 0.22,
  });
  const opalMat = new THREE.MeshStandardMaterial({
    color: '#fffcf5',
    roughness: 0.20,
    emissive: new THREE.Color('#ffd39e'),
    emissiveIntensity: 3.1,
  });
  const candleMat = new THREE.MeshStandardMaterial({ color: '#f6f0e4', roughness: 0.58 });
  const shadeMat = new THREE.MeshStandardMaterial({
    color: '#f4eee2',
    roughness: 0.82,
    emissive: new THREE.Color('#ffd39e'),
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#ede9e0', roughness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5c3a28', roughness: 0.46, metalness: 0.04 });
  return { metalMat, crystalMat, opalMat, candleMat, shadeMat, marbleMat, woodMat };
}

function finalizeFixture(root, parts, mats, lightY, lightIntensity, lightDist) {
  const tag = (mesh, castShadow = true) => {
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData = { thing: 'chandelier', lamp: 'main', movable: 'fixture' };
    root.add(mesh);
  };

  if (parts.metal.length) tag(new THREE.Mesh(mergeGeometries(parts.metal, false), mats.metalMat));
  if (parts.crystal.length) {
    const cm = new THREE.Mesh(mergeGeometries(parts.crystal, false), mats.crystalMat);
    tag(cm, false);
  }
  if (parts.opal.length) {
    const om = new THREE.Mesh(mergeGeometries(parts.opal, false), mats.opalMat);
    tag(om, false);
  }
  if (parts.candle?.length) tag(new THREE.Mesh(mergeGeometries(parts.candle, false), mats.candleMat));
  if (parts.shade?.length) tag(new THREE.Mesh(mergeGeometries(parts.shade, false), mats.shadeMat));
  if (parts.marble?.length) tag(new THREE.Mesh(mergeGeometries(parts.marble, false), mats.marbleMat));
  if (parts.wood?.length) tag(new THREE.Mesh(mergeGeometries(parts.wood, false), mats.woodMat));

  Object.values(parts).forEach((arr) => arr?.forEach((g) => g.dispose()));

  const mainLight = new THREE.PointLight('#ffd39e', lightIntensity, lightDist, 1.8);
  mainLight.position.set(0, lightY, 0);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(512, 512);
  mainLight.shadow.bias = -0.0015;
  mainLight.shadow.normalBias = 0.03;
  mainLight.shadow.radius = 4;
  root.add(mainLight);

  const glowLight = new THREE.PointLight('#ffd39e', lightIntensity * 0.42, lightDist * 0.75, 1.8);
  glowLight.position.set(0, lightY + 0.45, 0);
  root.add(glowLight);

  const baseMain = lightIntensity;
  const setLamp = (on, hex, br) => {
    const c = new THREE.Color(hex);
    mainLight.color.copy(c);
    mainLight.intensity = on ? baseMain * br : 0;
    glowLight.color.copy(c);
    glowLight.intensity = on ? baseMain * 0.42 * br : 0;
    mats.opalMat.emissive.copy(c);
    mats.opalMat.emissiveIntensity = on ? 3.2 * Math.sqrt(br) : 0;
    mats.crystalMat.emissive.copy(c);
    mats.crystalMat.emissiveIntensity = on ? 0.24 * Math.sqrt(br) : 0.02;
    mats.shadeMat.emissive.copy(c);
    mats.shadeMat.emissiveIntensity = on ? 0.55 * br : 0;
  };

  return { group: root, setLamp, lights: [mainLight, glowLight] };
}

// 1. SLING — Soaring vertical cascading crystal raindrop chandelier (for grand staircase & double volume!)
function buildSling(metalMat, dropLen = 3.55) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  // Polished circular ceiling canopy plate + radiant upper crystal rim
  m.makeTranslation(0, -0.025, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.78, 0.80, 0.05, 36), m));
  m.makeTranslation(0, -0.058, 0);
  parts.opal.push(prep(new THREE.CylinderGeometry(0.72, 0.72, 0.018, 32), m));

  // Cascading spiral & tiered crystal curtain strands (like the staircase reference photo!)
  const wireGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5);
  const beadGeo = new THREE.OctahedronGeometry(0.022, 0);
  const dropGeo = new THREE.OctahedronGeometry(0.036, 1);

  const rings = [
    { count: 32, r: 0.72, lenMin: dropLen * 0.26, lenMax: dropLen * 0.42 },
    { count: 24, r: 0.50, lenMin: dropLen * 0.44, lenMax: dropLen * 0.68 },
    { count: 16, r: 0.30, lenMin: dropLen * 0.70, lenMax: dropLen * 0.95 },
    { count: 10, r: 0.13, lenMin: dropLen * 0.86, lenMax: dropLen * 1.00 },
  ];

  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.count; i++) {
      const u = i / ring.count;
      const a = u * Math.PI * 2 + ri * 0.4;
      const x = Math.cos(a) * ring.r, z = Math.sin(a) * ring.r;
      // Graceful spiral wave length profile
      const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + ri * 1.1);
      const len = ring.lenMin + (ring.lenMax - ring.lenMin) * wave;

      m.compose(p.set(x, -0.05 - len / 2, z), q.identity(), s.set(1, len, 1));
      parts.metal.push(prep(wireGeo, m));

      const beads = Math.max(5, Math.round(len * 5.0));
      for (let b = 1; b < beads; b++) {
        const by = -0.06 - (b / beads) * len;
        m.compose(p.set(x, by, z), q.setFromEuler(new THREE.Euler(0, a + b, 0)), s.set(0.85, 1.35, 0.85));
        parts.crystal.push(prep(beadGeo, m));
      }
      // Sparkling faceted crystal prism tip
      m.compose(p.set(x, -0.06 - len, z), q.setFromEuler(new THREE.Euler(0, a, 0)), s.set(0.8, 1.85, 0.8));
      parts.crystal.push(prep(dropGeo, m));
    }
  });

  // Glowing LED core bulbs illuminating upper & mid waterfall
  const bulbGeo = new THREE.SphereGeometry(0.038, 10, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    m.makeTranslation(Math.cos(a) * 0.36, -0.22 - (i % 3) * 0.28, Math.sin(a) * 0.36);
    parts.opal.push(prep(bulbGeo, m));
  }

  [wireGeo, beadGeo, dropGeo, bulbGeo].forEach((g) => g.dispose());
  return finalizeFixture(root, parts, mats, -dropLen * 0.42, 24, 18);
}

// 2. MODERN LUXURY — 3-tier staggered brass & crystal prism ring chandelier
function buildModernLuxury(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  m.makeTranslation(0, -0.025, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.18, 0.20, 0.05, 28), m));

  const prismGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.20, 6);
  const wireGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6);
  const tiers = [
    { y: -1.18, r: 0.72, tiltX: 0.0, tiltZ: 0.0, prisms: 38, h: 0.25 },
    { y: -1.60, r: 0.50, tiltX: 0.0, tiltZ: 0.0, prisms: 28, h: 0.22 },
    { y: -1.96, r: 0.30, tiltX: 0.0, tiltZ: 0.0, prisms: 18, h: 0.20 },
  ];

  tiers.forEach((tr) => {
    // Sleek brass rim + glowing diffuser ring
    m.compose(p.set(0, tr.y, 0), q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s.set(1, 1, 1));
    parts.metal.push(prep(new THREE.TorusGeometry(tr.r, 0.022, 10, 44), m));
    m.compose(p.set(0, tr.y - 0.012, 0), q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s.set(1, 1, 1));
    parts.opal.push(prep(new THREE.TorusGeometry(tr.r - 0.022, 0.014, 8, 40), m));

    // 4 slim suspension cables per tier
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + tr.r;
      const len = -tr.y - 0.04;
      const vx = Math.cos(a) * (tr.r - 0.02), vz = Math.sin(a) * (tr.r - 0.02);
      const sx = Math.cos(a) * 0.14, sz = Math.sin(a) * 0.14;
      const v = new THREE.Vector3(vx - sx, tr.y + 0.04, vz - sz);
      const dLen = v.length();
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
      m.compose(p.set((vx + sx) / 2, (tr.y - 0.04) / 2, (vz + sz) / 2), q, s.set(1, dLen, 1));
      parts.metal.push(prep(wireGeo, m));
    }

    // Ring of vertical hexagonal crystal rods around perimeter
    for (let i = 0; i < tr.prisms; i++) {
      const a = (i / tr.prisms) * Math.PI * 2;
      m.compose(p.set(Math.cos(a) * tr.r, tr.y - tr.h * 0.45, Math.sin(a) * tr.r), q.setFromEuler(new THREE.Euler(0, a, 0)), s.set(1, tr.h / 0.20, 1));
      parts.crystal.push(prep(prismGeo, m));
    }
  });

  [prismGeo, wireGeo].forEach((g) => g.dispose());
  return finalizeFixture(root, parts, mats, -1.25, 20, 18);
}

// 3. CLASSIC — Grand 2-tier 12-arm classical curved brass & crystal candle chandelier
function buildClassic(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [], candle: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  const canopyPts = [
    new THREE.Vector2(0.0, -0.09), new THREE.Vector2(0.026, -0.08),
    new THREE.Vector2(0.06, -0.05), new THREE.Vector2(0.11, -0.02),
    new THREE.Vector2(0.115, 0.0), new THREE.Vector2(0.0, 0.0),
  ];
  parts.metal.push(prep(new THREE.LatheGeometry(canopyPts, 24)));

  const linkGeo = new THREE.TorusGeometry(0.015, 0.004, 6, 12);
  for (let i = 0; i < 24; i++) {
    q.setFromEuler(new THREE.Euler(0, (i % 2) * (Math.PI / 2), 0));
    m.compose(p.set(0, -0.105 - i * 0.035, 0), q, s.set(0.76, 1.32, 1));
    parts.metal.push(prep(linkGeo, m));
  }

  const bodyTop = -0.94;
  const colPts = [
    new THREE.Vector2(0.0, -0.84), new THREE.Vector2(0.028, -0.81),
    new THREE.Vector2(0.075, -0.76), new THREE.Vector2(0.11, -0.70),
    new THREE.Vector2(0.032, -0.61), new THREE.Vector2(0.042, -0.52),
    new THREE.Vector2(0.086, -0.44), new THREE.Vector2(0.045, -0.34),
    new THREE.Vector2(0.028, -0.26), new THREE.Vector2(0.060, -0.17),
    new THREE.Vector2(0.022, -0.09), new THREE.Vector2(0.038, -0.03),
    new THREE.Vector2(0.0, 0.0),
  ];
  m.makeTranslation(0, bodyTop, 0);
  parts.metal.push(prep(new THREE.LatheGeometry(colPts, 24), m));

  m.compose(p.set(0, bodyTop - 0.91, 0), q.identity(), s.set(1, 1.35, 1));
  parts.crystal.push(prep(new THREE.OctahedronGeometry(0.055, 1), m));

  const bobecheGeo = new THREE.CylinderGeometry(0.058, 0.024, 0.016, 14);
  const cupGeo = new THREE.CylinderGeometry(0.022, 0.017, 0.024, 12);
  const candleGeo = new THREE.CylinderGeometry(0.012, 0.0125, 0.095, 12);
  const bulbPts = [
    new THREE.Vector2(0.008, 0.0), new THREE.Vector2(0.016, 0.018),
    new THREE.Vector2(0.014, 0.040), new THREE.Vector2(0.005, 0.056), new THREE.Vector2(0.0, 0.064),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 10);
  const tearGeo = new THREE.OctahedronGeometry(0.016, 0);
  const beadGeo = new THREE.OctahedronGeometry(0.010, 0);

  const addTear = (x, y, z, sc = 1) => {
    q.setFromEuler(new THREE.Euler(0, Math.atan2(x, z), 0));
    m.compose(p.set(x, y, z), q, s.set(0.68 * sc, 1.85 * sc, 0.68 * sc));
    parts.crystal.push(prep(tearGeo, m));
  };
  const addBead = (pt, sc = 1) => {
    m.compose(pt, q.identity(), s.setScalar(sc));
    parts.crystal.push(prep(beadGeo, m));
  };

  function tier({ count, hubY, radius, dropY, armY, offset = 0, sag = 0.15 }) {
    const tips = [];
    for (let i = 0; i < count; i++) {
      const ang = offset + (i / count) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ca * 0.065, hubY, sa * 0.065),
        new THREE.Vector3(ca * radius * 0.42, hubY - dropY * 0.92, sa * radius * 0.42),
        new THREE.Vector3(ca * radius * 0.85, hubY - dropY * 0.68, sa * radius * 0.85),
        new THREE.Vector3(ca * radius, armY - 0.015, sa * radius),
      ]);
      parts.metal.push(prep(new THREE.TubeGeometry(curve, 16, 0.007, 7, false)));

      const tx = ca * radius, tz = sa * radius;
      tips.push(new THREE.Vector3(tx, armY - 0.012, tz));
      m.makeTranslation(tx, armY - 0.006, tz); parts.crystal.push(prep(bobecheGeo, m));
      m.makeTranslation(tx, armY + 0.008, tz); parts.metal.push(prep(cupGeo, m));
      m.makeTranslation(tx, armY + 0.058, tz); parts.candle.push(prep(candleGeo, m));
      m.makeTranslation(tx, armY + 0.106, tz); parts.opal.push(prep(bulbGeo, m));

      for (let d = 0; d < 3; d++) {
        const da = ang + (d - 1) * 1.15;
        addTear(tx + Math.cos(da) * 0.042, armY - 0.048, tz + Math.sin(da) * 0.042, 0.95);
      }
      const strand = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(ca * 0.055, hubY + 0.24, sa * 0.055),
        new THREE.Vector3(ca * radius * 0.56, (hubY + 0.24 + armY) * 0.5 - 0.06, sa * radius * 0.56),
        new THREE.Vector3(tx, armY - 0.01, tz)
      );
      for (let b = 1; b <= 7; b++) addBead(strand.getPoint(b / 8), 0.9);
    }
    for (let i = 0; i < count; i++) {
      const a = tips[i], b = tips[(i + 1) % count];
      const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag;
      const swag = new THREE.QuadraticBezierCurve3(a, mid, b);
      for (let k = 1; k < 9; k++) addBead(swag.getPoint(k / 9), 0.92);
      addTear(mid.x, mid.y - 0.032, mid.z, 1.15);
    }
  }

  tier({ count: 8, hubY: bodyTop - 0.68, radius: 0.62, dropY: 0.16, armY: bodyTop - 0.58, offset: 0, sag: 0.16 });
  tier({ count: 4, hubY: bodyTop - 0.42, radius: 0.36, dropY: 0.11, armY: bodyTop - 0.36, offset: Math.PI / 4, sag: 0.11 });

  [linkGeo, bobecheGeo, cupGeo, candleGeo, bulbGeo, tearGeo, beadGeo].forEach((g) => g.dispose());
  return finalizeFixture(root, parts, mats, bodyTop - 0.52, 20, 18);
}

// 4. MODERN — Minimalist sculptural intersecting LED halo rings chandelier
function buildModern(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  m.makeTranslation(0, -0.025, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 24), m));

  const wireGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6);
  const rings = [
    { y: -1.20, r: 0.68, rx: Math.PI / 2 + 0.14, rz: 0.08 },
    { y: -1.60, r: 0.50, rx: Math.PI / 2 - 0.18, rz: -0.14 },
    { y: -1.96, r: 0.32, rx: Math.PI / 2 + 0.08, rz: 0.12 },
  ];
  rings.forEach((rg) => {
    q.setFromEuler(new THREE.Euler(rg.rx, 0, rg.rz));
    m.compose(p.set(0, rg.y, 0), q, s.set(1, 1, 1));
    parts.metal.push(prep(new THREE.TorusGeometry(rg.r, 0.018, 10, 48), m));
    m.compose(p.set(0, rg.y - 0.014, 0), q, s.set(1, 1, 1));
    parts.opal.push(prep(new THREE.TorusGeometry(rg.r - 0.014, 0.012, 8, 44), m));

    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + rg.r;
      const pt = new THREE.Vector3(Math.cos(a) * rg.r, Math.sin(a) * rg.r, 0).applyQuaternion(q).add(new THREE.Vector3(0, rg.y, 0));
      const top = new THREE.Vector3(Math.cos(a) * 0.11, -0.04, Math.sin(a) * 0.11);
      const diff = pt.clone().sub(top);
      const wq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
      m.compose(top.clone().add(pt).multiplyScalar(0.5), wq, s.set(1, diff.length(), 1));
      parts.metal.push(prep(wireGeo, m));
    }
  });

  wireGeo.dispose();
  return finalizeFixture(root, parts, mats, -1.25, 19, 18);
}

// 5. CEILING CRYSTAL — Flush-mount sparkling multi-tier crystal ceiling medallion chandelier
function buildCeilingCrystal(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();

  m.makeTranslation(0, -0.035, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.54, 0.56, 0.07, 36), m));
  m.makeTranslation(0, -0.075, 0);
  parts.opal.push(prep(new THREE.CylinderGeometry(0.46, 0.46, 0.02, 32), m));

  const prismGeo = new THREE.OctahedronGeometry(0.026, 0);
  const layers = [
    { r: 0.50, n: 32, y: -0.15, scY: 2.2 },
    { r: 0.36, n: 24, y: -0.25, scY: 2.4 },
    { r: 0.22, n: 16, y: -0.34, scY: 2.5 },
    { r: 0.09, n: 8,  y: -0.42, scY: 2.6 },
  ];
  layers.forEach((ly) => {
    for (let i = 0; i < ly.n; i++) {
      const a = (i / ly.n) * Math.PI * 2;
      m.compose(p.set(Math.cos(a) * ly.r, ly.y, Math.sin(a) * ly.r), q.setFromEuler(new THREE.Euler(0, a, 0)), s.set(0.85, ly.scY, 0.85));
      parts.crystal.push(prep(prismGeo, m));
    }
  });
  m.compose(p.set(0, -0.49, 0), q.identity(), s.set(1.2, 1.5, 1.2));
  parts.crystal.push(prep(new THREE.OctahedronGeometry(0.048, 1), m));

  prismGeo.dispose();
  return finalizeFixture(root, parts, mats, -0.35, 18, 16);
}

// 6. CEILING — Sleek architectural layered LED flush-mount ceiling lamp
function buildCeiling(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const m = new THREE.Matrix4();

  m.makeTranslation(0, -0.04, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.48, 0.52, 0.08, 40), m));
  m.makeTranslation(0, -0.095, 0);
  parts.opal.push(prep(new THREE.CylinderGeometry(0.44, 0.42, 0.055, 40), m));
  m.makeTranslation(0, -0.13, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.18, 0.16, 0.025, 28), m));

  return finalizeFixture(root, parts, mats, -0.26, 17, 16);
}

// 7. WALL — one sample centred on its backplate, with the wall at z = 0.
function buildWallSconce(metalMat, variant) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [] };
  const length = [0.38, 0.46, 0.32][variant % 3] || 0.38;
  const radius = variant === 2 ? 0.095 : 0.073;
  const depth = radius + 0.042;
  const shape = new THREE.Matrix4();
  const add = (part, geo, x, y, z) => parts[part].push(prep(geo, shape.makeTranslation(x, y, z)));

  // A stepped mounting plate and a short neck support the fluted glass.
  add('metal', new THREE.BoxGeometry(0.122, 0.242, 0.018), 0, 0, 0.009);
  add('metal', new THREE.BoxGeometry(0.103, 0.223, 0.007), 0, 0, 0.0215);
  add('metal', new THREE.CylinderGeometry(0.034, 0.034, depth, 28).rotateX(Math.PI / 2), 0, 0, depth / 2);
  add('opal', new THREE.CylinderGeometry(radius * 0.67, radius * 0.67, length, 40), 0, 0, depth);
  const prismGeo = new THREE.CylinderGeometry(0.0105, 0.0105, length, 6);
  const count = Math.round(2 * Math.PI * radius / 0.021);
  for (let i = 0; i < count; i++) {
    const a = 2 * Math.PI * i / count;
    add('crystal', prismGeo, Math.sin(a) * radius, 0, depth + Math.cos(a) * radius);
  }
  prismGeo.dispose();
  for (const sign of [-1, 1]) {
    const edge = length / 2;
    add('metal', new THREE.CylinderGeometry(radius + 0.014, radius + 0.014, 0.024, 48), 0, sign * edge, depth);
    add('metal', new THREE.CylinderGeometry(radius + 0.005, radius + 0.005, 0.012, 48), 0, sign * (edge + 0.018), depth);
    add('metal', new THREE.CylinderGeometry(0.023, 0.023, 0.016, 24), 0, sign * (edge + 0.032), depth);
    add('metal', new THREE.SphereGeometry(0.015, 20, 10), 0, sign * (edge + 0.043), depth);
  }
  const fixture = finalizeFixture(root, parts, mats, 0, 0.42, 2.4);
  // Keep both pools of light in front of the brown panel.
  fixture.lights[0].position.set(0, length / 2 + 0.05, depth);
  fixture.lights[1].position.set(0, -length / 2 - 0.05, depth);
  return fixture;
}

// 8. FLOOR + TABLE — Luxury marble-base brass floor lamp & matching table lamp on a walnut/marble side table
function buildFloorTable(metalMat) {
  const root = new THREE.Group();
  const mats = makeFixtureMaterials(metalMat);
  const parts = { metal: [], crystal: [], opal: [], shade: [], marble: [], wood: [] };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // Left: Tall luxury floor lamp (1.69 m tall)
  const fx = -0.55;
  m.makeTranslation(fx, 0.03, 0); parts.marble.push(prep(new THREE.CylinderGeometry(0.17, 0.19, 0.06, 28), m));
  m.makeTranslation(fx, 0.78, 0); parts.metal.push(prep(new THREE.CylinderGeometry(0.015, 0.018, 1.48, 16), m));
  m.makeTranslation(fx, 1.52, 0); parts.opal.push(prep(new THREE.SphereGeometry(0.06, 16, 12), m));
  m.makeTranslation(fx, 1.54, 0); parts.shade.push(prep(new THREE.CylinderGeometry(0.19, 0.25, 0.30, 32, 1, true), m));
  m.makeTranslation(fx, 1.39, 0); parts.metal.push(prep(new THREE.TorusGeometry(0.25, 0.006, 8, 32), m.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))));

  // Right: Sculpted 4-legged walnut & marble round side table (y = 0 .. 0.68 m)
  const tx = 0.55;
  const topProfile = [
    [0, 0.648], [0.264, 0.648], [0.270, 0.654], [0.270, 0.674], [0.262, 0.680], [0, 0.680],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  m.makeTranslation(tx, 0, 0);
  parts.marble.push(prep(new THREE.LatheGeometry(topProfile, 48), m));
  // Brushed brass tabletop gallery rim & warm walnut apron skirt
  m.makeTranslation(tx, 0.642, 0);
  parts.metal.push(prep(new THREE.CylinderGeometry(0.274, 0.270, 0.024, 48), m));
  m.makeTranslation(tx, 0.614, 0);
  parts.wood.push(prep(new THREE.CylinderGeometry(0.244, 0.240, 0.036, 40), m));

  // Four gently splayed tapered walnut legs with brass sabots and flat floor glides
  const addSegment = (target, a, b, rTop, rBot) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    q.setFromUnitVectors(up, dir.normalize());
    m.compose(a.clone().add(b).multiplyScalar(0.5), q, s);
    target.push(prep(new THREE.CylinderGeometry(rTop, rBot, len, 14), m));
  };
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + i * (Math.PI / 2);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const topPt = new THREE.Vector3(tx + ca * 0.205, 0.610, sa * 0.205);
    const botPt = new THREE.Vector3(tx + ca * 0.248, 0.004, sa * 0.248);
    const woodStart = botPt.clone().lerp(topPt, 0.13);
    const footEnd = botPt.clone().lerp(topPt, 0.15);
    addSegment(parts.wood, woodStart, topPt, 0.017, 0.0125);
    addSegment(parts.metal, botPt, footEnd, 0.0132, 0.0112);
    // Level brass foot pad resting flush at y = 0
    m.makeTranslation(botPt.x, 0.004, botPt.z);
    parts.metal.push(prep(new THREE.CylinderGeometry(0.012, 0.013, 0.008, 14), m));
  }

  // Lower walnut shelf encircled by a slim brass stretcher ring tying the 4 legs together
  m.compose(p.set(tx, 0.195, 0), q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s);
  parts.metal.push(prep(new THREE.TorusGeometry(0.234, 0.0075, 8, 44), m));
  m.makeTranslation(tx, 0.198, 0);
  parts.wood.push(prep(new THREE.CylinderGeometry(0.228, 0.226, 0.018, 40), m));

  // Matching luxury table lamp seated flush on the marble tabletop (y = 0.68 .. 1.29 m)
  m.makeTranslation(tx, 0.70, 0); parts.metal.push(prep(new THREE.CylinderGeometry(0.10, 0.11, 0.04, 24), m));
  m.makeTranslation(tx, 0.94, 0); parts.metal.push(prep(new THREE.CylinderGeometry(0.012, 0.014, 0.44, 14), m));
  m.makeTranslation(tx, 1.15, 0); parts.opal.push(prep(new THREE.SphereGeometry(0.048, 14, 12), m));
  m.makeTranslation(tx, 1.18, 0); parts.shade.push(prep(new THREE.CylinderGeometry(0.13, 0.18, 0.22, 28, 1, true), m));
  m.makeTranslation(tx, 1.07, 0); parts.metal.push(prep(new THREE.TorusGeometry(0.18, 0.005, 8, 28), m.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))));

  return finalizeFixture(root, parts, mats, 1.38, 15, 14);
}

export function createCategoryFixture(categoryId, metalMat, roomHeight = 5.4, variant = 0) {
  const scaleVar = 1 + (variant - 1) * 0.08;
  let built;
  switch (categoryId) {
    case 'sling':           built = buildSling(metalMat, Math.min(3.75, roomHeight * 0.58) * (0.92 + variant * 0.07)); break;
    case 'modern_luxury':   built = buildModernLuxury(metalMat); break;
    case 'classic':         built = buildClassic(metalMat); break;
    case 'modern':          built = buildModern(metalMat); break;
    case 'ceiling_crystal': built = buildCeilingCrystal(metalMat); break;
    case 'ceiling':         built = buildCeiling(metalMat); break;
    case 'wall':            built = buildWallSconce(metalMat, variant); break;
    case 'floortable':      built = buildFloorTable(metalMat); break;
    default:                built = buildClassic(metalMat); break;
  }
  if (variant !== 0 && categoryId !== 'sling') {
    // Wall brackets stay flush with the mounting surface.
    if (categoryId !== 'wall') built.group.rotation.y = variant * (Math.PI / 6);
    built.group.scale.setScalar(scaleVar);
  }
  return built;
}
