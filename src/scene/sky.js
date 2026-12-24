import * as THREE from 'three/webgpu';
import { ProceduralEquirectTexture } from 'three-gpu-pathtracer';

const D2R = Math.PI / 180;

// Computes realistic sun/moon elevation & azimuth in world coordinates
// Window faces -Z by default; compassDeg (90=E, 180=S, 270=W) rotates exterior direction
export function solarState(hours, compassDeg = 125) {
  const h = ((hours % 24) + 24) % 24;
  // Simple spring/summer solar arc (sunrise ~05:45, noon 12:15, sunset ~18:45)
  const dayAngle = ((h - 12.25) / 12) * Math.PI; // 0 at solar noon
  const maxElev = 62 * D2R;
  const minElev = -42 * D2R;
  const sinE = Math.sin((maxElev + minElev) * 0.5) + Math.cos(dayAngle) * Math.sin((maxElev - minElev) * 0.5) * 1.15;
  const elev = Math.asin(THREE.MathUtils.clamp(sinE, -0.95, 0.95));

  // Sun azimuth: East (90 deg) in morning, South (180 deg) at noon, West (270 deg) in evening
  const sunAzDeg = 180 + Math.sin(dayAngle) * 102;
  // Relative angle so 0 deg = directly outside the window (-Z)
  const relAz = (sunAzDeg - compassDeg) * D2R;

  const ce = Math.cos(elev);
  const sunDir = new THREE.Vector3(
    Math.sin(relAz) * ce,
    Math.sin(elev),
    -Math.cos(relAz) * ce
  ).normalize();

  // Moon opposite the sun, gently raised at night
  const moonElev = Math.max(0.18, -elev * 0.7 + 0.15);
  const moonAz = relAz + Math.PI * 0.85;
  const moonDir = new THREE.Vector3(
    Math.sin(moonAz) * Math.cos(moonElev),
    Math.sin(moonElev),
    -Math.cos(moonAz) * Math.cos(moonElev)
  ).normalize();

  return { sunDir, moonDir, elev, elevDeg: elev / D2R, isDay: elev > -0.04 };
}

// Fast procedural HDR equirectangular sky for WebGPUPathTracer
// Renders smooth atmospheric Rayleigh/Mie scattering, cloud bands, horizon haze,
// solar/lunar halo & night sky so indirect GI + window reflections look photographic.
export class SkySystem {
  constructor() {
    this.texture = new ProceduralEquirectTexture(256, 128);
    this.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.sunDir = new THREE.Vector3(0.3, 0.25, -0.9).normalize();
    this.sunColor = new THREE.Color('#ffdcb0');
    this.sunIntensity = 4.0;
    this.envIntensity = 1.0;
    this.clouds = 0.28;
    this.hours = 6.55;
    this.compass = 115;

    this._zenith = new THREE.Color();
    this._horizon = new THREE.Color();
    this._ground = new THREE.Color();
    this._sunCol = new THREE.Color();
    this._dir = new THREE.Vector3();

    this.texture.generationCallback = (polar, _uv, _coord, color) => {
      // Spherical to world direction matching Three.js equirect mapping
      const sinP = Math.sin(polar.phi);
      const dx = -sinP * Math.sin(polar.theta);
      const dy = Math.cos(polar.phi);
      const dz = -sinP * Math.cos(polar.theta);
      this._dir.set(dx, dy, dz);

      if (dy < 0) {
        const g = Math.min(1, -dy * 2.2);
        color.copy(this._horizon).lerp(this._ground, g * 0.85);
        return;
      }

      const t = Math.pow(Math.max(0, dy), 0.55);
      color.copy(this._horizon).lerp(this._zenith, t);

      // Soft multi-frequency procedural clouds in the upper hemisphere
      if (this.clouds > 0.01 && dy > 0.03) {
        const px = dx / (dy + 0.22);
        const pz = dz / (dy + 0.22);
        const n1 = Math.sin(px * 1.9 + 0.7) * Math.cos(pz * 1.7 - 0.4);
        const n2 = Math.sin((px * 3.7 - pz * 2.9) + 1.3) * 0.5;
        const n3 = Math.cos((px * 6.5 + pz * 5.2)) * 0.25;
        const cloud = THREE.MathUtils.smoothstep(
          (n1 + n2 + n3) * 0.5 + 0.5,
          0.78 - this.clouds * 0.62,
          1.05 - this.clouds * 0.32
        ) * THREE.MathUtils.smoothstep(dy, 0.03, 0.22);

        const cloudBright = this._sunBright * (1.0 - this.clouds * 0.35);
        const cr = this._horizon.r * 0.55 + this._sunCol.r * 0.35 * cloudBright;
        const cg = this._horizon.g * 0.55 + this._sunCol.g * 0.35 * cloudBright;
        const cb = this._horizon.b * 0.58 + this._sunCol.b * 0.35 * cloudBright;
        color.r = THREE.MathUtils.lerp(color.r, cr, cloud * 0.78);
        color.g = THREE.MathUtils.lerp(color.g, cg, cloud * 0.78);
        color.b = THREE.MathUtils.lerp(color.b, cb, cloud * 0.78);
      }

      // Soft atmospheric solar / lunar Mie halo (kept smooth to avoid fireflies)
      const sd = Math.max(0, this._dir.dot(this._activeDir));
      const halo = Math.pow(sd, 10) * 0.55 + Math.pow(sd, 96) * 2.2;
      const haloGain = this._haloStrength * (1.0 - this.clouds * 0.72);
      color.r += this._sunCol.r * halo * haloGain;
      color.g += this._sunCol.g * halo * haloGain;
      color.b += this._sunCol.b * halo * haloGain;
    };

    this.update(this.hours, this.clouds, this.compass);
  }

  update(hours, clouds, compass) {
    this.hours = hours;
    this.clouds = THREE.MathUtils.clamp(clouds, 0, 1);
    this.compass = compass;

    const s = solarState(hours, compass);
    const e = s.elevDeg; // degrees

    // Daylight ramp: 0 at deep night (<-8°), 1 at full sun (>18°)
    const day = THREE.MathUtils.smoothstep(e, -7, 16);
    const golden = Math.exp(-Math.pow((e - 4.5) / 10.5, 2));
    const twilight = Math.exp(-Math.pow((e + 4.0) / 6.5, 2));
    const cloudDim = 1.0 - this.clouds * 0.52;

    // Sky colors in linear HDR space
    const nightZen = new THREE.Color(0.008, 0.014, 0.032);
    const nightHor = new THREE.Color(0.018, 0.028, 0.055);
    const dayZen = new THREE.Color(0.24, 0.56, 1.18).multiplyScalar(1.0 - this.clouds * 0.38);
    const dayHor = new THREE.Color(0.85, 0.96, 1.12).multiplyScalar(1.0 - this.clouds * 0.25);

    this._zenith.copy(nightZen).lerp(dayZen, day);
    this._horizon.copy(nightHor).lerp(dayHor, day);

    // Warm sunrise / sunset glow on horizon
    this._horizon.r += (golden * 0.85 + twilight * 0.26) * (1 - this.clouds * 0.45);
    this._horizon.g += (golden * 0.38 + twilight * 0.11) * (1 - this.clouds * 0.45);
    this._horizon.b += (golden * 0.10 + twilight * 0.18) * (1 - this.clouds * 0.45);

    // Overcast desaturation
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
      // Warm amber at low sun -> clean sunlight at high sun
      const high = THREE.MathUtils.smoothstep(e, 2, 26);
      this._sunCol.setRGB(
        1.0,
        THREE.MathUtils.lerp(0.62, 0.97, high),
        THREE.MathUtils.lerp(0.32, 0.92, high)
      );
      this._sunBright = 0.6 + day * 1.2;
      this._haloStrength = 0.45 + day * 0.7;
      this.sunColor.copy(this._sunCol);
      this.sunIntensity = THREE.MathUtils.smoothstep(e, -1, 14) * (1.0 - this.clouds * 0.80) * 6.5;
    } else {
      this._activeDir = s.moonDir;
      this.sunDir.copy(s.moonDir);
      this._sunCol.setRGB(0.55, 0.68, 0.98);
      this._sunBright = 0.12;
      this._haloStrength = 0.12;
      this.sunColor.setRGB(0.58, 0.72, 1.0);
      this.sunIntensity = 0.18 * (1.0 - this.clouds * 0.6);
    }

    // Overall sky radiance scale for exterior & window bounce
    this.envIntensity = 0.32 + day * 1.65 * cloudDim;
    this.texture.update();
    return s;
  }
}

export const TIME_PRESETS = {
  morning:  { time: 6.55,  clouds: 0.25 },
  midday:   { time: 12.30, clouds: 0.28 },
  overcast: { time: 13.50, clouds: 0.92 },
  evening:  { time: 17.55, clouds: 0.30 },
  dusk:     { time: 19.15, clouds: 0.35 },
  night:    { time: 23.00, clouds: 0.20 },
};
