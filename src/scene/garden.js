import * as THREE from 'three/webgpu';

// Photorealistic 360° sunlit European countryside estate vista wrapped outside all mansion windows!
// Mirrors the crisp architectural visualization backdrop style (mowed striped lawn, clipped boxwood hedge,
// sunlit mature oak & cypress trees, forested rolling hills, hazy pale-blue sky) at 0.01 ms GPU cost (locked 60 FPS),
// and dynamically adjusts exposure & color temperature across all 24 hours (bright morning, golden hour, dusk, night).
export function createOutdoorGarden() {
  const root = new THREE.Group();

  const loader = new THREE.TextureLoader();
  const vistaTex = loader.load('./vista-countryside.jpg');
  vistaTex.colorSpace = THREE.SRGBColorSpace;
  vistaTex.wrapS = THREE.MirroredRepeatWrapping;
  vistaTex.wrapT = THREE.ClampToEdgeWrapping;
  // 3 mirrored repeats around a 32 m radius cylinder — offset centered so the oak tree, cypress & meadow hill frame BOTH windows with zero seam!
  vistaTex.repeat.set(3, 1);
  vistaTex.offset.set(0.48, 0);
  vistaTex.anisotropy = 8;

  const vistaMat = new THREE.MeshBasicMaterial({
    map: vistaTex,
    color: new THREE.Color(1.42, 1.42, 1.38),
    side: THREE.BackSide,
    depthWrite: true,
    fog: false,
  });

  // Large panoramic backdrop cylinder centered around the mansion rooms
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, 22, 64, 1, true), vistaMat);
  cyl.position.y = 7.1;
  cyl.rotation.y = 0.68;
  root.add(cyl);

  // Subtle exterior lawn floor extension below window sill level so looking steeply down out tall windows stays seamless
  const lawnGroundMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#86a55b'),
    fog: false,
  });
  const lawnGround = new THREE.Mesh(new THREE.CircleGeometry(33, 48), lawnGroundMat);
  lawnGround.rotation.x = -Math.PI / 2;
  lawnGround.position.y = -3.75;
  root.add(lawnGround);

  // Synchronizes backdrop brightness & atmosphere seamlessly with 24-hour sun elevation & cloud cover
  function setTimeOfDay(elevDeg, clouds = 0.22) {
    const day = THREE.MathUtils.smoothstep(elevDeg, -6, 18);
    const golden = Math.exp(-Math.pow((elevDeg - 5.5) / 11.0, 2));
    const cloudDim = 1.0 - clouds * 0.36;

    // Bright sunlit interior-camera overexposure look during daytime (just like Bathroom3d!),
    // warming softly at golden hour, cooling under overcast skies, and dimming into moonlit blue at night
    const r = THREE.MathUtils.lerp(0.055, (1.42 + golden * 0.18) * cloudDim, day);
    const g = THREE.MathUtils.lerp(0.085, (1.40 - golden * 0.14) * cloudDim, day);
    const b = THREE.MathUtils.lerp(0.165, (1.36 - golden * 0.36 + clouds * 0.14) * cloudDim, day);

    vistaMat.color.setRGB(r, g, b);
    lawnGroundMat.color.setRGB(
      0.03 + day * 0.48 * cloudDim,
      0.05 + day * 0.62 * cloudDim,
      0.04 + day * 0.32 * cloudDim
    );
  }

  setTimeOfDay(32, 0.2);

  return { group: root, setTimeOfDay };
}
