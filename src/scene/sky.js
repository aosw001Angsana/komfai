import * as THREE from 'three/webgpu';

const D2R = Math.PI / 180;

// Computes realistic sun/moon elevation & azimuth in world coordinates
// Window faces -Z by default; compassDeg (90=E, 180=S, 270=W) rotates exterior direction
export function solarState(hours, compassDeg = 115) {
  const h = ((hours % 24) + 24) % 24;
  const dayAngle = ((h - 12.25) / 12) * Math.PI;
  const maxElev = 62 * D2R;
  const minElev = -42 * D2R;
  const sinE = Math.sin((maxElev + minElev) * 0.5) + Math.cos(dayAngle) * Math.sin((maxElev - minElev) * 0.5) * 1.15;
  const elev = Math.asin(THREE.MathUtils.clamp(sinE, -0.95, 0.95));

  const sunAzDeg = 180 + Math.sin(dayAngle) * 102;
  const relAz = (sunAzDeg - compassDeg) * D2R;

  const ce = Math.cos(elev);
  const sunDir = new THREE.Vector3(
    Math.sin(relAz) * ce,
    Math.sin(elev),
    -Math.cos(relAz) * ce
  ).normalize();

  const moonElev = Math.max(0.18, -elev * 0.7 + 0.15);
  const moonAz = relAz + Math.PI * 0.85;
  const moonDir = new THREE.Vector3(
    Math.sin(moonAz) * Math.cos(moonElev),
    Math.sin(moonElev),
    -Math.cos(moonAz) * Math.cos(moonElev)
  ).normalize();

  return { sunDir, moonDir, elev, elevDeg: elev / D2R, isDay: elev > -0.04 };
}

// Fast zero-dependency procedural HDR equirectangular sky (256x128 HalfFloat)
// Runs in < 1.5 ms so dragging the 24h Time / Clouds slider stays locked at 60 FPS!
export class SkySystem {
  constructor() {
    this.width = 256;
    this.height = 128;
    const data = new Uint16Array(this.width * this.height * 4);
    this.texture = new THREE.DataTexture(
      data,
      this.width,
      this.height,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
      THREE.EquirectangularReflectionMapping,
      THREE.RepeatWrapping,
      THREE.ClampToEdgeWrapping,
      THREE.LinearFilter,
      THREE.LinearFilter
    );

    this.sunDir = new THREE.Vector3(0.3, 0.25, -0.9).normalize();
    this.sunColor = new THREE.Color('#ffdcb0');
    this.horizonColor = new THREE.Color('#dfefff');
    this.zenithColor = new THREE.Color('#4a86c8');
    this.sunIntensity = 3.2;
    this.envIntensity = 0.65;
    this.clouds = 0.25;
    this.hours = 6.55;
    this.compass = 115;

    this._zenith = new THREE.Color();
    this._horizon = new THREE.Color();
    this._ground = new THREE.Color();
    this._sunCol = new THREE.Color();
    this._col = new THREE.Color();
    this._dir = new THREE.Vector3();

    this.update(this.hours, this.clouds, this.compass);
  }

  update(hours, clouds, compass) {
    this.hours = hours;
    this.clouds = THREE.MathUtils.clamp(clouds, 0, 1);
    this.compass = compass;

    const s = solarState(hours, compass);
    const e = s.elevDeg;

    const day = THREE.MathUtils.smoothstep(e, -7, 16);
    const golden = Math.exp(-Math.pow((e - 4.5) / 10.5, 2));
    const twilight = Math.exp(-Math.pow((e + 4.0) / 6.5, 2));
    const cloudDim = 1.0 - this.clouds * 0.48;

    const nightZen = new THREE.Color(0.010, 0.018, 0.042);
    const nightHor = new THREE.Color(0.022, 0.036, 0.072);
    const dayZen = new THREE.Color(0.24, 0.56, 1.15).multiplyScalar(1.0 - this.clouds * 0.36);
    const dayHor = new THREE.Color(0.84, 0.94, 1.08).multiplyScalar(1.0 - this.clouds * 0.22);

    this._zenith.copy(nightZen).lerp(dayZen, day);
    this._horizon.copy(nightHor).lerp(dayHor, day);

    this._horizon.r += (golden * 0.85 + twilight * 0.28) * (1 - this.clouds * 0.45);
    this._horizon.g += (golden * 0.38 + twilight * 0.12) * (1 - this.clouds * 0.45);
    this._horizon.b += (golden * 0.10 + twilight * 0.20) * (1 - this.clouds * 0.45);

    if (this.clouds > 0.01 && day > 0.05) {
      const lumZ = this._zenith.r * 0.3 + this._zenith.g * 0.6 + this._zenith.b * 0.1;
      const lumH = this._horizon.r * 0.3 + this._horizon.g * 0.6 + this._horizon.b * 0.1;
      const ov = this.clouds * 0.72;
      this._zenith.lerp(new THREE.Color(lumZ * 0.95, lumZ * 0.98, lumZ * 1.04), ov);
      this._horizon.lerp(new THREE.Color(lumH * 0.96, lumH * 0.98, lumH * 1.02), ov);
    }

    this._ground.setRGB(
      0.04 + day * 0.14 * cloudDim,
      0.05 + day * 0.18 * cloudDim,
      0.03 + day * 0.10 * cloudDim
    );

    if (s.isDay) {
      this._activeDir = s.sunDir;
      this.sunDir.copy(s.sunDir);
      const high = THREE.MathUtils.smoothstep(e, 2, 26);
      this._sunCol.setRGB(
        1.0,
        THREE.MathUtils.lerp(0.64, 0.97, high),
        THREE.MathUtils.lerp(0.36, 0.92, high)
      );
      this._sunBright = 0.6 + day * 1.2;
      this._haloStrength = 0.45 + day * 0.7;
      this.sunColor.copy(this._sunCol);
      this.sunIntensity = THREE.MathUtils.smoothstep(e, -1, 14) * (1.0 - this.clouds * 0.78) * 4.8;
    } else {
      this._activeDir = s.moonDir;
      this.sunDir.copy(s.moonDir);
      this._sunCol.setRGB(0.45, 0.58, 0.90);
      this._sunBright = 0.04;
      this._haloStrength = 0.06;
      this.sunColor.setRGB(0.45, 0.60, 0.95);
      this.sunIntensity = 0.05 * (1.0 - this.clouds * 0.5);
    }

    this.horizonColor.copy(this._horizon);
    this.zenithColor.copy(this._zenith);
    this.envIntensity = 0.02 + day * 0.42 * cloudDim;

    // Bake equirectangular sky pixels into HalfFloat DataTexture
    const { width, height } = this;
    const data = this.texture.image.data;
    const toHalf = THREE.DataUtils.toHalfFloat;
    const c = this._col;
    const dir = this._dir;

    for (let y = 0; y < height; y++) {
      const v = 1.0 - (y + 0.5) / height;
      const phi = v * Math.PI;
      const sinP = Math.sin(phi);
      const dy = Math.cos(phi);

      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width - 0.5;
        const theta = u * Math.PI * 2.0;
        const dx = -sinP * Math.sin(theta);
        const dz = -sinP * Math.cos(theta);
        dir.set(dx, dy, dz);

        if (dy < 0) {
          const g = Math.min(1, -dy * 2.2);
          c.copy(this._horizon).lerp(this._ground, g * 0.85);
        } else {
          const t = Math.pow(Math.max(0, dy), 0.55);
          c.copy(this._horizon).lerp(this._zenith, t);

          if (this.clouds > 0.01 && dy > 0.03) {
            const px = dx / (dy + 0.22);
            const pz = dz / (dy + 0.22);
            const n1 = Math.sin(px * 1.9 + 0.7) * Math.cos(pz * 1.7 - 0.4);
            const n2 = Math.sin((px * 3.7 - pz * 2.9) + 1.3) * 0.5;
            const n3 = Math.cos(px * 6.5 + pz * 5.2) * 0.25;
            const cloud = THREE.MathUtils.smoothstep(
              (n1 + n2 + n3) * 0.5 + 0.5,
              0.78 - this.clouds * 0.62,
              1.05 - this.clouds * 0.32
            ) * THREE.MathUtils.smoothstep(dy, 0.03, 0.22);

            const cb = this._sunBright * (1.0 - this.clouds * 0.35);
            const cr = this._horizon.r * 0.55 + this._sunCol.r * 0.35 * cb;
            const cg = this._horizon.g * 0.55 + this._sunCol.g * 0.35 * cb;
            const cbl = this._horizon.b * 0.58 + this._sunCol.b * 0.35 * cb;
            c.r = THREE.MathUtils.lerp(c.r, cr, cloud * 0.78);
            c.g = THREE.MathUtils.lerp(c.g, cg, cloud * 0.78);
            c.b = THREE.MathUtils.lerp(c.b, cbl, cloud * 0.78);
          }

          const sd = Math.max(0, dir.dot(this._activeDir));
          const halo = Math.pow(sd, 10) * 0.45 + Math.pow(sd, 120) * 2.4;
          const hg = this._haloStrength * (1.0 - this.clouds * 0.72);
          c.r += this._sunCol.r * halo * hg;
          c.g += this._sunCol.g * halo * hg;
          c.b += this._sunCol.b * halo * hg;
        }

        const idx = (y * width + x) * 4;
        data[idx] = toHalf(c.r);
        data[idx + 1] = toHalf(c.g);
        data[idx + 2] = toHalf(c.b);
        data[idx + 3] = toHalf(1.0);
      }
    }

    this.texture.needsUpdate = true;
    return s;
  }
}

export const TIME_PRESETS = {
  morning:  { time: 7.75,  clouds: 0.25 },
  midday:   { time: 12.30, clouds: 0.28 },
  overcast: { time: 13.50, clouds: 0.92 },
  evening:  { time: 17.55, clouds: 0.30 },
  dusk:     { time: 19.15, clouds: 0.35 },
  night:    { time: 23.00, clouds: 0.20 },
};
