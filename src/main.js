import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import './ui/styles.css';

import * as THREE from 'three/webgpu';
import { WebGPUPathTracer, OIDNDenoiser, RANDOM_BLUE_DITHER } from 'three-gpu-pathtracer/webgpu';
import { initUNetFromURL } from 'oidn-webgpu';
import { createSceneContent } from './scene/room.js';
import { SkySystem } from './scene/sky.js';
import { Controller } from './controls/Controller.js';
import { defaultState, loadState, saveState, clearSavedState, LayoutHistory } from './state.js';
import { UI } from './ui/UI.js';
import { setLang, t } from './ui/i18n.js';

// With Intel OIDN AI Denoiser active, 18–64 samples produce cleaner, smoother results than 500+ raw samples!
const QUALITY_CFG = {
  low:    { scale: 0.65, bounces: 4, maxSamples: 14, rawSamples: 120 },
  medium: { scale: 0.78, bounces: 5, maxSamples: 22, rawSamples: 200 },
  auto:   { scale: 0.85, bounces: 5, maxSamples: 28, rawSamples: 240 },
  high:   { scale: 0.94, bounces: 6, maxSamples: 44, rawSamples: 320 },
  ultra:  { scale: 1.00, bounces: 7, maxSamples: 80, rawSamples: 512 },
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
  $c('.fill').style.transform = `scaleX(${Math.max(0.04, Math.min(1, pct))})`;
  if (key) $c('p').textContent = t(key);
}

async function boot() {
  setProgress(0.08, 'l_gpu');

  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  let usePathTracer = false;
  let renderer;

  if (hasWebGPU) {
    try {
      renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: false });
      await renderer.init();
      usePathTracer = Boolean(renderer.backend?.isWebGPUBackend);
    } catch (err) {
      console.warn('WebGPU init failed, falling back to WebGL:', err);
    }
  }

  if (!renderer) {
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
    await renderer.init();
    usePathTracer = false;
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Math.pow(2, state.exposure);

  setProgress(0.24, 'l_scene');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov, innerWidth / innerHeight, 0.05, 120);

  // Build room, chandelier, garden, furniture & PBR textures
  const room = createSceneContent();
  scene.add(room.root);

  // Sun / Moon directional light synchronized with HDR Sky
  const sunLight = new THREE.DirectionalLight('#ffdcb0', 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -4.5;
  sunLight.shadow.camera.right = 4.5;
  sunLight.shadow.camera.top = 4.5;
  sunLight.shadow.camera.bottom = -2.5;
  sunLight.shadow.bias = -0.0004;
  sunLight.target.position.set(0, 0.6, 0);
  scene.add(sunLight, sunLight.target);

  // Sky HDR Environment
  const sky = new SkySystem();
  scene.environment = sky.texture;
  scene.background = sky.texture;
  scene.environmentIntensity = sky.envIntensity;
  scene.backgroundIntensity = sky.envIntensity;

  // Fallback ambient hemisphere light (only enabled when WebGL fallback is active)
  const fallbackHemi = new THREE.HemisphereLight('#c5d8f0', '#48382a', usePathTracer ? 0 : 0.45);
  if (!usePathTracer) {
    scene.add(fallbackHemi);
    renderer.shadowMap.enabled = true;
  }

  // Apply saved state to materials, lamps & sky
  const applySky = () => {
    const sol = sky.update(state.time, state.clouds, state.compass);
    sunLight.position.copy(sky.sunDir).multiplyScalar(16);
    sunLight.color.copy(sky.sunColor);
    sunLight.intensity = usePathTracer ? sky.sunIntensity : sky.sunIntensity * 0.55;
    scene.environmentIntensity = sky.envIntensity;
    scene.backgroundIntensity = Math.max(0.18, sky.envIntensity * 1.15);

    // Sync Window Portal Light so crisp natural sky daylight enters the room cleanly!
    const day = THREE.MathUtils.smoothstep(sol.elevDeg, -6, 16);
    const cloudDim = 1.0 - state.clouds * 0.38;
    const portalCol = new THREE.Color('#283a62').lerp(sky.sunColor.clone().lerp(new THREE.Color('#edf4ff'), 0.65), day);
    room.windowPortal.color.copy(portalCol);
    room.windowPortal.intensity = (0.14 + day * 5.2 * cloudDim);

    if (!usePathTracer) fallbackHemi.intensity = 0.14 + sky.envIntensity * 0.25;
  };

  const applyAllLamps = () => {
    Object.entries(state.lamps).forEach(([k, lp]) => {
      room.lamps[k]?.(lp.on, lp.color, lp.brightness);
    });
  };

  room.applyMaterials(state.materials, state.tile, state.floorStyle);
  applyAllLamps();
  applySky();

  // Controller & Layout History
  const history = new LayoutHistory();
  let pathTracer = null;
  let ui = null;
  let needMatUpdate = false;
  let needSkyUpdate = false;
  let needLightUpdate = false;
  let needTransformUpdate = false;
  let pendingScreenshot = false;
  let timeAnim = null;

  const controller = new Controller({
    camera,
    canvas,
    room,
    callbacks: {
      onCameraChange: () => {
        pathTracer?.updateCamera();
      },
      onObjectMoving: () => {
        needTransformUpdate = true;
      },
      onObjectMoved: () => {
        needTransformUpdate = true;
        state.layout = controller.captureLayout();
        history.push(state.layout);
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onLampClick: (lampKey) => {
        if (!state.lamps[lampKey]) return;
        state.lamps[lampKey].on = !state.lamps[lampKey].on;
        room.lamps[lampKey](state.lamps[lampKey].on, state.lamps[lampKey].color, state.lamps[lampKey].brightness);
        needLightUpdate = true;
        if (lampKey === 'candle' || lampKey === 'float') needTransformUpdate = true;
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
  }
  history.push(controller.captureLayout());
  controller.eyeLevel = state.eyeLevel;
  controller.goView(state.view, true);

  function doUndo() {
    const prev = history.undo();
    if (!prev) return;
    controller.applyLayout(prev);
    state.layout = prev;
    needTransformUpdate = true;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function doRedo() {
    const next = history.redo();
    if (!next) return;
    controller.applyLayout(next);
    state.layout = next;
    needTransformUpdate = true;
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function toggleAllLamps() {
    const phys = ['chandelier', 'sconceL', 'sconceR', 'candle'];
    const anyOn = phys.some((k) => state.lamps[k].on) || state.lamps.float.on;
    phys.forEach((k) => { state.lamps[k].on = !anyOn; });
    if (anyOn) state.lamps.float.on = false;
    applyAllLamps();
    needLightUpdate = true;
    needTransformUpdate = true;
    ui?.syncAllLamps();
    saveState(state);
  }

  // Resize helper
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, usePathTracer ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    pathTracer?.updateCamera();
  }
  resize();
  addEventListener('resize', resize);

  // Initialize WebGPUPathTracer + Intel OIDN AI Denoiser if available
  let denoiser = null;
  let denoiseProgress = 0;

  const applyQuality = (q) => {
    if (!pathTracer) return;
    const cfg = QUALITY_CFG[q] || QUALITY_CFG.auto;
    pathTracer.renderScale = cfg.scale;
    pathTracer.maxBounces = cfg.bounces;
    pathTracer.maxSamples = state.denoise ? cfg.maxSamples : cfg.rawSamples;
    pathTracer.reset();
  };

  if (usePathTracer) {
    setProgress(0.42, 'l_compile');
    pathTracer = new WebGPUPathTracer(renderer);
    pathTracer.multipleImportanceSampling = true;
    pathTracer.filterGlossyFactor = 1.4;
    pathTracer.clampDirect = 8.0;
    pathTracer.clampIndirect = 4.5;
    pathTracer.dynamicLowRes = true;
    pathTracer.adaptiveFrameBudget = true;
    pathTracer.targetFrameTime = 16;
    pathTracer.renderDelay = 90;
    pathTracer.fadeDuration = 180;
    pathTracer.setRandom(RANDOM_BLUE_DITHER);

    // Attach Intel Open Image Denoise (OIDN) WebGPU Neural Denoiser (self-hosted weights)
    denoiser = new OIDNDenoiser({
      initUNetFromURL,
      auxWeightsUrl: './weights/rt_hdr_alb_nrm.tza',
      useAuxiliaryBuffers: true,
    });
    denoiser.addEventListener('error', (ev) => {
      console.warn('OIDN Denoiser unavailable, continuing with raw path tracing:', ev.error);
    });
    if (state.denoise) pathTracer.setDenoiser(denoiser);

    applyQuality(state.quality);

    pathTracer.addEventListener('progress', (ev) => {
      if (ev.stage === 'building' && ev.progress != null) setProgress(0.35 + ev.progress * 0.22, 'l_scene');
      if (ev.stage === 'compiling') setProgress(0.68, 'l_compile');
      if (ev.stage === 'denoising') {
        denoiseProgress = ev.progress ?? 0;
        if (!cover.hidden) setProgress(0.86 + denoiseProgress * 0.13, 'l_denoise');
      }
    });

    await pathTracer.setScene(scene, camera);
    setProgress(0.76, 'l_compile');

    // Warm up initial samples + first OIDN AI denoise pass behind cover so first reveal is 100% photo-smooth!
    const tStart = performance.now();
    while (performance.now() - tStart < 18000) {
      pathTracer.renderSample();
      await new Promise(requestAnimationFrame);
      if (pathTracer.complete) {
        pathTracer.renderTo(null); // present the final completed OIDN tile!
        break;
      }
      if (!pathTracer.compiling) {
        const sc = await pathTracer.getSampleCountsAsync().catch(() => ({ avg: 0 }));
        const target = pathTracer.maxSamples || 24;
        if (!denoiser?.running) {
          setProgress(0.76 + Math.min(0.10, (sc.avg / target) * 0.10), 'l_compile');
        }
        if (!state.denoise && sc.avg >= 10) break;
      }
    }
  } else {
    setProgress(0.9, 'l_fallback');
    await new Promise((r) => setTimeout(r, 450));
  }

  // Build UI
  ui = new UI(document.getElementById('ui'), state, {
    onMaterialChange: () => {
      needMatUpdate = true;
      saveState(state);
    },
    onSkyChange: () => {
      timeAnim = null;
      needSkyUpdate = true;
      saveState(state);
    },
    onTimePreset: (targetTime, targetClouds) => {
      timeAnim = { t: 0, t0: state.time, t1: targetTime, c0: state.clouds, c1: targetClouds };
    },
    onLampChange: (k) => {
      const lp = state.lamps[k];
      room.lamps[k]?.(lp.on, lp.color, lp.brightness);
      needLightUpdate = true;
      if (k === 'candle' || k === 'float') needTransformUpdate = true;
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
      if (pathTracer && denoiser) {
        pathTracer.setDenoiser(enabled ? denoiser : null);
        applyQuality(state.quality);
      }
      saveState(state);
    },
    onExposure: (ev) => {
      renderer.toneMappingExposure = Math.pow(2, ev);
      saveState(state);
    },
    onUndo: () => doUndo(),
    onRedo: () => doRedo(),
    onResetLayout: () => {
      state.layout = controller.resetLayout();
      history.push(state.layout);
      ui.syncHistory(history.canUndo(), history.canRedo());
      needTransformUpdate = true;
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
      renderer.toneMappingExposure = Math.pow(2, state.exposure);
      room.applyMaterials(state.materials, state.tile, state.floorStyle);
      applyAllLamps();
      applySky();
      if (pathTracer) {
        if (denoiser) pathTracer.setDenoiser(state.denoise ? denoiser : null);
        applyQuality(state.quality);
        pathTracer.updateMaterials();
        pathTracer.updateLights();
        pathTracer.updateEnvironment();
        pathTracer.updateTransforms();
        pathTracer.updateCamera();
      }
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
  setTimeout(() => { cover.hidden = true; }, 750);

  // ── Main Frame Loop ──────────────────────────────────────────────────────
  let prev = performance.now();
  let fpsSmooth = 60;
  let lastStatUpdate = 0;
  let lastSampleCheck = 0;
  let lastAvgSamples = 0;
  let lastSkyRefresh = 0;
  let presentedComplete = false;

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

    // Smooth time-preset animation
    if (timeAnim) {
      timeAnim.t = Math.min(1, timeAnim.t + dt * 2.2);
      const e = 1 - Math.pow(1 - timeAnim.t, 3);
      state.time = THREE.MathUtils.lerp(timeAnim.t0, timeAnim.t1, e);
      state.clouds = THREE.MathUtils.lerp(timeAnim.c0, timeAnim.c1, e);
      ui.syncTimeSliders();
      needSkyUpdate = true;
      if (timeAnim.t >= 1) {
        timeAnim = null;
        saveState(state);
      }
    }

    // Play the day continuous playback
    if (state.playing) {
      state.time = (state.time + dt * 1.15) % 24;
      ui.syncTimeSliders();
      needSkyUpdate = true;
    }

    controller.update(dt);

    // Flush batched scene updates to GPU Path Tracer cleanly
    if (needMatUpdate) {
      needMatUpdate = false;
      room.applyMaterials(state.materials, state.tile, state.floorStyle);
      pathTracer?.updateMaterials();
    }
    if (needSkyUpdate && now - lastSkyRefresh > 55) {
      needSkyUpdate = false;
      lastSkyRefresh = now;
      applySky();
      if (pathTracer) {
        pathTracer.updateEnvironment();
        pathTracer.updateLights();
      }
    }
    if (needLightUpdate) {
      needLightUpdate = false;
      pathTracer?.updateLights();
    }
    if (needTransformUpdate) {
      needTransformUpdate = false;
      pathTracer?.updateTransforms();
    }

    // Render frame
    if (pathTracer) {
      if (!pathTracer.complete) {
        presentedComplete = false;
        pathTracer.renderSample();
      } else if (!presentedComplete || pendingScreenshot) {
        // Present the final completed OIDN denoised image (including its very last tile!)
        pathTracer.renderTo(null);
        presentedComplete = true;
      }
      if (pendingScreenshot) {
        pendingScreenshot = false;
        downloadPNG();
      }

      if (now - lastSampleCheck > 380 && !pathTracer.compiling) {
        lastSampleCheck = now;
        pathTracer.getSampleCountsAsync().then((c) => {
          lastAvgSamples = Math.round(c.avg);
        }).catch(() => {});
      }

      if (now - lastStatUpdate > 240) {
        lastStatUpdate = now;
        const rw = Math.round(canvas.width * pathTracer.renderScale);
        const rh = Math.round(canvas.height * pathTracer.renderScale);
        const res = `${rw}×${rh} → ${innerWidth}×${innerHeight}`;
        let label;
        if (pathTracer.complete) {
          label = `${t('settled')}${state.denoise ? ' (AI)' : ''} · ${lastAvgSamples} ${t('samples')} · ${res}`;
        } else if (denoiser?.running) {
          label = `${t('denoising')} ${Math.round(denoiseProgress * 100)}% · ${res}`;
        } else {
          label = `${Math.round(fpsSmooth)} fps · ${lastAvgSamples} ${t('samples')} · ${res}`;
        }
        ui.setStats(label);
      }
    } else {
      renderer.render(scene, camera);
      if (pendingScreenshot) {
        pendingScreenshot = false;
        downloadPNG();
      }
      if (now - lastStatUpdate > 240) {
        lastStatUpdate = now;
        ui.setStats(`${Math.round(fpsSmooth)} fps · WebGL · ${innerWidth}×${innerHeight}`);
      }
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
