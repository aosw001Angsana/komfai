import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import './ui/styles.css';

import * as THREE from 'three/webgpu';
import { pass, mrt, output, diffuseColor, normalView, velocity, vec4 } from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';

import { createSceneContent } from './scene/room.js';
import { SkySystem } from './scene/sky.js';
import { Controller } from './controls/Controller.js';
import { defaultState, loadState, saveState, clearSavedState, LayoutHistory } from './state.js';
import { UI } from './ui/UI.js';
import { setLang, t } from './ui/i18n.js';

// Real-time 60 FPS WebGPU quality presets (SVGF temporalDenoise smooths 1 slice cleanly at 2x FPS!)
const QUALITY_CFG = {
  low:    { dpr: 0.72, giScale: 0.50, slices: 1, steps: 6  },
  medium: { dpr: 0.88, giScale: 0.60, slices: 1, steps: 8  },
  auto:   { dpr: 0.95, giScale: 0.65, slices: 1, steps: 8  },
  high:   { dpr: 1.05, giScale: 0.80, slices: 2, steps: 10 },
  ultra:  { dpr: 1.25, giScale: 1.00, slices: 2, steps: 14 },
};

const cover = document.getElementById('cover');
const $c = (sel) => cover.querySelector(sel);
const canvas = document.getElementById('view');

const state = loadState();
setLang(state.lang);
document.documentElement.lang = state.lang;
document.title = t('app_title');
$c('h1').textContent = t('loading');

function setProgress(pct, key) {
  $c('.fill').style.transform = `scaleX(${Math.max(0.05, Math.min(1, pct))})`;
  if (key) $c('p').textContent = t(key);
}

async function boot() {
  setProgress(0.12, 'l_gpu');

  // Enable real-time physical RectAreaLight (Window Portal Light) on WebGPURenderer!
  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());

  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  let renderer;
  let isWebGPU = false;

  if (hasWebGPU) {
    try {
      renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: false });
      await renderer.init();
      isWebGPU = Boolean(renderer.backend?.isWebGPUBackend);
    } catch (err) {
      console.warn('WebGPU init failed, using WebGL2 backend:', err);
    }
  }
  if (!renderer) {
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
    await renderer.init();
    isWebGPU = false;
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.85;

  setProgress(0.35, 'l_scene');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov, innerWidth / innerHeight, 0.05, 120);

  // Build room, crystal chandelier, real-time planar mirror, garden & PBR materials
  const room = createSceneContent();
  scene.add(room.root);

  // Directional Sun / Moon with soft high-res shadow map shining through the window
  const sunLight = new THREE.DirectionalLight('#ffdcb0', 3.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -4.8;
  sunLight.shadow.camera.right = 4.8;
  sunLight.shadow.camera.top = 4.8;
  sunLight.shadow.camera.bottom = -2.6;
  sunLight.shadow.camera.near = 2.0;
  sunLight.shadow.camera.far = 28.0;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.028;
  sunLight.shadow.radius = 3.5;
  sunLight.target.position.set(0, 0.7, 0);
  scene.add(sunLight, sunLight.target);

  // Soft interior ambient bounce hemisphere (attenuated realistically by SSGI Ambient Occlusion!)
  const hemiLight = new THREE.HemisphereLight('#d6e6fa', '#5d4a3a', 0.42);
  scene.add(hemiLight);

  // Real-time procedural HDR Sky for window backdrop & glossy/metal reflections
  const sky = new SkySystem();
  scene.background = sky.texture;
  scene.environment = sky.texture;
  scene.environmentIntensity = sky.envIntensity;

  const applySky = () => {
    const sol = sky.update(state.time, state.clouds, state.compass);
    const day = THREE.MathUtils.smoothstep(sol.elevDeg, -6, 16);
    const cloudDim = 1.0 - state.clouds * 0.40;

    sunLight.position.copy(sky.sunDir).multiplyScalar(16);
    sunLight.color.copy(sky.sunColor);
    sunLight.intensity = sky.sunIntensity;

    // Window Portal RectAreaLight: balanced daylight & window specular (drops near 0 at night!)
    const portalCol = new THREE.Color('#182442').lerp(
      sky.sunColor.clone().lerp(new THREE.Color('#edf4ff'), 0.65),
      day
    );
    room.windowPortal.color.copy(portalCol);
    room.windowPortal.intensity = 0.02 + day * 2.1 * cloudDim;

    // Subtle ambient fill (kept low so corners, baseboards & night garden have rich natural contrast!)
    const lampsActive = Object.values(state.lamps).some((l) => l.on);
    hemiLight.color.copy(portalCol);
    hemiLight.groundColor.set(day > 0.25 ? '#59483a' : '#1a1410');
    hemiLight.intensity = 0.015 + day * 0.22 * cloudDim;

    scene.environmentIntensity = sky.envIntensity + (lampsActive ? 0.03 : 0.0);
    scene.backgroundIntensity = 0.05 + day * 1.05 * cloudDim;
  };

  const applyAllLamps = () => {
    Object.entries(state.lamps).forEach(([k, lp]) => {
      room.lamps[k]?.(lp.on, lp.color, lp.brightness);
    });
    applySky(); // sync subtle ambient lamp fill
  };

  room.applyMaterials(state.materials, state.tile, state.floorStyle);
  applyAllLamps();

  // ── Real-Time 60 FPS WebGPU RenderPipeline (SSGI + SVGF Temporal Denoise + Bloom + TRAA) ──
  setProgress(0.62, 'l_compile');
  const canSSGI = isWebGPU && renderer.hasFeature('rg11b10ufloat-renderable');
  let renderPipeline = null;
  let giPass = null;
  let useSSGI = canSSGI && state.denoise;

  function buildPipeline() {
    renderPipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);

    if (useSSGI) {
      scenePass.setMRT(mrt({
        output,
        diffuseColor,
        normal: normalView,
        velocity,
      }));
      scenePass.getTexture('normal').type = THREE.HalfFloatType;
      scenePass.getTexture('velocity').type = THREE.HalfFloatType;

      const beauty = scenePass.getTextureNode('output');
      const diffuse = scenePass.getTextureNode('diffuseColor');
      const depth = scenePass.getTextureNode('depth');
      const normal = scenePass.getTextureNode('normal');
      const vel = scenePass.getTextureNode('velocity');

      giPass = ssgi(beauty, depth, normal, camera);
      giPass.aoIntensity.value = 1.65;
      giPass.giIntensity.value = 1.95;
      giPass.radius.value = 5.0;
      giPass.thickness.value = 0.70;
      giPass.useTemporalFiltering = true;

      // SVGF Spatiotemporal À-Trous Wavelet Denoiser (smooth 60 FPS every frame, zero grain!)
      const giDenoised = temporalDenoise(
        vec4(giPass.getGINode().rgb, giPass.getAONode().r),
        { depth, normal, camera, velocity: vel, alpha: true, quality: 'fast' }
      );

      const lit = vec4(
        beauty.rgb.mul(giDenoised.a).add(diffuse.rgb.mul(giDenoised.rgb)),
        beauty.a
      );
      const glow = bloom(lit, 0.14, 0.38, 1.55);
      const combined = lit.add(glow);

      renderPipeline.outputNode = traa(combined, depth, vel, camera);
    } else {
      giPass = null;
      const beauty = scenePass.getTextureNode('output');
      const glow = bloom(beauty, 0.14, 0.38, 1.55);
      renderPipeline.outputNode = beauty.add(glow);
    }
    applyQuality(state.quality);
  }

  const applyQuality = (q) => {
    const cfg = QUALITY_CFG[q] || QUALITY_CFG.auto;
    const dpr = Math.min(devicePixelRatio || 1, cfg.dpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    if (giPass) {
      giPass.resolutionScale = cfg.giScale;
      giPass.sliceCount.value = cfg.slices;
      giPass.stepCount.value = cfg.steps;
    }
  };

  // Controller & Layout History
  const history = new LayoutHistory();
  let ui = null;
  let pendingScreenshot = false;
  let timeAnim = null;

  const controller = new Controller({
    camera,
    canvas,
    room,
    callbacks: {
      onCameraChange: () => {},
      onObjectMoving: () => {},
      onObjectMoved: () => {
        state.layout = controller.captureLayout();
        history.push(state.layout);
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onLampClick: (lampKey) => {
        if (!state.lamps[lampKey]) return;
        state.lamps[lampKey].on = !state.lamps[lampKey].on;
        room.lamps[lampKey](state.lamps[lampKey].on, state.lamps[lampKey].color, state.lamps[lampKey].brightness);
        applySky();
        ui?.syncAllLamps();
        saveState(state);
      },
      onThingClick: (thingId) => ui?.openThingTab(thingId),
      onWallsClick: () => ui?.openWallsTab(),
      onFovWheel: (fov) => { ui?.syncFov(fov); saveState(state); },
      onUndo: () => doUndo(),
      onRedo: () => doRedo(),
      onToggleMode: () => ui?.setMode(state.mode === 'look' ? 'move' : 'look'),
      onToggleUI: () => ui?.toggleHidden(),
      onToggleAllLamps: () => toggleAllLamps(),
      onSelectView: (v) => ui?.selectView(v),
    },
  });

  if (Object.keys(state.layout).length) controller.applyLayout(state.layout);
  history.push(controller.captureLayout());
  controller.eyeLevel = state.eyeLevel;
  controller.goView(state.view, true);

  function doUndo() {
    const prev = history.undo();
    if (!prev) return;
    controller.applyLayout(prev);
    state.layout = prev;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function doRedo() {
    const next = history.redo();
    if (!next) return;
    controller.applyLayout(next);
    state.layout = next;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function toggleAllLamps() {
    const phys = ['chandelier', 'sconceL', 'sconceR', 'candle'];
    const anyOn = phys.some((k) => state.lamps[k].on) || state.lamps.float.on;
    phys.forEach((k) => { state.lamps[k].on = !anyOn; });
    if (anyOn) state.lamps.float.on = false;
    applyAllLamps();
    ui?.syncAllLamps();
    saveState(state);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    applyQuality(state.quality);
  }
  addEventListener('resize', resize);

  buildPipeline();
  resize();

  // Warm up 6 real-time frames behind cover (~120 ms!) so temporal SVGF history is clean on frame 1!
  for (let i = 0; i < 6; i++) {
    renderPipeline.render();
    await new Promise(requestAnimationFrame);
  }

  // Build UI
  ui = new UI(document.getElementById('ui'), state, {
    onMaterialChange: () => {
      room.applyMaterials(state.materials, state.tile, state.floorStyle);
      saveState(state);
    },
    onSkyChange: () => {
      timeAnim = null;
      applySky();
      saveState(state);
    },
    onTimePreset: (targetTime, targetClouds) => {
      timeAnim = { t: 0, t0: state.time, t1: targetTime, c0: state.clouds, c1: targetClouds };
    },
    onLampChange: (k) => {
      const lp = state.lamps[k];
      room.lamps[k]?.(lp.on, lp.color, lp.brightness);
      applySky();
      saveState(state);
    },
    onToggleAllLamps: () => toggleAllLamps(),
    onModeChange: (m) => {
      controller.setMode(m);
      saveState(state);
    },
    onViewSelect: (v) => {
      controller.goView(v);
      saveState(state);
    },
    onEyeLevel: (y) => {
      controller.setEyeLevel(y);
      saveState(state);
    },
    onFov: (fov) => {
      controller.setFov(fov);
      saveState(state);
    },
    onQuality: (q) => {
      applyQuality(q);
      saveState(state);
    },
    onDenoiseToggle: (enabled) => {
      useSSGI = canSSGI && enabled;
      buildPipeline();
      saveState(state);
    },
    onExposure: (ev) => {
      renderer.toneMappingExposure = Math.pow(2, ev) * 0.85;
      saveState(state);
    },
    onUndo: () => doUndo(),
    onRedo: () => doRedo(),
    onResetLayout: () => {
      state.layout = controller.resetLayout();
      history.push(state.layout);
      ui.syncHistory(history.canUndo(), history.canRedo());
      saveState(state);
    },
    onResetAll: () => {
      clearSavedState();
      const fresh = defaultState();
      Object.assign(state, fresh);
      setLang(state.lang);
      document.documentElement.lang = state.lang;
      document.title = t('app_title');
      controller.setMode('look');
      controller.setEyeLevel(state.eyeLevel);
      controller.setFov(state.fov);
      controller.applyLayout({});
      controller.goView('room', true);
      renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.85;
      room.applyMaterials(state.materials, state.tile, state.floorStyle);
      applyAllLamps();
      useSSGI = canSSGI && state.denoise;
      buildPipeline();
      history.stack = [];
      history.idx = -1;
      history.push(controller.captureLayout());
      ui.render();
      ui.syncHistory(false, false);
    },
    onSavePicture: () => {
      pendingScreenshot = true;
    },
    onSave: () => saveState(state),
  });
  ui.syncHistory(history.canUndo(), history.canRedo());

  setProgress(1.0);
  cover.classList.add('out');
  setTimeout(() => { cover.hidden = true; }, 550);

  // ── Locked 60 FPS Real-Time Render Loop (ZERO grain, ZERO reloading!) ────
  let prev = performance.now();
  let fpsSmooth = 60;
  let lastStatUpdate = 0;

  function downloadPNG() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const a = document.createElement('a');
    a.download = `chandelier-room-${stamp}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    fpsSmooth = fpsSmooth * 0.9 + (1 / dt) * 0.1;

    if (timeAnim) {
      timeAnim.t = Math.min(1, timeAnim.t + dt * 2.2);
      const e = 1 - Math.pow(1 - timeAnim.t, 3);
      state.time = THREE.MathUtils.lerp(timeAnim.t0, timeAnim.t1, e);
      state.clouds = THREE.MathUtils.lerp(timeAnim.c0, timeAnim.c1, e);
      ui.syncTimeSliders();
      applySky();
      if (timeAnim.t >= 1) {
        timeAnim = null;
        saveState(state);
      }
    }

    if (state.playing) {
      state.time = (state.time + dt * 1.15) % 24;
      ui.syncTimeSliders();
      applySky();
    }

    controller.update(dt);
    renderPipeline.render();

    if (pendingScreenshot) {
      pendingScreenshot = false;
      downloadPNG();
    }

    if (now - lastStatUpdate > 260) {
      lastStatUpdate = now;
      const modeTag = useSSGI ? 'WebGPU SSGI' : (isWebGPU ? 'WebGPU' : 'WebGL');
      ui.setStats(`${Math.round(fpsSmooth)} fps · ${modeTag} · ${canvas.width}×${canvas.height} → ${innerWidth}×${innerHeight}`);
    }
  }

  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  $c('.track').hidden = true;
  $c('h1').textContent = 'เกิดข้อผิดพลาดในการโหลดฉาก';
  $c('p').textContent = String(err?.message || err);
  const btn = document.createElement('button');
  btn.textContent = t('reload');
  btn.onclick = () => location.reload();
  cover.append(btn);
});
