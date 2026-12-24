import * as THREE from 'three/webgpu';
import {
  TileTextureSet,
  FloorTextureSet,
  MarbleTexture,
  createPlasterBump,
  createCalacattaFloorTextures,
  createWovenBump,
} from './textures.js';
import { DEFAULT_MATERIALS, METALS } from './palette.js';
import { createOutdoorGarden } from './garden.js';
import { createLivingFurniture, createStaircaseFurniture } from './furniture.js';

export const ROOM_SPECS = {
  staircase: {
    id: 'staircase',
    w: 7.6,
    h: 6.2,
    d: 7.4,
    mountCeiling: [0, 6.35, -0.35],
    mountWall: [0, 2.25, -3.55],
    mountFloor: [-1.15, 0, 0.95],
    defaultCategory: 'sling',
    views: {
      room:       { pos: [0.0, 1.72, 3.48],   yaw: 0.0,   pitch: 0.21 },
      chandelier: { pos: [1.55, 3.65, 1.65],  yaw: 0.68,  pitch: 0.14 },
      balcony:    { pos: [-1.85, 4.45, -1.65], yaw: -2.42, pitch: -0.16 },
      window:     { pos: [0.55, 1.78, 1.18],  yaw: 1.06,  pitch: 0.04 },
    },
  },
  living: {
    id: 'living',
    w: 8.2,
    h: 4.9,
    d: 8.0,
    mountCeiling: [0, 5.16, -0.25],
    mountWall: [0, 2.35, -3.82],
    mountFloor: [-2.38, 0, 0.45],
    defaultCategory: 'modern_luxury',
    views: {
      room:       { pos: [0.0, 1.66, 3.82],   yaw: 0.0,   pitch: 0.08 },
      chandelier: { pos: [1.65, 2.65, 1.65],  yaw: 0.72,  pitch: 0.14 },
      balcony:    { pos: [-2.65, 1.72, 2.45], yaw: -0.66, pitch: 0.06 },
      window:     { pos: [-0.75, 1.62, 1.25], yaw: -1.32, pitch: 0.03 },
    },
  },
};

// Procedural marble floor with luxury geometric emerald & gold inlay for Room 2 (photo #2)
function createLuxuryInlayFloorTexture(baseHex = '#ede9e0', accentHex = '#234a37') {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle architectural stone tile seams on outer perimeter
  ctx.strokeStyle = 'rgba(130, 122, 110, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = (i / 8) * S;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
  }

  // Delicate warm marble veining
  let s = 4412;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 48; i++) {
    let x = rnd() * S, y = 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = `rgba(128,118,104,${0.08 + rnd() * 0.12})`;
    ctx.lineWidth = 1 + rnd() * 3.5;
    for (let k = 0; k < 16; k++) { x += (rnd() - 0.45) * 65; y += S / 15; ctx.lineTo(x, y); }
    ctx.stroke();
  }

  // Deep emerald & brushed-gold geometric rug inlay border in center (signature photo #2 look)
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(128, 128, S - 256, S - 256);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#b49456';
  ctx.strokeRect(156, 156, S - 312, S - 312);

  // Crisp emerald quatrefoil / botanical geometric petals inside inlay carpet
  const step = 112;
  ctx.strokeStyle = 'rgba(35, 74, 55, 0.65)';
  ctx.fillStyle = 'rgba(35, 74, 55, 0.32)';
  ctx.lineWidth = 3;
  for (let gx = 184; gx < S - 184; gx += step) {
    for (let gy = 184; gy < S - 184; gy += step) {
      const cx = gx + step / 2, cy = gy + step / 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, step * 0.43, step * 0.17, Math.PI / 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, step * 0.43, step * 0.17, -Math.PI / 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fillStyle = '#b49456'; ctx.fill();
      ctx.fillStyle = 'rgba(35, 74, 55, 0.32)';
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Procedural warm classical gallery oil painting texture (for upper mezzanine in photo #1)
function createGalleryArtTexture(variant = 0) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (variant === 0) {
    grad.addColorStop(0, '#5a3d28');
    grad.addColorStop(0.55, '#8c5c34');
    grad.addColorStop(1, '#312015');
  } else {
    grad.addColorStop(0, '#4d5d6b');
    grad.addColorStop(0.5, '#b88552');
    grad.addColorStop(1, '#3b2919');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft impressionistic brushwork highlights
  const blobs = variant === 0
    ? [['#d89a56', 128, 122, 62], ['#b64e36', 105, 132, 34], ['#e8c682', 148, 112, 28], ['#4d6c44', 128, 168, 46]]
    : [['#f2c57e', 140, 108, 52], ['#6e4d30', 95, 175, 72], ['#4a3520', 180, 185, 68], ['#d89b55', 128, 130, 32]];
  blobs.forEach(([col, x, y, r]) => {
    const rg = ctx.createRadialGradient(x, y, 4, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addMoldingBox(parent, cx, cy, z, rw, rh, t, mat, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(cx, cy, z);
  g.rotation.y = rotY;
  const d = 0.032;
  const top = new THREE.Mesh(new THREE.BoxGeometry(rw, t, d), mat); top.position.set(0, rh / 2, d / 2);
  const bot = top.clone(); bot.position.y = -rh / 2;
  const lf = new THREE.Mesh(new THREE.BoxGeometry(t, rh, d), mat); lf.position.set(-rw / 2, 0, d / 2);
  const rt = lf.clone(); rt.position.x = rw / 2;
  g.add(top, bot, lf, rt);
  parent.add(g);
}

// Builds BOTH luxury mansion rooms and manages instant zero-reload switching between them
export function createRoomsManager() {
  const root = new THREE.Group();

  const tileTex = new TileTextureSet();
  const floorTex = new FloorTextureSet();
  const marbleTex = new MarbleTexture();
  const plasterBump = createPlasterBump();
  const wovenBump = createWovenBump();
  const calacatta = createCalacattaFloorTextures('#f1ede5');
  const inlayTex = createLuxuryInlayFloorTexture('#ede9e0', '#1e4231');
  const artTex1 = createGalleryArtTexture(0);
  const artTex2 = createGalleryArtTexture(1);

  tileTex.update({ color: '#ece7dc', groutColor: '#cdc6b8', shape: 'metro', handmade: 0.45, grout: 0.0025, finish: 'satin' });
  floorTex.update('#d9d2c5', 'terrazzo');
  marbleTex.update('#eeeae2', 0.48);

  // Shared customizable photorealistic architectural materials across both luxury rooms
  const mats = {
    wall: new THREE.MeshStandardMaterial({
      color: '#e5ddd0',
      roughness: 0.86,
      bumpMap: plasterBump,
      bumpScale: 0.005,
    }),
    nicheBack: new THREE.MeshStandardMaterial({
      color: '#d8cfc0',
      roughness: 0.88,
    }),
    trim: new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.30 }),
    ceiling: new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.90 }),
    floor: new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: calacatta.map,
      roughnessMap: calacatta.roughnessMap,
      roughness: 0.85,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
    }),
    inlayFloor: new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: inlayTex,
      roughnessMap: calacatta.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
      clearcoat: 0.42,
      clearcoatRoughness: 0.16,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: METALS.brass.color,
      metalness: METALS.brass.metalness,
      roughness: METALS.brass.roughness,
    }),
    iron: new THREE.MeshStandardMaterial({ color: '#1b1a1d', metalness: 0.72, roughness: 0.30 }),
    wood: new THREE.MeshStandardMaterial({ color: '#452819', roughness: 0.34 }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: '#d5c7b7',
      roughness: 0.88,
      sheen: 0.45,
      sheenRoughness: 0.70,
      bumpMap: wovenBump,
      bumpScale: 0.007,
      side: THREE.DoubleSide,
    }),
    sheerVoile: new THREE.MeshPhysicalMaterial({
      color: '#fcfaf5',
      roughness: 0.90,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    }),
    windowGlass: new THREE.MeshBasicMaterial({
      color: '#f2f8ff',
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
    }),
    sillCup: new THREE.MeshPhysicalMaterial({ color: '#9cc4bd', roughness: 0.18, clearcoat: 0.7 }),
    sillVase: new THREE.MeshStandardMaterial({ color: '#dfb893', roughness: 0.48 }),
    coveLed: new THREE.MeshStandardMaterial({
      color: '#fff6de',
      emissive: new THREE.Color('#ffbe5e'),
      emissiveIntensity: 3.6,
      roughness: 0.2,
    }),
    coveWarmWash: new THREE.MeshStandardMaterial({
      color: '#f5e4c2',
      emissive: new THREE.Color('#ffba52'),
      emissiveIntensity: 0.55,
      roughness: 0.85,
    }),
    frame: new THREE.MeshStandardMaterial({ color: '#f8f6f1', roughness: 0.26 }),
    door: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.door, roughness: 0.45 }),
    doorGlass: new THREE.MeshPhysicalMaterial({ color: '#343b42', roughness: 0.12, metalness: 0.35, clearcoat: 0.8 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#61432a', metalness: 0.70, roughness: 0.28 }),
    darkFluted: new THREE.MeshStandardMaterial({ color: '#222427', roughness: 0.42, metalness: 0.18 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#2e1d14', roughness: 0.32 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#efe9de', roughness: 0.26, clearcoat: 0.4 }),
    art1: new THREE.MeshStandardMaterial({ map: artTex1, roughness: 0.62 }),
    art2: new THREE.MeshStandardMaterial({ map: artTex2, roughness: 0.62 }),
  };

  const coveLights = [];
  const windowPortals = [];

  // ══════════════════════════════════════════════════════════════════════════
  // ROOM 1: GRAND DOUBLE-HEIGHT STAIRCASE FOYER (Photo #1)
  // ══════════════════════════════════════════════════════════════════════════
  const stairRoom = new THREE.Group();
  {
    const { w, h, d } = ROOM_SPECS.staircase;
    const hw = w / 2, hd = d / 2;

    // Polished veined marble floor
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, d + 0.4), mats.floor);
    fl.position.set(0, -0.08, 0); fl.receiveShadow = true; fl.userData = { surface: 'floor', tab: 'room' };
    stairRoom.add(fl);

    // Outer walls + warm crown molding & baseboards
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    backWall.position.set(0, h / 2, -hd - 0.12); backWall.receiveShadow = true;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    frontWall.position.set(0, h / 2, hd + 0.12); frontWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, h, d + 0.4), mats.wall);
    rightWall.position.set(hw + 0.12, h / 2, 0); rightWall.receiveShadow = true;
    stairRoom.add(backWall, frontWall, rightWall);

    // Left wall with tall sunlit classical arched window opening
    const lwShape = new THREE.Shape();
    lwShape.moveTo(-hd - 0.2, 0); lwShape.lineTo(hd + 0.2, 0);
    lwShape.lineTo(hd + 0.2, h); lwShape.lineTo(-hd - 0.2, h); lwShape.closePath();
    const lwHole = new THREE.Path();
    lwHole.moveTo(-0.5, 0.85); lwHole.lineTo(2.1, 0.85);
    lwHole.lineTo(2.1, 4.45); lwHole.absarc(0.8, 4.45, 1.3, 0, Math.PI, false); lwHole.closePath();
    lwShape.holes.push(lwHole);
    const leftWall = new THREE.Mesh(new THREE.ExtrudeGeometry(lwShape, { depth: 0.28, bevelEnabled: false, curveSegments: 24 }), mats.wall);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-hw - 0.28, 0, 0);
    leftWall.castShadow = true; leftWall.receiveShadow = true;
    stairRoom.add(leftWall);

    // Real architectural white-timber casement mullions, marble sill & brass latch on Room 1 left arched window!
    const lFrame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.85, 0.085), mats.frame);
    lFrame.position.set(-hw - 0.14, 3.25, -0.8); lFrame.castShadow = true;
    const lMid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 2.6), mats.frame);
    lMid.position.set(-hw - 0.14, 2.75, -0.8); lMid.castShadow = true;
    const lTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 2.6), mats.frame);
    lTop.position.set(-hw - 0.14, 4.45, -0.8); lTop.castShadow = true;
    const lSill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 2.84), mats.frame);
    lSill.position.set(-hw - 0.10, 0.85, -0.8); lSill.castShadow = true; lSill.receiveShadow = true;
    const lLatch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.024), mats.metal);
    lLatch.position.set(-hw - 0.08, 2.62, -0.8);
    const lGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 4.8), mats.windowGlass);
    lGlass.rotation.y = Math.PI / 2; lGlass.position.set(-hw - 0.15, 3.25, -0.8);
    stairRoom.add(lFrame, lMid, lTop, lSill, lLatch, lGlass);

    // Recessed warm pin-spot downlights arrayed neatly across Room 1 ceiling soffit (matching Photo #2!)
    [[-2.5, -1.6], [-1.2, -1.6], [1.2, -1.6], [2.5, -1.6], [-2.5, 1.2], [2.5, 1.2]].forEach(([dx, dz]) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16), mats.trim);
      bezel.position.set(dx, h - 0.06, dz);
      const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), mats.coveLed);
      spot.position.set(dx, h - 0.063, dz);
      stairRoom.add(bezel, spot);
    });

    // Daylight Window Portal Light
    const p1 = new THREE.RectAreaLight('#eef4ff', 1.8, 2.5, 4.2);
    p1.position.set(-hw + 0.05, 3.1, -0.8);
    p1.lookAt(0, 2.4, -0.8);
    stairRoom.add(p1);
    windowPortals.push(p1);

    // ── Soaring Ceiling with Recessed Circular Dome & 3 Coffered Bays (Photo #1) ──
    const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.20, d + 0.4), mats.coveWarmWash);
    ceilSlab.position.set(0, h + 0.28, 0);
    stairRoom.add(ceilSlab);

    // Circular dome hole properly aligned to z = -0.35 (note: rotX +PI/2 maps shapeY -> +z!)
    const cShape = new THREE.Shape();
    cShape.moveTo(-hw, -hd); cShape.lineTo(hw, -hd); cShape.lineTo(hw, hd); cShape.lineTo(-hw, hd); cShape.closePath();
    const domeHole = new THREE.Path();
    domeHole.absarc(0, -0.35, 1.72, 0, Math.PI * 2, true);
    cShape.holes.push(domeHole);
    const cSoffit = new THREE.Mesh(new THREE.ExtrudeGeometry(cShape, { depth: 0.24, bevelEnabled: false, curveSegments: 44 }), mats.ceiling);
    cSoffit.rotation.x = Math.PI / 2;
    cSoffit.position.y = h + 0.18;
    cSoffit.receiveShadow = true;
    stairRoom.add(cSoffit);

    // Crown molding cornice around top of walls
    const crBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, 0.16), mats.trim); crBack.position.set(0, h - 0.12, -hd + 0.08);
    const crRight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, d), mats.trim); crRight.position.set(hw - 0.08, h - 0.12, 0);
    stairRoom.add(crBack, crRight);

    // Recessed circular dome rim molding + warm glowing golden cove LED ring!
    const domeRim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.065, 12, 48), mats.trim);
    domeRim.rotation.x = Math.PI / 2; domeRim.position.set(0, h - 0.06, -0.35);
    const domeBrass = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.02, 8, 48), mats.metal);
    domeBrass.rotation.x = Math.PI / 2; domeBrass.position.set(0, h - 0.07, -0.35);
    const domeLed = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.032, 8, 48), mats.coveLed);
    domeLed.rotation.x = Math.PI / 2; domeLed.position.set(0, h + 0.04, -0.35);
    const domeDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.74, 0.04, 44), mats.coveWarmWash);
    domeDisk.position.set(0, h + 0.18, -0.35);
    stairRoom.add(domeRim, domeBrass, domeLed, domeDisk);

    // 3 Recessed Coffered Light Bays above the Mezzanine (matching photo #1!)
    [-2.25, 0, 2.25].forEach((cx) => {
      const outer = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 1.02), mats.trim);
      outer.position.set(cx, h - 0.08, -2.65);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.03, 0.84), mats.coveLed);
      glow.position.set(cx, h - 0.095, -2.65);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.045, 0.68), mats.coveWarmWash);
      inner.position.set(cx, h - 0.10, -2.65);
      stairRoom.add(outer, glow, inner);
    });

    // Warm golden ceiling cove light
    const coveL1 = new THREE.PointLight('#ffca78', 11, 16, 1.5);
    coveL1.position.set(0, h - 0.35, -0.35);
    stairRoom.add(coveL1);
    coveLights.push({ light: coveL1, base: 11 });

    // ── Grand Mezzanine Balcony & Classical Arch Passage (y = 3.05 m) ────────
    const mezY = 3.05;
    const mezDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, 2.35), mats.trim);
    mezDeck.position.set(0, mezY - 0.13, -hd + 1.18);
    mezDeck.castShadow = true; mezDeck.receiveShadow = true;
    stairRoom.add(mezDeck);

    // Signature curved projecting central balcony bay (photo #1)
    const bay = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.44, 36, 1, false, -Math.PI / 2, Math.PI), mats.trim);
    bay.scale.set(1.12, 1, 0.46);
    bay.position.set(-0.15, mezY - 0.21, -hd + 2.28);
    bay.castShadow = true; bay.receiveShadow = true;
    const bayLip = new THREE.Mesh(new THREE.CylinderGeometry(1.46, 1.46, 0.05, 36, 1, false, -Math.PI / 2, Math.PI), mats.trim);
    bayLip.scale.set(1.12, 1, 0.46);
    bayLip.position.set(-0.15, mezY + 0.01, -hd + 2.28);
    stairRoom.add(bay, bayLip);

    // Raised molding boxes along balcony fascia
    [-2.85, -1.88, 1.35, 2.65].forEach((mx) => {
      addMoldingBox(stairRoom, mx, mezY - 0.22, -hd + 2.36, 0.84, 0.28, 0.025, mats.trim);
    });

    // Classical Arched Supporting Wall under Mezzanine
    const archShape = new THREE.Shape();
    archShape.moveTo(-hw, 0); archShape.lineTo(hw, 0);
    archShape.lineTo(hw, mezY - 0.24); archShape.lineTo(-hw, mezY - 0.24); archShape.closePath();
    const passHole = new THREE.Path();
    passHole.moveTo(-1.12, 0); passHole.lineTo(1.22, 0);
    passHole.lineTo(1.22, 2.12); passHole.quadraticCurveTo(1.22, 2.60, 0.62, 2.60);
    passHole.lineTo(-0.52, 2.60); passHole.quadraticCurveTo(-1.12, 2.60, -1.12, 2.12); passHole.closePath();
    archShape.holes.push(passHole);
    const archWall = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape, { depth: 0.34, bevelEnabled: false }), mats.wall);
    archWall.position.set(0, 0, -hd + 1.98);
    archWall.castShadow = true; archWall.receiveShadow = true;
    stairRoom.add(archWall);

    // Fluted classical arch surround pilasters flanking the passage
    [-1.22, 1.32].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.68, 0.40), mats.trim);
      pil.position.set(px, 1.34, -hd + 2.16);
      stairRoom.add(pil);
    });

    // Left Recessed Bronze/Walnut Decorative Alcove + Lacquer Console Table (Photo #1)
    const alcoveFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.52, 0.08), mats.trim);
    alcoveFrame.position.set(-2.32, 1.26, -hd + 2.32);
    const alcoveBack = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.34, 0.06), mats.bronze);
    alcoveBack.position.set(-2.32, 1.24, -hd + 2.35);
    const alcoveLed = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.03, 0.14), mats.coveLed);
    alcoveLed.position.set(-2.32, 2.38, -hd + 2.38);
    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.48), mats.darkWood);
    consoleTop.position.set(-2.32, 0.84, -hd + 2.58);
    const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.40), mats.darkWood);
    consoleBody.position.set(-2.32, 0.41, -hd + 2.56);
    const consoleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.42), mats.metal);
    consoleTrim.position.set(-2.32, 0.78, -hd + 2.56);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.24, 16), mats.ceramic);
    vase.position.set(-2.32, 0.99, -hd + 2.58);
    stairRoom.add(alcoveFrame, alcoveBack, alcoveLed, consoleTop, consoleBody, consoleTrim, vase);

    // Real Openwork Gilded Oval-and-Grid Partition Screen inside Central Arch (Photo #1!)
    const scrZ = -hd + 0.55;
    const scrGroup = new THREE.Group();
    scrGroup.position.set(0.05, 1.32, scrZ);
    // Warm sunlit dining gallery backdrop behind the gilded screen
    const galleryGlow = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.48, 0.04), mats.coveWarmWash);
    galleryGlow.position.set(0, 0, -0.35);
    const scrOuter = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.28, 0.06), mats.trim);
    scrOuter.position.set(0, 0, -0.18);
    const scrRecess = new THREE.Mesh(new THREE.BoxGeometry(2.02, 2.04, 0.07), mats.nicheBack);
    scrRecess.position.set(0, 0, -0.17);
    scrGroup.add(galleryGlow, scrOuter, scrRecess);

    // Gilded brass outer frame + vertical mullions + interlocking oval rings (openwork!)
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.055, 0.04), mats.metal); fTop.position.set(0, 0.96, 0);
    const fBot = fTop.clone(); fBot.position.y = -0.96;
    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.98, 0.04), mats.metal); fL.position.set(-0.95, 0, 0);
    const fR = fL.clone(); fR.position.x = 0.95;
    scrGroup.add(fTop, fBot, fL, fR);

    for (let gx = -0.64; gx <= 0.65; gx += 0.32) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.92, 0.03), mats.metal);
      bar.position.set(gx, 0, 0);
      scrGroup.add(bar);
    }
    for (let ox = -0.64; ox <= 0.65; ox += 0.32) {
      [-0.45, 0.45].forEach((oy) => {
        const oval = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 8, 22), mats.metal);
        oval.scale.set(0.68, 1.45, 1);
        oval.position.set(ox, oy, 0);
        scrGroup.add(oval);
      });
    }
    stairRoom.add(scrGroup);

    // ── Sweeping Curved Grand Staircase with Continuous Sculpted White Stringer ──
    const stepCount = 20;
    const stairGroup = new THREE.Group();
    const railPts = [];
    const innerStringerPts = [];
    const outerStringerPts = [];

    for (let i = 0; i < stepCount; i++) {
      const u = i / (stepCount - 1);
      const sy = u * (mezY - 0.12);
      const sx = THREE.MathUtils.lerp(3.04, 1.48, Math.pow(u, 0.85)) + Math.sin(u * Math.PI) * 0.36;
      const sz = THREE.MathUtils.lerp(2.05, -1.35, u);
      const rot = THREE.MathUtils.lerp(0.14, -0.52, u);

      // Rich mahogany stair tread + deeper solid sculptural riser block (no floating gap!)
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.048, 0.36), mats.wood);
      tread.position.set(sx, sy + 0.13, sz); tread.rotation.y = rot;
      tread.castShadow = true; tread.receiveShadow = true;

      const riser = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.34), mats.trim);
      riser.position.set(sx, sy - 0.05, sz); riser.rotation.y = rot;
      riser.castShadow = true; riser.receiveShadow = true;

      const bx = sx - Math.cos(rot) * 0.57, bz = sz + Math.sin(rot) * 0.57;
      const ox = sx + Math.cos(rot) * 0.57, oz = sz - Math.sin(rot) * 0.57;
      railPts.push(new THREE.Vector3(bx, sy + 1.04, bz));
      innerStringerPts.push(new THREE.Vector3(bx, sy - 0.16, bz));
      outerStringerPts.push(new THREE.Vector3(ox, sy - 0.16, oz));

      // Ornate black wrought-iron baluster + double S-scroll rings
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.94, 6), mats.iron);
      post.position.set(bx, sy + 0.58, bz);
      const scrollTop = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 14), mats.iron);
      scrollTop.position.set(bx, sy + 0.72, bz); scrollTop.rotation.y = rot + Math.PI / 2;
      const scrollBot = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 14), mats.iron);
      scrollBot.position.set(bx, sy + 0.42, bz); scrollBot.rotation.y = rot + Math.PI / 2;

      stairGroup.add(riser, tread, post, scrollTop, scrollBot);
    }

    // Continuous smooth curved white sculptural stringer beams cleanly underneath inner & outer stair edges
    const innerStr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerStringerPts), 32, 0.15, 8, false), mats.trim);
    const outerStr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerStringerPts), 32, 0.14, 8, false), mats.trim);
    const stairHandrail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 32, 0.034, 8, false), mats.wood);
    stairGroup.add(innerStr, outerStr, stairHandrail);

    // Mezzanine wrought-iron railing — LEFT + CENTER CURVED BAY + RIGHT WING (complete balcony!)
    const addBalconySpan = (xStart, xEnd, includeBay = false) => {
      const pts = [];
      for (let x = xStart; x <= xEnd + 0.01; x += 0.22) {
        const bayBump = includeBay && Math.abs(x + 0.15) < 1.5
          ? Math.cos(((x + 0.15) / 1.5) * (Math.PI / 2)) * 0.52
          : 0;
        const bz = -hd + 2.34 + bayBump;
        pts.push(new THREE.Vector3(x, mezY + 0.92, bz));
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.90, 6), mats.iron);
        post.position.set(x, mezY + 0.46, bz);
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 6, 14), mats.iron);
        r1.position.set(x, mezY + 0.62, bz);
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 6, 14), mats.iron);
        r2.position.set(x, mezY + 0.30, bz);
        stairGroup.add(post, r1, r2);
      }
      if (pts.length >= 2) {
        const hr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.034, 8, false), mats.wood);
        stairGroup.add(hr);
      }
    };
    addBalconySpan(-hw + 0.15, 1.05, true);
    addBalconySpan(2.15, hw - 0.15, false);
    stairRoom.add(stairGroup);

    // Upper Mezzanine Gallery Wall Moldings & Twin Gilded Framed Oil Paintings (Photo #1!)
    [-2.25, 0, 2.25].forEach((wx) => addMoldingBox(stairRoom, wx, 4.55, -hd + 0.02, 1.72, 2.05, 0.035, mats.trim));
    [[-2.25, mats.art1], [2.25, mats.art2]].forEach(([ax, artMat]) => {
      const gFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.18, 0.05), mats.metal);
      gFrame.position.set(ax, 4.62, -hd + 0.04);
      const canvasMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.06, 0.06), artMat);
      canvasMesh.position.set(ax, 4.62, -hd + 0.045);
      stairRoom.add(gFrame, canvasMesh);
    });
  }
  root.add(stairRoom);

  // ══════════════════════════════════════════════════════════════════════════
  // ROOM 2: LUXURY DOUBLE-VOLUME GRAND LIVING SALON (Photo #2)
  // ══════════════════════════════════════════════════════════════════════════
  const livingRoom = new THREE.Group();
  {
    const { w, h, d } = ROOM_SPECS.living;
    const hw = w / 2, hd = d / 2;

    // Polished marble floor with deep emerald & gold geometric inlay (Photo #2)
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, d + 0.4), mats.inlayFloor);
    fl.position.set(0, -0.08, 0); fl.receiveShadow = true; fl.userData = { surface: 'floor', tab: 'room' };
    livingRoom.add(fl);

    // Back & front walls + crisp baseboards
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    backWall.position.set(0, h / 2, -hd - 0.12); backWall.receiveShadow = true;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    frontWall.position.set(0, h / 2, hd + 0.12); frontWall.receiveShadow = true;
    const baseBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.04), mats.trim);
    baseBack.position.set(0, 0.08, -hd + 0.02);
    livingRoom.add(backWall, frontWall, baseBack);

    // 4 Classical Fluted Corinthian Columns along back feature wall
    [-1.95, -0.45, 1.05, 2.65].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, h - 0.50, 16), mats.trim);
      col.position.set(cx, (h - 0.50) / 2 + 0.18, -hd + 0.14);
      col.castShadow = true; col.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.36), mats.trim);
      cap.position.set(cx, h - 0.26, -hd + 0.14);
      const capGold = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.035, 0.30), mats.metal);
      capGold.position.set(cx, h - 0.39, -hd + 0.14);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), mats.trim);
      base.position.set(cx, 0.11, -hd + 0.14);
      livingRoom.add(col, cap, capGold, base);
    });

    // Twin Illuminated Arched Built-In Display Niches (Photo #2 signature feature!)
    [-1.20, 0.30].forEach((nx, ni) => {
      const nBack = new THREE.Mesh(new THREE.BoxGeometry(1.10, 3.30, 0.05), mats.nicheBack);
      nBack.position.set(nx, 2.00, -hd + 0.025);
      const nArchFill = new THREE.Mesh(new THREE.CircleGeometry(0.54, 24, 0, Math.PI), mats.coveWarmWash);
      nArchFill.position.set(nx, 3.25, -hd + 0.055);
      const nGlow = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.032, 0.12), mats.coveLed);
      nGlow.position.set(nx, 3.26, -hd + 0.10);
      const archRim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.048, 10, 24, Math.PI), mats.trim);
      archRim.position.set(nx, 3.25, -hd + 0.12);
      livingRoom.add(nBack, nArchFill, nGlow, archRim);

      // Classical scalloped shell radiating flutes inside the arched niche crown (signature detail of Photo #1!)
      for (let r = 1; r <= 7; r++) {
        const ang = (r / 8) * Math.PI;
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.50, 6), mats.trim);
        rib.position.set(nx + Math.cos(ang) * 0.25, 3.26 + Math.sin(ang) * 0.25, -hd + 0.07);
        rib.rotation.z = ang - Math.PI / 2;
        livingRoom.add(rib);
      }

      [1.05, 1.72, 2.38, 3.04].forEach((sy, si) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.042, 0.26), mats.trim);
        shelf.position.set(nx, sy, -hd + 0.14);
        shelf.castShadow = true; shelf.receiveShadow = true;
        livingRoom.add(shelf);

        // Minimal luxury ceramic/gold shelf decor objects (gives realistic interior scale!)
        if (si < 3) {
          const obj = new THREE.Mesh(
            si % 2 === 0 ? new THREE.CylinderGeometry(0.06, 0.08, 0.24, 14) : new THREE.SphereGeometry(0.09, 14, 10),
            (si + ni) % 2 === 0 ? mats.ceramic : mats.metal
          );
          obj.position.set(nx + (si % 2 === 0 ? -0.22 : 0.22), sy + 0.14, -hd + 0.15);
          livingRoom.add(obj);
        }
      });
    });

    // Petite golden architectural wall sconces on outer pilasters
    [-1.95, 1.05].forEach((sx) => {
      const scBase = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), mats.metal);
      scBase.position.set(sx, 2.05, -hd + 0.28);
      const scGlow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.coveLed);
      scGlow.position.set(sx, 2.18, -hd + 0.30);
      livingRoom.add(scBase, scGlow);
    });

    // Crisp French Glass Gallery Door (ZERO Z-fighting — glass proud of frame + white muntin grid!)
    const dFrame = new THREE.Mesh(new THREE.BoxGeometry(1.10, 2.66, 0.07), mats.trim);
    dFrame.position.set(1.85, 1.33, -hd + 0.035);
    const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.90, 2.48, 0.024), mats.doorGlass);
    dGlass.position.set(1.85, 1.30, -hd + 0.082);
    livingRoom.add(dFrame, dGlass);
    // Crisp white French door muntin bars (proud at z = -hd + 0.098)
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.48, 0.018), mats.trim);
    vBar.position.set(1.85, 1.30, -hd + 0.098);
    livingRoom.add(vBar);
    [0.65, 1.28, 1.92].forEach((my) => {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.03, 0.018), mats.trim);
      hBar.position.set(1.85, my, -hd + 0.098);
      livingRoom.add(hBar);
    });
    const dKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), mats.metal);
    dKnob.position.set(1.48, 1.12, -hd + 0.12);
    livingRoom.add(dKnob);
    addMoldingBox(livingRoom, 1.85, 3.45, -hd + 0.02, 0.96, 1.05, 0.03, mats.trim);

    // Tall Side Walls with Real White-Timber Multi-Pane Casement Windows (Bathroom3d style!), Marble Sills & Drapes!
    const buildSideWindowWall = (xPos, rotY, flipPortal) => {
      const sh = new THREE.Shape();
      sh.moveTo(-hd - 0.2, 0); sh.lineTo(hd + 0.2, 0); sh.lineTo(hd + 0.2, h); sh.lineTo(-hd - 0.2, h); sh.closePath();
      const h1 = new THREE.Path();
      h1.moveTo(-1.65, 0.62); h1.lineTo(1.75, 0.62); h1.lineTo(1.75, h - 0.36); h1.lineTo(-1.65, h - 0.36); h1.closePath();
      sh.holes.push(h1);
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false }), mats.wall);
      mesh.rotation.y = rotY;
      mesh.position.set(xPos, 0, 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      livingRoom.add(mesh);

      // Architectural white-timber double casement window frame, glazing bars, brass latch & wide beveled sill!
      const wCenterZ = flipPortal ? 0.05 : -0.05;
      const wSpan = 3.40;
      const wBot = 0.62;
      const wTop = h - 0.36;
      const wH = wTop - wBot;
      const wMidY = (wBot + wTop) * 0.5;
      const frameX = flipPortal ? xPos - 0.14 : xPos + 0.14;
      const innerX = flipPortal ? xPos - 0.24 : xPos + 0.24;

      const winGroup = new THREE.Group();
      // Perimeter white wooden window casing
      const topC = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, wSpan + 0.06), mats.frame);
      topC.position.set(frameX, wTop - 0.04, wCenterZ); topC.castShadow = true;
      const botC = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, wSpan + 0.06), mats.frame);
      botC.position.set(frameX, wBot + 0.04, wCenterZ); botC.castShadow = true;
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.14, wH, 0.09), mats.frame);
      sL.position.set(frameX, wMidY, wCenterZ - wSpan * 0.5 + 0.04); sL.castShadow = true;
      const sR = sL.clone(); sR.position.z = wCenterZ + wSpan * 0.5 - 0.04;
      // Central vertical casement mullion + two horizontal glazing transoms (cast crisp sunbeam grid!)
      const cMul = new THREE.Mesh(new THREE.BoxGeometry(0.12, wH, 0.095), mats.frame);
      cMul.position.set(frameX, wMidY, wCenterZ); cMul.castShadow = true;
      const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, wSpan), mats.frame);
      hBar1.position.set(frameX, wBot + wH * 0.44, wCenterZ); hBar1.castShadow = true;
      const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, wSpan), mats.frame);
      hBar2.position.set(frameX, wBot + wH * 0.78, wCenterZ); hBar2.castShadow = true;
      // Gleaming brass window latch handle on center mullion (signature Bathroom3d detail!)
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.024), mats.metal);
      latch.position.set(innerX + (flipPortal ? 0.06 : -0.06), wBot + wH * 0.44 - 0.04, wCenterZ);
      // Wide white beveled window sill + tiny sunlit ceramic vessels on sill!
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, wSpan + 0.26), mats.frame);
      sill.position.set(frameX + (flipPortal ? -0.08 : 0.08), wBot + 0.01, wCenterZ);
      sill.castShadow = true; sill.receiveShadow = true;
      // Subtle glossy glass pane
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(wSpan - 0.1, wH - 0.1), mats.windowGlass);
      glass.rotation.y = rotY;
      glass.position.set(frameX, wMidY, wCenterZ);

      // Sunlit mini ceramic mug & terracotta bud vase resting on window sill (like Bathroom3d!)
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.085, 16), mats.sillCup);
      cup.position.set(innerX + (flipPortal ? -0.02 : 0.02), wBot + 0.08, wCenterZ - 0.85); cup.castShadow = true;
      const budVase = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mats.sillVase);
      budVase.scale.set(1, 1.3, 1);
      budVase.position.set(innerX + (flipPortal ? -0.02 : 0.02), wBot + 0.125, wCenterZ + 0.92); budVase.castShadow = true;

      winGroup.add(topC, botC, sL, sR, cMul, hBar1, hBar2, latch, sill, glass, cup, budVase);
      livingRoom.add(winGroup);

      // Floor-to-ceiling S-fold pleated taupe drapes + brushed-brass curtain rod + soft sheer voile panels
      const cGeo = new THREE.PlaneGeometry(0.95, h - 0.14, 24, 2);
      const pos = cGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        pos.setZ(i, Math.sin(px * 22) * 0.048 + Math.sin(px * 44) * 0.012);
      }
      cGeo.computeVertexNormals();

      const cPosZ = flipPortal ? [-1.92, 2.02] : [-2.02, 1.92];
      cPosZ.forEach((cz) => {
        const curt = new THREE.Mesh(cGeo, mats.curtain);
        curt.rotation.y = rotY;
        curt.position.set(xPos + (flipPortal ? -0.37 : 0.37), (h - 0.14) / 2, cz);
        curt.castShadow = true; curt.receiveShadow = true;
        livingRoom.add(curt);
      });
      // Soft sheer inner voile panels framing edges of the window
      const sheerGeo = new THREE.PlaneGeometry(0.65, h - 0.18, 12, 2);
      const sPosZ = flipPortal ? [-1.38, 1.48] : [-1.48, 1.38];
      sPosZ.forEach((sz) => {
        const shMesh = new THREE.Mesh(sheerGeo, mats.sheerVoile);
        shMesh.rotation.y = rotY;
        shMesh.position.set(xPos + (flipPortal ? -0.33 : 0.33), (h - 0.18) / 2, sz);
        livingRoom.add(shMesh);
      });
      // Brushed-brass curtain pole across top of window
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 4.9, 10), mats.metal);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(xPos + (flipPortal ? -0.37 : 0.37), h - 0.12, wCenterZ);
      livingRoom.add(pole);

      const portal = new THREE.RectAreaLight('#f4f8ff', 2.4, 3.2, wH);
      portal.position.set(xPos + (flipPortal ? -0.35 : 0.35), wMidY, wCenterZ);
      portal.lookAt(0, wMidY - 0.35, wCenterZ);
      livingRoom.add(portal);
      windowPortals.push(portal);
    };

    buildSideWindowWall(-hw - 0.28, Math.PI / 2, false);
    buildSideWindowWall(hw + 0.28, -Math.PI / 2, true);

    // Classic architectural wainscot moldings on left wall
    [-2.5, 2.5].forEach((mz) => {
      addMoldingBox(livingRoom, -hw + 0.02, 2.35, mz, 1.65, 2.25, 0.03, mats.trim, Math.PI / 2);
    });

    // Sleek Straight Marble Staircase along Back-Left Wall WITH Solid Stringer, Under-Tread LED & Wrought-Iron Rail (Photo #2!)
    const sRailPts = [];
    const sStrPts = [];
    for (let i = 0; i < 14; i++) {
      const sy = 0.16 + i * 0.18;
      const sz = -hd + 3.05 - i * 0.21;
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.28), mats.trim);
      st.position.set(-hw + 0.62, sy - 0.08, sz);
      st.castShadow = true; st.receiveShadow = true;
      // Subtle warm golden under-tread LED strip
      const stLed = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.016, 0.02), mats.coveLed);
      stLed.position.set(-hw + 0.62, sy - 0.005, sz + 0.145);
      // Black wrought-iron baluster post
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.88, 6), mats.iron);
      post.position.set(-hw + 1.15, sy + 0.44, sz);
      sRailPts.push(new THREE.Vector3(-hw + 1.15, sy + 0.88, sz));
      sStrPts.push(new THREE.Vector3(-hw + 0.62, sy - 0.22, sz));
      livingRoom.add(st, stLed, post);
    }
    const leftStringer = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sStrPts), 16, 0.18, 6, false), mats.trim);
    const leftHandrail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sRailPts), 18, 0.028, 8, false), mats.iron);
    livingRoom.add(leftStringer, leftHandrail);

    // Dark Fluted Luxury Bar Counter along Right Wall (with real vertical fluted slats & backlit arch!)
    const barBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.04, 3.25), mats.darkFluted);
    barBody.position.set(hw - 0.48, 0.52, 0.35);
    barBody.castShadow = true; barBody.receiveShadow = true;
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.06, 3.36), mats.floor);
    barTop.position.set(hw - 0.48, 1.07, 0.35);
    const barKick = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.04, 3.28), mats.metal);
    barKick.position.set(hw - 0.48, 0.02, 0.35);
    livingRoom.add(barBody, barTop, barKick);
    // Vertical brass-accented fluted ribs along bar face
    for (let bz = -1.18; bz <= 1.88; bz += 0.14) {
      const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.98, 6), mats.darkFluted);
      slat.position.set(hw - 0.82, 0.52, bz);
      livingRoom.add(slat);
    }
    // Backlit golden decorative arch panel on solid right wall cleanly clear of the curtain (Photo #2)
    const barPanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.25, 1.48), mats.coveWarmWash);
    barPanel.position.set(hw - 0.03, 2.25, 3.05);
    const barArchLed = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.024, 8, 28, Math.PI), mats.coveLed);
    barArchLed.rotation.y = -Math.PI / 2;
    barArchLed.position.set(hw - 0.06, 2.42, 3.05);
    livingRoom.add(barPanel, barArchLed);

    // ── Dramatic 2-Tier Stepped Coffered Ceiling with Glowing Golden Cove LED (Photo #2!) ──
    const ceilTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.18, d + 0.4), mats.coveWarmWash);
    ceilTop.position.set(0, h + 0.36, 0);
    livingRoom.add(ceilTop);

    const makeCofferTier = (halfW, halfD, depth, yTop) => {
      const cs = new THREE.Shape();
      cs.moveTo(-hw, -hd); cs.lineTo(hw, -hd); cs.lineTo(hw, hd); cs.lineTo(-hw, hd); cs.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-halfW, -halfD); hole.lineTo(halfW, -halfD); hole.lineTo(halfW, halfD); hole.lineTo(-halfW, halfD); hole.closePath();
      cs.holes.push(hole);
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth, bevelEnabled: false }), mats.ceiling);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = yTop;
      return mesh;
    };
    livingRoom.add(makeCofferTier(2.35, 2.45, 0.20, h + 0.08));
    livingRoom.add(makeCofferTier(1.88, 1.98, 0.18, h + 0.26));

    // Bright warm golden LED cove strips glowing around BOTH stepped tiers!
    [
      [-1.85, 0, 0.055, 3.92, h + 0.16], [1.85, 0, 0.055, 3.92, h + 0.16],
      [0, -1.95, 3.74, 0.055, h + 0.16], [0, 1.95, 3.74, 0.055, h + 0.16],
    ].forEach(([x, z, bw, bd, y]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, bd), mats.coveLed);
      strip.position.set(x, y, z);
      livingRoom.add(strip);
    });

    const coveL2 = new THREE.PointLight('#ffc468', 11.5, 16, 1.5);
    coveL2.position.set(0, h - 0.15, -0.25);
    livingRoom.add(coveL2);
    coveLights.push({ light: coveL2, base: 11.5 });
  }
  root.add(livingRoom);

  // Mount photorealistic 360° sunlit countryside vista outside BOTH rooms' windows!
  const outdoorVista = createOutdoorGarden();
  root.add(outdoorVista.group);

  // Mount photorealistic luxury interior furnishings matching BOTH reference photos (toggleable!)
  const stairFurniture = createStaircaseFurniture(mats);
  stairRoom.add(stairFurniture);
  const livingFurniture = createLivingFurniture(mats);
  livingRoom.add(livingFurniture);

  const roomGroups = { staircase: stairRoom, living: livingRoom };
  let activeRoomId = 'staircase';
  livingRoom.visible = false;

  function setShowFurniture(visible) {
    stairFurniture.visible = visible;
    livingFurniture.visible = visible;
  }

  function setVistaTime(elevDeg, clouds) {
    outdoorVista.setTimeOfDay(elevDeg, clouds);
  }

  function setRoom(id) {
    activeRoomId = roomGroups[id] ? id : 'staircase';
    Object.entries(roomGroups).forEach(([k, g]) => { g.visible = k === activeRoomId; });
    return ROOM_SPECS[activeRoomId];
  }

  function setCoveLight(on, hex, br) {
    const c = new THREE.Color(hex);
    mats.coveLed.emissive.copy(c);
    mats.coveLed.emissiveIntensity = on ? 3.5 * Math.sqrt(br) : 0;
    mats.coveWarmWash.emissive.copy(c);
    mats.coveWarmWash.emissiveIntensity = on ? 0.55 * br : 0;
    coveLights.forEach(({ light, base }) => {
      light.color.copy(c);
      light.intensity = on ? base * br : 0;
    });
  }

  function setPortalDaylight(col, intensity) {
    windowPortals.forEach((p) => {
      p.color.copy(col);
      p.intensity = intensity;
    });
  }

  let lastFloorKey = '';
  function applyMaterials(mState, floorStyle) {
    mats.wall.color.set(mState.plaster);
    mats.ceiling.color.set(mState.ceiling);
    mats.trim.color.set(mState.frame);
    mats.frame.color.set(mState.frame);
    mats.door.color.set(mState.door);
    mats.metal.color.set(mState.metal);
    mats.metal.roughness = mState.metalRough ?? 0.18;
    mats.metal.metalness = mState.metalness ?? 0.94;

    const fKey = `${mState.floor}|${floorStyle}`;
    if (fKey !== lastFloorKey) {
      lastFloorKey = fKey;
      if (floorStyle === 'marble') {
        mats.floor.map = calacatta.map;
        mats.floor.roughnessMap = calacatta.roughnessMap;
        mats.floor.roughness = 0.85;
        mats.inlayFloor.map = inlayTex;
        mats.inlayFloor.roughnessMap = calacatta.roughnessMap;
      } else {
        floorTex.update(mState.floor, floorStyle);
        mats.floor.map = floorTex.map;
        mats.floor.roughnessMap = floorTex.roughnessMap;
        mats.floor.roughness = floorStyle === 'oak' ? 0.55 : 0.45;
        mats.inlayFloor.map = floorTex.map;
        mats.inlayFloor.roughnessMap = floorTex.roughnessMap;
      }
      mats.floor.needsUpdate = true;
      mats.inlayFloor.needsUpdate = true;
    }
  }

  return {
    root,
    mats,
    getActiveSpec: () => ROOM_SPECS[activeRoomId],
    setRoom,
    setShowFurniture,
    setVistaTime,
    setCoveLight,
    setPortalDaylight,
    applyMaterials,
  };
}
