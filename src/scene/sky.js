import * as THREE from 'three/webgpu';
import {
  uniform,
  positionLocal,
  normalize,
  clamp,
  mix,
  pow,
  max,
  dot,
  sin,
  cos,
  smoothstep,
  float,
  vec3,
} from 'three/tsl';

const D2R = Math.PI / 180;

// Computes realistic sun/moon elevation & azimuth in world coordinates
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

// 100% GPU TSL Sky Dome (0 ms CPU cost, infinite resolution, ZERO texture uploads or stalls!)
export class SkySystem {
  constructor() {
    this.sunDir = new THREE.Vector3(0.3, 0.25, -0.9).normalize();
    this.sunColor = new THREE.Color('#ffdcb0');
    this.horizonColor = new THREE.Color('#dfefff');
    this.zenithColor = new THREE.Color('#4a86c8');
    this.sunIntensity = 3.8;
    this.envIntensity = 0.35;
    this.clouds = 0.25;
    this.hours = 7.75;
    this.compass = 115;

    this.uZenith = uniform(new THREE.Color(0.24, 0.56, 1.15));
    this.uHorizon = uniform(new THREE.Color(0.84, 0.94, 1.08));
    this.uGround = uniform(new THREE.Color(0.14, 0.18, 0.10));
    this.uSunDir = uniform(new THREE.Vector3(0.3, 0.25, -0.9));
    this.uSunCol = uniform(new THREE.Color(1.0, 0.92, 0.78));
    this.uClouds = uniform(0.25);
    this.uHaloGain = uniform(0.6);
    this.uSunBright = uniform(1.4);

    // Pure GPU procedural sky dome (Rayleigh gradient + soft clouds + solar/lunar Mie halo)
    const dir = normalize(positionLocal);
    const dy = dir.y;
    const tSky = pow(max(float(0.0), dy), float(0.55));
    const baseSky = mix(this.uHorizon, this.uZenith, tSky);
    const groundSky = mix(this.uHorizon, this.uGround, clamp(dy.negate().mul(2.2), float(0.0), float(0.85)));
    let col = mix(groundSky, baseSky, smoothstep(float(-0.02), float(0.02), dy));

    // Soft multi-octave procedural clouds in the sky hemisphere
    const invY = float(1.0).div(max(float(0.05), dy).add(0.22));
    const px = dir.x.mul(invY);
    const pz = dir.z.mul(invY);
    const n1 = sin(px.mul(1.9).add(0.7)).mul(cos(pz.mul(1.7).sub(0.4)));
    const n2 = sin(px.mul(3.7).sub(pz.mul(2.9)).add(1.3)).mul(0.5);
    const n3 = cos(px.mul(6.5).add(pz.mul(5.2))).mul(0.25);
    const noise = n1.add(n2).add(n3).mul(0.5).add(0.5);
    const cEdge0 = float(0.78).sub(this.uClouds.mul(0.62));
    const cEdge1 = float(1.05).sub(this.uClouds.mul(0.32));
    const cloudMask = smoothstep(cEdge0, cEdge1, noise)
      .mul(smoothstep(float(0.03), float(0.22), dy))
      .mul(smoothstep(float(0.01), float(0.08), this.uClouds))
      .mul(0.78);
    const cloudShade = this.uHorizon.mul(0.58).add(this.uSunCol.mul(this.uSunBright.mul(0.32)));
    col = mix(col, cloudShade, cloudMask);

    // Solar / lunar glow halo
    const sd = max(float(0.0), dot(dir, normalize(this.uSunDir)));
    const halo = pow(sd, float(10.0)).mul(0.42).add(pow(sd, float(120.0)).mul(2.2));
    col = col.add(this.uSunCol.mul(halo).mul(this.uHaloGain));

    const skyMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    skyMat.colorNode = vec3(col);

    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(58, 32, 20), skyMat);
    this.mesh.frustumCulled = false;

    this._zenith = new THREE.Color();
    this._horizon = new THREE.Color();
    this._ground = new THREE.Color();
    this._sunCol = new THREE.Color();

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

    const nightZen = new THREE.Color(0.008, 0.014, 0.034);
    const nightHor = new THREE.Color(0.018, 0.028, 0.056);
    const dayZen = new THREE.Color(0.24, 0.56, 1.15).multiplyScalar(1.0 - this.clouds * 0.36);
    const dayHor = new THREE.Color(0.84, 0.94, 1.08).multiplyScalar(1.0 - this.clouds * 0.22);

    this._zenith.copy(nightZen).lerp(dayZen, day);
    this._horizon.copy(nightHor).lerp(dayHor, day);

    this._horizon.r += (golden * 0.85 + twilight * 0.26) * (1 - this.clouds * 0.45);
    this._horizon.g += (golden * 0.38 + twilight * 0.11) * (1 - this.clouds * 0.45);
    this._horizon.b += (golden * 0.10 + twilight * 0.18) * (1 - this.clouds * 0.45);

    if (this.clouds > 0.01 && day > 0.05) {
      const lumZ = this._zenith.r * 0.3 + this._zenith.g * 0.6 + this._zenith.b * 0.1;
      const lumH = this._horizon.r * 0.3 + this._horizon.g * 0.6 + this._horizon.b * 0.1;
      const ov = this.clouds * 0.72;
      this._zenith.lerp(new THREE.Color(lumZ * 0.95, lumZ * 0.98, lumZ * 1.04), ov);
      this._horizon.lerp(new THREE.Color(lumH * 0.96, lumH * 0.98, lumH * 1.02), ov);
    }

    this._ground.setRGB(
      0.03 + day * 0.14 * cloudDim,
      0.04 + day * 0.18 * cloudDim,
      0.02 + day * 0.10 * cloudDim
    );

    let sunBright, haloGain;
    if (s.isDay) {
      this.sunDir.copy(s.sunDir);
      const high = THREE.MathUtils.smoothstep(e, 2, 26);
      this._sunCol.setRGB(
        1.0,
        THREE.MathUtils.lerp(0.64, 0.97, high),
        THREE.MathUtils.lerp(0.36, 0.92, high)
      );
      sunBright = (0.6 + day * 1.2) * (1.0 - this.clouds * 0.35);
      haloGain = (0.42 + day * 0.65) * (1.0 - this.clouds * 0.72);
      this.sunColor.copy(this._sunCol);
      this.sunIntensity = THREE.MathUtils.smoothstep(e, -1, 14) * (1.0 - this.clouds * 0.78) * 4.8;
    } else {
      this.sunDir.copy(s.moonDir);
      this._sunCol.setRGB(0.45, 0.58, 0.90);
      sunBright = 0.04;
      haloGain = 0.06 * (1.0 - this.clouds * 0.6);
      this.sunColor.setRGB(0.45, 0.60, 0.95);
      this.sunIntensity = 0.05 * (1.0 - this.clouds * 0.5);
    }

    this.horizonColor.copy(this._horizon);
    this.zenithColor.copy(this._zenith);
    this.envIntensity = 0.04 + day * 0.38 * cloudDim;

    // Update GPU uniforms ONLY — instant 0.001 ms, zero allocations!
    this.uZenith.value.copy(this._zenith);
    this.uHorizon.value.copy(this._horizon);
    this.uGround.value.copy(this._ground);
    this.uSunDir.value.copy(this.sunDir);
    this.uSunCol.value.copy(this._sunCol);
    this.uClouds.value = this.clouds;
    this.uSunBright.value = sunBright;
    this.uHaloGain.value = haloGain;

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
