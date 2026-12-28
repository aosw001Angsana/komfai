import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { fixtureBounds, fixtureView } from '../src/controls/fixtureView.js';
import { createCategoryFixture } from '../src/scene/fixtures.js';
import { loadUploaded3DBuffer } from '../src/scene/uploader.js';
import { createStudioEnvironment } from '../src/scene/studioEnv.js';

const room = { w: 7.6, d: 10.7, h: 6.2 };
const desktop = { width: 1150, height: 740, left: 320, top: 106, bottom: 145 };
const mobile = { width: 390, height: 844, left: 0, top: 94, bottom: 155 };

test('each Wall sample is one compact fixture flush with the wall', () => {
  for (const variant of [0, 1, 2]) {
    const fixture = createCategoryFixture('wall', new THREE.MeshStandardMaterial(), room.h, variant);
    const box = fixtureBounds(fixture.group, fixture, 'wall');
    const size = box.getSize(new THREE.Vector3());
    assert.ok(Math.abs(box.min.z) < 1e-6);
    assert.ok(Math.abs(box.getCenter(new THREE.Vector3()).x) < 1e-6);
    assert.ok(size.x < 0.3 && size.y > 0.3 && size.z < 0.35);
    assert.ok(fixture.lights.every(light => light.position.z > 0));
  }
});

test('Floor + Table sits flush on the floor with a 4-legged walnut and marble side table', () => {
  const fixture = createCategoryFixture('floortable', new THREE.MeshStandardMaterial(), room.h, 0);
  const box = fixtureBounds(fixture.group, fixture, 'floor');
  const size = box.getSize(new THREE.Vector3());
  assert.ok(Math.abs(box.min.y) < 1e-4, `expected min.y near 0, got ${box.min.y}`);
  assert.ok(size.x > 1.4 && size.x < 1.8 && size.y > 1.6 && size.y < 1.8);
  // Table side (x > 0) uses both walnut wood (apron, 4 legs, shelf) and a thin marble tabletop (not a tall solid cylinder).
  const meshes = [];
  fixture.group.traverse(obj => { if (obj.isMesh) meshes.push(obj); });
  const marbleMesh = meshes.find(m => m.material.color.getHexString() === 'ede9e0');
  const woodMesh = meshes.find(m => m.material.color.getHexString() === '5c3a28');
  assert.ok(marbleMesh && woodMesh, 'expected both marble tabletop and walnut wood frame meshes');
  const pos = marbleMesh.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) > 0.1) {
      const y = pos.getY(i);
      assert.ok(y >= 0.64 && y <= 0.69, `table marble should only be the tabletop slab, found y=${y}`);
    }
  }
});

test('an off-centre uploaded Wall model sits flat against the panel and is clickable', async () => {
  const obj = 'v 1 1 2\nv 2 1 2\nv 1 3 2\nv 1 2 3\nf 1 2 3\nf 1 3 4\n';
  const fixture = await loadUploaded3DBuffer(new TextEncoder().encode(obj).buffer, 'test.obj', 'wall');
  const holder = new THREE.Group();
  holder.add(fixture.group);
  holder.position.set(-2.32, 1.89, -2.97);
  holder.rotation.z = Math.PI / 5;
  const box = fixtureBounds(holder, fixture, 'wall');
  const center = box.getCenter(new THREE.Vector3());
  assert.ok(Math.abs(box.min.z - holder.position.z) < 1e-6);
  assert.ok(Math.abs(center.x - holder.position.x) < 1e-6);
  assert.ok(Math.abs(center.y - holder.position.y) < 1e-6);
  assert.equal(fixture.group.getObjectByProperty('isMesh', true).userData.lamp, 'main');
});

test('public preview bounds ignore transparent padding and follow the mount and scale', () => {
  const holder = new THREE.Group();
  holder.position.set(1, 2, -3);
  holder.scale.setScalar(2);
  holder.add(new THREE.Mesh(new THREE.PlaneGeometry(4, 4)));
  const preview = { size: new THREE.Vector3(0.25, 0.5, 0.125), updateView() {} };
  const box = fixtureBounds(holder, preview, 'wall');
  assert.deepEqual(box.min.toArray(), [0.75, 1.5, -3]);
  assert.deepEqual(box.max.toArray(), [1.25, 2.5, -2.75]);
  assert.equal(fixtureBounds(holder, preview, 'floor').min.y, 2);
  assert.equal(fixtureBounds(holder, preview, 'ceiling').max.y, 2);
});

for (const [mount, center, size] of [
  ['wall', [-2.32, 1.89, -2.87], [0.18, 0.5, 0.2]],
  ['wall', [0, 2.13, -5], [0.68, 0.44, 0.25]],
  ['ceiling', [0, 5.1, -0.35], [1.35, 1.92, 1.36]],
  ['floor', [-1.15, 0.85, 0.95], [1.6, 1.7, 0.5]],
]) {
  test(`frame the ${mount} fixture at x=${center[0]} between controls on desktop and mobile`, () => {
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...center), new THREE.Vector3(...size));
    for (const viewport of [desktop, mobile]) {
      const { width, height, left, top, bottom } = viewport;
      const view = fixtureView(box, mount, room, 65, viewport);
      const camera = new THREE.PerspectiveCamera(65, width / height, 0.05, 160);
      camera.position.fromArray(view.pos);
      camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
      camera.setViewOffset(width, height, view.shiftX * width, view.shiftY * height, width, height);
      camera.updateMatrixWorld();
      const lengths = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const projected = new THREE.Vector3(x, y, z).project(camera);
            const px = (1 + projected.x) * width / 2;
            const py = (1 - projected.y) * height / 2;
            assert.ok(projected.z > -1 && projected.z < 1);
            assert.ok(px > left && px < width && py > top && py < height - bottom);
            lengths.push(Math.abs(px - (left + width) / 2) / (width - left),
              Math.abs(py - (top + height - bottom) / 2) / (height - top - bottom));
          }
        }
      }
      assert.ok(Math.max(...lengths) >= 0.38, 'zoom uses at least 76% of the limiting dimension');
      if (mount === 'wall') assert.ok(view.yaw === 0 && view.pitch === 0);
    }
  });
}

test('createStudioEnvironment builds a gap-free dome with wrap softboxes and disposes cleanly', () => {
  const studio = createStudioEnvironment();
  const meshes = [];
  studio.traverse(obj => { if (obj.isMesh) meshes.push(obj); });
  assert.ok(meshes.length >= 7, 'expected enclosing dome plus wrap-around studio softboxes');
  assert.ok(meshes.every(m => m.material.isMeshBasicMaterial), 'studio env meshes must be self-lit');
  studio.dispose();
});

test('uploaded glTF metallic materials receive studio envMap, calibrated intensity, and mirror roughness floor', async () => {
  // Minimal valid GLB 2.0 with 2 triangles: polished gold (m=1, r=0) and matte diffuser (m=0, r=0.5).
  const verts = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const binBytes = new Uint8Array(verts.buffer);
  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{ mesh: 0 }, { mesh: 1 }],
    materials: [
      { name: 'GoldRing', pbrMetallicRoughness: { baseColorFactor: [0.9, 0.76, 0.43, 1], metallicFactor: 1.0, roughnessFactor: 0.0 } },
      { name: 'WhiteDiffuser', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.5 } },
    ],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 }, material: 0 }] },
      { primitives: [{ attributes: { POSITION: 0 }, material: 1 }] },
    ],
    buffers: [{ byteLength: binBytes.byteLength }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: binBytes.byteLength }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
  };
  const jsonRaw = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonPad = (4 - (jsonRaw.byteLength % 4)) % 4;
  const binPad = (4 - (binBytes.byteLength % 4)) % 4;
  const totalLen = 12 + 8 + jsonRaw.byteLength + jsonPad + 8 + binBytes.byteLength + binPad;
  const glb = new ArrayBuffer(totalLen);
  const view = new DataView(glb);
  const bytes = new Uint8Array(glb);
  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true);          // version 2
  view.setUint32(8, totalLen, true);
  view.setUint32(12, jsonRaw.byteLength + jsonPad, true);
  view.setUint32(16, 0x4e4f534a, true); // 'JSON'
  bytes.set(jsonRaw, 20);
  bytes.fill(0x20, 20 + jsonRaw.byteLength, 20 + jsonRaw.byteLength + jsonPad);
  const binChunk = 20 + jsonRaw.byteLength + jsonPad;
  view.setUint32(binChunk, binBytes.byteLength + binPad, true);
  view.setUint32(binChunk + 4, 0x004e4942, true); // 'BIN\0'
  bytes.set(binBytes, binChunk + 8);

  const fakeEnvMap = new THREE.Texture();
  const fixture = await loadUploaded3DBuffer(glb, 'gold-ring.glb', 'ceiling', null, { envMap: fakeEnvMap });

  const mats = {};
  fixture.group.traverse(obj => {
    if (obj.isMesh && obj.material?.name) mats[obj.material.name] = obj.material;
  });
  assert.equal(mats.GoldRing.envMap, fakeEnvMap);
  assert.equal(mats.WhiteDiffuser.envMap, fakeEnvMap);
  assert.ok(mats.GoldRing.roughness >= 0.06, `expected roughness floor >= 0.06, got ${mats.GoldRing.roughness}`);
  assert.equal(mats.WhiteDiffuser.roughness, 0.5);
  assert.ok(mats.GoldRing.envMapIntensity > 0.95 && mats.GoldRing.envMapIntensity < 1.1);
  assert.ok(mats.WhiteDiffuser.envMapIntensity >= 0.45 && mats.WhiteDiffuser.envMapIntensity <= 0.55);

  fixture.setLamp(false, '#ffd39e', 1);
  assert.ok(mats.GoldRing.envMapIntensity > 0.7, 'gold metal should stay clearly visible even with lamp off');
  fixture.setLamp(true, '#ffd39e', 1);
  assert.ok(mats.GoldRing.envMapIntensity > 1.0, 'gold metal should reach full studio brilliance with lamp on');
});

