import { TILE_SWATCHES, METALS, LAMP_PRESETS } from '../scene/palette.js';
import { LUXE_CATEGORIES } from '../scene/fixtures.js';
import { SUPPORTED_EXTENSIONS } from '../scene/uploader.js';
import { TIME_PRESETS } from '../scene/sky.js';
import { t, setLang, compassLabel } from './i18n.js';

const ICON = {
  eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  move: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>`,
  cam: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg>`,
  eyeOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A13.5 13.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20"/></svg>`,
  gear: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
  play: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`,
  pause: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  up: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
};

export function fmtTime(hours) {
  const totalMin = Math.round((((hours % 24) + 24) % 24) * 60) % (24 * 60);
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export class UI {
  constructor(root, state, actions) {
    this.root = root;
    this.state = state;
    this.act = actions;
    this.openPopover = null;
    this.openLamp = null;
    this.resetArmed = false;
    this.resetTimer = null;
    this.hintTimer = null;

    setLang(state.lang);
    this.render();
    this._bindGlobalDrop();
  }

  render() {
    const s = this.state;
    const views = ['room', 'chandelier', 'balcony', 'window'];
    this.root.innerHTML = `
      <div class="drop-overlay">${t('upload_btn')} (${SUPPORTED_EXTENSIONS.join(' ')})</div>
      <div id="stats" class="stats ui-fade" ${s.showStats ? '' : 'hidden'}></div>

      <!-- Left Showroom Panel: Products (8 Luxe Delier Categories + 3D Upload) | Room & Finishes -->
      <aside class="left-panel glass ui-fade" aria-label="${t('tab_products')}">
        <div class="tabs" role="tablist">
          <button class="tab ${s.tab === 'products' ? 'active' : ''}" data-tab="products" role="tab">${t('tab_products')}</button>
          <button class="tab ${s.tab === 'room' ? 'active' : ''}" data-tab="room" role="tab">${t('tab_room')}</button>
        </div>
        <div class="panel-body" id="panel-body"></div>
      </aside>

      <!-- Top Center: 2-Room Switcher + Look/Move Mode -->
      <div class="top-center ui-fade">
        <div class="mode-bar">
          <div class="mode-pill glass" role="group" aria-label="${t('room_select')}">
            <button class="mode-btn ${s.room === 'staircase' ? 'active' : ''}" data-room="staircase">${t('rm_staircase')}</button>
            <button class="mode-btn ${s.room === 'living' ? 'active' : ''}" data-room="living">${t('rm_living')}</button>
          </div>
          <div class="mode-pill glass">
            <button class="mode-btn ${s.mode === 'look' ? 'active' : ''}" data-mode="look">${ICON.eye}<span>${t('mode_look')}</span></button>
            <button class="mode-btn ${s.mode === 'move' ? 'active' : ''}" data-mode="move">${ICON.move}<span>${t('mode_move')}</span></button>
          </div>
          <div class="move-actions ${s.mode === 'move' ? 'show' : ''}" id="move-actions">
            <button class="act-btn" id="btn-undo" disabled>${t('undo')}</button>
            <button class="act-btn" id="btn-redo" disabled>${t('redo')}</button>
            <button class="act-btn" id="btn-reset-layout">${t('reset_layout')}</button>
          </div>
        </div>
        <div class="hint-toast" id="hint-toast">${t(s.mode === 'move' ? 'hint_move' : 'hint_look')}</div>
      </div>

      <!-- Top Right Toolbar -->
      <div class="top-right ui-fade">
        <button class="tool-btn glass" id="btn-view">${ICON.eye}<span class="lbl">${t('viewpoint')}</span></button>
        <button class="tool-btn glass sq-icon" id="btn-save" title="${t('save_pic')}" aria-label="${t('save_pic')}">${ICON.cam}</button>
        <button class="tool-btn glass sq-icon" id="btn-hide" title="${t('hide_ui')} (H)" aria-label="${t('hide_ui')}">${ICON.eyeOff}</button>
        <button class="tool-btn glass sq-icon" id="btn-settings" title="${t('settings')}" aria-label="${t('settings')}">${ICON.gear}</button>
      </div>
      <button class="show-ui-btn glass" id="btn-show-ui">${ICON.eye}<span>${t('show_ui')}</span></button>

      <!-- Viewpoint Popover -->
      <div class="popover" id="pop-view" role="dialog" aria-label="${t('viewpoint')}">
        <div class="view-grid">
          ${views.map((k) =>
            `<button class="chip ${s.view === k ? 'active' : ''}" data-view="${k}">${t('v_' + k)}</button>`
          ).join('')}
        </div>
        <div class="divider"></div>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('eye_level')}</span><output id="out-eye">${s.eyeLevel.toFixed(2)} m</output></span>
          <input id="sl-eye" type="range" min="1.00" max="2.20" step="0.02" value="${s.eyeLevel}">
        </label>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fov')}</span><output id="out-fov">${Math.round(s.fov)}°</output></span>
          <input id="sl-fov" type="range" min="28" max="84" step="1" value="${s.fov}">
        </label>
      </div>

      <!-- Settings Popover -->
      <div class="popover" id="pop-settings" role="dialog" aria-label="${t('settings')}">
        <div class="sec">
          <span class="sec-label">${t('quality')}</span>
          <div class="pills-wrap">
            ${['auto', 'low', 'medium', 'high', 'ultra'].map((q) =>
              `<button class="chip ${s.quality === q ? 'active' : ''}" data-quality="${q}">${t('q_' + q)}</button>`
            ).join('')}
          </div>
        </div>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('window_faces')}</span><output id="out-compass">${compassLabel(s.compass)}</output></span>
          <input id="sl-compass" type="range" min="90" max="270" step="1" value="${s.compass}">
        </label>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('exposure')}</span><output id="out-expo">${s.exposure >= 0 ? '+' : ''}${s.exposure.toFixed(2)}</output></span>
          <input id="sl-expo" type="range" min="-2.0" max="2.0" step="0.05" value="${s.exposure}">
        </label>
        <div class="sec">
          <span class="sec-label">${t('language')}</span>
          <div class="pills-wrap">
            <button class="chip ${s.lang === 'th' ? 'active' : ''}" data-lang="th">ไทย</button>
            <button class="chip ${s.lang === 'en' ? 'active' : ''}" data-lang="en">English</button>
          </div>
        </div>
        <label class="sec-row" style="cursor:pointer">
          <span class="sec-label">${t('ai_denoise')}</span>
          <input id="chk-denoise" type="checkbox" ${s.denoise ? 'checked' : ''}>
        </label>
        <label class="sec-row" style="cursor:pointer">
          <span class="sec-label">${t('show_stats')}</span>
          <input id="chk-stats" type="checkbox" ${s.showStats ? 'checked' : ''}>
        </label>
        <div class="divider"></div>
        <button class="danger-btn" id="btn-reset-all">${t('reset_all')}</button>
      </div>

      <!-- Lamp Colour/Brightness Popover -->
      <div class="lamp-pop" id="pop-lamp"></div>

      <!-- Bottom Lighting & 24h Time Dock -->
      <div class="bottom-dock ui-fade">
        <div class="bottom-row" id="row-time-presets">
          ${Object.keys(TIME_PRESETS).map((k) =>
            `<button class="chip glass" data-tpreset="${k}">${t('t_' + k)}</button>`
          ).join('')}
        </div>

        <div class="bottom-row" id="row-lamps">
          <span class="lamp-label">${t('lamps')}</span>
          ${Object.keys(s.lamps).map((k) => {
            const lp = s.lamps[k];
            return `<div class="lamp-pill ${lp.on ? 'on' : ''}" data-lamp="${k}">
              <button class="lamp-name" data-ltoggle="${k}">${t('lp_' + k)}</button>
              <button class="lamp-dot" data-lpop="${k}" style="--c:${lp.color}" aria-label="${t('lp_' + k)}"></button>
            </div>`;
          }).join('')}
          <button class="chip glass" id="btn-all-lamps"></button>
        </div>

        <div class="time-strip glass">
          <button class="play-btn ${s.playing ? 'active' : ''}" id="btn-play" aria-label="${t(s.playing ? 'pause_day' : 'play_day')}" aria-pressed="${s.playing}">
            ${s.playing ? ICON.pause : ICON.play}
          </button>
          <div class="slider-wrap">
            <span class="sec-label">${t('time')}</span>
            <input id="sl-time" type="range" min="0" max="24" step="0.0167" value="${s.time}">
            <span class="time-readout" id="out-time">${fmtTime(s.time)}</span>
          </div>
          <div class="slider-wrap clouds">
            <span class="sec-label">${t('clouds')}</span>
            <input id="sl-clouds" type="range" min="0" max="1" step="0.01" value="${s.clouds}">
          </div>
        </div>
      </div>
    `;

    this._renderPanelBody();
    this._syncAllLampsButton();
    this._syncTimePresetHighlight();
    this._bind();
  }

  refreshPanel() {
    this._renderPanelBody();
  }

  _renderPanelBody() {
    const body = this.root.querySelector('#panel-body');
    const s = this.state;

    if (s.tab === 'products') {
      const catInfo = LUXE_CATEGORIES.find((c) => c.id === s.category) || LUXE_CATEGORIES[0];
      const uploads = this.act.getUploads(s.category) || [];
      const activeUploadId = this.act.getActiveUploadId();
      const f = s.fixture;
      const m = s.materials;

      body.innerHTML = `
        <div class="sec">
          <span class="sec-label">${t('cat_title')}</span>
          <div class="cat-grid">
            ${LUXE_CATEGORIES.map((c) =>
              `<button class="cat-btn ${s.category === c.id ? 'active' : ''}" data-cat="${c.id}">${t('cat_' + c.id)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="sec">
          <span class="sec-label">${t('upload_title')}</span>
          <label class="upload-zone" id="upload-zone">
            ${ICON.up}
            <strong>${t('upload_btn')}</strong>
            <small>${t('upload_hint')}</small>
            <input id="file-3d" type="file" accept="${SUPPORTED_EXTENSIONS.join(',')}">
          </label>
        </div>

        <div class="sec">
          <span class="sec-label">${t('model_list')}</span>
          <div class="model-list">
            <div class="model-row ${!activeUploadId ? 'active' : ''}">
              <button class="model-pick" data-pick-model="builtin">✦ ${t('model_builtin')} (${t('cat_' + s.category)})</button>
            </div>
            ${uploads.map((u) => `
              <div class="model-row ${activeUploadId === u.id ? 'active' : ''}">
                <button class="model-pick" data-pick-model="${u.id}" title="${u.name}">📦 ${u.name}</button>
                <button class="model-del" data-del-model="${u.id}" title="ลบ">×</button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="divider"></div>

        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fix_scale')}</span><output id="out-scale">${Math.round(f.scale * 100)}%</output></span>
          <input id="sl-scale" type="range" min="0.35" max="2.40" step="0.05" value="${f.scale}">
        </label>

        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fix_height')}</span><output id="out-height">${f.heightOffset >= 0 ? '+' : ''}${f.heightOffset.toFixed(2)} m</output></span>
          <input id="sl-height" type="range" min="-2.50" max="1.20" step="0.05" value="${f.heightOffset}">
        </label>

        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fix_rotate')}</span><output id="out-rot">${Math.round(f.rotDeg)}°</output></span>
          <input id="sl-rot" type="range" min="0" max="360" step="5" value="${f.rotDeg}">
        </label>

        <div class="sec">
          <div class="sec-row">
            <span class="sec-label">${t('fix_metal')}</span>
            <label class="color-pill" style="--c:${m.metal}"><input type="color" data-mat-input="metal" value="${m.metal}"></label>
          </div>
          <div class="pills-wrap">
            ${Object.keys(METALS).map((mk) =>
              `<button class="chip ${m.metalPreset === mk ? 'active' : ''}" data-metal="${mk}">${t('mt_' + mk)}</button>`
            ).join('')}
          </div>
        </div>

        <a class="store-link" href="${catInfo.url}" target="_blank" rel="noopener">${t('visit_store')}</a>
      `;
    } else {
      const m = s.materials;
      body.innerHTML = `
        <div class="sec">
          <span class="sec-label">${t('room_select')}</span>
          <div class="room-cards">
            <button class="room-card ${s.room === 'staircase' ? 'active' : ''}" data-room-card="staircase">${t('rm_staircase')}</button>
            <button class="room-card ${s.room === 'living' ? 'active' : ''}" data-room-card="living">${t('rm_living')}</button>
          </div>
        </div>

        <div class="divider"></div>

        <div class="sec">
          <div class="sec-row">
            <span class="sec-label">${t('wall_color')}</span>
            <label class="color-pill" style="--c:${m.plaster}"><input type="color" data-mat-input="plaster" value="${m.plaster}"></label>
          </div>
          <div class="swatch-grid">
            ${TILE_SWATCHES.map(([, hex]) =>
              `<button class="sq ${m.plaster.toLowerCase() === hex ? 'active' : ''}" data-wall-swatch="${hex}" style="--c:${hex}"></button>`
            ).join('')}
          </div>
        </div>

        <div class="sec-row">
          <span class="sec-label">${t('trim_color')}</span>
          <label class="color-pill" style="--c:${m.frame}"><input type="color" data-mat-input="frame" value="${m.frame}"></label>
        </div>
        <div class="sec-row">
          <span class="sec-label">${t('ceiling')}</span>
          <label class="color-pill" style="--c:${m.ceiling}"><input type="color" data-mat-input="ceiling" value="${m.ceiling}"></label>
        </div>

        <div class="divider"></div>

        <div class="sec">
          <div class="sec-row">
            <span class="sec-label">${t('floor')}</span>
            <label class="color-pill" style="--c:${m.floor}"><input type="color" data-mat-input="floor" value="${m.floor}"></label>
          </div>
          <div class="pills-wrap">
            <button class="chip ${s.floorStyle === 'marble' ? 'active' : ''}" data-fstyle="marble">${t('fl_marble')}</button>
            <button class="chip ${s.floorStyle === 'terrazzo' ? 'active' : ''}" data-fstyle="terrazzo">${t('fl_terrazzo')}</button>
            <button class="chip ${s.floorStyle === 'oak' ? 'active' : ''}" data-fstyle="oak">${t('fl_oak')}</button>
          </div>
        </div>
      `;
    }
  }

  _bindGlobalDrop() {
    let dragDepth = 0;
    addEventListener('dragenter', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragDepth++;
        document.body.classList.add('file-drag');
      }
    });
    addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    });
    addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) document.body.classList.remove('file-drag');
    });
    addEventListener('drop', (e) => {
      dragDepth = 0;
      document.body.classList.remove('file-drag');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      e.preventDefault();
      this.act.onUploadFile(file);
    });
  }

  _bind() {
    const r = this.root;

    // Tabs
    r.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.state.tab = b.dataset.tab;
        r.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x === b));
        this._renderPanelBody();
        this.act.onSave();
      })
    );

    // Top-center 2-room switcher
    r.querySelectorAll('[data-room]').forEach((b) =>
      b.addEventListener('click', () => this.selectRoom(b.dataset.room))
    );

    // Delegated panel-body events
    const body = r.querySelector('#panel-body');
    body.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.cat) {
        this.state.category = btn.dataset.cat;
        this.act.onSelectCategory(btn.dataset.cat);
        this._renderPanelBody();
      } else if (btn.dataset.pickModel) {
        this.act.onSelectModel(btn.dataset.pickModel === 'builtin' ? null : btn.dataset.pickModel);
        this._renderPanelBody();
      } else if (btn.dataset.delModel) {
        this.act.onDeleteUpload(btn.dataset.delModel);
        this._renderPanelBody();
      } else if (btn.dataset.metal) {
        const p = METALS[btn.dataset.metal];
        this.state.materials.metalPreset = btn.dataset.metal;
        this.state.materials.metal = p.color;
        this.state.materials.metalRough = p.roughness;
        this.state.materials.metalness = p.metalness;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.roomCard) {
        this.selectRoom(btn.dataset.roomCard);
      } else if (btn.dataset.wallSwatch) {
        this.state.materials.plaster = btn.dataset.wallSwatch;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.fstyle) {
        this.state.floorStyle = btn.dataset.fstyle;
        this._renderPanelBody();
        this.act.onMaterialChange();
      }
    });

    body.addEventListener('change', (e) => {
      if (e.target.id === 'file-3d' && e.target.files?.[0]) {
        const file = e.target.files[0];
        e.target.value = '';
        this.act.onUploadFile(file);
      }
    });

    body.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.matInput) {
        const k = el.dataset.matInput;
        this.state.materials[k] = el.value;
        el.parentElement.style.setProperty('--c', el.value);
        if (k === 'metal') this.state.materials.metalPreset = '';
        this.act.onMaterialChange();
      } else if (el.id === 'sl-scale') {
        this.state.fixture.scale = +el.value;
        const out = body.querySelector('#out-scale');
        if (out) out.textContent = `${Math.round(this.state.fixture.scale * 100)}%`;
        this.act.onFixtureTransform();
      } else if (el.id === 'sl-height') {
        this.state.fixture.heightOffset = +el.value;
        const out = body.querySelector('#out-height');
        if (out) out.textContent = `${this.state.fixture.heightOffset >= 0 ? '+' : ''}${this.state.fixture.heightOffset.toFixed(2)} m`;
        this.act.onFixtureTransform();
      } else if (el.id === 'sl-rot') {
        this.state.fixture.rotDeg = +el.value;
        const out = body.querySelector('#out-rot');
        if (out) out.textContent = `${Math.round(this.state.fixture.rotDeg)}°`;
        this.act.onFixtureTransform();
      }
    });

    // Mode toggle & Move controls
    r.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => this.setMode(b.dataset.mode))
    );
    r.querySelector('#btn-undo').addEventListener('click', () => this.act.onUndo());
    r.querySelector('#btn-redo').addEventListener('click', () => this.act.onRedo());
    r.querySelector('#btn-reset-layout').addEventListener('click', () => this.act.onResetLayout());

    // Top-right toolbar
    const togglePop = (name) => {
      this.openPopover = this.openPopover === name ? null : name;
      this.openLamp = null;
      this._syncPopovers();
    };
    r.querySelector('#btn-view').addEventListener('click', () => togglePop('view'));
    r.querySelector('#btn-settings').addEventListener('click', () => togglePop('settings'));
    r.querySelector('#btn-save').addEventListener('click', () => this.act.onSavePicture());
    r.querySelector('#btn-hide').addEventListener('click', () => this.toggleHidden(true));
    r.querySelector('#btn-show-ui').addEventListener('click', () => this.toggleHidden(false));

    // Viewpoints
    r.querySelectorAll('[data-view]').forEach((b) =>
      b.addEventListener('click', () => this.selectView(b.dataset.view))
    );
    r.querySelector('#sl-eye').addEventListener('input', (e) => {
      this.state.eyeLevel = +e.target.value;
      r.querySelector('#out-eye').textContent = `${this.state.eyeLevel.toFixed(2)} m`;
      this.act.onEyeLevel(this.state.eyeLevel);
    });
    r.querySelector('#sl-fov').addEventListener('input', (e) => {
      this.state.fov = +e.target.value;
      r.querySelector('#out-fov').textContent = `${Math.round(this.state.fov)}°`;
      this.act.onFov(this.state.fov);
    });

    // Settings
    r.querySelectorAll('[data-quality]').forEach((b) =>
      b.addEventListener('click', () => {
        this.state.quality = b.dataset.quality;
        r.querySelectorAll('[data-quality]').forEach((x) => x.classList.toggle('active', x === b));
        this.act.onQuality(this.state.quality);
      })
    );
    r.querySelector('#sl-compass').addEventListener('input', (e) => {
      this.state.compass = +e.target.value;
      r.querySelector('#out-compass').textContent = compassLabel(this.state.compass);
      this.act.onSkyChange();
    });
    r.querySelector('#sl-expo').addEventListener('input', (e) => {
      this.state.exposure = +e.target.value;
      r.querySelector('#out-expo').textContent = `${this.state.exposure >= 0 ? '+' : ''}${this.state.exposure.toFixed(2)}`;
      this.act.onExposure(this.state.exposure);
    });
    r.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        this.state.lang = b.dataset.lang;
        setLang(this.state.lang);
        document.documentElement.lang = this.state.lang;
        document.title = t('app_title');
        this.render();
        this.openPopover = 'settings';
        this._syncPopovers();
        this.act.onSave();
      })
    );
    r.querySelector('#chk-denoise').addEventListener('change', (e) => {
      this.state.denoise = e.target.checked;
      this.act.onDenoiseToggle(this.state.denoise);
    });
    r.querySelector('#chk-stats').addEventListener('change', (e) => {
      this.state.showStats = e.target.checked;
      r.querySelector('#stats').hidden = !this.state.showStats;
      this.act.onSave();
    });

    const resetBtn = r.querySelector('#btn-reset-all');
    resetBtn.addEventListener('click', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        resetBtn.classList.add('armed');
        resetBtn.textContent = t('reset_confirm');
        clearTimeout(this.resetTimer);
        this.resetTimer = setTimeout(() => {
          this.resetArmed = false;
          resetBtn.classList.remove('armed');
          resetBtn.textContent = t('reset_all');
        }, 4000);
        return;
      }
      clearTimeout(this.resetTimer);
      this.resetArmed = false;
      this.act.onResetAll();
    });

    // Time presets & Lamps
    r.querySelectorAll('[data-tpreset]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = TIME_PRESETS[b.dataset.tpreset];
        this.state.playing = false;
        this._syncPlayBtn();
        this.act.onTimePreset(p.time, p.clouds);
      })
    );
    r.querySelectorAll('[data-ltoggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const k = b.dataset.ltoggle;
        this.state.lamps[k].on = !this.state.lamps[k].on;
        this._syncLampPill(k);
        this._syncAllLampsButton();
        this.act.onLampChange(k);
      })
    );
    r.querySelectorAll('[data-lpop]').forEach((b) =>
      b.addEventListener('click', (e) => {
        const k = b.dataset.lpop;
        this.openPopover = null;
        this.openLamp = this.openLamp === k ? null : k;
        this._syncPopovers(e.currentTarget);
      })
    );
    r.querySelector('#btn-all-lamps').addEventListener('click', () => this.act.onToggleAllLamps());

    r.querySelector('#btn-play').addEventListener('click', () => {
      this.state.playing = !this.state.playing;
      this._syncPlayBtn();
    });
    r.querySelector('#sl-time').addEventListener('input', (e) => {
      this.state.playing = false;
      this._syncPlayBtn();
      this.state.time = +e.target.value;
      r.querySelector('#out-time').textContent = fmtTime(this.state.time);
      this._syncTimePresetHighlight();
      this.act.onSkyChange();
    });
    r.querySelector('#sl-clouds').addEventListener('input', (e) => {
      this.state.clouds = +e.target.value;
      this._syncTimePresetHighlight();
      this.act.onSkyChange();
    });

    document.getElementById('view').addEventListener('pointerdown', () => {
      if (this.openPopover || this.openLamp) {
        this.openPopover = null;
        this.openLamp = null;
        this._syncPopovers();
      }
    });
  }

  selectRoom(roomId) {
    this.state.room = roomId;
    this.root.querySelectorAll('[data-room]').forEach((b) => b.classList.toggle('active', b.dataset.room === roomId));
    this.act.onRoomChange(roomId);
    this._renderPanelBody();
  }

  _syncPopovers(anchorEl) {
    const r = this.root;
    r.querySelector('#pop-view').classList.toggle('open', this.openPopover === 'view');
    r.querySelector('#pop-settings').classList.toggle('open', this.openPopover === 'settings');
    r.querySelector('#btn-view').classList.toggle('active', this.openPopover === 'view');
    r.querySelector('#btn-settings').classList.toggle('active', this.openPopover === 'settings');

    const lpop = r.querySelector('#pop-lamp');
    if (this.openLamp) {
      const k = this.openLamp, lp = this.state.lamps[k];
      if (anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        lpop.style.left = `${Math.max(12, Math.min(window.innerWidth - 260, rect.left - 80))}px`;
      }
      lpop.innerHTML = `
        <div class="sec-row">
          <strong>${t('lp_' + k)}</strong>
          <label class="color-pill" style="--c:${lp.color}"><input id="lp-custom" type="color" value="${lp.color}"></label>
        </div>
        <div class="pills-wrap">
          ${LAMP_PRESETS.map(([name, hex]) =>
            `<button class="chip ${lp.color.toLowerCase() === hex ? 'active' : ''}" data-lpcol="${hex}">${t('l_' + name)}</button>`
          ).join('')}
        </div>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('brightness')}</span><output id="out-lpbr">${Math.round(lp.brightness * 100)}%</output></span>
          <input id="sl-lpbr" type="range" min="0.1" max="2.5" step="0.05" value="${lp.brightness}">
        </label>
      `;
      lpop.classList.add('open');

      lpop.querySelectorAll('[data-lpcol]').forEach((b) =>
        b.addEventListener('click', () => {
          lp.color = b.dataset.lpcol; lp.on = true;
          this._syncLampPill(k); this._syncAllLampsButton(); this._syncPopovers();
          this.act.onLampChange(k);
        })
      );
      lpop.querySelector('#lp-custom').addEventListener('input', (e) => {
        lp.color = e.target.value; lp.on = true;
        e.target.parentElement.style.setProperty('--c', lp.color);
        this._syncLampPill(k); this._syncAllLampsButton();
        this.act.onLampChange(k);
      });
      lpop.querySelector('#sl-lpbr').addEventListener('input', (e) => {
        lp.brightness = +e.target.value;
        lpop.querySelector('#out-lpbr').textContent = `${Math.round(lp.brightness * 100)}%`;
        this.act.onLampChange(k);
      });
    } else {
      lpop.classList.remove('open');
    }
  }

  _syncLampPill(k) {
    const pill = this.root.querySelector(`.lamp-pill[data-lamp="${k}"]`);
    if (!pill) return;
    const lp = this.state.lamps[k];
    pill.classList.toggle('on', lp.on);
    pill.querySelector('.lamp-dot').style.setProperty('--c', lp.color);
  }

  syncAllLamps() {
    Object.keys(this.state.lamps).forEach((k) => this._syncLampPill(k));
    this._syncAllLampsButton();
  }

  _syncAllLampsButton() {
    const btn = this.root.querySelector('#btn-all-lamps');
    if (!btn) return;
    const anyOn = Object.values(this.state.lamps).some((l) => l.on);
    btn.textContent = t(anyOn ? 'all_off' : 'all_on');
  }

  _syncPlayBtn() {
    const btn = this.root.querySelector('#btn-play');
    if (!btn) return;
    btn.classList.toggle('active', this.state.playing);
    btn.setAttribute('aria-pressed', String(this.state.playing));
    btn.setAttribute('aria-label', t(this.state.playing ? 'pause_day' : 'play_day'));
    btn.innerHTML = this.state.playing ? ICON.pause : ICON.play;
  }

  _syncTimePresetHighlight() {
    this.root.querySelectorAll('[data-tpreset]').forEach((b) => {
      const p = TIME_PRESETS[b.dataset.tpreset];
      const match = Math.abs(this.state.time - p.time) < 0.35 && Math.abs(this.state.clouds - p.clouds) < 0.16;
      b.classList.toggle('active', match);
    });
  }

  syncTimeSliders() {
    const tEl = this.root.querySelector('#sl-time');
    const cEl = this.root.querySelector('#sl-clouds');
    const out = this.root.querySelector('#out-time');
    if (tEl) tEl.value = String(this.state.time);
    if (cEl) cEl.value = String(this.state.clouds);
    if (out) out.textContent = fmtTime(this.state.time);
    this._syncTimePresetHighlight();
  }

  syncFov(fov) {
    this.state.fov = fov;
    const sl = this.root.querySelector('#sl-fov');
    const out = this.root.querySelector('#out-fov');
    if (sl) sl.value = String(Math.round(fov));
    if (out) out.textContent = `${Math.round(fov)}°`;
  }

  syncFixtureSliders() {
    const f = this.state.fixture;
    const body = this.root.querySelector('#panel-body');
    if (!body) return;
    const s = body.querySelector('#sl-scale'), h = body.querySelector('#sl-height'), rt = body.querySelector('#sl-rot');
    if (s) { s.value = String(f.scale); body.querySelector('#out-scale').textContent = `${Math.round(f.scale * 100)}%`; }
    if (h) { h.value = String(f.heightOffset); body.querySelector('#out-height').textContent = `${f.heightOffset >= 0 ? '+' : ''}${f.heightOffset.toFixed(2)} m`; }
    if (rt) { rt.value = String(Math.round(f.rotDeg)); body.querySelector('#out-rot').textContent = `${Math.round(f.rotDeg)}°`; }
  }

  setMode(mode) {
    this.state.mode = mode;
    this.root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    this.root.querySelector('#move-actions').classList.toggle('show', mode === 'move');
    this.showHint(t(mode === 'move' ? 'hint_move' : 'hint_look'));
    this.act.onModeChange(mode);
  }

  selectView(name) {
    this.state.view = name;
    this.root.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
    this.act.onViewSelect(name);
  }

  syncHistory(canUndo, canRedo) {
    const u = this.root.querySelector('#btn-undo');
    const rd = this.root.querySelector('#btn-redo');
    if (u) u.disabled = !canUndo;
    if (rd) rd.disabled = !canRedo;
  }

  toggleHidden(force) {
    const hidden = typeof force === 'boolean'
      ? (document.body.classList.toggle('ui-hidden', force), force)
      : document.body.classList.toggle('ui-hidden');
    if (hidden) {
      this.openPopover = null;
      this.openLamp = null;
      this._syncPopovers();
    }
  }

  showHint(msg) {
    const el = this.root.querySelector('#hint-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('fade');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => el.classList.add('fade'), 5000);
  }

  setStats(text) {
    const el = this.root.querySelector('#stats');
    if (el && this.state.showStats) el.textContent = text;
  }
}
