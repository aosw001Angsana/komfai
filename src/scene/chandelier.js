import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Helper: ensure non-indexed normalized geometry with matching attributes before merging
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never mismatches
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  return g;
}

function addPart(list, geo, matrix) {
  const g = prep(geo);
  if (matrix) g.applyMatrix4(matrix);
  list.push(g);
}

// Builds a grand 2-tier classical crystal chandelier optimized for GPU Path Tracing
// All metal parts merged into 1 mesh, all crystals into 1 mesh, candles into 1 mesh, bulbs into 1 mesh
// -> ultra-fast BVH build & ray traversal with authentic glass refraction & emissive reflections!
export function createChandelier(ceilingY, metalMat) {
  const root = new THREE.Group();
  root.position.set(0.05, ceilingY, -0.05);
  root.userData = { thing: 'chandelier', lamp: 'chandelier' };

  const metalParts = [];
  const crystalParts = [];
  const candleParts = [];
  const bulbParts = [];

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();

  // 1. Ceiling canopy & suspension chain (bottom-to-top Lathe profiles so normals point outward!)
  const canopyPts = [
    new THREE.Vector2(0.0, -0.08),
    new THREE.Vector2(0.022, -0.075),
    new THREE.Vector2(0.048, -0.048),
    new THREE.Vector2(0.088, -0.022),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  addPart(metalParts, new THREE.LatheGeometry(canopyPts, 24));

  const linkGeo = new THREE.TorusGeometry(0.013, 0.0034, 6, 12);
  for (let i = 0; i < 13; i++) {
    q.setFromEuler(new THREE.Euler(0, (i % 2) * (Math.PI / 2), 0));
    m.compose(p.set(0, -0.095 - i * 0.031, 0), q, s.set(0.76, 1.32, 1));
    addPart(metalParts, linkGeo, m);
  }

  // 2. Central turned baluster column (bottom-to-top for outward normals)
  const bodyTop = -0.49;
  const colPts = [
    new THREE.Vector2(0.0, -0.70),
    new THREE.Vector2(0.024, -0.675),
    new THREE.Vector2(0.062, -0.635),
    new THREE.Vector2(0.092, -0.585), // lower hub dish
    new THREE.Vector2(0.026, -0.51),
    new THREE.Vector2(0.035, -0.44),
    new THREE.Vector2(0.072, -0.365), // upper hub
    new THREE.Vector2(0.038, -0.28),
    new THREE.Vector2(0.024, -0.225),
    new THREE.Vector2(0.050, -0.145),
    new THREE.Vector2(0.018, -0.075),
    new THREE.Vector2(0.032, -0.025),
    new THREE.Vector2(0.0, 0.0),
  ];
  const colGeo = new THREE.LatheGeometry(colPts, 24);
  m.makeTranslation(0, bodyTop, 0);
  addPart(metalParts, colGeo, m);

  // Crystal center sleeve & bottom faceted finial orb
  m.makeTranslation(0, bodyTop - 0.175, 0);
  addPart(crystalParts, new THREE.CylinderGeometry(0.042, 0.050, 0.115, 14), m);

  const finialGeo = new THREE.OctahedronGeometry(0.046, 1);
  m.compose(p.set(0, bodyTop - 0.755, 0), q.identity(), s.set(1, 1.32, 1));
  addPart(crystalParts, finialGeo, m);

  // Reusable small geometries
  const bobecheGeo = new THREE.CylinderGeometry(0.050, 0.020, 0.014, 14);
  const cupGeo = new THREE.CylinderGeometry(0.019, 0.015, 0.020, 12);
  const candleGeo = new THREE.CylinderGeometry(0.0105, 0.011, 0.082, 12);
  const bulbPts = [
    new THREE.Vector2(0.007, 0.0),
    new THREE.Vector2(0.014, 0.016),
    new THREE.Vector2(0.012, 0.034),
    new THREE.Vector2(0.004, 0.048),
    new THREE.Vector2(0.0, 0.055),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 10);
  const tearGeo = new THREE.OctahedronGeometry(0.014, 0);
  const beadGeo = new THREE.OctahedronGeometry(0.0085, 0);

  const addTear = (x, y, z, scale = 1) => {
    q.setFromEuler(new THREE.Euler(0, Math.atan2(x, z), 0));
    m.compose(p.set(x, y, z), q, s.set(0.68 * scale, 1.85 * scale, 0.68 * scale));
    addPart(crystalParts, tearGeo, m);
  };
  const addBead = (pt, scale = 1) => {
    m.compose(pt, q.identity(), s.setScalar(scale));
    addPart(crystalParts, beadGeo, m);
  };

  function buildTier({ count, hubY, radius, dropY, armY, angleOffset = 0, swagSag = 0.12 }) {
    const tips = [];
    for (let i = 0; i < count; i++) {
      const ang = angleOffset + (i / count) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);

      const pts = [
        new THREE.Vector3(ca * 0.055, hubY, sa * 0.055),
        new THREE.Vector3(ca * (radius * 0.42), hubY - dropY * 0.92, sa * (radius * 0.42)),
        new THREE.Vector3(ca * (radius * 0.85), hubY - dropY * 0.68, sa * (radius * 0.85)),
        new THREE.Vector3(ca * radius, armY - 0.015, sa * radius),
      ];
      const armCurve = new THREE.CatmullRomCurve3(pts);
      addPart(metalParts, new THREE.TubeGeometry(armCurve, 16, 0.0058, 7, false));

      const tx = ca * radius, tz = sa * radius;
      tips.push(new THREE.Vector3(tx, armY - 0.012, tz));

      m.makeTranslation(tx, armY - 0.006, tz);
      addPart(crystalParts, bobecheGeo, m);

      m.makeTranslation(tx, armY + 0.006, tz);
      addPart(metalParts, cupGeo, m);

      m.makeTranslation(tx, armY + 0.050, tz);
      addPart(candleParts, candleGeo, m);

      m.makeTranslation(tx, armY + 0.091, tz);
      addPart(bulbParts, bulbGeo, m);

      // 3 hanging crystal drops under each bobeche
      for (let d = 0; d < 3; d++) {
        const da = ang + (d - 1) * 1.15;
        addTear(tx + Math.cos(da) * 0.036, armY - 0.042, tz + Math.sin(da) * 0.036, 0.92);
      }

      // Upper crystal bead strand from crown to arm
      const crownPt = new THREE.Vector3(ca * 0.048, hubY + 0.21, sa * 0.048);
      const midPt = new THREE.Vector3(ca * (radius * 0.56), (hubY + 0.21 + armY) * 0.5 - 0.05, sa * (radius * 0.56));
      const strand = new THREE.QuadraticBezierCurve3(crownPt, midPt, new THREE.Vector3(tx, armY - 0.01, tz));
      for (let b = 1; b <= 7; b++) addBead(strand.getPoint(b / 8), 0.88);
    }

    // Crystal garlands draped between arms
    for (let i = 0; i < count; i++) {
      const a = tips[i], b = tips[(i + 1) % count];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= swagSag;
      const swag = new THREE.QuadraticBezierCurve3(a, mid, b);
      for (let k = 1; k < 9; k++) addBead(swag.getPoint(k / 9), 0.92);
      addTear(mid.x, mid.y - 0.028, mid.z, 1.12);
    }
  }

  // Lower tier: 8 arms (radius 0.49 m)
  buildTier({
    count: 8,
    hubY: bodyTop - 0.57,
    radius: 0.49,
    dropY: 0.14,
    armY: bodyTop - 0.49,
    angleOffset: 0,
    swagSag: 0.13,
  });

  // Upper tier: 4 arms (radius 0.28 m)
  buildTier({
    count: 4,
    hubY: bodyTop - 0.35,
    radius: 0.28,
    dropY: 0.09,
    armY: bodyTop - 0.30,
    angleOffset: Math.PI / 4,
    swagSag: 0.09,
  });

  // Upper crystal crown teardrops
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addTear(Math.cos(a) * 0.082, bodyTop - 0.15, Math.sin(a) * 0.082, 0.9);
  }

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    metalness: 0.0,
    roughness: 0.04,
    transmission: 0.93,
    thickness: 0.09,
    ior: 1.72,
    attenuationColor: new THREE.Color('#fff9ee'),
    attenuationDistance: 1.5,
  });

  const candleMat = new THREE.MeshStandardMaterial({
    color: '#f6f0e3',
    roughness: 0.6,
  });

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fffdf7',
    roughness: 0.20,
    emissive: new THREE.Color('#ffb56b'),
    emissiveIntensity: 2.0,
  });

  const metalMesh = new THREE.Mesh(mergeGeometries(metalParts, false), metalMat);
  const crystalMesh = new THREE.Mesh(mergeGeometries(crystalParts, false), crystalMat);
  crystalMesh.visibleToShadowRays = false; // let light sparkle through crystals cleanly without harsh dark shadows
  const candleMesh = new THREE.Mesh(mergeGeometries(candleParts, false), candleMat);
  const bulbMesh = new THREE.Mesh(mergeGeometries(bulbParts, false), bulbMat);
  bulbMesh.visibleToShadowRays = false;

  [metalMesh, crystalMesh, candleMesh, bulbMesh].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { thing: 'chandelier', lamp: 'chandelier' };
    root.add(mesh);
  });

  // Soft chandelier point light (512x512 cubemap updated ONLY on move -> 4x faster & softer!)
  const light = new THREE.PointLight('#ffd29a', 8.5, 14, 2);
  light.position.set(0, bodyTop - 0.44, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.0015;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 4;
  root.add(light);

  // Subtle upward ceiling bounce illuminating the medallion & upper tiles
  const bounceLight = new THREE.PointLight('#ffd29a', 3.4, 7, 2);
  bounceLight.position.set(0, bodyTop - 0.14, 0);
  root.add(bounceLight);

  // Dispose temp geometries
  [...metalParts, ...crystalParts, ...candleParts, ...bulbParts].forEach((g) => g.dispose());

  function setLamp(on, hex, brightness) {
    const c = new THREE.Color(hex);
    light.color.copy(c);
    light.intensity = on ? 8.5 * brightness : 0;
    bounceLight.color.copy(c);
    bounceLight.intensity = on ? 3.4 * brightness : 0;
    bulbMat.emissive.copy(c);
    bulbMat.emissiveIntensity = on ? 3.2 * Math.sqrt(brightness) : 0;
  }

  return { group: root, light, bulbMat, crystalMat, setLamp };
}

// Builds a brass & frosted-glass globe wall sconce (mounted on left wall facing +X)
export function createWallSconce(name, x, y, z, metalMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData = { thing: 'chandelier', lamp: name };

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 20), metalMat);
  plate.rotation.z = Math.PI / 2;
  plate.position.x = 0.008;

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 12), metalMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.06, 0, 0);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.028, 16), metalMat);
  cup.position.set(0.115, 0.012, 0);

  const globeMat = new THREE.MeshStandardMaterial({
    color: '#fffdf7',
    roughness: 0.25,
    emissive: new THREE.Color('#ffb56b'),
    emissiveIntensity: 2.2,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), globeMat);
  globe.position.set(0.115, 0.085, 0);
  globe.visibleToShadowRays = false;

  [plate, arm, cup, globe].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { thing: 'chandelier', lamp: name };
    g.add(mesh);
  });

  const light = new THREE.PointLight('#ffd29a', 2.4, 6.5, 2);
  light.position.set(0.18, 0.085, 0);
  g.add(light);

  function setLamp(on, hex, brightness) {
    const c = new THREE.Color(hex);
    light.color.copy(c);
    light.intensity = on ? 2.4 * brightness : 0;
    globeMat.emissive.copy(c);
    globeMat.emissiveIntensity = on ? 3.2 * Math.sqrt(brightness) : 0;
  }

  return { group: g, light, globeMat, setLamp };
}
