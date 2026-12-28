import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addContact, addPainting, addRug, block, books, place, vase } from './interior.js';
import { showSideLamps } from '../state.js';

// Each plant is a single mesh. A folded blade catches highlights along its spine.
function foliage(group, material) {
  const positions = [];
  const colors = [];
  const indices = [];

  function blade(curve, across, width, tint, steps, taper = true) {
    const start = positions.length / 3;
    const color = new THREE.Color(tint);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = curve.getPoint(u);
      const radius = taper ? width * Math.sin(Math.PI * u) ** 0.65 : width;
      for (const side of [-1, 0, 1]) {
        const point = p.clone().addScaledVector(across, radius * side);
        if (side === 0) point.y += radius * 0.32;
        positions.push(point.x, point.y, point.z);
        const brightness = (0.58 + u * 0.55) * (side === 0 ? 1.3 : 1);
        colors.push(color.r * brightness, color.g * brightness, color.b * brightness);
      }
      if (i === 0) continue;
      const k = start + i * 3;
      indices.push(k - 3, k, k - 2, k - 2, k, k + 1, k - 2, k + 1, k - 1, k - 1, k + 1, k + 2);
    }
  }

  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    place(group, geometry, material, 0, 0, 0);
  }
  return { blade, finish };
}

function addPottedPalm(group, x, z, scale, mats) {
  const palm = new THREE.Group();
  palm.position.set(x, 0, z);
  palm.scale.setScalar(scale);
  group.add(palm);
  addContact(palm, 0, 0, 1.1, 1.05);
  const pot = [[0.17, 0], [0.195, 0.02], [0.23, 0.2], [0.24, 0.44], [0.23, 0.46], [0.21, 0.46], [0.2, 0.42]];
  place(palm, new THREE.LatheGeometry(pot.map(([r, y]) => new THREE.Vector2(r, y)), 36), mats.ceramic, 0, 0, 0);
  place(palm, new THREE.CylinderGeometry(0.21, 0.21, 0.02, 28), mats.walnut, 0, 0.42, 0);

  const leaves = foliage(palm, mats.leaves);
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new THREE.Vector3(-out.z, 0, out.x);
    const reach = 0.92 - i * 0.05;
    const base = out.clone().multiplyScalar(0.09).setY(0.42);
    const bend = out.clone().multiplyScalar(reach * 0.3).setY(1.73 + 0.044 * i);
    const tip = out.clone().multiplyScalar(reach).setY(0.99 + 0.085 * i);
    const stem = new THREE.QuadraticBezierCurve3(base, bend, tip);
    leaves.blade(stem, across, 0.009, '#637438', 20, false);
    for (let j = 0; j < 14; j++) {
      const u = 0.34 + j * 0.046;
      const origin = stem.getPoint(u);
      const size = 0.09 + 0.23 * Math.sin((u - 0.24) * 4.12);
      for (const side of [-1, 1]) {
        const mid = origin.clone().addScaledVector(out, 0.04).addScaledVector(across, size * side * 0.7);
        mid.y += 0.05;
        const end = origin.clone().addScaledVector(out, 0.16).addScaledVector(across, size * side);
        end.y -= size * (0.6 + 0.24 * Math.sin(i + j));
        const color = ['#4b672e', '#72833e', '#304f31', '#536b32'][(i + j) % 4];
        leaves.blade(new THREE.QuadraticBezierCurve3(origin, mid, end), out, 0.028, color, 5);
      }
    }
  }
  leaves.finish();
}

function addBouquet(group, x, y, z, scale, mats, glaze) {
  const arrangement = new THREE.Group();
  arrangement.position.set(x, y, z);
  arrangement.scale.setScalar(scale);
  group.add(arrangement);
  vase(arrangement, glaze, 0, 0, 0, 0.115, 0.25);
  const stems = foliage(arrangement, mats.leaves);
  const flowers = [];
  const petal = new THREE.SphereGeometry(1, 7, 5).scale(0.028, 0.018, 0.04).translate(0, 0, 0.028);
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.4;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new THREE.Vector3(-out.z, 0, out.x);
    const spread = 0.05 + (i % 6) * 0.044;
    const tip = out.clone().multiplyScalar(spread).setY(0.64 - spread + 0.05 * Math.cos(i));
    const stem = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.19, 0), new THREE.Vector3(0, 0.36, 0), tip
    );
    stems.blade(stem, across, 0.0045, '#536236', 7, false);
    const base = stem.getPoint(0.57);
    const bend = base.clone().addScaledVector(out, 0.08);
    bend.y += 0.075;
    const end = base.clone().addScaledVector(out, 0.17);
    end.y += 0.035;
    stems.blade(new THREE.QuadraticBezierCurve3(base, bend, end), across, 0.038, '#627140', 6);
    for (let j = 0; j < 6; j++) {
      flowers.push(petal.clone().rotateX(-0.36).rotateY(j * Math.PI / 3).rotateZ(-spread * 3)
        .rotateY(-angle).translate(tip.x, tip.y, tip.z));
    }
  }
  stems.finish();
  place(arrangement, mergeGeometries(flowers), mats.petal, 0, 0, 0);
}

function addPillow(parent, material, x, y, z, yaw, tilt, scale = 1) {
  // Bow both faces out from a pinched seam, keeping the corners slightly raised.
  const geometry = new THREE.SphereGeometry(1, 36, 28);
  const p = geometry.attributes.position;
  const rounded = (n) => Math.sign(n) * Math.abs(n) ** 0.48;
  for (let i = 0; i < p.count; i++) {
    const u = rounded(p.getX(i));
    const v = rounded(p.getY(i));
    const bulge = Math.max(0, (1 - u * u) * (1 - v * v));
    const z = p.getZ(i) * 0.05 + Math.sign(p.getZ(i)) * bulge * 0.095;
    p.setXYZ(i, 0.237 * u * (1 + 0.19 * v * v), 0.23 * v * (1 + 0.19 * u * u), z);
  }
  geometry.computeVertexNormals();
  const pillow = place(parent, geometry, material, x, y, z);
  pillow.scale.setScalar(scale);
  pillow.rotation.set(-0.27, yaw, tilt, 'YXZ');
}

function addSofa(group, mats) {
  const sofa = new THREE.Group();
  sofa.position.set(0, 0.008, -1.3);
  group.add(sofa);
  // Arrange three upholstered sections along a shallow arc.
  for (const i of [-1, 0, 1]) {
    const section = new THREE.Group();
    section.rotation.y = -i * 0.27;
    section.position.set(i * 1.06, 0, Math.abs(i) * 0.145);
    sofa.add(section);
    addContact(section, 0, 0, 2.74, 2.07);
    block(section, mats.walnut, 0, 0.08, 0, 1.03, 0.16, 0.88, 0.06);
    block(section, mats.velvet, 0, 0.225, 0, 1.09, 0.24, 1.03, 0.1);
    block(section, mats.velvet, 0, 0.40, 0.08, 1.035, 0.215, 0.91, 0.106);
    block(section, mats.piping, 0, 0.414, 0.533, 0.84, 0.009, 0.009);
    block(section, mats.velvet, 0, 0.643, -0.395, 1.19, 0.90, 0.34, 0.165).rotation.x = -0.14;
    if (i !== 0) {
      block(section, mats.velvet, i * 0.49, 0.515, 0.014, 0.28, 0.66, 0.995, 0.136);
      addPillow(section, mats.linen, i * 0.14, 0.73, -0.05, -i * 0.4, -i * 0.12);
      addPillow(section, i < 0 ? mats.clay : mats.sage, -i * 0.161, 0.676, 0.088, -i * 0.23, i * 0.14, 0.83);
    }
  }
}

function addArmchair(group, mats, x, z, yaw) {
  const chair = new THREE.Group();
  chair.position.set(x, 0.008, z);
  chair.rotation.y = yaw;
  group.add(chair);
  addContact(chair, 0, 0, 1.98, 1.84);
  place(chair, new THREE.CylinderGeometry(0.37, 0.355, 0.14, 36), mats.walnut, 0, 0.07, 0);
  block(chair, mats.linen, 0, 0.305, 0, 0.96, 0.39, 0.9, 0.19);
  // Stretch a padded bolster down to the seat and round both arm ends.
  const path = [];
  for (let j = 0; j <= 22; j++) {
    const angle = -1.97 + j * 3.94 / 22;
    path.push(new THREE.Vector3(0.396 * Math.sin(angle), 0, -0.396 * Math.cos(angle)));
  }
  const back = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 48, 0.097, 20);
  const p = back.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const height = 0.33 - p.getZ(i) * 0.48;
    p.setY(i, 0.368 + height * (1 + p.getY(i) / 0.097) / 2);
  }
  back.computeVertexNormals();
  place(chair, back, mats.linen, 0, 0, 0);
  for (const end of [path[0], path[path.length - 1]]) {
    const pad = new THREE.SphereGeometry(0.097, 20, 16);
    const height = 0.33 - end.z * 0.48;
    pad.scale(1, height / 0.194, 0.6);
    place(chair, pad, mats.linen, end.x, 0.368 + height / 2, end.z).rotation.y = Math.sign(end.x) * 0.4;
  }
  block(chair, mats.linen, 0, 0.69, -0.24, 0.69, 0.61, 0.24, 0.117).rotation.x = -0.25;
  addPillow(chair, x < 0 ? mats.sage : mats.clay, 0, 0.64, -0.06, -0.15, 0.1, 0.72);
}

function addCoffeeTable(group, mats) {
  const table = new THREE.Group();
  table.position.set(0, 0.008, 0.33);
  group.add(table);
  addContact(table, 0, 0, 2.49, 2.04);
  const flutedBase = new THREE.CylinderGeometry(0.44, 0.5, 0.36, 192);
  const edge = flutedBase.attributes.position;
  for (let i = 0; i < edge.count; i++) {
    const factor = 1 + 0.022 * Math.cos(48 * Math.atan2(edge.getX(i), edge.getZ(i)));
    edge.setXYZ(i, edge.getX(i) * factor, edge.getY(i), edge.getZ(i) * factor);
  }
  flutedBase.computeVertexNormals();
  const pedestal = place(table, flutedBase, mats.walnut, 0, 0.18, 0);
  pedestal.scale.x = 1.22;
  const rim = place(table, new THREE.CylinderGeometry(0.62, 0.605, 0.026, 64), mats.antiqueBrass, 0, 0.37, 0);
  rim.scale.x = 1.25;
  const slab = place(table, new THREE.CylinderGeometry(0.635, 0.635, 0.064, 64), mats.stone, 0, 0.412, 0);
  slab.scale.x = 1.25;
  addContact(table, -0.27, -0.045, 0.49, 0.43, 0.444);
  addBouquet(table, -0.27, 0.444, -0.045, 1, mats, mats.celadon);
  books(table, mats, 0.23, 0.444, 0.11);
  const dish = place(table, new THREE.SphereGeometry(0.095, 24, 12), mats.antiqueBrass, 0.23, 0.605, 0.11);
  dish.scale.y = 0.39;
}

// A matched pair of turned walnut tables and pleated silk reading lamps.
function addReadingLamp(group, mats, side) {
  const stand = new THREE.Group();
  stand.position.set(2.07 * side, 0, -1.35);
  group.add(stand);
  addContact(stand, 0, 0, 1.02, 0.93);
  function turned(profile, mat) {
    const outline = profile.map(([r, y]) => new THREE.Vector2(r, y));
    place(stand, new THREE.LatheGeometry(outline, 48), mat, 0, 0, 0);
  }
  turned([[0,0],[0.235,0],[0.245,0.025],[0.23,0.05],[0.145,0.08],[0.115,0.17],
    [0.092,0.38],[0.12,0.49],[0.20,0.56],[0.277,0.59],[0.277,0.61]], mats.walnut);
  turned([[0.277,0.6],[0.28,0.61],[0.28,0.625],[0.26,0.628]], mats.antiqueBrass);
  turned([[0.26,0.624],[0.30,0.624],[0.307,0.65],[0.297,0.663],[0,0.663]], mats.stone);
  turned([[0.13,0.663],[0.133,0.682],[0.115,0.69],[0,0.69]], mats.antiqueBrass);
  vase(stand, mats.celadon, 0, 0.688, 0, 0.122, 0.305);
  place(stand, new THREE.CylinderGeometry(0.027,0.03,0.366,24), mats.antiqueBrass, 0, 1.15, 0);
  const silk = new THREE.CylinderGeometry(0.146, 0.246, 0.286, 144, 1, true);
  const v = silk.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const fold = 1 + Math.sin(Math.atan2(v.getX(i), v.getZ(i)) * 36) * 0.031;
    v.setXYZ(i, v.getX(i) * fold, v.getY(i), v.getZ(i) * fold);
  }
  silk.computeVertexNormals();
  place(stand, silk, mats.silk, 0, 1.174, 0).castShadow = false;
  for (const [r, y] of [[0.246,1.031],[0.146,1.317]]) {
    place(stand, new THREE.TorusGeometry(r, 0.005, 6, 48), mats.antiqueBrass, 0, y, 0).rotation.x = Math.PI / 2;
  }
  place(stand, new THREE.SphereGeometry(0.022, 16, 12), mats.antiqueBrass, 0, 1.331, 0);
  place(stand, new THREE.SphereGeometry(0.056, 16, 12), mats.coveLed, 0, 1.14, 0).castShadow = false;
  const pool = place(stand, new THREE.PlaneGeometry(0.58, 0.58), mats.sconceGlow, 0, 0.665, 0);
  pool.rotation.x = -Math.PI / 2;
  pool.castShadow = false;
}

function part(parent) {
  const group = new THREE.Group();
  parent.add(group);
  return group;
}

export function createLivingFurniture(mats) {
  const group = new THREE.Group();
  const rug = part(group), seating = part(group), lamps = part(group), plants = part(group);
  addRug(rug, mats, 5.0, 3.91, -0.25);
  addSofa(seating, mats);
  addCoffeeTable(seating, mats);
  const chairs = [-1, 1].map(side => {
    addReadingLamp(lamps, mats, side);
    const pivot = part(seating);
    addArmchair(pivot, mats, side * 1.75, 0.44, -side * 1.2);
    return pivot;
  });
  let activeDecor = { sideLamps: true };
  let activeMount = 'ceiling';
  const syncSideLamps = () => {
    lamps.visible = showSideLamps(activeDecor, activeMount);
  };
  group.userData.styleRoom = style => {
    activeDecor = style;
    rug.visible = style.rug;
    seating.visible = style.seating;
    syncSideLamps();
    plants.visible = style.plants;
    const [dx, dz, angle] = style.layout === 'open' ? [0.33, 0.39, 0.36]
      : style.layout === 'lounge' ? [-0.29, 0.61, -0.17] : [0, 0, 0];
    chairs.forEach((pivot, index) => {
      const side = index * 2 - 1;
      const chair = pivot.children[0];
      pivot.position.set(side * dx, 0, dz + side * 0.085);
      chair.rotation.y = -side * (1.2 + angle);
    });
  };
  group.userData.setMount = mount => {
    activeMount = mount;
    syncSideLamps();
  };

  for (const z of [-0.97, -0.1, 0.77, 1.64]) {
    const stool = new THREE.Group();
    stool.position.set(2.88, 0, z);
    group.add(stool);
    addContact(stool, 0, 0, 0.89, 0.85);
    place(stool, new THREE.CylinderGeometry(0.2, 0.23, 0.04, 24), mats.antiqueBrass, 0, 0.02, 0);
    place(stool, new THREE.CylinderGeometry(0.03, 0.045, 0.68, 12), mats.antiqueBrass, 0, 0.36, 0);
    const ring = place(stool, new THREE.TorusGeometry(0.18, 0.012, 8, 22), mats.antiqueBrass, 0, 0.28, 0);
    ring.rotation.x = Math.PI / 2;
    block(stool, mats.sage, 0, 0.72, 0, 0.46, 0.13, 0.46, 0.065);
    for (const side of [-1, 1]) {
      block(stool, mats.antiqueBrass, -0.18, 0.83, side * 0.14, 0.022, 0.23, 0.022);
    }
    block(stool, mats.sage, -0.19, 0.99, 0, 0.1, 0.2, 0.47, 0.049);
  }
  addBouquet(group, 3.52, 1.1, -0.96, 1.2, mats, mats.ink);
  addPottedPalm(plants, 3.06, -2.93, 1.48, mats);
  addPottedPalm(plants, -3.32, 0.98, 1.07, mats);
  return group;
}

export function createStaircaseFurniture(mats, backZ) {
  const group = new THREE.Group();
  const plants = part(group), rug = part(group);
  group.userData.styleRoom = style => {
    plants.visible = style.plants;
    rug.visible = style.rug;
  };
  addRug(rug, mats, 3.45, 2.37, -0.53);
  addPottedPalm(plants, 1.8, -0.06, 0.97, mats);
  addPottedPalm(plants, -2.91, -0.86, 1.28, mats);

  const consoleZ = backZ + 2.58;
  // Keep the flowers below the Wall display, including in the close-up.
  addBouquet(group, -2.58, 0.875, consoleZ, 0.93, mats, mats.ceramic);
  vase(group, mats.celadon, -2.03, 0.875, consoleZ, 0.083, 0.24);
  addPainting(group, mats, 0, 4.81, backZ + 0.018, 1.98);
  for (const x of [-2.36, 2.36]) {
    vase(group, mats.celadon, x, 3.05, backZ + 0.55, 0.235, 0.76);
    addContact(group, x, backZ + 0.55, 0.97, 0.8, 3.05);
  }
  return group;
}
