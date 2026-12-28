import * as THREE from 'three/webgpu';

// A published preview is drawn on a rotating square. Frame the original
// dimensions instead of the transparent padding around that square.
export function fixtureBounds(holder, fixture, mount) {
  holder.updateWorldMatrix(true, true);
  if (!fixture.updateView) return new THREE.Box3().setFromObject(holder);
  const size = fixture.size;
  const center = new THREE.Vector3();
  if (mount === 'wall') center.z = size.z / 2;
  else center.y = size.y / 2 * (mount === 'floor' ? 1 : -1);
  return new THREE.Box3().setFromCenterAndSize(center, size).applyMatrix4(holder.matrixWorld);
}

// Frame all eight corners of the box in the unobscured part of the screen.
// Keep the brown panel square to the camera, and look up at ceiling fixtures.
export function fixtureView(box, mount, room, fov, viewport) {
  const { width, height, left, top, bottom } = viewport;
  const target = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const tangent = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const limitX = tangent * 0.80 * (width - left) / height;
  const limitY = tangent * 0.80 * (height - top - bottom) / height;
  const pitch = mount === 'wall' ? 0 : mount === 'floor' ? -0.18 :
    THREE.MathUtils.clamp(Math.atan2(half.z, half.y) * 0.6, 0.25, 0.88);
  const cos = Math.cos(pitch), sin = Math.sin(pitch);
  let distance = 0.32;
  for (const y of [-half.y, half.y]) {
    for (const z of [-half.z, half.z]) {
      const projectedY = y * cos + z * sin;
      const towardCamera = z * cos - y * sin;
      distance = Math.max(distance, towardCamera + Math.max(half.x / limitX, Math.abs(projectedY) / limitY, 0.09));
    }
  }
  const pos = new THREE.Vector3(
    THREE.MathUtils.clamp(target.x, -room.w / 2 + 0.38, room.w / 2 - 0.38),
    THREE.MathUtils.clamp(target.y - distance * sin, 0.9, room.h - 0.35),
    THREE.MathUtils.clamp(target.z + distance * cos, -room.d / 2 + 0.38, room.d / 2 - 0.38)
  );
  const delta = pos.clone().sub(target);
  return {
    pos: pos.toArray(), yaw: Math.atan2(delta.x, delta.z),
    pitch: Math.atan2(-delta.y, Math.hypot(delta.x, delta.z)),
    shiftX: -left / (2 * width), shiftY: (bottom - top) / (2 * height),
  };
}
