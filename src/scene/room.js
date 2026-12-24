import * as THREE from 'three/webgpu';
import {
  TileTextureSet,
  FloorTextureSet,
  MarbleTexture,
  createWoodGrainTexture,
  createPlasterBump,
  createWovenBump,
} from './textures.js';
import { createChandelier, createWallSconce } from './chandelier.js';
import { DEFAULT_MATERIALS, METALS } from './palette.js';

export const ROOM = { w: 4.2, h: 3.25, d: 4.4 };

// Builds the warm European Chandelier Showcase Room (inspired by cozy tiled/plaster
// proportions with wide sunlit garden window, real mirror reflection, & movable furniture)
export function createSceneContent() {
  const root = new THREE.Group();
  const { w, h, d } = ROOM;
  const hw = w / 2, hd = d / 2;

  // ── Dynamic Procedural PBR Textures ──────────────────────────────────────
  const tileTex = new TileTextureSet();
  const floorTex = new FloorTextureSet();
  const counterMarble = new MarbleTexture();
  const tableMarble = new MarbleTexture();
  const woodGrain = createWoodGrainTexture();
  const plasterBump = createPlasterBump();
  const wovenBump = createWovenBump();

  tileTex.update({
    color: DEFAULT_MATERIALS.tile,
    groutColor: DEFAULT_MATERIALS.grout,
    shape: 'metro',
    handmade: 0.55,
    grout: 0.003,
    finish: 'gloss',
  });
  floorTex.update(DEFAULT_MATERIALS.floor, 'terrazzo');
  counterMarble.update(DEFAULT_MATERIALS.counter, DEFAULT_MATERIALS.counterVein);
  tableMarble.update(DEFAULT_MATERIALS.tableTop, 0.28);

  // ── Shared Material Registry (keyed by palette slot) ─────────────────────
  const mats = {
    tile: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tileTex.map,
      bumpMap: tileTex.bumpMap,
      bumpScale: 0.016,
      roughnessMap: tileTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    }),
    plaster: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.plaster,
      roughness: 0.90,
      bumpMap: plasterBump,
      bumpScale: 0.004,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.ceiling,
      roughness: 0.92,
    }),
    floor: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.009,
      roughnessMap: floorTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: METALS.brass.color,
      metalness: METALS.brass.metalness,
      roughness: METALS.brass.roughness,
    }),
    cabinet: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.cabinet,
      map: woodGrain,
      roughness: 0.52,
    }),
    counter: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: counterMarble.map,
      roughness: 0.24,
    }),
    tableTop: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: tableMarble.map,
      roughness: 0.22,
    }),
    tableBase: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.tableBase,
      map: woodGrain,
      roughness: 0.48,
    }),
    sofa: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.sofa,
      bumpMap: wovenBump,
      bumpScale: 0.008,
      roughness: 0.92,
    }),
    cushion: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.cushion,
      bumpMap: wovenBump,
      bumpScale: 0.006,
      roughness: 0.90,
    }),
    rug: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.rug,
      bumpMap: wovenBump,
      bumpScale: 0.012,
      roughness: 0.96,
    }),
    stool: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.stool,
      map: woodGrain,
      roughness: 0.45,
    }),
    throwA: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.throwA,
      bumpMap: wovenBump,
      bumpScale: 0.007,
      roughness: 0.94,
    }),
    throwB: new THREE.MeshStandardMaterial({
      color: DEFAULT_MATERIALS.throwB,
      bumpMap: wovenBump,
      bumpScale: 0.007,
      roughness: 0.94,
    }),
    frame: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.frame, roughness: 0.42 }),
    sill: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.sill, roughness: 0.30 }),
    door: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.door, roughness: 0.55 }),
    pot: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.pot, roughness: 0.78 }),
    leaf: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.leaf, roughness: 0.65 }),
    tray: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.tray, map: woodGrain, roughness: 0.50 }),
    candle: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.candle, roughness: 0.55 }),
    bottle: new THREE.MeshPhysicalMaterial({
      color: DEFAULT_MATERIALS.bottle,
      roughness: 0.14,
      transmission: 0.45,
      ior: 1.5,
      thickness: 0.04,
    }),
    vase: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.vase, roughness: 0.52 }),
    mug: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.mug, roughness: 0.25 }),
    bowl: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.bowl, roughness: 0.32 }),
    mirror: new THREE.MeshStandardMaterial({ color: '#f6f8fa', metalness: 1.0, roughness: 0.015 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#f2f7ff',
      roughness: 0.04,
      metalness: 0.05,
      transparent: true,
      opacity: 0.07,
      reflectivity: 0.7,
    }),
  };

  // Helper: scale box/plane UVs into physical meters so tiles stay uniform scale on every wall
  function setWorldUV(geo, scaleU, scaleV) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
    }
    uv.needsUpdate = true;
    return geo;
  }

  function tag(obj, thing, extra = {}) {
    obj.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        c.userData = { ...c.userData, thing, ...extra };
      }
    });
    return obj;
  }

  // ── 1. Room Shell: Floor, Ceiling, Tiled & Plaster Walls ─────────────────
  const floorGeo = new THREE.BoxGeometry(w + 0.3, 0.12, d + 0.3);
  const floorMesh = new THREE.Mesh(floorGeo, mats.floor);
  floorMesh.position.set(0, -0.06, 0);
  floorMesh.receiveShadow = true;
  floorMesh.userData = { surface: 'floor', tab: 'walls' };
  root.add(floorMesh);

  const ceilMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.16, d + 0.3), mats.ceiling);
  ceilMesh.position.set(0, h + 0.08, 0);
  ceilMesh.castShadow = true;
  ceilMesh.receiveShadow = true;
  ceilMesh.userData = { tab: 'walls' };
  root.add(ceilMesh);

  // Subtle architectural ceiling medallion for the chandelier
  const med = new THREE.Group();
  med.position.set(0.05, h, -0.05);
  [[0.46, 0.012], [0.36, 0.024], [0.22, 0.034]].forEach(([r, th]) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, th, 36), mats.ceiling);
    disc.position.y = -th / 2;
    med.add(disc);
  });
  root.add(med);

  // Left Wall (x = -hw): Full-height handmade ceramic tiles
  const leftTileGeo = setWorldUV(new THREE.PlaneGeometry(d, h), d * 0.95, h * 0.95);
  const leftWallFace = new THREE.Mesh(leftTileGeo, mats.tile);
  leftWallFace.position.set(-hw, h / 2, 0);
  leftWallFace.rotation.y = Math.PI / 2;
  leftWallFace.userData = { tab: 'walls' };
  const leftWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.2, d + 0.3), mats.plaster);
  leftWallBack.position.set(-hw - 0.10, h / 2, 0);
  leftWallBack.castShadow = true;
  root.add(leftWallFace, leftWallBack);

  // Right Wall (x = +hw): Lower tiles up to y = 1.25m + Brass trim strip + Upper warm plaster
  const splitY = 1.25;
  const rTileGeo = setWorldUV(new THREE.PlaneGeometry(d, splitY), d * 0.95, splitY * 0.95);
  const rightLower = new THREE.Mesh(rTileGeo, mats.tile);
  rightLower.position.set(hw, splitY / 2, 0);
  rightLower.rotation.y = -Math.PI / 2;
  rightLower.userData = { tab: 'walls' };

  const rightUpper = new THREE.Mesh(new THREE.PlaneGeometry(d, h - splitY), mats.plaster);
  rightUpper.position.set(hw, splitY + (h - splitY) / 2, 0);
  rightUpper.rotation.y = -Math.PI / 2;
  rightUpper.userData = { tab: 'walls' };

  const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, d), mats.metal);
  rightTrim.position.set(hw - 0.008, splitY, 0);
  rightTrim.userData = { thing: 'chandelier' };

  const rightWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.2, d + 0.3), mats.plaster);
  rightWallBack.position.set(hw + 0.10, h / 2, 0);
  rightWallBack.castShadow = true;
  root.add(rightLower, rightUpper, rightTrim, rightWallBack);

  // Front Wall (z = +hd): Plaster wall + paneled door with brass handle
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.2, 0.18), mats.plaster);
  frontWall.position.set(0, h / 2, hd + 0.09);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  frontWall.userData = { tab: 'walls' };
  root.add(frontWall);

  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, hd - 0.015);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.18, 0.05), mats.frame);
  doorFrame.position.y = 1.09;
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.90, 2.12, 0.042), mats.door);
  doorSlab.position.set(0, 1.06, -0.01);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 10), mats.metal);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.32, 1.02, -0.055);
  doorGroup.add(doorFrame, doorSlab, handle);
  tag(doorGroup, 'door');
  root.add(doorGroup);

  // Back Window Wall (z = -hd): Real rectangular cutout for wide sunlit garden window!
  const winW = 2.24, winH = 1.56, sillY = 0.84, winTop = sillY + winH;
  const winCX = 0.14; // slightly right of center matching balanced composition with left mirror wall
  const wx0 = winCX - winW / 2, wx1 = winCX + winW / 2;
  const wallDepth = 0.24;

  // Build tiled back wall around the window cutout as 4 crisp UV-mapped panels (zero stretching!)
  const addTiledBackPanel = (x0, x1, y0, y1) => {
    const pw = x1 - x0, ph = y1 - y0;
    const g = setWorldUV(new THREE.PlaneGeometry(pw, ph), pw * 0.95, ph * 0.95);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) + (x0 + hw) * 0.95, uv.getY(i) + y0 * 0.95);
    }
    const m = new THREE.Mesh(g, mats.tile);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -hd);
    m.userData = { tab: 'walls' };
    m.receiveShadow = true;
    root.add(m);
  };
  addTiledBackPanel(-hw, wx0, 0, h);
  addTiledBackPanel(wx1, hw, 0, h);
  addTiledBackPanel(wx0, wx1, 0, sillY);
  addTiledBackPanel(wx0, wx1, winTop, h);

  // Solid masonry depth around the window cutout (blocks light everywhere except the window opening!)
  const backShape = new THREE.Shape();
  backShape.moveTo(-hw - 0.15, 0);
  backShape.lineTo(hw + 0.15, 0);
  backShape.lineTo(hw + 0.15, h + 0.15);
  backShape.lineTo(-hw - 0.15, h + 0.15);
  backShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(wx0, sillY);
  hole.lineTo(wx1, sillY);
  hole.lineTo(wx1, winTop);
  hole.lineTo(wx0, winTop);
  hole.closePath();
  backShape.holes.push(hole);

  const backMasonry = new THREE.Mesh(
    new THREE.ExtrudeGeometry(backShape, { depth: wallDepth, bevelEnabled: false }),
    mats.frame
  );
  backMasonry.position.set(0, 0, -hd - wallDepth - 0.002);
  backMasonry.castShadow = true;
  backMasonry.receiveShadow = true;
  backMasonry.userData = { thing: 'window' };
  root.add(backMasonry);

  // Window frame, double-casement mullions, brass handle, stone sill & clear glass
  const winGroup = new THREE.Group();
  winGroup.position.set(winCX, 0, -hd - wallDepth * 0.55);

  const fT = 0.065, fD = 0.085;
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(winW, fT, fD), mats.frame);
  fTop.position.set(0, winTop - fT / 2, 0);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(winW, fT, fD), mats.frame);
  fBot.position.set(0, sillY + fT / 2, 0);
  const fLeft = new THREE.Mesh(new THREE.BoxGeometry(fT, winH, fD), mats.frame);
  fLeft.position.set(-winW / 2 + fT / 2, sillY + winH / 2, 0);
  const fRight = new THREE.Mesh(new THREE.BoxGeometry(fT, winH, fD), mats.frame);
  fRight.position.set(winW / 2 - fT / 2, sillY + winH / 2, 0);
  const fMid = new THREE.Mesh(new THREE.BoxGeometry(0.072, winH - fT * 2, fD * 0.9), mats.frame);
  fMid.position.set(0, sillY + winH / 2, 0);

  // Inner casement stiles
  const innerT = 0.036;
  [-winW * 0.25, winW * 0.25].forEach((ox) => {
    const sashH = winH - fT * 2 - 0.02;
    const sashW = winW * 0.5 - fT - 0.035;
    const topS = new THREE.Mesh(new THREE.BoxGeometry(sashW, innerT, 0.05), mats.frame);
    topS.position.set(ox, winTop - fT - innerT / 2, -0.01);
    const botS = new THREE.Mesh(new THREE.BoxGeometry(sashW, innerT, 0.05), mats.frame);
    botS.position.set(ox, sillY + fT + innerT / 2, -0.01);
    winGroup.add(topS, botS);
  });

  // Brass window latch
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.085, 0.024), mats.metal);
  latch.position.set(0, sillY + winH * 0.44, 0.045);

  // Protruding stone window sill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.044, wallDepth + 0.11), mats.sill);
  sill.position.set(0, sillY - 0.02, wallDepth * 0.55 - 0.07);

  // Thin clear glass (visibleToShadowRays = false so sun shines cleanly!)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), mats.glass);
  glass.position.set(0, sillY + winH / 2, -0.02);
  glass.visibleToShadowRays = false;
  glass.castShadow = false;

  winGroup.add(fTop, fBot, fLeft, fRight, fMid, latch, sill);
  tag(winGroup, 'window');
  winGroup.add(glass);
  root.add(winGroup);

  // Window Portal AreaLight: floods the room with noise-free soft natural sky daylight!
  const windowPortal = new THREE.RectAreaLight('#dceaff', 2.4, winW - 0.12, winH - 0.12);
  windowPortal.position.set(winCX, sillY + winH / 2, -hd - 0.03);
  windowPortal.lookAt(winCX, sillY + winH / 2, 0);
  windowPortal.visibleToCameraRays = false;
  root.add(windowPortal);

  // Charming ceramic accents sitting on the stone window sill
  const mug = new THREE.Group();
  mug.position.set(winCX - 0.80, sillY + 0.002, -hd - 0.03);
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.095, 18), mats.mug);
  mugBody.position.y = 0.048;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 14, Math.PI), mats.mug);
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.04, 0.05, 0);
  mug.add(mugBody, mugHandle);
  tag(mug, 'decor');
  root.add(mug);

  const sillBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    mats.bowl
  );
  sillBowl.position.set(winCX - 0.48, sillY + 0.054, -hd - 0.03);
  tag(sillBowl, 'decor');
  root.add(sillBowl);

  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.048, 0.0),
    new THREE.Vector2(0.072, 0.06),
    new THREE.Vector2(0.068, 0.13),
    new THREE.Vector2(0.036, 0.19),
    new THREE.Vector2(0.044, 0.215),
    new THREE.Vector2(0.035, 0.215),
  ];
  const sillVase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 20), mats.vase);
  sillVase.position.set(winCX + 0.72, sillY + 0.002, -hd - 0.04);
  tag(sillVase, 'decor');
  root.add(sillVase);

  // ── 2. Chandelier & Flanking Mirror Wall Sconces ─────────────────────────
  const chandelier = createChandelier(h, mats.metal);
  root.add(chandelier.group);

  const sconceL = createWallSconce('sconceL', -hw, 1.84, 0.58, mats.metal);
  const sconceR = createWallSconce('sconceR', -hw, 1.84, -0.62, mats.metal);
  root.add(sconceL.group, sconceR.group);

  // Arched Brass Mirror on left wall (real specular reflection in Path Tracer!)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(-hw + 0.015, 1.24, -0.02);
  mirrorGroup.rotation.y = Math.PI / 2;
  const mw = 0.42, mh = 0.72;
  const mShape = new THREE.Shape();
  mShape.moveTo(-mw, 0);
  mShape.lineTo(mw, 0);
  mShape.lineTo(mw, mh);
  mShape.absarc(0, mh, mw, 0, Math.PI, false);
  const mGlass = new THREE.Mesh(new THREE.ShapeGeometry(mShape, 28), mats.mirror);
  mGlass.position.z = 0.016;
  const mBack = new THREE.Mesh(new THREE.ExtrudeGeometry(mShape, { depth: 0.022, bevelEnabled: false }), mats.metal);
  mBack.scale.set(1.045, 1.028, 1);
  mBack.position.set(0, -0.015, -0.008);
  mirrorGroup.add(mBack, mGlass);
  tag(mirrorGroup, 'chandelier');
  root.add(mirrorGroup);

  // ── 3. Floating Oak Credenza / Console Cabinet under the Mirror ──────────
  const cabinet = new THREE.Group();
  cabinet.position.set(-hw + 0.25, 0, -0.02);
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 1.32), mats.cabinet);
  cabBody.position.y = 0.62;
  // Subtle drawer groove & brass pulls
  const groove = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 1.28), mats.stool);
  groove.position.set(0.232, 0.62, 0);
  const midGroove = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.45, 0.006), mats.stool);
  midGroove.position.set(0.232, 0.62, 0);
  [-0.32, 0.32].forEach((pz) => {
    [0.74, 0.50].forEach((py) => {
      const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), mats.metal);
      pull.rotation.x = Math.PI / 2;
      pull.position.set(0.244, py, pz);
      cabinet.add(pull);
    });
  });
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.036, 1.36), mats.counter);
  cabTop.position.y = 0.878;
  cabTop.userData = { thing: 'counter' };

  // Amber glass diffuser bottle + white ceramic sculpture bowl on the console
  const bottle = new THREE.Group();
  bottle.position.set(0.03, 0.896, 0.46);
  const botBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.135, 16), mats.bottle);
  botBody.position.y = 0.068;
  const botNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 12), mats.metal);
  botNeck.position.y = 0.155;
  bottle.add(botBody, botNeck);
  tag(bottle, 'decor');

  const conBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 24, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    mats.bowl
  );
  conBowl.position.set(0.01, 1.028, -0.02);
  conBowl.scale.set(1.0, 0.72, 1.25);
  tag(conBowl, 'decor');

  cabinet.add(cabBody, groove, midGroove);
  tag(cabinet, 'cabinet');
  cabinet.add(cabTop, bottle, conBowl);
  cabTop.castShadow = cabTop.receiveShadow = true;
  root.add(cabinet);

  // ── 4. Movable Showroom Furnishings ──────────────────────────────────────
  const movables = [];
  const registerMovable = (key, group, radiusX, radiusZ, opts = {}) => {
    group.userData.movable = key;
    group.traverse((c) => { if (c.isMesh) c.userData.movable = key; });
    movables.push({
      key,
      group,
      rx: radiusX,
      rz: radiusZ,
      initPos: group.position.clone(),
      initRot: group.rotation.y,
      flat: !!opts.flat,
      air: !!opts.air,
    });
  };

  // A. Sculptural Curved Bouclé Salon Sofa (smooth upholstered crescent silhouette)
  const sofa = new THREE.Group();
  sofa.position.set(0.28, 0, -1.26);

  const sofaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.75, 0.34, 32), mats.sofa);
  sofaBase.scale.set(1.22, 1, 0.56);
  sofaBase.position.y = 0.21;
  const sofaSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 32), mats.sofa);
  sofaSeat.scale.set(1.20, 1, 0.54);
  sofaSeat.position.y = 0.42;

  // Smooth beveled crescent backrest hugging the rear of the sofa
  const arcShape = new THREE.Shape();
  const segs = 28;
  const rxOut = 0.94, rzOut = 0.44, rxIn = 0.74, rzIn = 0.29;
  const a0 = Math.PI * 0.10, a1 = Math.PI * 0.90;
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (i / segs) * (a1 - a0);
    const px = Math.cos(a) * rxOut, py = Math.sin(a) * rzOut;
    if (i === 0) arcShape.moveTo(px, py); else arcShape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + (i / segs) * (a1 - a0);
    arcShape.lineTo(Math.cos(a) * rxIn, Math.sin(a) * rzIn);
  }
  arcShape.closePath();

  const backMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(arcShape, { depth: 0.40, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.045, bevelSegments: 4 }),
    mats.sofa
  );
  backMesh.rotation.x = -Math.PI / 2;
  backMesh.position.set(0, 0.36, 0.02);

  // Brass plinth feet
  [-0.55, 0.55].forEach((fx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.06, 12), mats.metal);
    leg.position.set(fx, 0.03, 0);
    sofa.add(leg);
  });

  // Two cozy accent cushions
  const cush1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 12), mats.cushion);
  cush1.scale.set(1.12, 0.95, 0.46);
  cush1.position.set(-0.46, 0.57, -0.15);
  cush1.rotation.set(-0.22, 0.42, 0.08);
  const cush2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), mats.throwA);
  cush2.scale.set(1.08, 0.92, 0.44);
  cush2.position.set(0.46, 0.55, -0.14);
  cush2.rotation.set(-0.2, -0.45, -0.1);

  sofa.add(sofaBase, sofaSeat, backMesh, cush1, cush2);
  tag(sofa, 'sofa');
  root.add(sofa);
  registerMovable('sofa', sofa, 0.94, 0.48);

  // B. Round Marble & Fluted Oak Showcase Coffee Table (right under the chandelier!)
  const table = new THREE.Group();
  table.position.set(0.08, 0, -0.02);
  const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 36), mats.tableTop);
  tTop.position.y = 0.44;
  const tPed = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.40, 24), mats.tableBase);
  tPed.position.y = 0.22;
  const tRing = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.025, 24), mats.metal);
  tRing.position.y = 0.013;

  // Wooden tray + Glowing Pillar Candle on the coffee table!
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.24), mats.tray);
  tray.position.set(0.06, 0.471, -0.04);
  tray.rotation.y = 0.18;
  tray.userData = { thing: 'decor' };

  const candleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.11, 16), mats.candle);
  candleBody.position.set(0.14, 0.535, -0.06);
  candleBody.userData = { thing: 'decor', lamp: 'candle' };

  const flameMat = new THREE.MeshStandardMaterial({
    color: '#fff6d8',
    emissive: new THREE.Color('#ffaa4c'),
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.028, 8), flameMat);
  flame.position.set(0.14, 0.606, -0.06);
  flame.visibleToShadowRays = false;
  flame.userData = { thing: 'decor', lamp: 'candle' };

  const candleLight = new THREE.PointLight('#ffaa4c', 0.85, 4.0, 2);
  candleLight.position.set(0.14, 0.635, -0.06);

  const tCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.075, 16), mats.mug);
  tCup.position.set(-0.04, 0.52, -0.02);
  tCup.userData = { thing: 'decor' };

  table.add(tTop, tPed, tRing, tray, candleBody, flame, candleLight, tCup);
  tag(table, 'table');
  // Preserve specific decor/lamp tags on children
  tray.userData.thing = 'decor';
  candleBody.userData.thing = 'decor';
  candleBody.userData.lamp = 'candle';
  flame.userData.thing = 'decor';
  flame.userData.lamp = 'candle';
  tCup.userData.thing = 'decor';
  root.add(table);
  registerMovable('table', table, 0.58, 0.58);

  // C. Woven Area Rug
  const rug = new THREE.Group();
  rug.position.set(0.08, 0, -0.08);
  const rugMesh = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.012, 1.75), mats.rug);
  rugMesh.position.y = 0.006;
  rug.add(rugMesh);
  tag(rug, 'rug');
  root.add(rug);
  registerMovable('rug', rug, 1.05, 0.88, { flat: true });

  // D. Wooden Accent Stool with Stacked Folded Linen Throws (right foreground, echoing reference!)
  const stool = new THREE.Group();
  stool.position.set(1.56, 0, -0.22);
  const sTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.035, 22), mats.stool);
  sTop.position.y = 0.45;
  stool.add(sTop);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.45, 10), mats.stool);
    leg.position.set(Math.cos(a) * 0.125, 0.225, Math.sin(a) * 0.125);
    leg.rotation.z = -Math.cos(a) * 0.08;
    leg.rotation.x = Math.sin(a) * 0.08;
    stool.add(leg);
  }
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.24), mats.throwB);
  t1.position.set(0, 0.495, 0);
  t1.rotation.y = 0.08;
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.055, 0.23), mats.throwA);
  t2.position.set(0, 0.552, 0);
  t2.rotation.y = -0.05;
  stool.add(t1, t2);
  tag(stool, 'stool');
  root.add(stool);
  registerMovable('stool', stool, 0.22, 0.22);

  // E. Brass Towel/Throw Ladder Rack on the right wall (matching the warm visual balance of reference)
  const rack = new THREE.Group();
  rack.position.set(hw - 0.06, 1.24, -0.88);
  [-0.24, 0.24].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.05, 12), mats.metal);
    rail.position.z = rz;
    rack.add(rail);
  });
  [-0.42, -0.14, 0.14, 0.42].forEach((ry) => {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.48, 10), mats.metal);
    bar.rotation.x = Math.PI / 2;
    bar.position.y = ry;
    rack.add(bar);
  });
  const drape1 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.24), mats.throwB);
  drape1.position.set(-0.012, 0.26, -0.06);
  const drape2 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.38, 0.26), mats.throwA);
  drape2.position.set(-0.012, -0.30, 0.04);
  rack.add(drape1, drape2);
  tag(rack, 'stool');
  root.add(rack);

  // F. Lush Potted Plant in Left-Back Corner (terracotta pot + rich foliage)
  const plant = new THREE.Group();
  plant.position.set(-1.58, 0, -1.68);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.115, 0.28, 20), mats.pot);
  pot.position.y = 0.14;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.02, 16), mats.stool);
  soil.position.y = 0.27;
  plant.add(pot, soil);
  // Organic clustered leafy stems
  const leafGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const stemGeo = new THREE.CylinderGeometry(0.006, 0.009, 0.42, 6);
  const tufts = [
    [0, 0.62, 0, 1.15], [-0.14, 0.56, 0.09, 0.95], [0.15, 0.58, -0.07, 1.0],
    [-0.12, 0.48, -0.12, 0.9], [0.13, 0.49, 0.13, 0.92], [0.02, 0.78, 0.04, 0.95],
    [-0.20, 0.42, 0.02, 0.85], [0.20, 0.44, 0.03, 0.88], [0.0, 0.50, 0.18, 0.9],
    [-0.08, 0.72, -0.08, 0.88], [0.10, 0.70, 0.08, 0.86], [0.0, 0.42, -0.17, 0.85],
  ];
  tufts.forEach(([x, y, z, sc], idx) => {
    const st = new THREE.Mesh(stemGeo, mats.leaf);
    st.position.set(x * 0.45, y * 0.55 + 0.12, z * 0.45);
    st.rotation.set(z * 1.4, 0, -x * 1.4);
    const lf = new THREE.Mesh(leafGeo, mats.leaf);
    lf.position.set(x, y, z);
    lf.scale.set(1.3 * sc, 0.55 * sc, 0.9 * sc);
    lf.rotation.set(0.35, idx * 1.1, 0.28);
    plant.add(st, lf);
  });
  tag(plant, 'plant');
  root.add(plant);
  registerMovable('plant', plant, 0.26, 0.26);

  // G. Optional Floating Studio Fill Light (hidden by default, turns on when user enables 'ไฟลอย')
  const floatGroup = new THREE.Group();
  floatGroup.position.set(0.85, 1.55, 0.55);
  const floatBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#ffdfb8'),
    emissiveIntensity: 10.0,
    roughness: 0.1,
  });
  const floatOrb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), floatBulbMat);
  floatOrb.visibleToShadowRays = false;
  floatOrb.userData = { lamp: 'float' };
  const floatLight = new THREE.PointLight('#ffdfb8', 0, 12, 2);
  floatGroup.add(floatOrb, floatLight);
  floatGroup.visible = false;
  root.add(floatGroup);
  registerMovable('float', floatGroup, 0.12, 0.12, { air: true });

  // ── 5. Sunlit European Countryside Garden Outside the Window ─────────────
  const garden = new THREE.Group();
  const grassMat = new THREE.MeshStandardMaterial({ color: '#6b8749', roughness: 0.94 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#4f6e39', roughness: 0.88 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: '#395531', roughness: 0.90 });
  const oakMat = new THREE.MeshStandardMaterial({ color: '#58783e', roughness: 0.88 });
  const hillMat = new THREE.MeshStandardMaterial({ color: '#78916b', roughness: 0.96 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#5b4634', roughness: 0.92 });

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(50, 36), grassMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.05, -20);
  lawn.receiveShadow = true;
  garden.add(lawn);

  // Sculpted double-tier garden hedges just outside the window
  const hedge1 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.35, 1.1), hedgeMat);
  hedge1.position.set(-2.2, 0.65, -7.2);
  hedge1.castShadow = true;
  hedge1.receiveShadow = true;
  const hedge2 = new THREE.Mesh(new THREE.BoxGeometry(22, 1.55, 1.3), hedgeMat);
  hedge2.position.set(1.5, 0.75, -13.5);
  hedge2.castShadow = true;
  hedge2.receiveShadow = true;
  garden.add(hedge1, hedge2);

  // Tall Mediterranean cypress trees on the right-center view
  const cypSpots = [
    [1.35, -10.2, 4.9, 0.48],
    [2.35, -11.0, 5.7, 0.52],
    [3.55, -12.0, 4.4, 0.45],
    [-4.8, -14.2, 5.1, 0.55],
  ];
  cypSpots.forEach(([x, z, th, rad]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.1, 8), barkMat);
    trunk.position.set(x, 0.55, z);
    const body = new THREE.Mesh(new THREE.ConeGeometry(rad, th, 10), cypressMat);
    body.position.set(x, 0.95 + th / 2, z);
    body.castShadow = true;
    garden.add(trunk, body);
  });

  // Broad sunlit leafy tree framing the far-left edge of the window
  const oak = new THREE.Group();
  oak.position.set(-3.75, 0, -10.4);
  const oTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 10), barkMat);
  oTrunk.position.y = 1.1;
  oak.add(oTrunk);
  [[0, 3.0, 0, 1.45], [-0.85, 2.5, 0.3, 1.05], [0.8, 2.6, -0.2, 1.1], [0.2, 3.7, 0.2, 1.15]].forEach(([x, y, z, r]) => {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), oakMat);
    crown.position.set(x, y, z);
    crown.castShadow = true;
    oak.add(crown);
  });
  garden.add(oak);

  // Soft distant rolling hills on the horizon
  const hill1 = new THREE.Mesh(new THREE.SphereGeometry(18, 20, 12), hillMat);
  hill1.scale.set(2.2, 0.32, 0.8);
  hill1.position.set(-6, -1.5, -34);
  const hill2 = new THREE.Mesh(new THREE.SphereGeometry(20, 20, 12), hillMat);
  hill2.scale.set(2.0, 0.38, 0.8);
  hill2.position.set(12, -1.2, -37);
  garden.add(hill1, hill2);
  root.add(garden);

  // ── Lamp Controllers Map ─────────────────────────────────────────────────
  const lamps = {
    chandelier: (on, hex, br) => chandelier.setLamp(on, hex, br),
    sconceL: (on, hex, br) => sconceL.setLamp(on, hex, br),
    sconceR: (on, hex, br) => sconceR.setLamp(on, hex, br),
    candle: (on, hex, br) => {
      const c = new THREE.Color(hex);
      candleLight.color.copy(c);
      candleLight.intensity = on ? 0.85 * br : 0;
      flame.visible = on;
      flameMat.emissive.copy(c);
      flameMat.emissiveIntensity = on ? 3.2 * Math.sqrt(br) : 0;
    },
    float: (on, hex, br) => {
      const c = new THREE.Color(hex);
      floatGroup.visible = on;
      floatLight.color.copy(c);
      floatLight.intensity = on ? 9.5 * br : 0;
      floatBulbMat.emissive.copy(c);
      floatBulbMat.emissiveIntensity = on ? 2.5 * Math.sqrt(br) : 0;
    },
  };

  const flatTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  flatTex.colorSpace = THREE.SRGBColorSpace;
  flatTex.needsUpdate = true;

  // ── Material Application Helpers ─────────────────────────────────────────
  function applyMaterials(mState, tileState, floorStyle) {
    tileTex.update({
      color: mState.tile,
      groutColor: mState.grout,
      shape: tileState.shape,
      handmade: tileState.handmade,
      grout: tileState.grout,
      finish: tileState.finish,
    });
    floorTex.update(mState.floor, floorStyle);
    counterMarble.update(mState.counter, mState.counterVein);
    tableMarble.update(mState.tableTop, 0.28);

    mats.plaster.color.set(mState.plaster);
    mats.ceiling.color.set(mState.ceiling);

    mats.cabinet.color.set(mState.cabinet);
    mats.cabinet.map = mState.cabinetPainted ? flatTex : woodGrain;
    mats.cabinet.roughness = mState.cabinetPainted ? 0.36 : 0.52;
    mats.cabinet.needsUpdate = true;

    mats.metal.color.set(mState.metal);
    mats.metal.roughness = mState.metalRough ?? 0.18;
    mats.metal.metalness = mState.metalness ?? 0.94;

    mats.sofa.color.set(mState.sofa);
    mats.cushion.color.set(mState.cushion);
    mats.tableBase.color.set(mState.tableBase);
    mats.rug.color.set(mState.rug);
    mats.stool.color.set(mState.stool);
    mats.throwA.color.set(mState.throwA);
    mats.throwB.color.set(mState.throwB);
    mats.frame.color.set(mState.frame);
    mats.sill.color.set(mState.sill);
    mats.door.color.set(mState.door);
    mats.pot.color.set(mState.pot);
    mats.leaf.color.set(mState.leaf);
    mats.tray.color.set(mState.tray);
    mats.candle.color.set(mState.candle);
    mats.bottle.color.set(mState.bottle);
    mats.vase.color.set(mState.vase);
    mats.mug.color.set(mState.mug);
    mats.bowl.color.set(mState.bowl);
  }

  return {
    root,
    mats,
    lamps,
    windowPortal,
    movables,
    floorMesh,
    applyMaterials,
  };
}
