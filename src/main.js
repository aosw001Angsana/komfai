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
import { createCategoryFixture } from './scene/fixtures.js';
import { loadUploaded3DBuffer } from './scene/uploader.js';
import { createStudioEnvironment } from './scene/studioEnv.js';
import { renderTurntable, loadTurntable } from './scene/preview.js';
import { CatalogDB } from './storage/catalogDB.js';
import { DriveSession } from './storage/driveBackup.js';
import { CATEGORY_MAP } from './data/catalog.js';
import { SkySystem } from './scene/sky.js';
import { Controller } from './controls/Controller.js';
import { fixtureBounds, fixtureView } from './controls/fixtureView.js';
import { defaultState, loadState, saveState, clearSavedState, LayoutHistory, viewZoom, setViewZoom } from './state.js';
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

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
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
  renderer.shadowMap.type = THREE.PCFShadowMap;

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const setExposure = (ev) => { renderer.toneMappingExposure = Math.pow(2, ev) * 0.67; };
  setExposure(state.exposure);

  setProgress(0.50, 'l_scene');

  // Boot persistent IndexedDB Product Catalog + 3D File Store (Admin <-> Storefront!)
  const catalogDB = new CatalogDB();
  await catalogDB.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov, innerWidth / innerHeight, 0.05, 160);

  // Single startup PMREM bake for room architecture + dedicated smooth studio IBL for uploaded 3D fixtures
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnvScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnvScene, 0.04).texture;
  roomEnvScene.dispose();
  const studioEnvScene = createStudioEnvironment();
  const fixtureEnv = pmrem.fromScene(studioEnvScene, 0.06).texture;
  studioEnvScene.dispose();
  pmrem.dispose();

  // Build BOTH furnished luxury rooms + lush European garden outside windows!
  const rooms = await createRoomsManager();
  scene.add(rooms.root);
  rooms.setRoom(state.room);
  rooms.setShowFurniture(state.showFurniture !== false);
  rooms.setDecor(state.decor);

  // Active fixture holder
  const fixtureHolder = new THREE.Group();
  scene.add(fixtureHolder);

  // In-memory parsed 3D cache keyed by `${productId}:${uploadedAt}`
  const parsedModelCache = new Map();
  let activeFixture = null;
  let activeMount = 'ceiling';
  let activeBaseDims = { wCm: 140, dCm: 140, hCm: 150, spanCm: 140 };
  let ui = null;

  function resolveProduct(pid = state.productId) {
    let prod = catalogDB.getById(pid);
    if (!prod) {
      const catProds = catalogDB.getByCategory(state.category);
      prod = catProds[0] || catalogDB.getAll()[0] || null;
      if (prod) {
        state.productId = prod.id;
        state.category = prod.category;
      }
    }
    return prod;
  }

  function placeFixture() {
    const spec = rooms.getActiveSpec();
    const base = activeMount === 'wall' ? spec.mountWall : activeMount === 'floor' ? spec.mountFloor : spec.mountCeiling;
    const f = state.fixture;

    const angle = THREE.MathUtils.degToRad(f.rotDeg);
    if (activeMount === 'wall') {
      // Drag and rotate in the panel plane. Keep the backplate against the wall.
      const halfWidth = (Math.abs(Math.cos(angle)) * activeBaseDims.wCm +
        Math.abs(Math.sin(angle)) * activeBaseDims.hCm) * f.scale / 200;
      const travel = Math.max(0, spec.panelWidth / 2 - halfWidth - 0.015);
      f.offsetX = THREE.MathUtils.clamp(f.offsetX, -travel, travel);
      f.offsetZ = 0;
      fixtureHolder.position.set(base[0] + f.offsetX, base[1] + f.heightOffset, base[2] + 0.001);
      fixtureHolder.rotation.set(0, 0, angle);
    } else {
      const maxX = spec.w / 2 - 0.65;
      const maxZ = spec.d / 2 - 0.65;
      fixtureHolder.position.set(
        THREE.MathUtils.clamp(base[0] + f.offsetX, -maxX, maxX),
        base[1] + f.heightOffset,
        THREE.MathUtils.clamp(base[2] + f.offsetZ, -maxZ, maxZ)
      );
      fixtureHolder.rotation.set(0, angle, 0);
    }
    fixtureHolder.scale.setScalar(f.scale);
    fixtureHolder.updateMatrixWorld(true);
    refreshShadows();
  }

  function mountFixtureObject(obj, mount) {
    if (activeFixture !== obj) activeFixture?.dispose?.();
    while (fixtureHolder.children.length) fixtureHolder.remove(fixtureHolder.children[0]);
    activeFixture = obj;
    activeMount = mount || 'ceiling';
    rooms.setMount(activeMount);
    // Measure true unscaled 3D bounding box (meters -> cm) for exact centimeter sizing!
    fixtureHolder.scale.setScalar(1);
    fixtureHolder.rotation.set(0, 0, 0);
    fixtureHolder.position.set(0, 0, 0);
    fixtureHolder.add(obj.group);
    obj.updateView?.(camera);
    fixtureHolder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj.group);
    const sz = obj.updateView ? obj.size : box.getSize(new THREE.Vector3());
    const wCm = Math.max(1, sz.x * 100);
    const dCm = Math.max(1, sz.z * 100);
    const hCm = Math.max(1, sz.y * 100);
    activeBaseDims = { wCm, dCm, hCm, spanCm: Math.max(wCm, dCm, 5) };
    placeFixture();
    applyAllLamps();
  }

  // The scene is static while the camera moves. Refresh the light maps only
  // when a caster or light moves, including room and furniture changes.
  function refreshShadows() {
    sunLight.shadow.needsUpdate = true;
    activeFixture?.group.traverse((object) => {
      if (object.isLight && object.castShadow) {
        object.shadow.autoUpdate = false;
        object.shadow.needsUpdate = true;
      }
    });
  }

  let loadSeq = 0;
  async function loadProductIntoScene(productId, resetTransform = false) {
    const mySeq = ++loadSeq;
    const prod = resolveProduct(productId);
    if (!prod) return;

    state.productId = prod.id;
    state.category = prod.category;
    const mount = prod.mount || CATEGORY_MAP[prod.category]?.mount || 'ceiling';
    if (resetTransform) {
      if (mount !== activeMount) state.fixture.rotDeg = 0;
      state.fixture.offsetX = 0;
      state.fixture.offsetZ = 0;
      state.fixture.heightOffset = 0;
      state.fixture.scale = 1.0;
    }

    const spec = rooms.getActiveSpec();

    // Original meshes are only accessible inside an authenticated session.
    if (catalogDB.unlocked && prod.modelMeta) {
      const cacheKey = `${prod.id}:${prod.modelMeta.uploadedAt}:${mount}`;
      let loaded = parsedModelCache.get(cacheKey);
      if (!loaded) {
        try {
          const rec = await catalogDB.getModelRecord(prod.id);
          if (mySeq !== loadSeq) return;
          if (rec?.buffer) {
            loaded = await loadUploaded3DBuffer(rec.buffer, rec.fileName, mount, rooms.mats.metal, { envMap: fixtureEnv });
            if (mySeq !== loadSeq) return;
            parsedModelCache.set(cacheKey, loaded);
          }
        } catch (err) {
          if (mySeq !== loadSeq) return;
          console.error('Failed loading persisted 3D file:', err);
        }
      }
      if (loaded) {
        mountFixtureObject(loaded, mount);
        ui?.syncFixtureSliders();
        return true;
      }
    }

    if (prod.preview) {
      try {
        const loaded = await loadTurntable(prod.preview, mount);
        if (mySeq !== loadSeq) { loaded.dispose(); return; }
        mountFixtureObject(loaded, mount);
        ui?.syncFixtureSliders();
        return true;
      } catch {
        if (mySeq !== loadSeq) return;
        ui?.showHint(t('preview_failed'));
      }
    }

    // 3. Built-in 3D preview fixture tailored to the product's category & variant
    const built = createCategoryFixture(prod.category, rooms.mats.metal, spec.h, prod.variant || 0);
    mountFixtureObject(built, mount);
    ui?.syncFixtureSliders();
    return true;
  }

  // GPU TSL Sky Dome (0 ms CPU cost)
  const sky = new SkySystem();
  scene.add(sky.mesh);

  // Directional Sun / Moon shining across garden & through mansion windows
  const sunLight = new THREE.DirectionalLight('#ffdcb0', 3.6);
  sunLight.castShadow = true;
  sunLight.shadow.autoUpdate = false;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -7.4;
  sunLight.shadow.camera.right = 7.4;
  sunLight.shadow.camera.top = 7.4;
  sunLight.shadow.camera.bottom = -7.4;
  sunLight.shadow.camera.near = 1.5;
  sunLight.shadow.camera.far = 32.0;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  sunLight.shadow.radius = 2.5;
  sunLight.target.position.set(0, 1.2, 0);
  scene.add(sunLight, sunLight.target);

  // Warm daylight reflected off the floor below the windows.
  const sunBounceLight = new THREE.PointLight('#fff1d9', 0, 14, 1.4);
  scene.add(sunBounceLight);

  const hemiLight = new THREE.HemisphereLight('#dce9fa', '#665445', 0.32);
  scene.add(hemiLight);

  let lastDay = 0.85;
  let lastCloudDim = 0.9;

  const syncAmbient = () => {
    const mainBr = state.lamps.main.on ? state.lamps.main.brightness : 0;
    const coveBr = state.lamps.cove.on ? state.lamps.cove.brightness : 0;
    const indoor = mainBr * 0.10 + coveBr * 0.08;
    hemiLight.groundColor.set(lastDay > 0.25 ? '#6e5c4c' : indoor > 0.02 ? '#543e2a' : '#141216');
    hemiLight.intensity = 0.03 + lastDay * 0.26 * lastCloudDim + indoor;
    scene.environmentIntensity = Math.max(0.06, sky.envIntensity * 0.66 + indoor * 0.6);
  };

  const applySky = () => {
    const sol = sky.update(state.time, state.clouds, state.compass);
    lastDay = THREE.MathUtils.smoothstep(sol.elevDeg, -6, 16);
    lastCloudDim = 1.0 - state.clouds * 0.38;

    sunLight.position.copy(sunLight.target.position).addScaledVector(sky.sunDir, 18);
    sunLight.color.copy(sky.sunColor);
    sunLight.intensity = sky.sunIntensity * 2.25;

    // Position warm floor GI bounce opposite the incoming sun azimuth
    sunBounceLight.position.set(
      THREE.MathUtils.clamp(-sky.sunDir.x * 2.2, -2.6, 2.6),
      0.85,
      THREE.MathUtils.clamp(-sky.sunDir.z * 1.6, -1.8, 1.8)
    );
    sunBounceLight.color.copy(sky.sunColor).lerp(new THREE.Color('#fff6e6'), 0.45);
    sunBounceLight.intensity = lastDay * lastCloudDim * (1.0 - state.clouds * 0.45) * 1.8;

    const portalCol = new THREE.Color('#182442').lerp(
      sky.sunColor.clone().lerp(new THREE.Color('#eef5ff'), 0.65),
      lastDay
    );
    rooms.setPortalDaylight(portalCol, 0.04 + lastDay * 3.8 * lastCloudDim);
    rooms.setVistaTime(sol.elevDeg, state.clouds);
    hemiLight.color.copy(portalCol);

    syncAmbient();
    sunLight.shadow.needsUpdate = true;
  };

  const applyAllLamps = () => {
    const m = state.lamps.main;
    const c = state.lamps.cove;
    activeFixture?.setLamp(m.on, m.color, m.brightness);
    rooms.setCoveLight(c.on, c.color, c.brightness);
    syncAmbient();
  };

  rooms.applyMaterials(state.materials, state.floorStyle);
  const linked = catalogDB.getById(new URLSearchParams(location.search).get('product'));
  if (linked) { state.tab = 'products'; state.view = 'chandelier'; }
  await loadProductIntoScene(linked?.id || state.productId, Boolean(linked));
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

  // Controller & Undo/Redo history
  const history = new LayoutHistory();
  history.push({ ...state.fixture });
  let pendingScreenshot = false;
  let timeAnim = null;

  function applyZoom(percent) {
    const zoom = setViewZoom(state, percent);
    controller.setZoom(zoom);
    ui?.syncZoom();
    saveState(state);
  }

  const controller = new Controller({
    camera,
    canvas,
    getRoomSpec: () => rooms.getActiveSpec(),
    getSceneRoot: () => scene,
    getFixtureHolder: () => fixtureHolder,
    getMountType: () => activeMount,
    callbacks: {
      getFixtureView: () => {
        const spec = rooms.getActiveSpec();
        if (!activeFixture) return spec.views.room;
        const box = fixtureBounds(fixtureHolder, activeFixture, activeMount);
        const viewport = ui?.fixtureViewport() ?? { width: innerWidth, height: innerHeight, left: 0, top: 0, bottom: 0 };
        return fixtureView(box, activeMount, spec, camera.fov, viewport);
      },
      onFixtureDrag: (worldX, worldZ, worldY) => {
        const spec = rooms.getActiveSpec();
        const base = activeMount === 'wall' ? spec.mountWall : activeMount === 'floor' ? spec.mountFloor : spec.mountCeiling;
        state.fixture.offsetX = worldX - base[0];
        if (activeMount === 'wall') state.fixture.heightOffset = worldY - base[1];
        else state.fixture.offsetZ = worldZ - base[2];
        placeFixture();
        if (activeMount === 'wall') ui?.syncFixtureSliders();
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
        if (activeMount === 'wall') state.fixture.heightOffset -= dz;
        else state.fixture.offsetZ += dz;
        placeFixture();
        if (activeMount === 'wall') ui?.syncFixtureSliders();
        history.push({ ...state.fixture });
        ui?.syncHistory(history.canUndo(), history.canRedo());
        saveState(state);
      },
      getZoom: (view) => viewZoom(state, view),
      onZoom: applyZoom,
      onUndo: () => doUndo(),
      onRedo: () => doRedo(),
      onToggleMode: () => ui?.setMode(state.mode === 'look' ? 'move' : 'look'),
      onToggleUI: () => ui?.toggleHidden(),
      onToggleAllLamps: () => toggleAllLamps(),
      onSelectView: (v) => ui?.selectView(v),
    },
  });

  controller.setMode(state.mode);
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

  function refitFixture() {
    if (ui && state.view === 'chandelier' && activeFixture) controller.goView('chandelier', true);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    applyQuality(state.quality);
    refitFixture();
  }
  addEventListener('resize', resize);

  buildPipeline();
  resize();

  if (renderPipeline) renderPipeline.render();
  else renderer.render(scene, camera);

  async function publicPreview(product) {
    const mount = product.mount || CATEGORY_MAP[product.category].mount;
    const key = product.id + ':' + product.modelMeta.uploadedAt + ':' + mount;
    let fixture = parsedModelCache.get(key);
    if (!fixture) {
      const rec = await catalogDB.getModelRecord(product.id);
      if (!rec || rec.uploadedAt !== product.modelMeta.uploadedAt) throw new Error('publish_missing');
      fixture = await loadUploaded3DBuffer(rec.buffer, rec.fileName, mount, rooms.mats.metal);
    }
    return renderTurntable(fixture, mount);
  }

  const driveSession = new DriveSession();

  async function importBackupText(text) {
    const res = await catalogDB.importBundleJSON(text).catch(async err => {
      if (err.message !== 'backup_password') throw err;
      const password = await ui.backupPassword();
      return catalogDB.importBundleJSON(text, password);
    });
    parsedModelCache.clear();
    if (await loadProductIntoScene(state.productId)) refitFixture();
    ui?.refreshAll();
    return res;
  }

  async function publishUpload(id) {
    if (!catalogDB.hasPublishToken) {
      if (driveSession.connected && driveSession.autoSync) {
        ui.setAdminStatus(t('drive_uploading'), true);
        try {
          await driveSession.backupCatalog(catalogDB);
          ui.setAdminStatus(t('drive_saved_local_and_drive'));
        } catch {
          ui.setAdminStatus(t('upload_ok') + ' · ' + t('drive_auth'), false, true);
        }
      } else {
        ui.setAdminStatus(t('upload_ok'));
      }
      ui.refreshAll();
      return;
    }
    ui.setAdminStatus(t('preview_rendering'), true);
    let published = false;
    try {
      await catalogDB.publish(new Set([id]), publicPreview);
      published = true;
    } catch (error) {
      const message = /^(preview_|publish_|admin_not_owner)/.test(error.message) ? t(error.message) : t('publish_failed');
      ui.setAdminStatus(t('preview_saved') + ' ' + message, false, true);
    }
    if (published) {
      if (driveSession.connected && driveSession.autoSync) {
        try {
          await driveSession.backupCatalog(catalogDB);
          ui.setAdminStatus(t('drive_autosync_ok'));
        } catch {
          ui.setAdminStatus(t('drive_autosync_warn'), false, true);
        }
      } else {
        ui.setAdminStatus(t('publish_done'));
      }
    }
    ui.refreshAll();
  }

  // Build Storefront + Admin Back-Office UI
  ui = new UI(document.getElementById('ui'), state, {
    getCatalogDB: () => catalogDB,
    getDriveSession: () => driveSession,
    onDriveBackup: async () => {
      const saved = await driveSession.backupCatalog(catalogDB);
      ui.setAdminStatus(`${t('drive_backup_ok')} (${saved.name})`);
      return saved;
    },
    onDriveRestore: async (fileId) => {
      const text = await driveSession.downloadBackup(fileId);
      const res = await importBackupText(text);
      ui.setAdminStatus(t('import_ok') + ' · ' + res.modelsCount + ' 3D');
      return res;
    },
    onPublish: (ids, auth) => catalogDB.publish(ids, publicPreview, auth),
    onLock: () => {
      driveSession.disconnect();
      catalogDB.lock();
      parsedModelCache.clear();
      fixtureHolder.clear();
      activeFixture?.dispose?.();
      activeFixture = null;
      loadProductIntoScene(state.productId).then(loaded => {
        if (loaded) { ui.refreshAll(); refitFixture(); }
      });
    },
    getFixtureMetrics: () => {
      const sc = state.fixture.scale;
      const spanCm = Math.max(1, Math.round(activeBaseDims.spanCm * sc));
      const hCm = Math.max(1, Math.round(activeBaseDims.hCm * sc));
      const heightOffsetCm = Math.round(state.fixture.heightOffset * 100);
      const bottom = activeFixture ? fixtureBounds(fixtureHolder, activeFixture, activeMount).min.y : 0;
      const floorClearanceCm = Number.isFinite(bottom) ? Math.max(0, Math.round(bottom * 100)) : 0;
      return { baseSpanCm: activeBaseDims.spanCm, spanCm, hCm, heightOffsetCm, floorClearanceCm };
    },
    onRoomSettings: () => {
      timeAnim = null;
      rooms.setShowFurniture(state.showFurniture);
      rooms.setDecor(state.decor);
      rooms.applyMaterials(state.materials, state.floorStyle);
      applySky();
      applyAllLamps();
      refreshShadows();
      saveState(state);
    },
    onRoomChange: async (roomId) => {
      rooms.setRoom(roomId);
      state.fixture.offsetX = 0;
      state.fixture.offsetZ = 0;
      state.fixture.heightOffset = 0;
      if (!await loadProductIntoScene(state.productId)) return;
      ui.selectView('room', { keepCatalog: true });
      ui?.syncFixtureSliders();
      refreshShadows();
      saveState(state);
      ui?.showHint(t(roomId === 'staircase' ? 'rm_staircase_full' : 'rm_living_full'));
    },
    onToggleFurniture: (visible) => {
      rooms.setShowFurniture(visible);
      refreshShadows();
      saveState(state);
    },
    onSelectCategory: async (catId) => {
      state.category = catId;
      const first = catalogDB.getByCategory(catId)[0];
      if (!first || !await loadProductIntoScene(first.id, true)) return;
      if (state.view === 'chandelier' || (catId === 'wall' && innerWidth > 780)) {
        ui.selectView('chandelier', { keepCatalog: true });
      } else if (state.view === 'room' && camera.aspect < 1) {
        controller.goView('room');
      }
      history.push({ ...state.fixture });
      ui?.syncHistory(history.canUndo(), history.canRedo());
      saveState(state);
    },
    onSelectProduct: async (productId) => {
      if (!await loadProductIntoScene(productId, true)) return;
      const prod = catalogDB.getById(productId);
      ui?.refreshAll();
      ui.selectView('chandelier');
      history.push({ ...state.fixture });
      ui?.syncHistory(history.canUndo(), history.canRedo());
      saveState(state);
      if (prod) ui?.showHint(`${prod.name}${prod.modelMeta ? ` · ${prod.modelMeta.fileName}` : ''}`);
    },
    onAdminUploadModel: async (productId, file) => {
      const prod = catalogDB.getById(productId);
      if (!prod) return;
      ui.setAdminStatus(t('upload_loading'), true);
      try {
        // Validate 3D file parses cleanly BEFORE saving permanently to IndexedDB!
        const buf = await file.arrayBuffer();
        const mount = prod.mount || CATEGORY_MAP[prod.category]?.mount || 'ceiling';
        const parsed = await loadUploaded3DBuffer(buf, file.name, mount, rooms.mats.metal, { envMap: fixtureEnv });
        const rec = await catalogDB.saveModelFile(productId, file);
        parsedModelCache.set(`${productId}:${rec.uploadedAt}:${mount}`, parsed);

        if (state.productId === productId) {
          mountFixtureObject(parsed, mount);
          refitFixture();
        }
        await publishUpload(productId);
      } catch (err) {
        ui.setAdminStatus(t('upload_err') + t(err.message?.startsWith('preview_') ? err.message : 'publish_format'), false, true);
      }
    },
    onAdminDeleteModel: async (productId) => {
      await catalogDB.removeModelFile(productId);
      ui.setAdminStatus(t('admin_pending'));
      if (state.productId === productId && await loadProductIntoScene(productId)) refitFixture();
      ui?.refreshAll();
    },
    onAdminAddProduct: async ({ name, category, mount, url, thumbFile, modelFile }) => {
      ui.setAdminStatus(t('upload_loading'), true);
      try {
        let thumb = '';
        if (thumbFile) thumb = await fileToDataURL(thumbFile);
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
        const id = `${category}_${slug}_${Date.now().toString(36)}`;
        const prod = {
          id,
          category,
          name,
          mount: mount || CATEGORY_MAP[category]?.mount || 'ceiling',
          url: url || CATEGORY_MAP[category]?.url || 'https://luxedelier.com/',
          thumb,
          variant: 0,
          order: -Date.now(),
          modelMeta: null,
        };
        if (modelFile) {
          const buf = await modelFile.arrayBuffer();
          const parsed = await loadUploaded3DBuffer(buf, modelFile.name, prod.mount, rooms.mats.metal, { envMap: fixtureEnv });
          const rec = await catalogDB.saveModelFile(id, modelFile, prod);
          parsedModelCache.set(`${id}:${rec.uploadedAt}:${prod.mount}`, parsed);
          await publishUpload(id);
        } else {
          await catalogDB.upsertProduct(prod);
          ui.setAdminStatus(t('upload_ok'));
          ui.refreshAll();
        }
      } catch (err) {
        ui.setAdminStatus(t('upload_err') + t(err.message?.startsWith('preview_') ? err.message : 'publish_format'), false, true);
      }
    },
    onAdminDeleteProduct: async (productId) => {
      await catalogDB.deleteProduct(productId);
      ui.setAdminStatus(t('admin_pending'));
      if (state.productId === productId) {
        const fallback = catalogDB.getByCategory(state.category)[0] || catalogDB.getAll()[0];
        if (fallback && await loadProductIntoScene(fallback.id, true)) refitFixture();
      }
      ui?.refreshAll();
    },
    onAdminExport: async () => {
      try {
        const json = await catalogDB.exportBundleJSON();
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.download = `luxedelier-catalog-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.href = URL.createObjectURL(blob);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        ui.setAdminStatus(t('export_ok'));
      } catch (err) {
        ui.setAdminStatus(t('upload_err') + t(err.message === 'admin_bad_password' ? err.message : 'publish_invalid'), false, true);
      }
    },
    onAdminImport: async (file) => {
      try {
        const text = await file.text();
        const res = await importBackupText(text);
        ui.setAdminStatus(t('import_ok') + ' · ' + res.modelsCount + ' 3D');
      } catch (err) {
        ui.setAdminStatus(t('upload_err') + t(err.message === 'admin_bad_password' ? err.message : 'publish_invalid'), false, true);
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
    onVisibilityChange: refitFixture,
    onViewSelect: (v) => { controller.goView(v); saveState(state); },
    onEyeLevel: (y) => { controller.setEyeLevel(y); saveState(state); },
    onZoom: applyZoom,
    onFov: (fov) => { controller.setFov(fov); saveState(state); },
    onQuality: (q) => { applyQuality(q); saveState(state); },
    onDenoiseToggle: (enabled) => {
      useSSGI = canSSGI && enabled;
      buildPipeline();
      saveState(state);
    },
    onExposure: (ev) => {
      setExposure(ev);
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
    onResetAll: async () => {
      ui.clearRoomHistory();
      clearSavedState();
      const fresh = defaultState();
      Object.assign(state, fresh);
      setLang(state.lang);
      document.documentElement.lang = state.lang;
      document.title = t('app_title');
      rooms.setRoom(state.room);
      rooms.setShowFurniture(state.showFurniture !== false);
      rooms.setDecor(state.decor);
      rooms.applyMaterials(state.materials, state.floorStyle);
      await loadProductIntoScene(state.productId, true);
      controller.setMode('look');
      controller.setEyeLevel(state.eyeLevel);
      controller.setFov(state.fov);
      controller.goView('room', true);
      setExposure(state.exposure);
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
  refitFixture();

  // Support direct Admin link (?admin=1 or #admin)
  if (location.hash === '#admin' || new URLSearchParams(location.search).get('admin') === '1') {
    ui.openAdmin(true);
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === '#admin') ui.openAdmin(true);
  });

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
    activeFixture?.updateView?.(camera);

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
