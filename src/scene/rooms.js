import * as THREE from 'three/webgpu';
import { FloorTextureSet, MarbleTexture, createCalacattaFloorTextures, createPlasterBump, createSurfaceTexture } from './textures.js';
import { DEFAULT_MATERIALS, METALS } from './palette.js';
import { addContact, addPainting, block, books, createInteriorMaterials, loadRoomTextures, place, vase } from './interior.js';
import { createOutdoorGarden } from './garden.js';
import { createLivingFurniture, createStaircaseFurniture } from './furniture.js';

export const ROOM_SPECS = {
  staircase: {
    id: 'staircase',
    w: 7.6,
    h: 6.2,
    d: 10.7,
    mountCeiling: [0, 6.35, -0.35],
    mountWall: [0.05, 1.88, -2.984],
    mountFloor: [-1.15, 0, 0.95],
    defaultCategory: 'sling',
    views: {
      room:       { pos: [0.0, 1.74, 4.97],   yaw: 0.0,   pitch: 0.249 },
      chandelier: { pos: [1.55, 3.65, 1.65],  yaw: 0.68,  pitch: 0.14 },
      balcony:    { pos: [-1.85, 4.45, -3.65], yaw: -2.42, pitch: -0.16 },
      window:     { pos: [0.55, 1.78, 1.18],  yaw: 1.06,  pitch: 0.04 },
    },
  },
  living: {
    id: 'living',
    w: 8.2,
    h: 4.9,
    d: 10.4,
    mountCeiling: [0, 5.16, -0.25],
    mountWall: [0, 2.13, -5.195],
    mountFloor: [-2.54, 0, -0.68],
    defaultCategory: 'modern_luxury',
    views: {
      room:       { pos: [0.0, 1.62, 4.82],   yaw: 0.0,   pitch: 0.135 },
      chandelier: { pos: [1.65, 2.65, 1.65],  yaw: 0.72,  pitch: 0.14 },
      balcony:    { pos: [-2.65, 1.72, 2.45], yaw: -0.66, pitch: 0.06 },
      window:     { pos: [-0.75, 1.62, 1.25], yaw: -1.32, pitch: 0.03 },
    },
  },
};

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

function addSconce(parent, mats, x, y, z) {
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 2.34), mats.sconceGlow);
  wash.position.set(x, y, z + 0.012);
  wash.raycast = () => {};
  parent.add(wash);
  block(parent, mats.walnut, x, y, z + 0.037, 0.125, 0.67, 0.074, 0.025);
  block(parent, mats.antiqueBrass, x, y, z + 0.075, 0.065, 0.77, 0.06);
  place(parent, new THREE.CylinderGeometry(0.043, 0.043, 0.48, 16), mats.coveLed, x, y, z + 0.13);
  for (const end of [-0.25, 0.25]) {
    place(parent, new THREE.CylinderGeometry(0.052, 0.052, 0.036, 16), mats.antiqueBrass, x, y + end, z + 0.13);
  }
}

function addNiche(parent, mats, x, z) {
  const cabinet = new THREE.Group();
  cabinet.position.set(x, 0, z);
  parent.add(cabinet);
  const side = Math.sign(x);
  const width = 1.22;
  const radius = width / 2;
  const top = 3.12;
  const arch = new THREE.Shape();
  arch.moveTo(-radius, 0.6);
  arch.lineTo(radius, 0.6);
  arch.absarc(0, top, radius, 0, Math.PI, false);
  arch.closePath();
  place(cabinet, new THREE.ShapeGeometry(arch), mats.nicheBack, 0, 0, 0.025);
  const surround = new THREE.TorusGeometry(radius, 0.046, 10, 48, Math.PI);
  place(cabinet, surround, mats.wood, 0, top, 0.259);
  const reveal = new THREE.CylinderGeometry(radius, radius, 0.24, 48, 1, true, 0, Math.PI);
  reveal.rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  place(cabinet, reveal, mats.wood, 0, top, 0.138);
  for (const dx of [-radius, radius]) {
    block(cabinet, mats.wood, dx, top / 2, 0.15, 0.092, top, 0.31, 0.01);
  }
  block(cabinet, mats.walnut, 0, 0.36, 0.17, width, 0.72, 0.34);
  for (const dx of [-0.28, 0.28]) {
    block(cabinet, mats.wood, dx, 0.38, 0.34, 0.54, 0.63, 0.035, 0.012);
    block(cabinet, mats.antiqueBrass, dx * 0.25, 0.48, 0.37, 0.02, 0.17, 0.04);
  }
  for (const y of [0.75, 1.5, 2.25, 3.0]) {
    block(cabinet, mats.wood, 0, y - 0.03, 0.161, 1.15, 0.06, 0.32, 0.01);
    block(cabinet, mats.coveLed, 0, y - 0.063, 0.202, 1.07, 0.012, 0.024).castShadow = false;
    if (y > 0.75) {
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.11, 0.64), mats.sconceGlow);
      wash.position.set(0, y - 0.324, 0.033);
      wash.raycast = () => {};
      cabinet.add(wash);
    }
  }
  vase(cabinet, mats.ceramic, side * 0.16, 0.75, 0.17, 0.14, 0.48);
  vase(cabinet, mats.ink, -side * 0.12, 0.75, 0.19, 0.09, 0.26);
  books(cabinet, mats, side * 0.22, 1.5, 0.16);
  vase(cabinet, mats.celadon, -side * 0.23, 1.5, 0.18, 0.115, 0.32);
  vase(cabinet, mats.ceramic, -side * 0.08, 2.25, 0.16, 0.155, 0.49);
  place(cabinet, new THREE.TorusGeometry(0.18, 0.039, 12, 36), mats.antiqueBrass, 0, 3.215, 0.17);
}

function addSalonWall(parent, mats, z) {
  const decor = new THREE.Group();
  parent.add(decor);
  for (const side of [-1, 1]) {
    addNiche(parent, mats, side * 2.08, z);
    addSconce(decor, mats, side * 1.22, 2.11, z);
    block(parent, mats.trim, side * 2.79, 2.38, z + 0.08, 0.13, 4.76, 0.16);
    block(parent, mats.trim, side * 2.79, 4.47, z + 0.13, 0.23, 0.23, 0.26);
  }
  addMoldingBox(parent, 0, 2.48, z, 2.74, 3.75, 0.032, mats.trim);
  addPainting(decor, mats, 0, 2.13, z + 0.005, 1.98);
  block(parent, mats.walnut, 0, 0.37, z + 0.246, 2.7, 0.74, 0.49, 0.035);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.663;
    block(parent, mats.wood, x, 0.41, z + 0.496, 0.655, 0.6, 0.02);
    block(parent, mats.antiqueBrass, x, 0.57, z + 0.519, 0.15, 0.015, 0.025);
  }
  block(parent, mats.stone, 0, 0.775, z + 0.26, 2.81, 0.07, 0.52, 0.018);
  vase(parent, mats.ink, -0.92, 0.81, z + 0.31, 0.146, 0.44);
  books(parent, mats, 0.86, 0.81, z + 0.26);

  // Framed glass door and upper landing at the head of the stair.
  block(parent, mats.door, 3.44, 1.46, z + 0.045, 1.13, 2.92, 0.09);
  block(parent, mats.doorGlass, 3.44, 1.48, z + 0.09, 0.92, 2.61, 0.04);
  block(parent, mats.frame, 3.44, 1.48, z + 0.118, 0.036, 2.61, 0.026);
  for (const y of [0.85, 1.48, 2.11]) {
    block(parent, mats.frame, 3.44, y, z + 0.118, 0.92, 0.036, 0.026);
  }
  block(parent, mats.antiqueBrass, 3.96, 1.14, z + 0.125, 0.038, 0.32, 0.067);
  block(parent, mats.walnut, -3.48, 3.49, z + 0.04, 1.13, 2.03, 0.08);
  block(parent, mats.door, -3.48, 3.47, z + 0.085, 0.98, 1.92, 0.029);
  addMoldingBox(parent, -3.48, 3.5, z + 0.1, 0.76, 1.63, 0.034, mats.trim);
  block(parent, mats.antiqueBrass, -3.83, 3.4, z + 0.15, 0.026, 0.26, 0.046);
  return decor;
}

function addDrapes(parent, mats, x, height, facing) {
  // Pleats fan out at the hem and gather into tighter folds near the track.
  for (const side of [-1, 1]) {
    const cloth = new THREE.PlaneGeometry(1, 1, 68, 20);
    const pos = cloth.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getY(i) + 0.5;
      const fold = u * 37 + Math.sin(v * 4 + side) * 0.27 + Math.sin(u * 9);
      const drop = (1 - v) ** 3;
      const width = 0.92 + 0.22 * drop;
      const depth = Math.sin(fold) * 0.057 + Math.sin(fold * 2 + 0.6) * 0.013;
      pos.setXYZ(i, u * width, v * (height - 0.23) + 0.04 + 0.019 * Math.sin(fold) * drop, depth * (1 + drop * 0.47));
    }
    cloth.computeVertexNormals();
    const panel = place(parent, cloth, mats.curtain, x + facing * 0.16, 0, side * 1.89 - facing * 0.05);
    panel.rotation.y = facing * Math.PI / 2;
  }
  block(parent, mats.trim, x + facing * 0.09, height - 0.2, 0, 0.36, 0.18, 5.25);
  const center = -facing * 0.05;
  const bottom = 0.36;
  const top = height - 0.30;
  const mid = (bottom + top) / 2;
  const frameX = x - facing * 0.14;
  const glass = place(parent, new THREE.PlaneGeometry(3.4, top - bottom), mats.windowGlass,
    frameX - facing * 0.06, mid, center);
  glass.rotation.y = facing * Math.PI / 2;
  glass.castShadow = false;
  for (const offset of [-1.66, 0, 1.66]) {
    block(parent, mats.frame, frameX, mid, center + offset, 0.12, top - bottom, 0.085);
  }
  for (const y of [bottom + 0.04, 1.31, 3.4, top - 0.04]) {
    block(parent, mats.frame, frameX, y, center, 0.10, 0.064, 3.4);
  }
  block(parent, mats.antiqueBrass, frameX + facing * 0.075, 1.2, center, 0.035, 0.14, 0.024);
  block(parent, mats.frame, x - facing * 0.04, bottom, center, 0.42, 0.06, 3.66, 0.012);
  place(parent, new THREE.CylinderGeometry(0.042, 0.038, 0.085, 16), mats.sillCup,
    x, bottom + 0.073, center - 0.85);
  vase(parent, mats.sillVase, x, bottom + 0.03, center + 0.92, 0.075, 0.19);
  for (const side of [-1, 1]) {
    const sheer = place(parent, new THREE.PlaneGeometry(0.55, top - bottom), mats.sheerVoile,
      x + facing * 0.025, mid, center + side * 1.43);
    sheer.rotation.y = facing * Math.PI / 2;
    sheer.castShadow = false;
  }
  const pole = place(parent, new THREE.CylinderGeometry(0.018, 0.018, 4.9, 10),
    mats.antiqueBrass, x + facing * 0.16, top - 0.025, center);
  pole.rotation.x = Math.PI / 2;
}


// Builds BOTH luxury mansion rooms and manages instant zero-reload switching between them
export async function createRoomsManager() {
  const textures = await loadRoomTextures();
  const root = new THREE.Group();

  const floorTex = new FloorTextureSet();
  const calacatta = createCalacattaFloorTextures('#ffffff');
  const marbleTex = new MarbleTexture();
  marbleTex.update(DEFAULT_MATERIALS.sill);
  const plasterBump = createPlasterBump();
  const plasterTone = createSurfaceTexture(0.37, 13);
  // Shared customizable architectural materials across both luxury rooms
  const mats = {
    ...createInteriorMaterials(textures),
    wall: new THREE.MeshStandardMaterial({
      color: '#dfd6c7',
      map: plasterTone,
      roughness: 0.86,
      bumpMap: plasterBump,
      bumpScale: 0.005,
    }),
    nicheBack: new THREE.MeshStandardMaterial({
      color: '#856244',
      map: createSurfaceTexture(0.48, 15),
      roughness: 0.88,
    }),
    trim: new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.34 }),
    ceiling: new THREE.MeshStandardMaterial({ color: '#f0ebe1', map: plasterTone, roughness: 0.90 }),
    floor: new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      map: calacatta.map,
      roughnessMap: calacatta.roughnessMap,
      roughness: 0.85,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
    }),
    stone: new THREE.MeshStandardMaterial({ map: marbleTex.map, roughness: 0.3 }),
    metal: new THREE.MeshStandardMaterial({
      color: METALS.brass.color,
      metalness: METALS.brass.metalness,
      roughness: METALS.brass.roughness,
    }),
    iron: new THREE.MeshStandardMaterial({ color: '#1b1a1d', metalness: 0.72, roughness: 0.32 }),
    curtain: new THREE.MeshStandardMaterial({ color: '#b79b7e', map: createSurfaceTexture(0.26, 24), roughness: 0.92, side: THREE.DoubleSide }),
    sheerVoile: new THREE.MeshPhysicalMaterial({
      color: '#fcfaf5',
      roughness: 0.90,
      transparent: true,
      opacity: 0.18, depthWrite: false,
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
    frame: new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.36 }),
    door: new THREE.MeshStandardMaterial({ color: DEFAULT_MATERIALS.door, roughness: 0.45 }),
    doorGlass: new THREE.MeshStandardMaterial({ color: '#394046', roughness: 0.18, metalness: 0.28 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#61432a', metalness: 0.68, roughness: 0.32 }),
    darkFluted: new THREE.MeshStandardMaterial({ color: '#242629', roughness: 0.44, metalness: 0.18 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#eee5d5', roughness: 0.38 }),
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
    backWall.castShadow = frontWall.castShadow = rightWall.castShadow = true;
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

    // Window mullions
    const lFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.85, 0.07), mats.frame);
    lFrame.position.set(-hw - 0.12, 3.25, -0.8);
    const lMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.6), mats.frame);
    lMid.position.set(-hw - 0.12, 2.75, -0.8);
    lFrame.castShadow = lMid.castShadow = true;
    stairRoom.add(lFrame, lMid);
    for (const z of [-1.46, -0.14]) {
      block(stairRoom, mats.frame, -hw - 0.12, 2.65, z, 0.07, 3.6, 0.045);
    }
    block(stairRoom, mats.frame, -hw - 0.12, 4.45, -0.8, 0.07, 0.055, 2.6);
    block(stairRoom, mats.trim, -hw - 0.06, 0.84, -0.8, 0.45, 0.095, 2.85);
    const fan = new THREE.TorusGeometry(1.3, 0.065, 10, 44, Math.PI);
    place(stairRoom, fan, mats.trim, -hw, 4.45, -0.8).rotation.y = Math.PI / 2;

    block(stairRoom, mats.antiqueBrass, -hw - 0.065, 2.62, -0.8, 0.03, 0.14, 0.024);
    const glass = place(stairRoom, new THREE.ShapeGeometry(new THREE.Shape(lwHole.getPoints(32))), mats.windowGlass, -hw - 0.18, 0, 0);
    glass.rotation.y = Math.PI / 2;
    glass.castShadow = false;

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
    ceilSlab.castShadow = true;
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
    cSoffit.castShadow = true;
    stairRoom.add(cSoffit);

    // Keep the base of the walls grounded when the floor material changes.
    for (const side of [-1, 1]) {
      block(stairRoom, mats.trim, side * (hw - 0.04), 0.095, 0, 0.08, 0.19, d);
    }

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
    coveLights.push({ light: coveL1, base: 9 });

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
    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.48), mats.walnut);
    consoleTop.position.set(-2.32, 0.84, -hd + 2.58);
    const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.40), mats.walnut);
    consoleBody.position.set(-2.32, 0.41, -hd + 2.56);
    const consoleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.42), mats.metal);
    consoleTrim.position.set(-2.32, 0.78, -hd + 2.56);
    stairRoom.add(alcoveFrame, alcoveBack, alcoveLed, consoleTop, consoleBody, consoleTrim);
    addContact(stairRoom, -2.32, -hd + 2.62, 1.87, 0.9);
    addSconce(stairRoom, mats, -2.32, 1.94, -hd + 2.39);

    // Real Openwork Gilded Oval-and-Grid Partition Screen inside Central Arch (Photo #1!)
    const scrZ = -hd + 0.55;
    const scrGroup = new THREE.Group();
    scrGroup.position.set(0.05, 1.32, scrZ);
    // Warm sunlit dining gallery backdrop behind the gilded screen
    const galleryGlow = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.48, 0.04), mats.coveWarmWash);
    galleryGlow.position.set(0, 0, -0.35);
    const scrOuter = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.28, 0.06), mats.trim);
    scrOuter.position.set(0, 0, -0.18);
    const scrRecess = new THREE.Mesh(new THREE.BoxGeometry(2.02, 2.04, 0.07), mats.coveWarmWash);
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
      const sy = (i + 1) * mezY / stepCount - 0.154;
      const sx = THREE.MathUtils.lerp(3.04, 1.48, Math.pow(u, 0.85)) + Math.sin(u * Math.PI) * 0.36;
      const sz = THREE.MathUtils.lerp(2.48, -hd + 2.39, u);
      const rot = THREE.MathUtils.lerp(0.05, 0.48, u);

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

    // The middle panel frames the landscape above the gallery rail.
    [-2.45, 0, 2.45].forEach((x) => addMoldingBox(stairRoom, x, 4.67, -hd, 2.31, 2.31, 0.038, mats.trim));
    for (const x of [-2.45, 2.45]) {
      addSconce(stairRoom, mats, x, 4.74, -hd);
    }
    for (const z of [-1.25, 1.05, 3.35]) {
      addMoldingBox(stairRoom, hw, 3.23, z, 2.05, 4.84, 0.04, mats.trim, -Math.PI / 2);
    }
  }
  root.add(stairRoom);

  // ══════════════════════════════════════════════════════════════════════════
  // ROOM 2: LUXURY DOUBLE-VOLUME GRAND LIVING SALON (Photo #2)
  // ══════════════════════════════════════════════════════════════════════════
  const livingRoom = new THREE.Group();
  let salonWallDecor;
  {
    const { w, h, d } = ROOM_SPECS.living;
    const hw = w / 2, hd = d / 2;

    // Customizable stone or parquet under the salon rug
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, d + 0.4), mats.floor);
    fl.position.set(0, -0.08, 0); fl.receiveShadow = true; fl.userData = { surface: 'floor', tab: 'room' };
    livingRoom.add(fl);

    // Back & front walls + crisp baseboards
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    backWall.position.set(0, h / 2, -hd - 0.12); backWall.receiveShadow = true;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h, 0.24), mats.wall);
    frontWall.position.set(0, h / 2, hd + 0.12); frontWall.receiveShadow = true;
    const baseBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.04), mats.trim);
    baseBack.position.set(0, 0.08, -hd + 0.02);
    backWall.castShadow = frontWall.castShadow = true;
    livingRoom.add(backWall, frontWall, baseBack);

    salonWallDecor = addSalonWall(livingRoom, mats, -hd);

    // Tall Side Walls with Real Window Openings & Floor-to-Ceiling Sheer Draped Curtains
    const buildSideWindowWall = (xPos, rotY, flipPortal) => {
      const sh = new THREE.Shape();
      sh.moveTo(-hd - 0.2, 0); sh.lineTo(hd + 0.2, 0); sh.lineTo(hd + 0.2, h); sh.lineTo(-hd - 0.2, h); sh.closePath();
      const h1 = new THREE.Path();
      h1.moveTo(-1.65, 0.36); h1.lineTo(1.75, 0.36); h1.lineTo(1.75, h - 0.30); h1.lineTo(-1.65, h - 0.30); h1.closePath();
      sh.holes.push(h1);
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: false }), mats.wall);
      mesh.rotation.y = rotY;
      mesh.position.set(xPos, 0, 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      livingRoom.add(mesh);

      const facing = flipPortal ? -1 : 1;
      addDrapes(livingRoom, mats, xPos + facing * 0.28, h, facing);

      const portal = new THREE.RectAreaLight('#eef4ff', 1.65, 2.8, h - 0.8);
      portal.position.set(xPos + (flipPortal ? -0.35 : 0.35), h * 0.52, 0.05);
      portal.lookAt(0, h * 0.42, 0.05);
      livingRoom.add(portal);
      windowPortals.push(portal);
    };

    buildSideWindowWall(-hw - 0.28, Math.PI / 2, false);
    buildSideWindowWall(hw + 0.28, -Math.PI / 2, true);

    // Crown and base trim close off the wall returns.
    for (const side of [-1, 1]) {
      block(livingRoom, mats.trim, 0, h - 0.23, side * (hd - 0.065), w, 0.14, 0.13);
      block(livingRoom, mats.trim, side * (hw - 0.046), 0.085, 0, 0.092, 0.17, d);
    }
    // Classic architectural wainscot moldings on left wall
    [-3.7, 3.7].forEach((mz) => {
      addMoldingBox(livingRoom, -hw + 0.02, 2.35, mz, 1.99, 3.81, 0.03, mats.trim, Math.PI / 2);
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
    block(livingRoom, mats.trim, -hw + 0.62, 2.42, -hd + 0.14, 1.18, 0.18, 0.28);
    const leftStringer = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sStrPts), 16, 0.18, 6, false), mats.trim);
    const leftHandrail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sRailPts), 18, 0.028, 8, false), mats.iron);
    livingRoom.add(leftStringer, leftHandrail);

    // Dark Fluted Luxury Bar Counter along Right Wall (with real vertical fluted slats & backlit arch!)
    const barBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.04, 3.25), mats.darkFluted);
    barBody.position.set(hw - 0.48, 0.52, 0.35);
    barBody.castShadow = true; barBody.receiveShadow = true;
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.06, 3.36), mats.stone);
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
    ceilTop.castShadow = true;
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
      mesh.castShadow = true;
      return mesh;
    };
    livingRoom.add(makeCofferTier(2.35, 2.45, 0.20, h + 0.08));
    livingRoom.add(makeCofferTier(1.88, 1.98, 0.18, h + 0.26));

    // Place the strips below each recessed lip so they remain visible from the room.
    [
      [-1.85, 0, 0.055, 3.92, h + 0.16], [1.85, 0, 0.055, 3.92, h + 0.16],
      [0, -1.95, 3.74, 0.055, h + 0.16], [0, 1.95, 3.74, 0.055, h + 0.16],
    ].forEach(([x, z, bw, bd, y]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, bd), mats.coveLed);
      strip.position.set(x, y, z);
      livingRoom.add(strip);
    });

    for (const side of [-1, 1]) {
      block(livingRoom, mats.coveLed, side * 2.33, h - 0.086, 0, 0.056, 0.035, 4.86).castShadow = false;
      block(livingRoom, mats.coveLed, 0, h - 0.086, side * 2.43, 4.66, 0.035, 0.056).castShadow = false;
    }
    const coveL2 = new THREE.PointLight('#ffc468', 11.5, 16, 1.5);
    coveL2.position.set(0, h - 0.15, -0.25);
    livingRoom.add(coveL2);
    coveLights.push({ light: coveL2, base: 7.6 });
  }
  root.add(livingRoom);

  // Extruded profiles use world units for UVs. Fit the plaster texture across
  // each entire face before the side-wall and ceiling transforms are applied.
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.receiveShadow = true;
    const geometry = object.geometry;
    if (geometry.type !== 'ExtrudeGeometry' && geometry.type !== 'ShapeGeometry') return;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = (position.getX(i) - min.x) / (max.x - min.x);
      const v = (position.getY(i) - min.y) / (max.y - min.y);
      uv.setXY(i, u, v);
    }
  });

  // Mount lush sunlit European villa garden outside BOTH rooms' windows!
  const garden = createOutdoorGarden(textures.olive, textures.vista);
  root.add(garden.root);

  // Mount luxury interior furnishings matching BOTH reference photos (toggleable!)
  const stairFurniture = createStaircaseFurniture(mats, -ROOM_SPECS.staircase.d / 2);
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

  function setRoom(id) {
    activeRoomId = roomGroups[id] ? id : 'staircase';
    Object.entries(roomGroups).forEach(([k, g]) => { g.visible = k === activeRoomId; });
    return ROOM_SPECS[activeRoomId];
  }

  function setCoveLight(on, hex, br) {
    const c = new THREE.Color(hex);
    mats.silk.emissive.copy(c);
    mats.silk.emissiveIntensity = on ? 0.52 * br : 0;
    mats.sconceGlow.color.copy(c);
    mats.sconceGlow.opacity = on ? 0.27 * Math.sqrt(br) : 0;
    mats.coveLed.emissive.copy(c);
    mats.coveLed.emissiveIntensity = on ? 3.5 * Math.sqrt(br) : 0;
    mats.coveWarmWash.emissive.copy(c);
    mats.coveWarmWash.emissiveIntensity = on ? 0.46 * br : 0;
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
    mats.velvet.color.set(mState.sofa);
    mats.piping.color.set(mState.sofa).multiplyScalar(0.56);
    mats.linen.color.set(mState.chair);
    mats.clay.color.set(mState.accent);
    mats.curtain.color.set(mState.curtain);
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
        mats.floor.color.set(mState.floor);
        mats.floor.map = calacatta.map;
        mats.floor.roughnessMap = calacatta.roughnessMap;
        mats.floor.roughness = 0.85;
        mats.floor.clearcoat = 0.45;
      } else {
        floorTex.update(mState.floor, floorStyle);
        mats.floor.color.set('#ffffff');
        mats.floor.map = floorTex.map;
        mats.floor.roughnessMap = floorTex.roughnessMap;
        mats.floor.roughness = floorStyle === 'oak' ? 0.55 : 0.45;
        mats.floor.clearcoat = 0;
      }
      mats.floor.needsUpdate = true;
    }
  }

  return {
    root,
    mats,
    getActiveSpec: () => ROOM_SPECS[activeRoomId],
    setRoom,
    setMount(mount) { salonWallDecor.visible = mount !== 'wall'; },
    setShowFurniture,
    setDecor(decor) {
      livingFurniture.userData.styleRoom(decor);
      stairFurniture.userData.styleRoom(decor);
    },
    setCoveLight,
    setPortalDaylight,
    setVistaTime: garden.setTimeOfDay,
    applyMaterials,
  };
}
