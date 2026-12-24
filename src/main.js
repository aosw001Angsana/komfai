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

import { createRoomsManager } from './scene/rooms.js';
import { LUXE_CATEGORIES, createCategoryFixture } from './scene/fixtures.js';
import { loadUploaded3DFile } from './scene/uploader.js';
import { SkySystem } from './scene/sky.js';
import { Controller } from './controls/Controller.js';
import { defaultState, loadState, saveState, clearSavedState, LayoutHistory } from './state.js';
import { UI } from './ui/UI.js';
import { setLang, t } from './ui/i18n.js';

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

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.96;

  setProgress(0.55, 'l_scene');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov, innerWidth / innerHeight, 0.05, 140);

  // Single startup PMREM bake for silky 60+ FPS glossy marble, brass & crystal reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // Build BOTH luxury mansion rooms (Staircase Foyer + Grand Living Salon)
  const rooms = createRoomsManager();
  scene.add(rooms.root);
  rooms.setRoom(state.room);

  // Active fixture mount holder (holds either built-in category fixture or user-uploaded 3D model)
  const fixtureHolder = new THREE.Group();
  scene.add(fixtureHolder);

  // Per-category uploaded 3D model library (kept in memory for instant 1-click switching!)
  const uploadsByCat = Object.fromEntries(LUXE_CATEGORIES.map((c) => [c.id, []]));
  let activeFixture = null;
  let activeUploadId = null;

  function getCategoryInfo(catId = state.category) {
    return LUXE_CATEGORIES.find((c) => c.id === catId) || LUXE_CATEGORIES[0];
  }

  function placeFixture() {
    const spec = rooms.getActiveSpec();
    const mount = getCategoryInfo().mount;
    const base = mount === 'wall' ? spec.mountWall : mount === 'floor' ? spec.mountFloor : spec.mountCeiling;
    const f = state.fixture;

    const maxX = spec.w / 2 - 0.65;
    const maxZ = spec.d / 2 - 0.65;
    fixtureHolder.position.set(
      THREE.MathUtils.clamp(base[0] + f.offsetX, -maxX, maxX),
      THREE.MathUtils.clamp(base[1] + f.heightOffset, 0.0, spec.h + 0.25),
      THREE.MathUtils.clamp(base[2] + f.offsetZ, -maxZ, maxZ)
    );
    fixtureHolder.rotation.y = (f.rotDeg * Math.PI) / 180;
    fixtureHolder.scale.setScalar(f.scale);
    fixtureHolder.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true;
  }

  function mountFixtureObject(obj, uploadId = null) {
    // Detach previous fixture cleanly
    while (fixtureHolder.children.length) fixtureHolder.remove(fixtureHolder.children[0]);
    activeFixture = obj;
    activeUploadId = uploadId;
    fixtureHolder.add(obj.group);
    placeFixture();
    applyAllLamps();
  }

  function loadCategoryBuiltin(catId) {
    const spec = rooms.getActiveSpec();
    const built = createCategoryFixture(catId, rooms.mats.metal, spec.h);
    mountFixtureObject(built, null);
  }

  // GPU TSL Sky Dome (0 ms CPU cost)
  const sky = new SkySystem();
  scene.add(sky.mesh);

  // Directional Sun / Moon shining through tall mansion windows
  const sunLight = new THREE.DirectionalLight('#ffdcb0', 3.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -5.5;
  sunLight.shadow.camera.right = 5.5;
  sunLight.shadow.camera.top = 5.5;
  sunLight.shadow.camera.bottom = -3.0;
  sunLight.shadow.camera.near = 1.5;
  sunLight.shadow.camera.far = 28.0;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  sunLight.shadow.radius = 3.5;
  sunLight.target.position.set(0, 1.2, 0);
  scene.add(sunLight, sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#dce9fa', '#665445', 0.36);
  scene.add(hemiLight);

  let lastDay = 0.85;
  let lastCloudDim = 0.9;

  const syncAmbient = () => {
    const mainBr = state.lamps.main.on ? state.lamps.main.brightness : 0;
    const coveBr = state.lamps.cove.on ? state.lamps.cove.brightness : 0;
    const indoor = mainBr * 0.10 + coveBr * 0.08;
    hemiLight.groundColor.set(lastDay > 0.25 ? '#6e5c4c' : indoor > 0.02 ? '#543e2a' : '#141216');
    hemiLight.intensity = 0.03 + lastDay * 0.26 * lastCloudDim + indoor;
    scene.environmentIntensity = Math.max(0.06, sky.envIntensity * 0.85 + indoor * 1.1);
  };

  const applySky = () => {
    const sol = sky.update(state.time, state.clouds, state.compass);
    lastDay = THREE.MathUtils.smoothstep(sol.elevDeg, -6, 16);
    lastCloudDim = 1.0 - state.clouds * 0.38;

    sunLight.position.copy(sky.sunDir).multiplyScalar(16);
    sunLight.color.copy(sky.sunColor);
    sunLight.intensity = sky.sunIntensity * 0.85;

    const portalCol = new THREE.Color('#182442').lerp(
      sky.sunColor.clone().lerp(new THREE.Color('#eef5ff'), 0.65),
      lastDay
    );
    rooms.setPortalDaylight(portalCol, 0.04 + lastDay * 2.4 * lastCloudDim);
    hemiLight.color.copy(portalCol);

    syncAmbient();
    renderer.shadowMap.needsUpdate = true;
  };

  const applyAllLamps = () => {
    const m = state.lamps.main;
    const c = state.lamps.cove;
    activeFixture?.setLamp(m.on, m.color, m.brightness);
    rooms.setCoveLight(c.on, c.color, c.brightness);
    syncAmbient();
  };

  rooms.applyMaterials(state.materials, state.floorStyle);
  loadCategoryBuiltin(state.category);
  applySky();
  applyAllLamps();

  // Direct Hardware MSAA default (locked 60+ FPS!) + Optional SSGI in Settings
  const canSSGI = isWebGPU && renderer.hasFeature('rg11b10ufloat-renderable');
  let renderPipeline = null;
  let giPass = null;
  let useSSGI = canSSGI && state.denoise;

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

  function buildPipeline() {
    if (!useSSGI) {
      renderPipeline = null;
      giPass = null;
      applyQuality(state.quality);
      return;
    }
    renderPipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    scenePass.setMRT(mrt({ output, diffuseColor, normal: normalView, velocity }));
    scenePass.getTexture('normal').type = THREE.HalfFloatType;
    scenePass.getTexture('velocity').type = THREE.HalfFloatType;

    const beauty = scenePass.getTextureNode('output');
    const diffuse = scenePass.getTextureNode('diffuseColor');
    const depth = scenePass.getTextureNode('depth');
    const normal = scenePass.getTextureNode('normal');
    const vel = scenePass.getTextureNode('velocity');

    giPass = ssgi(beauty, depth, normal, camera);
    giPass.aoIntensity.value = 1.45;
    giPass.giIntensity.value = 1.65;
    giPass.radius.value = 5.5;
    giPass.thickness.value = 0.75;
    giPass.useTemporalFiltering = true;

    const giDenoised = temporalDenoise(
      vec4(giPass.getGINode().rgb, giPass.getAONode().r),
      { depth, normal, camera, velocity: vel, alpha: true, quality: 'fast' }
    );
    const lit = vec4(beauty.rgb.mul(giDenoised.a).add(diffuse.rgb.mul(giDenoised.rgb)), beauty.a);
    const glow = bloom(lit, 0.14, 0.38, 1.55);
    renderPipeline.outputNode = traa(lit.add(glow), depth, vel, camera);
    applyQuality(state.quality);
  }

  // Controller & Undo/Redo history for fixture position/rotation/scale
  const history = new LayoutHistory();
  history.push({ ...state.fixture });
  let ui = null;
  let pendingScreenshot = false;
  let timeAnim = null;

  const controller = new Controller({
    camera,
    canvas,
    getRoomSpec: () => rooms.getActiveSpec(),
    getSceneRoot: () => scene,
    getFixtureHolder: () => fixtureHolder,
    getMountType: () => getCategoryInfo().mount,
    callbacks: {
      onFixtureDrag: (worldX, worldZ) => {
        const spec = rooms.getActiveSpec();
        const mount = getCategoryInfo().mount;
        const base = mount === 'wall' ? spec.mountWall : mount === 'floor' ? spec.mountFloor : spec.mountCeiling;
        state.fixture.offsetX = worldX - base[0];
        state.fixture.offsetZ = worldZ - base[2];
        placeFixture();
      },
      onFixtureDragEnd: () => {
        history.push({ ...state.fixture });
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onFixtureRotate: (deltaDeg) => {
        state.fixture.rotDeg = ((state.fixture.rotDeg + deltaDeg) % 360 + 360) % 360;
        placeFixture();
        ui?.syncFixtureSliders();
        history.push({ ...state.fixture });
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onFixtureNudge: (dx, dz) => {
        state.fixture.offsetX += dx;
        state.fixture.offsetZ += dz;
        placeFixture();
        history.push({ ...state.fixture });
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      onLampClick: () => {
        state.lamps.main.on = !state.lamps.main.on;
        applyAllLamps();
        ui?.syncAllLamps();
        saveState(state);
      },
      onFovWheel: (fov) => { ui?.syncFov(fov); saveState(state); },
      onUndo: () => doUndo(),
      onRedo: () => doRedo(),
      onToggleMode: () => ui?.setMode(state.mode === 'look' ? 'move' : 'look'),
      onToggleUI: () => ui?.toggleHidden(),
      onToggleAllLamps: () => toggleAllLamps(),
      onSelectView: (v) => ui?.selectView(v),
    },
  });

  controller.eyeLevel = state.eyeLevel;
  controller.goView(state.view, true);

  function doUndo() {
    const prev = history.undo();
    if (!prev) return;
    Object.assign(state.fixture, prev);
    placeFixture();
    ui?.syncFixtureSliders();
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function doRedo() {
    const next = history.redo();
    if (!next) return;
    Object.assign(state.fixture, next);
    placeFixture();
    ui?.syncFixtureSliders();
    ui?.syncHistory(history.canUndo(), history.canRedo());
    saveState(state);
  }

  function toggleAllLamps() {
    const anyOn = state.lamps.main.on || state.lamps.cove.on;
    state.lamps.main.on = !anyOn;
    state.lamps.cove.on = !anyOn;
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

  if (renderPipeline) renderPipeline.render();
  else renderer.render(scene, camera);

  // Build UI
  ui = new UI(document.getElementById('ui'), state, {
    getUploads: (catId) => uploadsByCat[catId] || [],
    getActiveUploadId: () => activeUploadId,
    onRoomChange: (roomId) => {
      const spec = rooms.setRoom(roomId);
      // Reset horizontal/height offset cleanly when changing rooms
      state.fixture.offsetX = 0;
      state.fixture.offsetZ = 0;
      state.fixture.heightOffset = 0;
      if (!activeUploadId) loadCategoryBuiltin(state.category);
      else placeFixture();
      controller.goView('room', false);
      state.view = 'room';
      ui?.syncFixtureSliders();
      renderer.shadowMap.needsUpdate = true;
      saveState(state);
      ui?.showHint(t(roomId === 'staircase' ? 'rm_staircase_full' : 'rm_living_full'));
    },
    onSelectCategory: (catId) => {
      state.category = catId;
      state.fixture.offsetX = 0;
      state.fixture.offsetZ = 0;
      state.fixture.heightOffset = 0;
      state.fixture.scale = 1.0;
      loadCategoryBuiltin(catId);
      ui?.syncFixtureSliders();
      history.push({ ...state.fixture });
      ui?.syncHistory(history.canUndo(), history.canRedo());
      saveState(state);
    },
    onSelectModel: (uploadId) => {
      if (!uploadId) {
        loadCategoryBuiltin(state.category);
      } else {
        const entry = (uploadsByCat[state.category] || []).find((u) => u.id === uploadId);
        if (entry) mountFixtureObject(entry.fixture, entry.id);
      }
    },
    onDeleteUpload: (uploadId) => {
      const list = uploadsByCat[state.category] || [];
      const idx = list.findIndex((u) => u.id === uploadId);
      if (idx >= 0) list.splice(idx, 1);
      if (activeUploadId === uploadId) loadCategoryBuiltin(state.category);
    },
    onUploadFile: async (file) => {
      ui?.showHint(`${t('upload_loading')} (${file.name})`);
      try {
        const mount = getCategoryInfo().mount;
        const loaded = await loadUploaded3DFile(file, mount, rooms.mats.metal);
        const id = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        uploadsByCat[state.category].push({ id, name: file.name, fixture: loaded });
        state.fixture.offsetX = 0;
        state.fixture.offsetZ = 0;
        state.fixture.heightOffset = 0;
        state.fixture.scale = 1.0;
        mountFixtureObject(loaded, id);
        ui?.refreshPanel();
        ui?.showHint(`${t('upload_ok')}: ${file.name}`);
      } catch (err) {
        console.error('3D upload failed:', err);
        ui?.showHint(`${t('upload_err')}${err.message || err}`);
      }
    },
    onFixtureTransform: () => {
      placeFixture();
      saveState(state);
    },
    onMaterialChange: () => {
      rooms.applyMaterials(state.materials, state.floorStyle);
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
    onModeChange: (m) => { controller.setMode(m); saveState(state); },
    onViewSelect: (v) => { controller.goView(v); saveState(state); },
    onEyeLevel: (y) => { controller.setEyeLevel(y); saveState(state); },
    onFov: (fov) => { controller.setFov(fov); saveState(state); },
    onQuality: (q) => { applyQuality(q); saveState(state); },
    onDenoiseToggle: (enabled) => {
      useSSGI = canSSGI && enabled;
      buildPipeline();
      saveState(state);
    },
    onExposure: (ev) => {
      renderer.toneMappingExposure = Math.pow(2, ev) * 0.96;
      saveState(state);
    },
    onUndo: () => doUndo(),
    onRedo: () => doRedo(),
    onResetLayout: () => {
      state.fixture = { scale: 1.0, heightOffset: 0.0, rotDeg: 0, offsetX: 0, offsetZ: 0 };
      placeFixture();
      ui?.syncFixtureSliders();
      history.push({ ...state.fixture });
      ui?.syncHistory(history.canUndo(), history.canRedo());
      saveState(state);
    },
    onResetAll: () => {
      clearSavedState();
      const fresh = defaultState();
      Object.assign(state, fresh);
      setLang(state.lang);
      document.documentElement.lang = state.lang;
      document.title = t('app_title');
      rooms.setRoom(state.room);
      rooms.applyMaterials(state.materials, state.floorStyle);
      loadCategoryBuiltin(state.category);
      controller.setMode('look');
      controller.setEyeLevel(state.eyeLevel);
      controller.setFov(state.fov);
      controller.goView('room', true);
      renderer.toneMappingExposure = Math.pow(2, state.exposure) * 0.96;
      applySky();
      applyAllLamps();
      useSSGI = canSSGI && state.denoise;
      buildPipeline();
      history.stack = [];
      history.idx = -1;
      history.push({ ...state.fixture });
      ui.render();
      ui.syncHistory(false, false);
    },
    onSavePicture: () => { pendingScreenshot = true; },
    onSave: () => saveState(state),
  });
  ui.syncHistory(false, false);

  setProgress(1.0);
  cover.classList.add('out');
  setTimeout(() => { cover.hidden = true; }, 350);

  // ── Locked 60–144 FPS Render Loop ────────────────────────────────────────
  let prev = performance.now();
  let fpsSmooth = 60;
  let lastStatUpdate = 0;

  function downloadPNG() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const a = document.createElement('a');
    a.download = `luxedelier-3d-${stamp}.png`;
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
