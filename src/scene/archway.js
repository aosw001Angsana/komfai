import * as THREE from 'three/webgpu';

export const ARCH_PASSAGE = {
  left: -1.12,
  right: 1.22,
  springY: 2.12,
  crownY: 2.60,
  curveLeft: -0.52,
  curveRight: 0.62,
  wallInset: 0.04,
  wallDepth: 0.34,
  wallZOffset: 1.98,
  trimLeft: -1.32,
  trimRight: 1.42,
  trimTopY: 2.74,
  trimDepth: 0.40,
  trimZOffset: 1.96,
};

function addArchCutout(shape, inset = 0) {
  const { left, right, springY, crownY, curveLeft, curveRight } = ARCH_PASSAGE;
  const xL = left - inset;
  const xR = right + inset;
  const top = crownY + inset;
  shape.lineTo(xL, 0);
  shape.lineTo(xL, springY);
  shape.quadraticCurveTo(xL, top, curveLeft, top);
  shape.lineTo(curveRight, top);
  shape.quadraticCurveTo(xR, top, xR, springY);
  shape.lineTo(xR, 0);
}

// Build the mezzanine supporting wall and its trim surround without a hole
// touching y = 0 (which extrudes a floor strip) and with strict clearance
// between wall and trim inner faces so jambs never Z-fight.
export function createArchPassageGeometries(hw, wallTopY) {
  const { wallInset, wallDepth, trimLeft, trimRight, trimTopY, trimDepth } = ARCH_PASSAGE;

  const wallShape = new THREE.Shape();
  wallShape.moveTo(-hw, 0);
  addArchCutout(wallShape, wallInset);
  wallShape.lineTo(hw, 0);
  wallShape.lineTo(hw, wallTopY);
  wallShape.lineTo(-hw, wallTopY);
  wallShape.closePath();

  const trimShape = new THREE.Shape();
  trimShape.moveTo(trimLeft, 0);
  addArchCutout(trimShape, 0);
  trimShape.lineTo(trimRight, 0);
  trimShape.lineTo(trimRight, trimTopY);
  trimShape.lineTo(trimLeft, trimTopY);
  trimShape.closePath();

  return {
    wallGeometry: new THREE.ExtrudeGeometry(wallShape, { depth: wallDepth, bevelEnabled: false, curveSegments: 24 }),
    trimGeometry: new THREE.ExtrudeGeometry(trimShape, { depth: trimDepth, bevelEnabled: false, curveSegments: 24 }),
  };
}
