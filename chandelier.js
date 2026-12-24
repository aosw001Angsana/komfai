import * as THREE from 'three';
import { createGlowTexture } from './textures.js';

export const METALS = {
  brass:  { color: '#e4be73', metalness: 0.94, roughness: 0.20 },
  chrome: { color: '#dde1e6', metalness: 0.96, roughness: 0.11 },
  copper: { color: '#d98c6c', metalness: 0.92, roughness: 0.22 },
  black:  { color: '#272729', metalness: 0.65, roughness: 0.42 },
};

// Builds a grand 2-tier classical crystal chandelier hanging from ceilingY
export function createChandelier(ceilingY = 3.80) {
  const root = new THREE.Group();
  root.position.set(0, ceilingY, 0);

  const metalMat = new THREE.MeshStandardMaterial({
    color: METALS.brass.color,
    metalness: METALS.brass.metalness,
    roughness: METALS.brass.roughness,
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    metalness: 0.05,
    roughness: 0.04,
    transmission: 0.88,
    thickness: 0.12,
    ior: 1.75,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
    emissive: '#ffb86c',
    emissiveIntensity: 0.18,
  });

  const candleMat = new THREE.MeshStandardMaterial({
    color: '#f7f1e5',
    roughness: 0.55,
    emissive: '#ffb86c',
    emissiveIntensity: 0.22,
  });

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fffdf8',
    roughness: 0.1,
    emissive: '#ffb86c',
    emissiveIntensity: 4.5,
  });

  const glowTex = createGlowTexture();
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffb86c',
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Ceiling canopy & suspension chain (from y = 0 down to y = -0.68)
  const canopyPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.0),
    new THREE.Vector2(0.105, -0.025),
    new THREE.Vector2(0.06, -0.05),
    new THREE.Vector2(0.032, -0.085),
    new THREE.Vector2(0.0, -0.09),
  ];
  const canopy = new THREE.Mesh(new THREE.LatheGeometry(canopyPts, 32), metalMat);
  root.add(canopy);

  const linkGeo = new THREE.TorusGeometry(0.015, 0.0038, 8, 18);
  for (let i = 0; i < 16; i++) {
    const link = new THREE.Mesh(linkGeo, metalMat);
    link.scale.set(0.75, 1.35, 1);
    link.position.y = -0.105 - i * 0.034;
    link.rotation.y = (i % 2) * (Math.PI / 2);
    root.add(link);
  }

  // 2. Central turned baluster column (y = -0.65 down to y = -1.50)
  const bodyTop = -0.65;
  const colPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.035, -0.03),
    new THREE.Vector2(0.020, -0.09),
    new THREE.Vector2(0.058, -0.17),
    new THREE.Vector2(0.026, -0.27),
    new THREE.Vector2(0.042, -0.34),
    new THREE.Vector2(0.082, -0.44), // upper hub
    new THREE.Vector2(0.040, -0.53),
    new THREE.Vector2(0.030, -0.62),
    new THREE.Vector2(0.105, -0.71), // lower hub dish
    new THREE.Vector2(0.072, -0.77),
    new THREE.Vector2(0.028, -0.82),
    new THREE.Vector2(0.0, -0.85),
  ];
  const column = new THREE.Mesh(new THREE.LatheGeometry(colPts, 36), metalMat);
  column.position.y = bodyTop;
  root.add(column);

  // Decorative crystal center sleeve & bottom faceted finial orb
  const sleeveGeo = new THREE.CylinderGeometry(0.046, 0.056, 0.14, 16);
  const sleeve = new THREE.Mesh(sleeveGeo, crystalMat);
  sleeve.position.y = bodyTop - 0.21;
  root.add(sleeve);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), crystalMat);
  finial.scale.set(1, 1.32, 1);
  finial.position.y = bodyTop - 0.91;
  root.add(finial);

  // Shared small geometries for arms & crystals
  const bobecheGeo = new THREE.CylinderGeometry(0.058, 0.022, 0.016, 16);
  const cupGeo = new THREE.CylinderGeometry(0.021, 0.017, 0.022, 16);
  const candleGeo = new THREE.CylinderGeometry(0.0115, 0.012, 0.092, 14);
  const bulbPts = [
    new THREE.Vector2(0.008, 0.0),
    new THREE.Vector2(0.015, 0.018),
    new THREE.Vector2(0.013, 0.038),
    new THREE.Vector2(0.005, 0.056),
    new THREE.Vector2(0.0, 0.064),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 14);
  const tearGeo = new THREE.OctahedronGeometry(0.016, 0);
  tearGeo.scale(0.68, 1.85, 0.68);
  const beadGeo = new THREE.OctahedronGeometry(0.0095, 0);

  const beadMatrices = [];
  const tearMatrices = [];
  const dummy = new THREE.Object3D();

  function addTear(x, y, z, scale = 1) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.atan2(x, z), 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    tearMatrices.push(dummy.matrix.clone());
  }

  function addBead(p, scale = 1) {
    dummy.position.copy(p);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    beadMatrices.push(dummy.matrix.clone());
  }

  // Helper to build one tier of curved S-scroll arms, candles, bulbs, crystals & draped swags
  function buildTier({ count, hubY, radius, dropY, armY, angleOffset = 0, swagSag = 0.14 }) {
    const tips = [];

    for (let i = 0; i < count; i++) {
      const ang = angleOffset + (i / count) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);

      // S-scroll curve from central hub out and down, sweeping up to candle cup
      const pts = [
        new THREE.Vector3(ca * 0.06, hubY, sa * 0.06),
        new THREE.Vector3(ca * (radius * 0.42), hubY - dropY * 0.95, sa * (radius * 0.42)),
        new THREE.Vector3(ca * (radius * 0.85), hubY - dropY * 0.72, sa * (radius * 0.85)),
        new THREE.Vector3(ca * radius, armY - 0.02, sa * radius),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.0068, 10, false), metalMat);
      root.add(arm);

      const tx = ca * radius, tz = sa * radius;
      tips.push(new THREE.Vector3(tx, armY - 0.015, tz));

      // Crystal bobeche (drip dish) + brass cup + candle sleeve + flame bulb + glow
      const bobeche = new THREE.Mesh(bobecheGeo, crystalMat);
      bobeche.position.set(tx, armY - 0.008, tz);
      root.add(bobeche);

      const cup = new THREE.Mesh(cupGeo, metalMat);
      cup.position.set(tx, armY + 0.006, tz);
      root.add(cup);

      const candle = new THREE.Mesh(candleGeo, candleMat);
      candle.position.set(tx, armY + 0.056, tz);
      root.add(candle);

      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(tx, armY + 0.102, tz);
      root.add(bulb);

      const sprite = new THREE.Sprite(glowMat);
      sprite.position.set(tx, armY + 0.132, tz);
      sprite.scale.set(0.20, 0.20, 1);
      root.add(sprite);

      // 3 hanging crystal teardrops under each bobeche
      for (let d = 0; d < 3; d++) {
        const da = ang + (d - 1) * 1.15;
        addTear(tx + Math.cos(da) * 0.042, armY - 0.046, tz + Math.sin(da) * 0.042, 0.95);
      }

      // Draped strand from upper crown down to this arm
      const crownPt = new THREE.Vector3(ca * 0.055, hubY + 0.24, sa * 0.055);
      const midPt = new THREE.Vector3(ca * (radius * 0.56), (hubY + 0.24 + armY) * 0.5 - 0.06, sa * (radius * 0.56));
      const strand = new THREE.QuadraticBezierCurve3(crownPt, midPt, new THREE.Vector3(tx, armY - 0.01, tz));
      for (let b = 1; b <= 9; b++) {
        addBead(strand.getPoint(b / 10), 0.85);
      }
    }

    // Crystal swags draped between adjacent arms
    for (let i = 0; i < count; i++) {
      const a = tips[i];
      const b = tips[(i + 1) % count];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= swagSag;
      const swag = new THREE.QuadraticBezierCurve3(a, mid, b);
      const beads = 11;
      for (let k = 1; k < beads; k++) {
        addBead(swag.getPoint(k / beads), 0.92);
      }
      addTear(mid.x, mid.y - 0.032, mid.z, 1.15);
    }
  }

  // Lower tier: 8 grand arms (radius 0.58 m)
  buildTier({
    count: 8,
    hubY: bodyTop - 0.69,
    radius: 0.58,
    dropY: 0.17,
    armY: bodyTop - 0.60,
    angleOffset: 0,
    swagSag: 0.16,
  });

  // Upper tier: 6 graceful arms (radius 0.34 m)
  buildTier({
    count: 6,
    hubY: bodyTop - 0.42,
    radius: 0.34,
    dropY: 0.11,
    armY: bodyTop - 0.36,
    angleOffset: Math.PI / 6,
    swagSag: 0.11,
  });

  // Upper crystal crown ring at top of baluster
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addTear(Math.cos(a) * 0.095, bodyTop - 0.19, Math.sin(a) * 0.095, 0.95);
  }

  // Instanced meshes for all crystal beads & teardrops (fast single draw call each)
  const beadsMesh = new THREE.InstancedMesh(beadGeo, crystalMat, beadMatrices.length);
  beadMatrices.forEach((m, i) => beadsMesh.setMatrixAt(i, m));
  beadsMesh.instanceMatrix.needsUpdate = true;
  root.add(beadsMesh);

  const tearsMesh = new THREE.InstancedMesh(tearGeo, crystalMat, tearMatrices.length);
  tearMatrices.forEach((m, i) => tearsMesh.setMatrixAt(i, m));
  tearsMesh.instanceMatrix.needsUpdate = true;
  root.add(tearsMesh);

  // Subtle shadow casting for the main metal frame
  root.traverse((o) => {
    if (o.isMesh && o.material === metalMat) o.castShadow = true;
  });

  // ── Lights inside the chandelier ─────────────────────────────────────────
  // Main room light (casts soft shadows onto table & floor)
  const mainLight = new THREE.PointLight('#ffb86c', 16, 13, 1.7);
  mainLight.position.set(0, bodyTop - 0.48, 0);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(1024, 1024);
  mainLight.shadow.bias = -0.0012;
  mainLight.shadow.normalBias = 0.025;
  root.add(mainLight);

  // Warm upward ceiling bounce illuminating the medallion & crown molding
  const ceilingLight = new THREE.PointLight('#ffb86c', 6.5, 8, 1.8);
  ceilingLight.position.set(0, bodyTop - 0.18, 0);
  root.add(ceilingLight);

  function setLight({ on, color, brightness }) {
    const c = new THREE.Color(color);
    const k = on ? brightness : 0;
    mainLight.color.copy(c);
    mainLight.intensity = 16 * k;
    ceilingLight.color.copy(c);
    ceilingLight.intensity = 6.5 * k;

    bulbMat.emissive.copy(c);
    bulbMat.emissiveIntensity = on ? 2.4 + 2.8 * k : 0.0;
    candleMat.emissive.copy(c);
    candleMat.emissiveIntensity = 0.24 * k;
    crystalMat.emissive.copy(c);
    crystalMat.emissiveIntensity = 0.20 * k;

    glowMat.color.copy(c);
    glowMat.opacity = on ? Math.min(0.85, 0.22 + 0.36 * k) : 0.0;
  }

  function setMetal(name) {
    const preset = METALS[name] || METALS.brass;
    metalMat.color.set(preset.color);
    metalMat.metalness = preset.metalness;
    metalMat.roughness = preset.roughness;
  }

  return { group: root, setLight, setMetal };
}
