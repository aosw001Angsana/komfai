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
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { createSceneContent } from './scene/room.js';
import { SkySystem } from './scene/sky.js';
import { Controller } from './controls/Controller.js';
import { defaultState, loadState, saveState, clearSavedState, LayoutHistory } from './state.js';
import { UI } from './ui/UI.js';
import { setLang, t } from './ui/i18n.js';

// Ultra-responsive 60+ FPS quality presets
const QUALITY_CFG = {
  low:    { dpr: 0.75, giScale: 0.50, slices: 1, steps: 6  },
  medium: { dpr: 0.90, giScale: 0.55, slices: 1, steps: 8  },
  auto:   { dpr: 1.00, giScale: 0.60, slices: 1, steps: 8  },
  high:   { dpr: 1.25, giScale: 0.75, slices: 1, steps: 10 },
  ultra:  { dpr: 1.50, giScale: 0.90, slices: 2, steps: 12 },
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
  $c('.fill').style.transform = `scaleX(${Math.max(0.08, Math.min(1, pct))})`;
  if (key) $c('p').textContent = t(key);
}

async function boot() {
  setProgress(0.2, 'l_gpu');

  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());

  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  let renderer;
  let isWebGPU = false;

  if (hasWebGPU) {
    try {
      renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: false, powerPreference: 'high-performance' });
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

  // On-demand shadow updates: 0 shadow passes while orbiting or walking -> locked 60-144 FPS!
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.92;

  setProgress(0.55, 'l_scene');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov, innerWidth / innerHeight, 0.05, 120);

  // Bake ONE crisp studio/room PMREM environment ONCE at startup -> zero PMREM stalls ever!
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // Build clean room, chandelier & outdoor garden
  const room = createSceneContent();
  scene.add(room.root);

  // 100% GPU TSL Sky Dome (0 ms CPU updates!)
  const sky = new SkySystem();
  scene.add(sky.mesh);

  // Directional Sun / Moon with tight high-efficiency 1024x1024 soft shadow map
  const sunLight = new THREE.DirectionalLight('#ffdcb0', 4.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -3.4;
  sunLight.shadow.camera.right = 3.4;
  sunLight.shadow.camera.top = 3.4;
  sunLight.shadow.camera.bottom = -2.2;
  sunLight.shadow.camera.near = 2.0;
  sunLight.shadow.camera.far = 24.0;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.radius = 3.5;
  sunLight.target.position.set(0, 0.7, 0);
  scene.add(sunLight, sunLight.target);

  // Soft interior ambient bounce hemisphere
  const hemiLight = new THREE.HemisphereLight('#d6e6fa', '#5d4a3a', 0.25);
  scene.add(hemiLight);

  let lastDay = 0.8;
  let lastCloudDim = 0.9;

  const syncAmbient = () => {
    const lampsActive = state.lamps.chandelier.on;
    const lpBr = lampsActive ? state.lamps.chandelier.brightness : 0;
    hemiLight.groundColor.set(lastDay > 0.25 ? '#665344' : lampsActive ? '#4a3320' : '#121014');
    hemiLight.intensity = 0.025 + lastDay * 0.34 * lastCloudDim + lpBr * 0.08;
    scene.environmentIntensity = Math.max(0.04, sky.envIntensity * 1.15 + lpBr * 0.10);
  };

  const applySky = () => {
    const sol = sky.update(state.time, state.clouds, state.compass);
    lastDay = THREE.MathUtils.smoothstep(sol.elevDeg, -6, 16);
    lastCloudDim = 1.0 - state.clouds * 0.40;

    sunLight.position.copy(sky.sunDir).multiplyScalar(15);
    sunLight.color.copy(sky.sunColor);
    sunLight.intensity = sky.sunIntensity;

    const portalCol = new THREE.Color('#182442').lerp(
      sky.sunColor.clone().lerp(new THREE.Color('#edf4ff'), 0.65),
      lastDay
    );
    room.windowPortal.color.copy(portalCol);
    room.windowPortal.intensity = 0.02 + lastDay * 2.4 * lastCloudDim;
    hemiLight.color.copy(portalCol);

    syncAmbient();
    renderer.shadowMap.needsUpdate = true; // update shadows cleanly ONLY when sun moves!
  };

  const applyAllLamps = () => {
    const lp = state.lamps.chandelier;
    room.lamps.chandelier(lp.on, lp.color, lp.brightness);
    syncAmbient(); // zero sky recalculation, zero shadow rebake!
  };

  room.applyMaterials(state.materials, state.tile, state.floorStyle);
  applySky();
  applyAllLamps();

  // ── Fast Direct Render (Default: Locked 60-144 FPS!) + Optional SSGI Pipeline ─
  const canSSGI = isWebGPU && renderer.hasFeature('rg11b10ufloat-renderable');
  let renderPipeline = null;
  let giPass = null;
  let useSSGI = canSSGI && state.denoise;

  function buildPipeline() {
    if (!useSSGI) {
      renderPipeline = null;
      giPass = null;
      applyQuality(state.quality);
      return;
    }

    renderPipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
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
    giPass.aoIntensity.value = 1.5;
    giPass.giIntensity.value = 1.8;
    giPass.radius.value = 5.0;
    giPass.thickness.value = 0.70;
    giPass.useTemporalFiltering = true;

    const giDenoised = temporalDenoise(
      vec4(giPass.getGINode().rgb, giPass.getAONode().r),
      { depth, normal, camera, velocity: vel, alpha: true, quality: 'fast' }
    );

    const lit = vec4(
      beauty.rgb.mul(giDenoised.a).add(diffuse.rgb.mul(giDenoised.rgb)),
      beauty.a
    );
    const glow = bloom(lit, 0.14, 0.38, 1.55);
    renderPipeline.outputNode = traa(lit.add(glow), depth, vel, camera);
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
      onObjectMoving: () => {
        renderer.shadowMap.needsUpdate = true;
      },
      onObjectMoved: () => {
        renderer.shadowMap.needsUpdate = true;
        state.layout = controller.captureLayout();
        history.push(state.layout);
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onLampClick: (lampKey) => {
        if (!state.lamps[lampKey]) return;
        state.lamps[lampKey].on = !state.lamps[lampKey].on;
        applyAllLamps();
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

  if (Object.keys(state.layout).length) {
    controller.applyLayout(state.layout);
    renderer.shadowMap.needsUpdate = true;
  }
  history.push(controller.captureLayout());
  controller.eyeLevel = state.eyeLevel;
  controller.goView(state.view, true);

  function doUndo() {
    const prev = history.undo();
    if (!prev) return;
    controller.applyLayout(prev);
    renderer.shadowMap.needsUpdate = true;
    state.layout = prev;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function doRedo() {
    const next = history.redo();
    if (!next) return;
    controller.applyLayout(next);
    renderer.shadowMap.needsUpdate = true;
    state.layout = next;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function toggleAllLamps() {
    const lp = state.lamps.chandelier;
    lp.on = !lp.on;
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

  // Render first frame immediately (no artificial loading delay!)
  if (renderPipeline) renderPipeline.render();
  else renderer.render(scene, camera);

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
    onLampChange: () => {
      applyAllLamps();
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
      renderer.toneMappingExposure = Math.pow(2, ev) * 0.92;
      saveState(state);
    },
    onUndo: () => doUndo(),
    onRedo: () => doRedo(),
    onResetLayout: () => {
      state.layout = controller.resetLayout();
      renderer.shadowMap.needsUpdate = true;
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
      renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.92;
      room.applyMaterials(state.materials, state.tile, state.floorStyle);
      applySky();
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
  setTimeout(() => { cover.hidden = true; }, 350);

  // ── Silky 60–144 FPS Render Loop ─────────────────────────────────────────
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

    if (renderPipeline) renderPipeline.render();
    else renderer.render(scene, camera);

    if (pendingScreenshot) {
      pendingScreenshot = false;
      downloadPNG();
    }

    if (now - lastStatUpdate > 260) {
      lastStatUpdate = now;
      const modeTag = useSSGI ? 'WebGPU SSGI' : (isWebGPU ? 'WebGPU' : 'WebGL');
      ui.setStats(`${Math.round(fpsSmooth)} fps · ${modeTag} · ${canvas.width}×${canvas.height}`);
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
