import { TILE_SWATCHES, METALS, LAMP_PRESETS, THING_GROUPS } from '../scene/palette.js';
import { TIME_PRESETS } from '../scene/sky.js';
import { VIEWPOINTS } from '../controls/Controller.js';
import { t, setLang, compassLabel } from './i18n.js';

const ICON = {
  eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  move: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>`,
  cam: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg>`,
  eyeOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A13.5 13.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20"/></svg>`,
  gear: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
  play: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`,
  pause: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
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
    this.openThing = null;
    this.openPopover = null; // 'view' | 'settings' | null
    this.openLamp = null;
    this.resetArmed = false;
    this.resetTimer = null;
    this.hintTimer = null;

    setLang(state.lang);
    this.render();
  }

  render() {
    const s = this.state;
    this.root.innerHTML = `
      <div id="stats" class="stats ui-fade" ${s.showStats ? '' : 'hidden'}></div>

      <!-- Left Panel -->
      <aside class="left-panel glass ui-fade" aria-label="${t('tab_walls')}">
        <div class="tabs" role="tablist">
          <button class="tab ${s.tab === 'walls' ? 'active' : ''}" data-tab="walls" role="tab">${t('tab_walls')}</button>
          <button class="tab ${s.tab === 'things' ? 'active' : ''}" data-tab="things" role="tab">${t('tab_things')}</button>
        </div>
        <div class="panel-body" id="panel-body"></div>
      </aside>

      <!-- Top Center Mode Bar -->
      <div class="top-center ui-fade">
        <div class="mode-bar">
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
          ${Object.keys(VIEWPOINTS).map((k) =>
            `<button class="chip ${s.view === k ? 'active' : ''}" data-view="${k}">${t('v_' + k)}</button>`
          ).join('')}
        </div>
        <div class="divider"></div>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('eye_level')}</span><output id="out-eye">${s.eyeLevel.toFixed(2)} m</output></span>
          <input id="sl-eye" type="range" min="1.00" max="1.95" step="0.01" value="${s.eyeLevel}">
        </label>
        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fov')}</span><output id="out-fov">${Math.round(s.fov)}°</output></span>
          <input id="sl-fov" type="range" min="28" max="82" step="1" value="${s.fov}">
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

      <!-- Bottom Dock: Time Presets, Lamps, 24h Time & Clouds -->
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

  _renderPanelBody() {
    const body = this.root.querySelector('#panel-body');
    const s = this.state;

    if (s.tab === 'walls') {
      const m = s.materials;
      body.innerHTML = `
        <div class="sec">
          <div class="swatch-grid">
            ${TILE_SWATCHES.map(([, hex]) =>
              `<button class="sq ${m.tile.toLowerCase() === hex ? 'active' : ''}" data-tile-col="${hex}" style="--c:${hex}" aria-label="${hex}"></button>`
            ).join('')}
          </div>
          <div class="sec-row">
            <span class="sec-label">${t('other_color')}</span>
            <label class="color-pill" style="--c:${m.tile}"><input type="color" data-mat-input="tile" value="${m.tile}"></label>
          </div>
        </div>

        <div class="sec">
          <span class="sec-label">${t('shape')}</span>
          <div class="pills-wrap">
            ${['metro', 'square', 'vertical', 'hexagon', 'herringbone'].map((sh) =>
              `<button class="chip ${s.tile.shape === sh ? 'active' : ''}" data-tshape="${sh}">${t('sh_' + sh)}</button>`
            ).join('')}
          </div>
        </div>

        <div class="sec">
          <span class="sec-label">${t('finish')}</span>
          <div class="pills-wrap">
            ${['gloss', 'satin', 'matt'].map((fn) =>
              `<button class="chip ${s.tile.finish === fn ? 'active' : ''}" data-tfinish="${fn}">${t('fn_' + fn)}</button>`
            ).join('')}
          </div>
        </div>

        <label class="sec">
          <span class="sec-label">${t('handmade')}</span>
          <input id="sl-handmade" type="range" min="0" max="1" step="0.01" value="${s.tile.handmade}">
        </label>

        <div class="sec">
          <span class="sec-label">${t('grout')}</span>
          <div class="sec-row">
            <input id="sl-grout" type="range" min="0.0015" max="0.008" step="0.0005" value="${s.tile.grout}">
            <label class="color-pill" style="--c:${m.grout}"><input type="color" data-mat-input="grout" value="${m.grout}"></label>
          </div>
        </div>

        <div class="divider"></div>

        <div class="sec-row">
          <span class="sec-label">${t('plaster')}</span>
          <label class="color-pill" style="--c:${m.plaster}"><input type="color" data-mat-input="plaster" value="${m.plaster}"></label>
        </div>
        <div class="sec-row">
          <span class="sec-label">${t('ceiling')}</span>
          <label class="color-pill" style="--c:${m.ceiling}"><input type="color" data-mat-input="ceiling" value="${m.ceiling}"></label>
        </div>
        <div class="sec">
          <div class="sec-row">
            <span class="sec-label">${t('floor')}</span>
            <label class="color-pill" style="--c:${m.floor}"><input type="color" data-mat-input="floor" value="${m.floor}"></label>
          </div>
          <div class="pills-wrap">
            <button class="chip ${s.floorStyle === 'terrazzo' ? 'active' : ''}" data-fstyle="terrazzo">${t('fl_terrazzo')}</button>
            <button class="chip ${s.floorStyle === 'oak' ? 'active' : ''}" data-fstyle="oak">${t('fl_oak')}</button>
          </div>
        </div>
      `;
    } else {
      const m = s.materials;
      body.innerHTML = THING_GROUPS.map((g) => {
        const isOpen = this.openThing === g.id;
        const dots = g.slots.slice(0, 2).map((sl) => `<span class="acc-dot" style="--c:${m[sl.key]}"></span>`).join('');
        return `
          <div class="acc-item ${isOpen ? 'open' : ''}" data-thing-acc="${g.id}">
            <button class="acc-head" data-acc-toggle="${g.id}">
              <span>${t('th_' + g.id)}</span>
              <span class="acc-dots">${dots}<span class="acc-chev">▾</span></span>
            </button>
            <div class="acc-body">
              ${g.metal ? `
                <div class="pills-wrap">
                  ${Object.keys(METALS).map((mk) =>
                    `<button class="chip ${m.metalPreset === mk ? 'active' : ''}" data-metal="${mk}">${t('mt_' + mk)}</button>`
                  ).join('')}
                </div>
              ` : ''}
              ${g.cabinetMode ? `
                <div class="pills-wrap">
                  <button class="chip ${!m.cabinetPainted ? 'active' : ''}" data-cabmode="wood">${t('m_wood_grain')}</button>
                  <button class="chip ${m.cabinetPainted ? 'active' : ''}" data-cabmode="painted">${t('m_painted')}</button>
                </div>
              ` : ''}
              ${g.slots.map((sl) => `
                <div class="sec">
                  <div class="sec-row">
                    <span class="sec-label">${t(sl.label)}</span>
                    <label class="color-pill" style="--c:${m[sl.key]}"><input type="color" data-mat-input="${sl.key}" value="${m[sl.key]}"></label>
                  </div>
                  <div class="swatch-grid">
                    ${sl.presets.map((hex) =>
                      `<button class="sq ${m[sl.key].toLowerCase() === hex ? 'active' : ''}" data-mat-swatch="${sl.key}" data-hex="${hex}" style="--c:${hex}"></button>`
                    ).join('')}
                  </div>
                </div>
              `).join('')}
              ${g.veinSlider ? `
                <label class="sec">
                  <span class="sec-label">${t('m_vein')}</span>
                  <input id="sl-vein" type="range" min="0" max="1" step="0.02" value="${m.counterVein}">
                </label>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');
    }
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

    // Delegated panel-body events
    const body = r.querySelector('#panel-body');
    body.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.tileCol) {
        this.state.materials.tile = btn.dataset.tileCol;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.tshape) {
        this.state.tile.shape = btn.dataset.tshape;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.tfinish) {
        this.state.tile.finish = btn.dataset.tfinish;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.fstyle) {
        this.state.floorStyle = btn.dataset.fstyle;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.accToggle) {
        this.openThing = this.openThing === btn.dataset.accToggle ? null : btn.dataset.accToggle;
        this._renderPanelBody();
      } else if (btn.dataset.metal) {
        const p = METALS[btn.dataset.metal];
        this.state.materials.metalPreset = btn.dataset.metal;
        this.state.materials.metal = p.color;
        this.state.materials.metalRough = p.roughness;
        this.state.materials.metalness = p.metalness;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.cabmode) {
        this.state.materials.cabinetPainted = btn.dataset.cabmode === 'painted';
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.matSwatch) {
        const k = btn.dataset.matSwatch;
        this.state.materials[k] = btn.dataset.hex;
        if (k === 'metal') this.state.materials.metalPreset = '';
        this._renderPanelBody();
        this.act.onMaterialChange();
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
      } else if (el.id === 'sl-handmade') {
        this.state.tile.handmade = +el.value;
        this.act.onMaterialChange();
      } else if (el.id === 'sl-grout') {
        this.state.tile.grout = +el.value;
        this.act.onMaterialChange();
      } else if (el.id === 'sl-vein') {
        this.state.materials.counterVein = +el.value;
        this.act.onMaterialChange();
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

    // Viewpoint popover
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

    // Settings popover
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

    // Bottom time presets
    r.querySelectorAll('[data-tpreset]').forEach((b) =>
      b.addEventListener('click', () => {
        const p = TIME_PRESETS[b.dataset.tpreset];
        this.state.playing = false;
        this._syncPlayBtn();
        this.act.onTimePreset(p.time, p.clouds);
      })
    );

    // Bottom lamps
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
    r.querySelector('#btn-all-lamps').addEventListener('click', () => {
      this.act.onToggleAllLamps();
    });

    // Play / Time / Clouds sliders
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

    // Close popovers when clicking canvas
    document.getElementById('view').addEventListener('pointerdown', () => {
      if (this.openPopover || this.openLamp) {
        this.openPopover = null;
        this.openLamp = null;
        this._syncPopovers();
      }
    });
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
          lp.color = b.dataset.lpcol;
          lp.on = true;
          this._syncLampPill(k);
          this._syncAllLampsButton();
          this._syncPopovers();
          this.act.onLampChange(k);
        })
      );
      lpop.querySelector('#lp-custom').addEventListener('input', (e) => {
        lp.color = e.target.value;
        lp.on = true;
        e.target.parentElement.style.setProperty('--c', lp.color);
        this._syncLampPill(k);
        this._syncAllLampsButton();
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
    const physicalKeys = ['chandelier', 'sconceL', 'sconceR', 'candle'];
    const anyOn = physicalKeys.some((k) => this.state.lamps[k].on) || this.state.lamps.float.on;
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

  openThingTab(thingId) {
    this.state.tab = 'things';
    this.openThing = thingId;
    this.root.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'things'));
    this._renderPanelBody();
    const el = this.root.querySelector(`[data-thing-acc="${thingId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  openWallsTab() {
    this.state.tab = 'walls';
    this.root.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'walls'));
    this._renderPanelBody();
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
    this.hintTimer = setTimeout(() => el.classList.add('fade'), 5500);
  }

  setStats(text) {
    const el = this.root.querySelector('#stats');
    if (el && this.state.showStats) el.textContent = text;
  }
}
