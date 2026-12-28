import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCH_PASSAGE, createArchPassageGeometries } from '../src/scene/archway.js';

function triangles(geometry) {
  const pos = geometry.attributes.position;
  const idx = geometry.index;
  const count = idx ? idx.count : pos.count;
  const out = [];
  const read = (i) => {
    const k = idx ? idx.getX(i) : i;
    return [pos.getX(k), pos.getY(k), pos.getZ(k)];
  };
  for (let i = 0; i < count; i += 3) out.push([read(i), read(i + 1), read(i + 2)]);
  return out;
}

test('staircase archway has no floor-threshold strip across the doorway opening', () => {
  const { wallGeometry, trimGeometry } = createArchPassageGeometries(3.8, 2.81);
  const { left, right } = ARCH_PASSAGE;
  for (const geo of [wallGeometry, trimGeometry]) {
    for (const tri of triangles(geo)) {
      const onFloor = tri.every(([, y]) => Math.abs(y) < 1e-4);
      if (!onFloor) continue;
      const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
      assert.ok(cx <= left + 1e-4 || cx >= right - 1e-4, `unexpected floor triangle inside opening at x=${cx}`);
    }
  }
});

test('archway wall opening stays strictly clear of trim surround faces to prevent Z-fighting', () => {
  const { wallGeometry, trimGeometry } = createArchPassageGeometries(3.8, 2.81);
  const { left, right, springY, crownY, wallDepth, wallZOffset, trimDepth, trimZOffset } = ARCH_PASSAGE;

  // Front and back trim planes must strictly bracket the wall with clear separation.
  assert.ok(wallZOffset - trimZOffset >= 0.015);
  assert.ok((trimZOffset + trimDepth) - (wallZOffset + wallDepth) >= 0.015);

  // Wall vertices must stay strictly clear of the trim's entire inner arch opening
  // (both vertical jambs, curved arch shoulders, and top soffit).
  const trimInnerPoints = [];
  const trimPos = trimGeometry.attributes.position;
  for (let i = 0; i < trimPos.count; i++) {
    const x = trimPos.getX(i);
    const y = trimPos.getY(i);
    const isOuter = Math.abs(x - ARCH_PASSAGE.trimLeft) < 1e-4 ||
      Math.abs(x - ARCH_PASSAGE.trimRight) < 1e-4 ||
      Math.abs(y - ARCH_PASSAGE.trimTopY) < 1e-4 ||
      (Math.abs(y) < 1e-4 && (x < left - 1e-4 || x > right + 1e-4));
    if (!isOuter) trimInnerPoints.push([x, y]);
  }
  assert.ok(trimInnerPoints.length > 20);

  const wallPos = wallGeometry.attributes.position;
  let minClearance = Infinity;
  for (let i = 0; i < wallPos.count; i++) {
    const wx = wallPos.getX(i);
    const wy = wallPos.getY(i);
    for (const [tx, ty] of trimInnerPoints) {
      const dist = Math.hypot(wx - tx, wy - ty);
      if (dist < minClearance) minClearance = dist;
    }
  }
  assert.ok(minClearance >= 0.03, `expected >= 3cm clearance between wall and inner trim, got ${minClearance}`);

  // Verify the trim inner opening preserves the expected clear passage bounds.
  const hasPoint = (x, y) => trimInnerPoints.some(([px, py]) => Math.abs(px - x) < 1e-4 && Math.abs(py - y) < 1e-4);
  assert.ok(hasPoint(left, 0) && hasPoint(left, springY));
  assert.ok(hasPoint(right, 0) && hasPoint(right, springY));
  assert.ok(trimInnerPoints.some(([, y]) => Math.abs(y - crownY) < 1e-4));
});
