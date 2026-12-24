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

// Procedural monochrome botanical art canvas (matching Room 2 left upper wall artwork!)
function createMonochromeArtTexture() {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 240;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 320, 240);
  ctx.strokeStyle = '#242424';
  ctx.fillStyle = '#2d2d2d';
  // Delicate ink botanical etching (palm fronds & classical garden pavilion lines)
  let s = 3321;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 18; i++) {
    const bx = 40 + rnd() * 240, by = 180 + rnd() * 45;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    const tx = bx + (rnd() - 0.5) * 90, ty = 40 + rnd() * 110;
    ctx.quadraticCurveTo((bx + tx) / 2, ty + 30, tx, ty);
    ctx.lineWidth = 1.2 + rnd() * 1.4;
    ctx.stroke();
    for (let l = 0; l < 10; l++) {
      const u = 0.25 + (l / 10) * 0.72;
      const lx = bx + (tx - bx) * u, ly = by + (ty - by) * u;
      ctx.beginPath();
      ctx.ellipse(lx + (l % 2 ? 9 : -9), ly, 12, 3.5, (l % 2 ? 0.5 : -0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural warm classical European arched wall mural (matching Room 1 upper-left mural!)
function createArchedMuralTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#624831');
  g.addColorStop(0.45, '#b68955');
  g.addColorStop(0.75, '#8f6841');
  g.addColorStop(1, '#5b4029');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  [
    ['#d9b17b', 128, 120, 95],
    ['#54663b', 55, 110, 75],
    ['#e6c79c', 142, 220, 82],
    ['#b3684c', 96, 265, 58],
    ['#d4a26a', 175, 290, 62],
  ].forEach(([col, x, y, r]) => {
    const rg = ctx.createRadialGradient(x, y, 6, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addPottedPalm(group, x, y, z, scale, mats) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.16 * scale, 0.44 * scale, 18), mats.whitePot);
  pot.position.set(x, y + 0.22 * scale, z);
  pot.castShadow = true; pot.receiveShadow = true;
  group.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.22 * scale, 0.04 * scale, 14), mats.darkWood);
  soil.position.set(x, y + 0.43 * scale, z);
  group.add(soil);

  const leafParts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const blade = new THREE.ConeGeometry(0.06 * scale, 0.56 * scale, 5);

  const fronds = 13;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + (i % 2) * 0.22;
    const tilt = 0.32 + (i % 3) * 0.24;
    const len = (0.72 + (i % 3) * 0.18) * scale;
    q.setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ'));
    const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    m.compose(
      p.set(x + dir.x * len * 0.5, y + 0.44 * scale + dir.y * len * 0.5, z + dir.z * len * 0.5),
      q,
      s.set(1.2, len / (0.56 * scale), 0.28)
    );
    leafParts.push(prep(blade, m));
  }
  blade.dispose();
  const foliage = new THREE.Mesh(mergeGeometries(leafParts, false), mats.foliage);
  foliage.castShadow = true;
  group.add(foliage);
  leafParts.forEach((g) => g.dispose());
}

function addFloralBouquet(group, x, y, z, scale, mats, vaseMat) {
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * scale, 0.11 * scale, 0.26 * scale, 16), vaseMat);
  vase.position.set(x, y + 0.13 * scale, z);
  vase.castShadow = true;
  group.add(vase);

  const flParts = [];
  const lfParts = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const petal = new THREE.DodecahedronGeometry(0.052 * scale, 0);
  const leaf = new THREE.ConeGeometry(0.036 * scale, 0.22 * scale, 5);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = (0.04 + (i % 3) * 0.055) * scale;
    const h = (0.28 + (i % 3) * 0.065) * scale;
    m.compose(p.set(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r), q.setFromEuler(new THREE.Euler(0.3, a, 0)), s.set(1, 0.85, 1));
    flParts.push(prep(petal, m));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    q.setFromEuler(new THREE.Euler(0.75, a, 0, 'YXZ'));
    m.compose(p.set(x + Math.cos(a) * 0.11 * scale, y + 0.27 * scale, z + Math.sin(a) * 0.11 * scale), q, s.set(1.1, 1, 0.3));
    lfParts.push(prep(leaf, m));
  }
  petal.dispose(); leaf.dispose();

  const flowers = new THREE.Mesh(mergeGeometries(flParts, false), mats.whiteBlossom);
  const leaves = new THREE.Mesh(mergeGeometries(lfParts, false), mats.foliage);
  group.add(flowers, leaves);
  flParts.forEach((g) => g.dispose());
  lfParts.forEach((g) => g.dispose());
}

// Builds signature luxury furnishings for Room 2 (Living Salon — matching Photo #1!)
export function createLivingFurniture(sharedMats) {
  const group = new THREE.Group();

  const mats = {
    oliveVelvet: new THREE.MeshStandardMaterial({ color: '#5c6936', roughness: 0.86 }),
    oliveDark: new THREE.MeshStandardMaterial({ color: '#3f4a24', roughness: 0.90 }),
    greyVelvet: new THREE.MeshStandardMaterial({ color: '#aba7ad', roughness: 0.84 }),
    ebonyFrame: new THREE.MeshStandardMaterial({ color: '#222124', roughness: 0.36, metalness: 0.12 }),
    pillowBlush: new THREE.MeshStandardMaterial({ color: '#bfa19b', roughness: 0.84 }),
    pillowTaupe: new THREE.MeshStandardMaterial({ color: '#9c8675', roughness: 0.82 }),
    pillowIvory: new THREE.MeshStandardMaterial({ color: '#ede7dc', roughness: 0.78 }),
    silverLeaf: new THREE.MeshStandardMaterial({ color: '#d4d0c7', metalness: 0.72, roughness: 0.26 }),
    mirrorTop: new THREE.MeshStandardMaterial({ color: '#3b3733', metalness: 0.88, roughness: 0.06 }),
    gold: sharedMats.metal,
    stoolSeat: new THREE.MeshStandardMaterial({ color: '#b9aea4', roughness: 0.82 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#39612d', roughness: 0.72 }),
    whiteBlossom: new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.65 }),
    whitePot: new THREE.MeshStandardMaterial({ color: '#efeae0', roughness: 0.34 }),
    darkVase: new THREE.MeshStandardMaterial({ color: '#333634', metalness: 0.28, roughness: 0.32 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.45 }),
    crystalVase: new THREE.MeshPhysicalMaterial({ color: '#eef4f8', metalness: 0.15, roughness: 0.08, transparent: true, opacity: 0.65 }),
    monoArt: new THREE.MeshStandardMaterial({ map: createMonochromeArtTexture(), roughness: 0.65 }),
  };

  // ── 1. Iconic Curved Tufted Olive-Green Velvet Center Sofa (Photo #1!) ───
  const sofa = new THREE.Group();
  sofa.position.set(0.0, 0.0, -0.35);
  // Semicircular plush olive velvet seat deck & pleated skirt
  const seatArch = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.42, 0.24, 36, 1, false, -Math.PI * 0.56, Math.PI * 1.12), mats.oliveVelvet);
  seatArch.scale.set(1.12, 1, 0.88);
  seatArch.position.set(0, 0.34, 0.0);
  seatArch.castShadow = true; seatArch.receiveShadow = true;

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.38, 0.22, 36, 1, false, -Math.PI * 0.56, Math.PI * 1.12), mats.oliveDark);
  skirt.scale.set(1.12, 1, 0.88);
  skirt.position.set(0, 0.11, 0.0);
  skirt.castShadow = true; skirt.receiveShadow = true;

  // Center tufted curved camelback sofa backrest
  const backGeo = new THREE.BoxGeometry(1.88, 0.72, 0.44);
  const back = new THREE.Mesh(backGeo, mats.oliveVelvet);
  back.position.set(0, 0.76, -0.34);
  back.castShadow = true; back.receiveShadow = true;
  const backRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.88, 16), mats.oliveVelvet);
  backRoll.rotation.z = Math.PI / 2;
  backRoll.position.set(0, 1.10, -0.34);
  backRoll.castShadow = true;
  sofa.add(skirt, seatArch, back, backRoll);

  // 7 plush puffy silk & velvet throw pillows nested organically along the curved olive sofa!
  const pillowSpecs = [
    [-0.82, 0.58, 0.14, 0.16, 0.38, 0.08, mats.pillowTaupe],
    [-0.50, 0.62, -0.02, 0.12, 0.20, -0.06, mats.pillowBlush],
    [-0.16, 0.64, -0.08, 0.10, 0.06, 0.05, mats.pillowTaupe],
    [0.20, 0.63, -0.06, 0.12, -0.12, -0.05, mats.pillowBlush],
    [0.54, 0.60, 0.04, 0.15, -0.28, 0.06, mats.pillowBlush],
    [0.84, 0.56, 0.20, 0.18, -0.44, -0.08, mats.pillowIvory],
    [-1.02, 0.54, 0.36, 0.20, 0.58, 0.07, mats.pillowIvory],
  ];
  const pilGeo = new THREE.SphereGeometry(0.22, 16, 12);
  pilGeo.scale(1.02, 0.90, 0.42);
  pillowSpecs.forEach(([px, py, pz, rx, ry, rz, mat]) => {
    const pl = new THREE.Mesh(pilGeo, mat);
    pl.position.set(px, py, pz);
    pl.rotation.set(rx, ry, rz);
    pl.castShadow = true;
    sofa.add(pl);
  });
  group.add(sofa);

  // ── 2. Round Mirrored & Beaded-Silver Coffee Table + Floral Bouquet & Tray ─
  const ct = new THREE.Group();
  ct.position.set(-0.04, 0, 1.05);
  const ctTop = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.024, 36), mats.mirrorTop);
  ctTop.position.y = 0.455; ctTop.receiveShadow = true;
  const ctRim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.036, 10, 40), mats.silverLeaf);
  ctRim.rotation.x = Math.PI / 2; ctRim.position.y = 0.445;
  const ctApron = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.58, 0.07, 36, 1, true), mats.silverLeaf);
  ctApron.position.y = 0.41;
  const ctRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 8, 32), mats.silverLeaf);
  ctRing.rotation.x = Math.PI / 2; ctRing.position.y = 0.14;
  ct.add(ctTop, ctRim, ctApron, ctRing);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.43, 10), mats.silverLeaf);
    leg.position.set(Math.cos(a) * 0.54, 0.215, Math.sin(a) * 0.54);
    leg.castShadow = true;
    ct.add(leg);
  }
  // White floral crystal vase + golden decorative tray & art books on table!
  addFloralBouquet(ct, -0.22, 0.468, -0.04, 1.05, mats, mats.crystalVase);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.028, 24), mats.gold);
  tray.position.set(0.18, 0.482, 0.08);
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.032, 0.15), mats.pillowIvory);
  book1.position.set(0.18, 0.51, 0.08); book1.rotation.y = 0.25;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.09), mats.ebonyFrame);
  box.position.set(0.18, 0.555, 0.08); box.rotation.y = 0.25;
  ct.add(tray, book1, box);
  group.add(ct);

  // ── 3. Pair of Classic French Silver-Grey Velvet Armchairs (Photo #1!) ───
  const buildArmchair = (x, z, rotY) => {
    const ch = new THREE.Group();
    ch.position.set(x, 0, z);
    ch.rotation.y = rotY;

    // Carved dark ebony base & 4 cabriole legs
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.72), mats.ebonyFrame);
    base.position.set(0, 0.30, 0); base.castShadow = true;
    [[-0.33, -0.30], [0.33, -0.30], [-0.33, 0.30], [0.33, 0.30]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.28, 8), mats.ebonyFrame);
      leg.position.set(lx, 0.14, lz); leg.castShadow = true;
      ch.add(leg);
    });
    // Thick tufted silver-grey velvet seat cushion (soft rounded pillowed silhouette)
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.16, 20), mats.greyVelvet);
    seat.scale.set(1.02, 1, 0.94);
    seat.position.set(0, 0.42, 0.02); seat.castShadow = true; seat.receiveShadow = true;
    // Sculpted arched Louis medallion backrest (curved top + dark ebony carved molding!)
    const backShape = new THREE.Shape();
    backShape.moveTo(-0.36, 0); backShape.lineTo(0.36, 0);
    backShape.lineTo(0.36, 0.38); backShape.absarc(0, 0.38, 0.36, 0, Math.PI, false); backShape.closePath();
    const bFrame = new THREE.Mesh(new THREE.ExtrudeGeometry(backShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), mats.ebonyFrame);
    bFrame.position.set(0, 0.36, -0.33); bFrame.rotation.x = -0.12; bFrame.castShadow = true;
    const bPad = new THREE.Mesh(new THREE.ExtrudeGeometry(backShape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), mats.greyVelvet);
    bPad.scale.set(0.86, 0.88, 1);
    bPad.position.set(0, 0.39, -0.30); bPad.rotation.x = -0.12; bPad.castShadow = true;
    // Soft rolled velvet armrests
    [-0.34, 0.34].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.56, 12), mats.greyVelvet);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(ax, 0.58, -0.02); arm.castShadow = true;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 8), mats.ebonyFrame);
      post.position.set(ax, 0.46, 0.22);
      ch.add(arm, post);
    });
    const acPil = new THREE.Mesh(pilGeo, mats.pillowTaupe);
    acPil.scale.set(0.82, 0.82, 0.82);
    acPil.position.set(0, 0.58, -0.12); acPil.rotation.x = 0.22;
    ch.add(base, seat, bFrame, bPad, acPil);
    group.add(ch);
  };
  buildArmchair(-1.68, 1.56, 0.72);
  buildArmchair(1.64, 1.50, -0.82);

  // ── 4. Four Champagne-Gold Swivel Bar Stools + Bar Orchid Vase (Photo #1!) ─
  [-0.95, -0.06, 0.82, 1.72].forEach((sz) => {
    const st = new THREE.Group();
    st.position.set(2.82, 0, sz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 20), mats.gold);
    foot.position.y = 0.015;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.68, 12), mats.gold);
    stem.position.y = 0.36; stem.castShadow = true;
    const fRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 8, 22), mats.gold);
    fRing.rotation.x = Math.PI / 2; fRing.position.y = 0.28;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.08, 22), mats.stoolSeat);
    seat.position.y = 0.72; seat.castShadow = true;
    const backArc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.048, 10, 20, Math.PI * 0.95), mats.stoolSeat);
    backArc.rotation.x = Math.PI / 2;
    backArc.rotation.z = -Math.PI * 0.48;
    backArc.position.set(-0.04, 0.96, 0);
    // Gold struts supporting curved backrest
    [-0.14, 0.14].forEach((bz) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), mats.gold);
      strut.position.set(-0.18, 0.84, bz);
      st.add(strut);
    });
    st.add(foot, stem, fRing, seat, backArc);
    group.add(st);
  });
  // Sculptural floral vase on the right bar counter
  addFloralBouquet(group, 3.60, 1.10, 0.25, 1.35, mats, mats.darkVase);

  // ── 5. Left Chrome Console Table + Botanical Vessels + Monochrome Wall Art ─
  const con = new THREE.Group();
  con.position.set(-3.38, 0, 1.65);
  const conTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 28), mats.silverLeaf);
  conTop.position.y = 0.78; conTop.castShadow = true;
  const conBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24), mats.silverLeaf);
  conBase.position.y = 0.02;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 8), mats.silverLeaf);
    leg.position.set(Math.cos(a) * 0.26, 0.40, Math.sin(a) * 0.26);
    con.add(leg);
  }
  addFloralBouquet(con, -0.08, 0.80, 0.04, 1.45, mats, mats.ebonyFrame);
  con.add(conTop, conBase);
  group.add(con);

  // Framed monochrome botanical artwork above left staircase (Photo #1!)
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.24, 1.54), mats.ebonyFrame);
  artFrame.position.set(-4.05, 3.35, -2.35);
  const artCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.12, 1.42), mats.monoArt);
  artCanvas.position.set(-4.04, 3.35, -2.35);
  group.add(artFrame, artCanvas);

  // Lush potted Kentia palm in back-right corner beside bar
  addPottedPalm(group, 3.32, 0, -3.15, 1.45, mats);

  return group;
}

// Builds signature luxury decor & furnishings for Room 1 (Staircase Foyer — matching Photo #2!)
export function createStaircaseFurniture(sharedMats) {
  const group = new THREE.Group();

  const mats = {
    gold: sharedMats.metal,
    bronze: new THREE.MeshStandardMaterial({ color: '#4c3825', metalness: 0.72, roughness: 0.30 }),
    darkWood: new THREE.MeshStandardMaterial({ color: '#281810', roughness: 0.34 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#2e5725', roughness: 0.72 }),
    whiteBlossom: new THREE.MeshStandardMaterial({ color: '#f6f2e8', roughness: 0.65 }),
    whitePot: new THREE.MeshStandardMaterial({ color: '#f2eee6', roughness: 0.30 }),
    iron: new THREE.MeshStandardMaterial({ color: '#1b1a1d', metalness: 0.74, roughness: 0.32 }),
    mural: new THREE.MeshStandardMaterial({ map: createArchedMuralTexture(), roughness: 0.64 }),
    trim: new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.34 }),
  };

  // 1. Lush White-Planter Parlor Palm + Ornate Black/Gold Floor Stand beside Curved Stair (Photo #2!)
  addPottedPalm(group, 2.02, 0, 0.72, 1.25, mats);
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.72, 14, 1, true), mats.iron);
  standBase.position.set(2.58, 0.36, 1.38);
  const standRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 8, 20), mats.gold);
  standRim.rotation.x = Math.PI / 2; standRim.position.set(2.58, 0.72, 1.38);
  group.add(standBase, standRim);

  // 2. Pair of Tall Brass Candlesticks & Ceramic Orchid Bowl on Left Lacquer Console Altar (Photo #2!)
  [-2.68, -1.96].forEach((cx) => {
    const cs = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.045, 0.36, 10), mats.gold);
    cs.position.set(cx, 1.06, -1.12);
    group.add(cs);
  });
  addFloralBouquet(group, -2.32, 0.88, -1.12, 0.85, mats, mats.whitePot);

  // 3. Left Foreground Bronze-Framed Glass Gallery Double Doors & Upper Arched Classical Mural (Photo #2!)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 1.65), mats.bronze);
  doorFrame.position.set(-3.75, 1.38, 1.85);
  group.add(doorFrame);
  for (let dz = 1.25; dz <= 2.45; dz += 0.40) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.65, 0.03), mats.gold);
    bar.position.set(-3.74, 1.38, dz);
    group.add(bar);
  }
  // Upper-left arched classical oil mural framed in ivory & gold
  const muralFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.15, 1.48), mats.trim);
  muralFrame.position.set(-3.76, 4.35, 1.85);
  const muralCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.96, 1.30), mats.mural);
  muralCanvas.position.set(-3.75, 4.35, 1.85);
  group.add(muralFrame, muralCanvas);

  return group;
}
