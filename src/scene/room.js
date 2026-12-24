import * as THREE from 'three/webgpu';
import { TileTextureSet, FloorTextureSet, createPlasterBump } from './textures.js';
import { createChandelier } from './chandelier.js';
import { DEFAULT_MATERIALS, METALS } from './palette.js';

export const ROOM = { w: 4.2, h: 3.25, d: 4.4 };

// Builds the clean, empty sunlit room with ONLY the crystal chandelier & outdoor garden
export function createSceneContent() {
  const root = new THREE.Group();
  const { w, h, d } = ROOM;
  const hw = w / 2, hd = d / 2;

  const tileTex = new TileTextureSet();
  const floorTex = new FloorTextureSet();
  const plasterBump = createPlasterBump();

  tileTex.update({
    color: DEFAULT_MATERIALS.tile,
    groutColor: DEFAULT_MATERIALS.grout,
    shape: 'metro',
    handmade: 0.55,
    grout: 0.003,
    finish: 'gloss',
  });
  floorTex.update(DEFAULT_MATERIALS.floor, 'terrazzo');

  const mats = {
    tile: new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: tileTex.map,
      bumpMap: tileTex.bumpMap,
      bumpScale: 0.009,
      roughnessMap: tileTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.01,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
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
    frame: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.frame, roughness: 0.42 }),
    sill: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.sill, roughness: 0.30 }),
    door: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.door, roughness: 0.55 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#f2f7ff',
      roughness: 0.04,
      metalness: 0.05,
      transparent: true,
      opacity: 0.08,
      reflectivity: 0.75,
    }),
  };

  function setWorldUV(geo, scaleU, scaleV) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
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
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.12, d + 0.3), mats.floor);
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

  // Left Wall (x = -hw): Full-height handmade ceramic tiles
  const leftWallFace = new THREE.Mesh(setWorldUV(new THREE.PlaneGeometry(d, h), d * 0.95, h * 0.95), mats.tile);
  leftWallFace.position.set(-hw, h / 2, 0);
  leftWallFace.rotation.y = Math.PI / 2;
  leftWallFace.receiveShadow = true;
  leftWallFace.userData = { tab: 'walls' };
  const leftWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.2, d + 0.3), mats.plaster);
  leftWallBack.position.set(-hw - 0.10, h / 2, 0);
  leftWallBack.castShadow = true;
  root.add(leftWallFace, leftWallBack);

  // Right Wall (x = +hw): Lower tiles up to 1.25m + Brass trim strip + Upper warm plaster
  const splitY = 1.25;
  const rightLower = new THREE.Mesh(setWorldUV(new THREE.PlaneGeometry(d, splitY), d * 0.95, splitY * 0.95), mats.tile);
  rightLower.position.set(hw, splitY / 2, 0);
  rightLower.rotation.y = -Math.PI / 2;
  rightLower.receiveShadow = true;
  rightLower.userData = { tab: 'walls' };

  const rightUpper = new THREE.Mesh(new THREE.PlaneGeometry(d, h - splitY), mats.plaster);
  rightUpper.position.set(hw, splitY + (h - splitY) / 2, 0);
  rightUpper.rotation.y = -Math.PI / 2;
  rightUpper.receiveShadow = true;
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

  // Back Window Wall (z = -hd): Wide double-casement sunlit garden window
  const winW = 2.24, winH = 1.56, sillY = 0.84, winTop = sillY + winH;
  const winCX = 0.0; // centered cleanly in the empty room
  const wx0 = winCX - winW / 2, wx1 = winCX + winW / 2;
  const wallDepth = 0.24;

  const addTiledBackPanel = (x0, x1, y0, y1) => {
    const pw = x1 - x0, ph = y1 - y0;
    const g = setWorldUV(new THREE.PlaneGeometry(pw, ph), pw * 0.95, ph * 0.95);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + (x0 + hw) * 0.95, uv.getY(i) + y0 * 0.95);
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

  const innerT = 0.036;
  [-winW * 0.25, winW * 0.25].forEach((ox) => {
    const sashW = winW * 0.5 - fT - 0.035;
    const topS = new THREE.Mesh(new THREE.BoxGeometry(sashW, innerT, 0.05), mats.frame);
    topS.position.set(ox, winTop - fT - innerT / 2, -0.01);
    const botS = new THREE.Mesh(new THREE.BoxGeometry(sashW, innerT, 0.05), mats.frame);
    botS.position.set(ox, sillY + fT + innerT / 2, -0.01);
    winGroup.add(topS, botS);
  });

  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.085, 0.024), mats.metal);
  latch.position.set(0, sillY + winH * 0.44, 0.045);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.044, wallDepth + 0.11), mats.sill);
  sill.position.set(0, sillY - 0.02, wallDepth * 0.55 - 0.07);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), mats.glass);
  glass.position.set(0, sillY + winH / 2, -0.02);
  glass.castShadow = false;

  winGroup.add(fTop, fBot, fLeft, fRight, fMid, latch, sill);
  tag(winGroup, 'window');
  winGroup.add(glass);
  root.add(winGroup);

  // Window Portal AreaLight: floods the room with soft real-time sky daylight
  const windowPortal = new THREE.RectAreaLight('#dceaff', 2.0, winW - 0.12, winH - 0.12);
  windowPortal.position.set(winCX, sillY + winH / 2, -hd - 0.03);
  windowPortal.lookAt(winCX, sillY + winH / 2, 0);
  root.add(windowPortal);

  // ── 2. Sole Hero Fixture: Grand 2-Tier Crystal Chandelier + Ceiling Medallion ─
  const chandelier = createChandelier(h, mats.metal);
  chandelier.group.position.set(0, h, 0);

  // Attach the ceiling medallion directly to the chandelier so it moves cleanly with it!
  [[0.46, 0.012], [0.36, 0.024], [0.22, 0.034]].forEach(([r, th]) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, th, 36), mats.ceiling);
    disc.position.y = -th / 2;
    disc.receiveShadow = true;
    disc.userData = { thing: 'chandelier', lamp: 'chandelier' };
    chandelier.group.add(disc);
  });
  root.add(chandelier.group);

  // Register chandelier as movable along the ceiling in "ย้ายของ" mode
  const movables = [];
  chandelier.group.userData.movable = 'chandelier';
  chandelier.group.traverse((c) => { if (c.isMesh) c.userData.movable = 'chandelier'; });
  movables.push({
    key: 'chandelier',
    group: chandelier.group,
    rx: 0.55,
    rz: 0.55,
    initPos: chandelier.group.position.clone(),
    initRot: 0,
    ceiling: true,
    fixedY: h,
  });

  // ── 3. Sunlit Countryside Garden Outside the Window ──────────────────────
  const garden = new THREE.Group();
  const gRand = (() => { let s = 8842; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

  const lawnC = document.createElement('canvas');
  lawnC.width = lawnC.height = 512;
  const lCtx = lawnC.getContext('2d');
  lCtx.fillStyle = '#738f4a';
  lCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = gRand() * 512, y = gRand() * 512, r = 1 + gRand() * 4.5;
    lCtx.fillStyle = gRand() > 0.42 ? 'rgba(154,182,92,0.24)' : 'rgba(58,84,38,0.24)';
    lCtx.beginPath(); lCtx.arc(x, y, r, 0, Math.PI * 2); lCtx.fill();
  }
  const lawnTex = new THREE.CanvasTexture(lawnC);
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.wrapS = lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.repeat.set(14, 12);

  const hedgeC = document.createElement('canvas');
  const hedgeBC = document.createElement('canvas');
  hedgeC.width = hedgeC.height = hedgeBC.width = hedgeBC.height = 256;
  const hCtx = hedgeC.getContext('2d'), hbCtx = hedgeBC.getContext('2d');
  hCtx.fillStyle = '#385226'; hCtx.fillRect(0, 0, 256, 256);
  hbCtx.fillStyle = '#303030'; hbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const x = gRand() * 256, y = gRand() * 256;
    const rx = 2.5 + gRand() * 3.8, ry = 1.6 + gRand() * 2.4, rot = gRand() * Math.PI;
    const sun = gRand();
    hCtx.save(); hCtx.translate(x, y); hCtx.rotate(rot);
    hCtx.fillStyle = `rgb(${Math.round(58 + sun * 76)},${Math.round(86 + sun * 82)},${Math.round(34 + sun * 36)})`;
    hCtx.beginPath(); hCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); hCtx.fill();
    hCtx.restore();
    const bv = Math.round(90 + sun * 155);
    hbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    hbCtx.fillRect(x - 2, y - 2, 4, 4);
  }
  const hedgeTex = new THREE.CanvasTexture(hedgeC);
  hedgeTex.colorSpace = THREE.SRGBColorSpace;
  hedgeTex.wrapS = hedgeTex.wrapT = THREE.RepeatWrapping;
  hedgeTex.repeat.set(7, 1.4);
  const hedgeBump = new THREE.CanvasTexture(hedgeBC);
  hedgeBump.wrapS = hedgeBump.wrapT = THREE.RepeatWrapping;
  hedgeBump.repeat.set(7, 1.4);

  function makeFoliageCard(seed, aspectY, palette) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    let s = seed >>> 0;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

    const clusters = aspectY > 1.3 ? 34 : 26;
    for (let cl = 0; cl < clusters; cl++) {
      let cx, cy, radX, radY;
      if (aspectY > 1.3) {
        const u = cl / (clusters - 1);
        cy = 480 - u * 440;
        const env = Math.sin(Math.pow(u, 0.72) * Math.PI) * 95 + (1 - u) * 28;
        cx = 256 + (rnd() - 0.5) * env * 1.1;
        radX = 28 + env * 0.48;
        radY = 34 + rnd() * 22;
      } else {
        const ang = rnd() * Math.PI * 2;
        const dist = Math.pow(rnd(), 0.65) * 155;
        cx = 256 + Math.cos(ang) * dist * 1.08;
        cy = 256 + Math.sin(ang) * dist * 0.88;
        radX = 48 + rnd() * 44;
        radY = 40 + rnd() * 38;
      }
      const leaves = aspectY > 1.3 ? 75 : 95;
      for (let i = 0; i < leaves; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd());
        const lx = cx + Math.cos(a) * radX * r;
        const ly = cy + Math.sin(a) * radY * r;
        const col = palette[Math.floor(rnd() * palette.length)];
        const lit = 0.78 + (1 - ly / 512) * 0.34 + (rnd() - 0.5) * 0.16;
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(rnd() * Math.PI);
        ctx.fillStyle = `rgb(${Math.min(255, col[0] * lit) | 0},${Math.min(255, col[1] * lit) | 0},${Math.min(255, col[2] * lit) | 0})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5 + rnd() * 6.5, 3.0 + rnd() * 3.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  const oakTex = makeFoliageCard(4101, 1.0, [[58, 92, 38], [88, 126, 52], [122, 152, 66], [40, 66, 28]]);
  const cypTex = makeFoliageCard(7209, 2.2, [[42, 66, 36], [56, 84, 44], [74, 102, 54], [30, 50, 28]]);

  const grassMat = new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.95 });
  const hedgeMat = new THREE.MeshStandardMaterial({ map: hedgeTex, bumpMap: hedgeBump, bumpScale: 0.045, roughness: 0.92 });
  const oakCardMat = new THREE.MeshStandardMaterial({ map: oakTex, alphaTest: 0.45, roughness: 0.88, side: THREE.DoubleSide });
  const cypCardMat = new THREE.MeshStandardMaterial({ map: cypTex, alphaTest: 0.45, roughness: 0.90, side: THREE.DoubleSide });
  const hillNearMat = new THREE.MeshStandardMaterial({ color: '#7e9969', roughness: 0.96 });
  const hillFarMat = new THREE.MeshStandardMaterial({ color: '#9eb2a8', roughness: 0.98 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#584433', roughness: 0.92 });

  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(76, 56), grassMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.05, -26);
  lawn.receiveShadow = true;
  garden.add(lawn);

  const makeHedge = (len, height, depth, x, z) => {
    const shape = new THREE.Shape();
    const hwH = depth / 2, r = 0.14;
    shape.moveTo(-hwH, 0); shape.lineTo(hwH, 0); shape.lineTo(hwH, height - r);
    shape.quadraticCurveTo(hwH, height, hwH - r, height);
    shape.lineTo(-hwH + r, height);
    shape.quadraticCurveTo(-hwH, height, -hwH, height - r);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 6 });
    geo.rotateY(Math.PI / 2);
    geo.translate(x - len / 2, 0, z);
    const mesh = new THREE.Mesh(geo, hedgeMat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    garden.add(mesh);
  };
  makeHedge(10.5, 1.05, 0.85, -3.4, -7.8);
  makeHedge(24.0, 1.18, 0.95, 1.5, -15.5);

  [[1.05, -11.4, 4.9, 1.55], [2.15, -12.6, 5.9, 1.75], [3.35, -13.8, 4.4, 1.45], [-6.6, -16.2, 5.2, 1.65]].forEach(([cx, cz, th, tw]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.6, 8), barkMat);
    trunk.position.set(cx, 0.75, cz);
    trunk.castShadow = true;
    garden.add(trunk);
    [0, Math.PI / 3, (Math.PI * 2) / 3].forEach((rot) => {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), cypCardMat);
      card.position.set(cx, 0.75 + th / 2, cz);
      card.rotation.y = rot;
      card.castShadow = true;
      garden.add(card);
    });
  });

  const oakG = new THREE.Group();
  oakG.position.set(-2.95, 0, -10.2);
  const oTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.3, 10), barkMat);
  oTrunk.position.y = 1.15; oTrunk.rotation.z = -0.05; oTrunk.castShadow = true;
  oakG.add(oTrunk);
  [[0.25, 3.05, 0.0, 3.9, 3.2, 0.0], [0.30, 3.05, 0.05, 3.8, 3.1, Math.PI * 0.36], [0.20, 3.10, -0.05, 3.7, 3.0, -Math.PI * 0.34], [0.85, 2.75, 0.45, 2.4, 2.1, 0.22]].forEach(([x, y, z, cw, ch, rot]) => {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), oakCardMat);
    card.position.set(x, y, z); card.rotation.y = rot; card.castShadow = true;
    oakG.add(card);
  });
  garden.add(oakG);

  const hill1 = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 14), hillNearMat);
  hill1.scale.set(2.3, 0.22, 0.7); hill1.position.set(-7, -0.5, -34);
  const hill2 = new THREE.Mesh(new THREE.SphereGeometry(24, 24, 14), hillNearMat);
  hill2.scale.set(2.0, 0.26, 0.7); hill2.position.set(12, -0.3, -38);
  const hillFar = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 14), hillFarMat);
  hillFar.scale.set(2.6, 0.30, 0.65); hillFar.position.set(2, 0.5, -50);
  garden.add(hill1, hill2, hillFar);
  root.add(garden);

  // ── 4. Single Chandelier Lamp Controller & Material Updater ──────────────
  const lamps = {
    chandelier: (on, hex, br) => chandelier.setLamp(on, hex, br),
  };

  let lastTileKey = '', lastFloorKey = '';
  function applyMaterials(mState, tileState, floorStyle) {
    const tileKey = `${mState.tile}|${mState.grout}|${tileState.shape}|${tileState.handmade}|${tileState.grout}|${tileState.finish}`;
    if (tileKey !== lastTileKey) {
      lastTileKey = tileKey;
      tileTex.update({
        color: mState.tile,
        groutColor: mState.grout,
        shape: tileState.shape,
        handmade: tileState.handmade,
        grout: tileState.grout,
        finish: tileState.finish,
      });
    }
    mats.tile.clearcoat = tileState.finish === 'gloss' ? 0.85 : tileState.finish === 'satin' ? 0.35 : 0.0;
    mats.tile.clearcoatRoughness = tileState.finish === 'gloss' ? 0.08 : 0.26;
    mats.tile.bumpScale = 0.004 + tileState.handmade * 0.008;

    const floorKey = `${mState.floor}|${floorStyle}`;
    if (floorKey !== lastFloorKey) {
      lastFloorKey = floorKey;
      floorTex.update(mState.floor, floorStyle);
    }

    mats.plaster.color.set(mState.plaster);
    mats.ceiling.color.set(mState.ceiling);
    mats.metal.color.set(mState.metal);
    mats.metal.roughness = mState.metalRough ?? 0.18;
    mats.metal.metalness = mState.metalness ?? 0.94;
    mats.frame.color.set(mState.frame);
    mats.sill.color.set(mState.sill);
    mats.door.color.set(mState.door);
  }

  return { root, mats, lamps, windowPortal, movables, floorMesh, applyMaterials };
}
