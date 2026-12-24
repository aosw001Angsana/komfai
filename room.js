import * as THREE from 'three';
import { createHerringboneTextures, createPlasterBump, createRugTexture } from './textures.js';

export const ROOM = { w: 5.8, h: 3.8, d: 6.4 };

// Builds a grand classical salon/dining room with two tall arched French windows,
// wainscoting wall moldings, ceiling medallion, herringbone wood floor, curtains,
// exterior garden + sky dome, dining table, chairs, console + mirror, and sunbeams.
export function createRoom() {
  const group = new THREE.Group();
  const { w, h, d } = ROOM;
  const hw = w / 2, hd = d / 2;

  const { map: floorMap, bumpMap: floorBump } = createHerringboneTextures();
  const plasterBump = createPlasterBump();
  const rugMap = createRugTexture();

  // Shared architectural materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#dfd8cb',
    roughness: 0.88,
    bumpMap: plasterBump,
    bumpScale: 0.004,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#f3efe6',
    roughness: 0.42,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#f6f2ea',
    roughness: 0.92,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMap,
    bumpMap: floorBump,
    bumpScale: 0.012,
    roughness: 0.46,
    metalness: 0.04,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#f0ece4',
    roughness: 0.22,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d9b56c',
    metalness: 0.92,
    roughness: 0.24,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: '#4f3120',
    roughness: 0.42,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: '#e5ddd0',
    roughness: 0.92,
  });
  const curtainMat = new THREE.MeshPhysicalMaterial({
    color: '#f6f2e9',
    roughness: 0.92,
    transmission: 0.28,
    thickness: 0.02,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#eef6ff',
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.92,
    transparent: true,
    opacity: 0.22,
    ior: 1.5,
  });

  // ── 1. Floor & Ceiling ───────────────────────────────────────────────────
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.14, d + 0.4), floorMat);
  floor.position.set(0, -0.07, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.18, d + 0.4), ceilingMat);
  ceiling.position.set(0, h + 0.09, 0);
  ceiling.receiveShadow = true;
  ceiling.castShadow = true;
  group.add(ceiling);

  // Ornate stepped ceiling medallion around chandelier (x=0, z=0)
  const medGroup = new THREE.Group();
  medGroup.position.set(0, h, 0);
  const rings = [
    [0.62, 0.014], [0.54, 0.026], [0.42, 0.036], [0.22, 0.044],
  ];
  rings.forEach(([r, th]) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.03, th, 48), trimMat);
    disc.position.y = -th / 2;
    disc.receiveShadow = true;
    medGroup.add(disc);
  });
  // Decorative bead ring on medallion
  const beadGeo = new THREE.SphereGeometry(0.015, 8, 8);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const b = new THREE.Mesh(beadGeo, trimMat);
    b.position.set(Math.cos(a) * 0.475, -0.032, Math.sin(a) * 0.475);
    medGroup.add(b);
  }
  group.add(medGroup);

  // ── 2. Back Wall with TWO Real Tall Arched French Windows ────────────────
  const wallDepth = 0.28;
  const winXs = [-1.38, 1.38];
  const winW = 1.44;
  const winR = winW / 2; // 0.72
  const sillY = 0.56;
  const springY = 2.66;  // arch starts here, top reaches 2.66 + 0.72 = 3.38

  const backShape = new THREE.Shape();
  backShape.moveTo(-hw, 0);
  backShape.lineTo(hw, 0);
  backShape.lineTo(hw, h);
  backShape.lineTo(-hw, h);
  backShape.closePath();

  winXs.forEach((cx) => {
    const hole = new THREE.Path();
    hole.moveTo(cx - winR, sillY);
    hole.lineTo(cx + winR, sillY);
    hole.lineTo(cx + winR, springY);
    hole.absarc(cx, springY, winR, 0, Math.PI, false);
    hole.closePath();
    backShape.holes.push(hole);
  });

  const backWall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(backShape, { depth: wallDepth, bevelEnabled: false, curveSegments: 32 }),
    wallMat
  );
  backWall.position.set(0, 0, -hd - wallDepth);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Window frames, mullions, arched fanlights, sills & glass
  const curtainPanels = [];

  winXs.forEach((cx) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(cx, 0, -hd - wallDepth * 0.45);

    // Marble window sill protruding inside
    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.16, 0.05, wallDepth + 0.10), marbleMat);
    sill.position.set(0, sillY - 0.015, 0.04);
    sill.castShadow = true;
    sill.receiveShadow = true;
    wGroup.add(sill);

    // Outer frame stiles (left & right vertical) + bottom rail + transom bar at arch spring
    const frameT = 0.055;
    const frameD = 0.09;
    const rectH = springY - sillY;
    [-winR + frameT / 2, winR - frameT / 2].forEach((x) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(frameT, rectH, frameD), trimMat);
      post.position.set(x, sillY + rectH / 2, 0);
      post.castShadow = true;
      wGroup.add(post);
    });

    // Bottom & transom bars
    [sillY + frameT / 2, springY].forEach((y) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(winW, frameT, frameD), trimMat);
      bar.position.set(0, y, 0);
      bar.castShadow = true;
      wGroup.add(bar);
    });

    // Arch outer casing
    const archCurve = new THREE.TorusGeometry(winR - frameT / 2, frameT / 2, 10, 32, Math.PI);
    const archTrim = new THREE.Mesh(archCurve, trimMat);
    archTrim.position.set(0, springY, 0);
    archTrim.castShadow = true;
    wGroup.add(archTrim);

    // Inner French mullions (central vertical + 2 horizontal + 3 radial fanlight spokes)
    const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.036, rectH, 0.05), trimMat);
    centerMullion.position.set(0, sillY + rectH / 2, 0);
    centerMullion.castShadow = true;
    wGroup.add(centerMullion);

    [sillY + rectH * 0.34, sillY + rectH * 0.67].forEach((y) => {
      const muntin = new THREE.Mesh(new THREE.BoxGeometry(winW - frameT, 0.024, 0.036), trimMat);
      muntin.position.set(0, y, 0);
      muntin.castShadow = true;
      wGroup.add(muntin);
    });

    // Fanlight inner arch + 3 spokes
    const innerArch = new THREE.Mesh(new THREE.TorusGeometry(winR * 0.44, 0.012, 8, 24, Math.PI), trimMat);
    innerArch.position.set(0, springY, 0);
    innerArch.castShadow = true;
    wGroup.add(innerArch);

    [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75].forEach((ang) => {
      const len = winR - frameT * 0.6;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, len, 0.032), trimMat);
      spoke.position.set(Math.cos(ang) * len * 0.5, springY + Math.sin(ang) * len * 0.5, 0);
      spoke.rotation.z = ang - Math.PI / 2;
      spoke.castShadow = true;
      wGroup.add(spoke);
    });

    // Clear glass pane (no shadow casting so sunlight shines through!)
    const gShape = new THREE.Shape();
    gShape.moveTo(-winR + 0.02, sillY + 0.02);
    gShape.lineTo(winR - 0.02, sillY + 0.02);
    gShape.lineTo(winR - 0.02, springY);
    gShape.absarc(0, springY, winR - 0.02, 0, Math.PI, false);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(gShape, 24), glassMat);
    glass.position.z = -0.01;
    wGroup.add(glass);

    // Brass curtain rod & pleated sheer curtains
    const rodY = 3.54;
    const rodZ = wallDepth * 0.45 + 0.10;
    const rodW = winW + 0.44;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, rodW, 14), brassMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, rodY, rodZ);
    wGroup.add(rod);
    [-rodW / 2, rodW / 2].forEach((rx) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), brassMat);
      cap.position.set(rx, rodY, rodZ);
      wGroup.add(cap);
    });

    // Two pleated curtain panels per window (left & right)
    const cH = rodY - 0.02;
    const cGeo = new THREE.PlaneGeometry(0.92, cH, 24, 2);
    const pos = cGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setZ(i, Math.sin(px * 26) * 0.032);
    }
    cGeo.computeVertexNormals();

    [-1, 1].forEach((side) => {
      const mesh = new THREE.Mesh(cGeo, curtainMat);
      mesh.position.set(side * (winR + 0.08), cH / 2 + 0.01, rodZ - 0.01);
      mesh.scale.x = 0.44; // open by default
      mesh.receiveShadow = true;
      wGroup.add(mesh);
      curtainPanels.push({ mesh, side, openX: side * (winR + 0.08), closedX: side * (winR * 0.48) });
    });

    group.add(wGroup);
  });

  // ── 3. Left, Right & Front Walls + Classical Wainscoting & Crown Molding ─
  function makeWall(width, x, z, rotY, panelCount) {
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    wg.rotation.y = rotY;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, h, 0.22), wallMat);
    slab.position.set(0, h / 2, -0.11);
    slab.receiveShadow = true;
    slab.castShadow = true;
    wg.add(slab);

    // Baseboard, chair rail & stepped crown molding
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.026), trimMat);
    base.position.set(0, 0.08, 0.013);
    base.receiveShadow = true;
    wg.add(base);

    const chair = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.028), trimMat);
    chair.position.set(0, 0.96, 0.014);
    chair.receiveShadow = true;
    wg.add(chair);

    const crown1 = new THREE.Mesh(new THREE.BoxGeometry(width, 0.11, 0.055), trimMat);
    crown1.position.set(0, h - 0.055, 0.027);
    wg.add(crown1);
    const crown2 = new THREE.Mesh(new THREE.BoxGeometry(width, 0.055, 0.095), trimMat);
    crown2.position.set(0, h - 0.027, 0.047);
    wg.add(crown2);

    // Picture-frame wall molding boxes (upper & lower)
    if (panelCount > 0) {
      const usable = width - 0.56;
      const gap = 0.20;
      const pw = (usable - gap * (panelCount - 1)) / panelCount;
      for (let i = 0; i < panelCount; i++) {
        const px = -usable / 2 + pw / 2 + i * (pw + gap);
        addMoldingRect(wg, px, 0.56, pw, 0.56, 0.022, wallMat);
        addMoldingRect(wg, px, 2.34, pw, 2.24, 0.024, wallMat);
      }
    }

    group.add(wg);
    return wg;
  }

  function addMoldingRect(parent, cx, cy, rw, rh, t, mat) {
    const d = 0.018;
    const topB = new THREE.Mesh(new THREE.BoxGeometry(rw, t, d), mat);
    topB.position.set(cx, cy + rh / 2, d / 2);
    const botB = topB.clone();
    botB.position.y = cy - rh / 2;
    const leftB = new THREE.Mesh(new THREE.BoxGeometry(t, rh, d), mat);
    leftB.position.set(cx - rw / 2, cy, d / 2);
    const rightB = leftB.clone();
    rightB.position.x = cx + rw / 2;
    parent.add(topB, botB, leftB, rightB);
  }

  makeWall(d, -hw, 0, Math.PI / 2, 4);    // Left wall
  makeWall(d, hw, 0, -Math.PI / 2, 4);    // Right wall
  makeWall(w, 0, hd, Math.PI, 3);         // Front wall (behind default camera)

  // Baseboard & crown molding on back wall (around windows)
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.026), trimMat);
  backBase.position.set(0, 0.08, -hd + 0.013);
  const backCrown1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, 0.055), trimMat);
  backCrown1.position.set(0, h - 0.055, -hd + 0.027);
  const backCrown2 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.095), trimMat);
  backCrown2.position.set(0, h - 0.027, -hd + 0.047);
  group.add(backBase, backCrown1, backCrown2);

  // Center pier decorative molding between the two windows
  addMoldingRect(group, 0, 2.05, 0.72, 2.35, 0.024, wallMat);
  group.children.slice(-4).forEach((m) => { m.position.z = -hd + 0.009; });

  // ── 4. Dining Table, Area Rug, Chairs & Console Mirror ───────────────────
  // Woven rug centered under the chandelier
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.014, 2.5),
    new THREE.MeshStandardMaterial({ map: rugMap, roughness: 0.96 })
  );
  rug.position.set(0, 0.007, 0.05);
  rug.receiveShadow = true;
  group.add(rug);

  // Elegant oval/rounded walnut dining table directly below the chandelier
  const table = new THREE.Group();
  table.position.set(0, 0, 0.05);

  const tTopShape = new THREE.Shape();
  const tw = 1.08, td = 0.54, tr = 0.36;
  tTopShape.moveTo(-tw + tr, -td);
  tTopShape.lineTo(tw - tr, -td);
  tTopShape.quadraticCurveTo(tw, -td, tw, -td + tr);
  tTopShape.lineTo(tw, td - tr);
  tTopShape.quadraticCurveTo(tw, td, tw - tr, td);
  tTopShape.lineTo(-tw + tr, td);
  tTopShape.quadraticCurveTo(-tw, td, -tw, td - tr);
  tTopShape.lineTo(-tw, -td + tr);
  tTopShape.quadraticCurveTo(-tw, -td, -tw + tr, -td);

  const tableTop = new THREE.Mesh(
    new THREE.ExtrudeGeometry(tTopShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3 }),
    walnutMat
  );
  tableTop.rotation.x = Math.PI / 2;
  tableTop.position.y = 0.78;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  table.add(tableTop);

  // Fluted twin pedestal bases with brass collars
  [-0.56, 0.56].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 24), walnutMat);
    col.position.set(px, 0.37, 0);
    col.castShadow = true;
    col.receiveShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 24), brassMat);
    foot.position.set(px, 0.02, 0);
    table.add(col, foot);
  });

  // Ceramic centerpiece bowl & botanical stem on the table
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), marbleMat);
  bowl.position.set(0, 0.90, 0);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  table.add(bowl);

  const stemMat = new THREE.MeshStandardMaterial({ color: '#455e43', roughness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), stemMat);
    leaf.scale.set(1.3, 0.5, 0.8);
    leaf.position.set(Math.cos(a) * 0.11, 0.91 + (i % 2) * 0.04, Math.sin(a) * 0.10);
    leaf.rotation.set(0.3, a, 0.4);
    leaf.castShadow = true;
    table.add(leaf);
  }
  group.add(table);

  // 4 Minimalist curved-back dining chairs tucked around the table
  function makeChair(x, z, rotY) {
    const ch = new THREE.Group();
    ch.position.set(x, 0, z);
    ch.rotation.y = rotY;

    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.055, 22), fabricMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    seat.receiveShadow = true;
    ch.add(seat);

    // Curved backrest arc
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.24, 22, 1, true, -Math.PI * 0.42, Math.PI * 0.84), fabricMat);
    back.material = fabricMat.clone();
    back.material.side = THREE.DoubleSide;
    back.position.set(0, 0.69, -0.02);
    back.castShadow = true;
    ch.add(back);

    // 4 tapered legs
    [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.45, 10), walnutMat);
      leg.position.set(lx, 0.225, lz);
      leg.castShadow = true;
      ch.add(leg);
    });
    // Backrest support posts
    [-0.14, 0.14].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.26, 10), walnutMat);
      post.position.set(lx, 0.58, -0.15);
      ch.add(post);
    });

    group.add(ch);
  }

  makeChair(-0.46, -0.58, 0.12);
  makeChair(0.46, -0.58, -0.12);
  makeChair(-0.46, 0.68, Math.PI - 0.12);
  makeChair(0.46, 0.68, Math.PI + 0.12);

  // Sideboard console & grand arched brass mirror on the left wall
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-hw + 0.24, 0, 0.1);
  consoleGroup.rotation.y = Math.PI / 2;

  const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.42), marbleMat);
  cTop.position.y = 0.84;
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.38), walnutMat);
  cBody.position.y = 0.54;
  cBody.castShadow = true;
  cBody.receiveShadow = true;
  consoleGroup.add(cTop, cBody);
  [-0.66, 0.66].forEach((lx) => {
    [-0.14, 0.14].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 0.26, 10), brassMat);
      leg.position.set(lx, 0.13, lz);
      consoleGroup.add(leg);
    });
  });

  // Arched mirror above console
  const mShape = new THREE.Shape();
  mShape.moveTo(-0.44, 0);
  mShape.lineTo(0.44, 0);
  mShape.lineTo(0.44, 0.92);
  mShape.absarc(0, 0.92, 0.44, 0, Math.PI, false);
  const mirrorMat = new THREE.MeshStandardMaterial({ color: '#d8e0e6', metalness: 0.96, roughness: 0.05 });
  const mirrorPane = new THREE.Mesh(new THREE.ShapeGeometry(mShape, 24), mirrorMat);
  mirrorPane.position.set(0, 1.04, -0.18);
  const mirrorBack = new THREE.Mesh(new THREE.ExtrudeGeometry(mShape, { depth: 0.025, bevelEnabled: false }), brassMat);
  mirrorBack.scale.set(1.045, 1.03, 1);
  mirrorBack.position.set(0, 1.02, -0.21);
  consoleGroup.add(mirrorBack, mirrorPane);
  group.add(consoleGroup);

  // Potted olive/ficus tree in the right-back corner near the window
  const plant = new THREE.Group();
  plant.position.set(2.38, 0, -2.58);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.15, 0.36, 20), marbleMat);
  pot.position.y = 0.18;
  pot.castShadow = true;
  pot.receiveShadow = true;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 1.15, 10), walnutMat);
  trunk.position.y = 0.86;
  trunk.rotation.z = 0.04;
  trunk.castShadow = true;
  plant.add(pot, trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: '#4d6a49', roughness: 0.85 });
  const tufts = [
    [0, 1.48, 0, 0.30], [-0.18, 1.32, 0.10, 0.22], [0.16, 1.36, -0.08, 0.24],
    [0.08, 1.66, 0.06, 0.22], [-0.12, 1.56, -0.12, 0.20], [0.18, 1.22, 0.14, 0.18],
  ];
  tufts.forEach(([x, y, z, r]) => {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foliageMat);
    f.position.set(x, y, z);
    f.castShadow = true;
    plant.add(f);
  });
  group.add(plant);

  // ── 5. Exterior View (Balcony Terrace, Cypress Garden & Dynamic Sky Dome) ─
  // Stone balcony balustrade outside the windows
  const extGroup = new THREE.Group();
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 2.0), marbleMat);
  terrace.position.set(0, -0.1, -hd - 1.2);
  extGroup.add(terrace);

  const railTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.07, 0.12), marbleMat);
  railTop.position.set(0, 0.94, -hd - 1.85);
  extGroup.add(railTop);
  for (let x = -2.8; x <= 2.81; x += 0.35) {
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.92, 10), marbleMat);
    bal.position.set(x, 0.46, -hd - 1.85);
    extGroup.add(bal);
  }

  // Distant garden hedge & Mediterranean cypress silhouettes visible through the arches
  const gardenMat = new THREE.MeshStandardMaterial({ color: '#395538', roughness: 0.95 });
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(24, 2.2, 1.6), gardenMat);
  hedge.position.set(0, 0.5, -10.5);
  extGroup.add(hedge);

  const treeSpots = [-5.2, -3.4, -2.1, 0.2, 2.4, 3.8, 5.5];
  treeSpots.forEach((tx, idx) => {
    const th = 4.6 + (idx % 3) * 1.4;
    const cyp = new THREE.Mesh(new THREE.ConeGeometry(0.62 + (idx % 2) * 0.2, th, 10), gardenMat);
    cyp.position.set(tx, th / 2 - 0.5, -12.5 - (idx % 3) * 2.2);
    extGroup.add(cyp);
  });
  group.add(extGroup);

  // Procedural Sky Dome (ShaderMaterial: smooth zenith/horizon gradient + sun/moon disc)
  const skyUniforms = {
    uTop: { value: new THREE.Color('#2c588f') },
    uHorizon: { value: new THREE.Color('#f7b579') },
    uSunDir: { value: new THREE.Vector3(-0.35, 0.24, -0.9).normalize() },
    uSunColor: { value: new THREE.Color('#ffd39a') },
    uSunGlow: { value: 1.0 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(42, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunGlow;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 1.35 + 0.08, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.62));
          float sd = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sd, 12.0) * 0.45 * uSunGlow;
          col += uSunColor * pow(sd, 220.0) * 1.6 * uSunGlow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  group.add(skyDome);

  // ── 6. Subtle Volumetric Sunbeam Shafts Coming Through the Windows ───────
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffdcb0',
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beams = new THREE.Group();
  winXs.forEach((cx) => {
    const bGeo = new THREE.PlaneGeometry(1.32, 3.6);
    const beam = new THREE.Mesh(bGeo, beamMat);
    beam.position.set(cx, 1.65, -hd + 1.45);
    beam.rotation.x = -Math.PI * 0.34;
    beams.add(beam);
  });
  group.add(beams);

  // ── Public helpers ───────────────────────────────────────────────────────
  let curtainsClosed = false;
  let curtainLerp = 0;

  function setWallColor(hex) {
    wallMat.color.set(hex);
  }

  function setCurtains(closed) {
    curtainsClosed = closed;
  }

  function update(dt) {
    const target = curtainsClosed ? 1 : 0;
    if (Math.abs(curtainLerp - target) > 0.001) {
      curtainLerp += (target - curtainLerp) * Math.min(1, dt * 6);
      curtainPanels.forEach(({ mesh, openX, closedX }) => {
        mesh.position.x = THREE.MathUtils.lerp(openX, closedX, curtainLerp);
        mesh.scale.x = THREE.MathUtils.lerp(0.44, 0.86, curtainLerp);
      });
    }
  }

  return {
    group,
    skyUniforms,
    beamMat,
    beams,
    gardenMat,
    setWallColor,
    setCurtains,
    update,
  };
}
