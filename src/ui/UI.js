import { setRoomPreset, viewZoom, ZOOM } from '../state.js';
import { showLogin, backupPassword } from './adminLogin.js';
import { openPublication, productLink } from './publication.js';
import { openDriveBackup } from './driveBackup.js';
import { TILE_SWATCHES, LAMP_PRESETS, ROOM_PRESETS } from '../scene/palette.js';
import { LUXE_CATEGORIES } from '../data/catalog.js';
import { SUPPORTED_EXTENSIONS } from '../scene/uploader.js';
import { TIME_PRESETS } from '../scene/sky.js';
import { t, setLang, compassLabel } from './i18n.js';

const ICON = {
  eye: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  move: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>`,
  cam: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg>`,
  eyeOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A13.5 13.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20"/></svg>`,
  gear: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
  admin: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 17.5h7M17.5 14v7"/></svg>`,
  play: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`,
  pause: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  up: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  cloud: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.5 19H7a4 4 0 0 1-.8-7.9A5.5 5.5 0 0 1 17 9.5a4.5 4.5 0 0 1 .5 9.5Z"/></svg>`,
};

function fmtSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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

    // Storefront filter state
    this.storeSearch = '';
    this.storeOnlyUploaded = false;

    this.clearRoomHistory();

    // Admin Back-Office state
    this.adminOpen = false;
    this.adminBusy = false;
    this.adminMessage = '';
    this.backupPassword = backupPassword;
    const resetTimer = () => {
      if (!this.act.getCatalogDB().unlocked) return;
      clearTimeout(this.lockTimer);
      this.lockTimer = setTimeout(() => {
        if (this.adminBusy || document.querySelector('.publish-dialog [inert]')) resetTimer();
        else this.openAdmin(false);
      }, 15 * 60 * 1000);
    };
    this.resetLockTimer = resetTimer;
    for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, resetTimer);
    window.addEventListener('pagehide', () => {
      if (this.act.getCatalogDB().unlocked) this.act.getCatalogDB().lock();
    });
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    this.adminCat = state.category || 'modern';
    this.adminSearch = '';
    this.adminAddOpen = false;
    this.adminShowAllRows = false;

    setLang(state.lang);
    this.render();
  }

  render() {
    const s = this.state;
    const views = ['room', 'chandelier', 'balcony', 'window'];
    this.root.classList.toggle('fixture-focus', s.view === 'chandelier');
    const catalogOpen = s.view !== 'chandelier';
    this.root.classList.toggle('catalog-open', catalogOpen);
    this.root.innerHTML = `
      <div id="stats" class="stats ui-fade" ${s.showStats ? '' : 'hidden'}></div>

      <!-- Left Storefront Panel: Real Luxe Delier Product Catalog | Room & Finishes -->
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
            <button class="mode-btn ${s.mode === 'look' ? 'active' : ''}" data-mode="look" aria-label="${t('mode_look')}">${ICON.eye}<span>${t('mode_look')}</span></button>
            <button class="mode-btn ${s.mode === 'move' ? 'active' : ''}" data-mode="move" aria-label="${t('mode_move')}">${ICON.move}<span>${t('mode_move')}</span></button>
          </div>
          <div class="move-actions ${s.mode === 'move' ? 'show' : ''}" id="move-actions">
            <button class="act-btn" id="btn-undo" disabled>${t('undo')}</button>
            <button class="act-btn" id="btn-redo" disabled>${t('redo')}</button>
            <button class="act-btn" id="btn-reset-layout">${t('reset_layout')}</button>
          </div>
        </div>
        <div class="fixture-actions">
          <button class="act-btn" id="btn-back-room">← ${t('back_to_room')}</button>
          <button class="act-btn" id="btn-catalog" aria-expanded="${catalogOpen}">
            <span>${t('catalog_menu')}</span><span>${t('hide_ui')}</span>
          </button>
        </div>
        <div class="hint-toast" id="hint-toast">${t(s.mode === 'move' ? 'hint_move' : 'hint_look')}</div>
      </div>

      <!-- Top Right Toolbar (Admin Back-Office + Viewpoint + Capture + Hide + Settings) -->
      <div class="top-right ui-fade">
        <button class="tool-btn glass admin-pill" id="btn-admin">${ICON.admin}<span class="lbl">${t('admin_btn')}</span></button>
        <button class="tool-btn glass" id="btn-lock" ${this.act.getCatalogDB().unlocked ? '' : 'hidden'}>${t('admin_logout')}</button>
        <button class="tool-btn glass" id="btn-view">${ICON.eye}<span class="lbl">${t('viewpoint')}</span></button>
        <button class="tool-btn glass sq-icon" id="btn-save" title="${t('save_pic')}" aria-label="${t('save_pic')}">${ICON.cam}</button>
        <button class="tool-btn glass sq-icon" id="btn-hide" title="${t('hide_ui')} (H)" aria-label="${t('hide_ui')}">${ICON.eyeOff}</button>
        <button class="tool-btn glass sq-icon" id="btn-settings" title="${t('settings')}" aria-label="${t('settings')}">${ICON.gear}</button>
      </div>
      <button class="show-ui-btn glass" id="btn-show-ui">${ICON.eye}<span>${t('show_ui')}</span></button>

      <!-- Admin Back-Office Modal (Per-Product 3D Upload CMS) -->
      <div class="admin-modal ${this.adminOpen ? 'open' : ''}" id="admin-modal" role="dialog" aria-modal="true" aria-label="${t('admin_title')}">
        <div class="admin-shell" id="admin-shell"></div>
      </div>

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
          <div class="zoom-control glass" role="group" aria-label="${t('zoom')}">
            <label for="sl-zoom">${t('zoom')}</label>
            <button id="btn-zoom-out" aria-label="${t('zoom_out')}" title="${t('zoom_out')}">−</button>
            <input id="sl-zoom" type="range" min="${ZOOM.min}" max="${ZOOM.max}" step="1">
            <button id="btn-zoom-in" aria-label="${t('zoom_in')}" title="${t('zoom_in')}">+</button>
            <button id="btn-zoom-reset" aria-label="${t('zoom_reset')}" title="${t('zoom_reset')}"></button>
          </div>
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
    if (this.adminOpen) this._renderAdmin();
    this._syncAllLampsButton();
    this._syncTimePresetHighlight();
    this.syncZoom();
    this._bind();
  }

  refreshAll() {
    this._renderPanelBody();
    if (this.adminOpen) this._renderAdmin();
  }

  setAdminStatus(message, busy = false, error = false) {
    this.adminBusy = busy;
    this.adminMessage = message;
    this.adminError = error;
    const bar = this.root.querySelector('#admin-status');
    if (bar) {
      bar.textContent = message;
      bar.classList.toggle('error', error);
    }
    this.root.querySelector('#admin-shell').inert = busy;
  }

  openAdmin(open = true, catId = null, preview = false) {
    const shell = this.root.querySelector('#admin-shell');
    if (this.adminBusy || shell.querySelector('#admin-login[inert]')) return;
    if (!open) {
      shell.replaceChildren();
      if (!preview && this.act.getCatalogDB().unlocked) {
        document.querySelectorAll('.publish-dialog').forEach(d => d.close());
        clearTimeout(this.lockTimer);
        this.adminMessage = this.adminSearch = '';
        this.adminAddOpen = false;
        this.act.onLock();
      }
      this.root.querySelector('#btn-lock').hidden = !this.act.getCatalogDB().unlocked;
      if (location.hash === '#admin' || location.search.includes('admin=')) {
        const url = new URL(location.href);
        url.hash = '';
        url.searchParams.delete('admin');
        history.replaceState(null, '', url);
      }
    }
    this.adminOpen = open;
    if (catId) this.adminCat = catId;
    else if (open) this.adminCat = this.state.category;
    const modal = this.root.querySelector('#admin-modal');
    if (modal) modal.classList.toggle('open', open);
    this.root.querySelector('#btn-admin')?.classList.toggle('active', open);
    if (open) {
      this.openPopover = null;
      this.openLamp = null;
      this._syncPopovers();
      this._renderAdmin();
    } else {
      this._renderPanelBody();
    }
  }

  _renderProductCardsHTML() {
    const db = this.act.getCatalogDB();
    const s = this.state;
    const q = this.storeSearch.trim().toLowerCase();
    // When user types a search query, search across ALL 541 Luxe Delier products!
    let prods = q ? db.getAll() : db.getByCategory(s.category);
    if (q) prods = prods.filter((p) => p.name.toLowerCase().includes(q));
    if (this.storeOnlyUploaded) prods = prods.filter((p) => p.modelMeta || p.preview);

    if (prods.length === 0) {
      return `<div style="grid-column:1/-1;text-align:center;padding:18px 8px;color:var(--muted);font-size:12px">${t('no_products')}</div>`;
    }
    return prods.map((p) => {
      const hasCustom = Boolean(p.modelMeta || p.preview);
      return `<button class="prod-card ${s.productId === p.id ? 'active' : ''}" data-prod="${esc(p.id)}" title="${esc(p.name)} (${t('cat_' + p.category)})">
        <div class="prod-thumb-wrap">
          ${p.thumb
            ? `<img class="prod-thumb" src="${esc(p.thumb)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"><span class="prod-thumb-fallback" style="display:none">💡</span>`
            : `<span class="prod-thumb-fallback">💡</span>`
          }
          <span class="prod-badge ${hasCustom ? 'custom' : ''}">${t(hasCustom ? 'badge_3d_custom' : 'badge_3d_sample')}</span>
        </div>
        <div class="prod-name">${esc(p.name)}</div>
      </button>`;
    }).join('');
  }

  _renderPanelBody() {
    const body = this.root.querySelector('#panel-body');
    const s = this.state;

    if (s.tab === 'products') {
      const db = this.act.getCatalogDB();
      const totalAll = db.getAll().length;
      const f = s.fixture;
      const met = this.act.getFixtureMetrics();
      const spanVal = Math.max(5, met.spanCm);
      const scaleMax = Math.max(350, Math.ceil((spanVal + 50) / 50) * 50);
      const hOffVal = met.heightOffsetCm;
      const hMin = Math.min(-400, Math.floor((hOffVal - 100) / 100) * 100);
      const hMax = Math.max(500, Math.ceil((hOffVal + 100) / 100) * 100);

      body.innerHTML = `
        <div class="sec">
          <span class="sec-label">${t('cat_title')} · ${totalAll} รุ่น</span>
          <div class="cat-grid">
            ${LUXE_CATEGORIES.map((c) => {
              const cnt = db.getByCategory(c.id).length;
              const upCnt = db.countUploaded(c.id);
              return `<button class="cat-btn ${s.category === c.id ? 'active' : ''}" data-cat="${c.id}">
                <span>${t('cat_' + c.id)} (${cnt})</span>${upCnt > 0 ? `<em>${upCnt}</em>` : ''}
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="sec">
          <input class="search-input" id="prod-search" type="search" placeholder="${t('prod_search')}" value="${esc(this.storeSearch)}">
          <div class="pills-wrap">
            <button class="chip ${!this.storeOnlyUploaded ? 'active' : ''}" data-pfilter="all">${t('filter_all')} (${db.getByCategory(s.category).length})</button>
            <button class="chip ${this.storeOnlyUploaded ? 'active' : ''}" data-pfilter="3d">${t('filter_3d')} (${db.countUploaded(s.category)})</button>
          </div>
        </div>

        <div class="prod-grid" id="prod-grid">
          ${this._renderProductCardsHTML()}
        </div>

        <button class="admin-shortcut" id="btn-open-admin-inline">⚙ ${t('manage_in_admin')}</button>

        <div class="divider"></div>

        <div class="sec">
          <span class="sec-row">
            <span class="sec-label">${t('fix_scale')} (${t('unit_cm')})</span>
            <span class="cm-edit">
              <button type="button" class="cm-step" data-size-step="-10" title="-10 ${t('unit_cm')}">−</button>
              <input class="cm-input" id="num-size-cm" type="number" min="5" step="1" value="${spanVal}">
              <button type="button" class="cm-step" data-size-step="10" title="+10 ${t('unit_cm')}">+</button>
              <span>${t('unit_cm')}</span>
            </span>
          </span>
          <input id="sl-scale" type="range" min="20" max="${scaleMax}" step="1" value="${spanVal}">
        </div>

        <div class="sec">
          <span class="sec-row">
            <span class="sec-label">${t('fix_height')} (${t('unit_cm')})</span>
            <span class="cm-edit">
              <button type="button" class="cm-step" data-height-step="-10" title="-10 ${t('unit_cm')}">−</button>
              <input class="cm-input" id="num-height-cm" type="number" step="1" value="${hOffVal}">
              <button type="button" class="cm-step" data-height-step="10" title="+10 ${t('unit_cm')}">+</button>
              <span>${t('unit_cm')}</span>
            </span>
          </span>
          <input id="sl-height" type="range" min="${hMin}" max="${hMax}" step="1" value="${hOffVal}">
        </div>

        <div class="dim-meta" id="out-dim-meta">
          <span>${t('dim_height')} ${met.hCm} ${t('unit_cm')}</span>
          <span>${t('dim_floor')} ${met.floorClearanceCm} ${t('unit_cm')}</span>
        </div>

        <label class="sec">
          <span class="sec-row"><span class="sec-label">${t('fix_rotate')}</span><output id="out-rot">${Math.round(f.rotDeg)}°</output></span>
          <input id="sl-rot" type="range" min="0" max="360" step="5" value="${f.rotDeg}">
        </label>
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

        <div class="sec">
          <span class="sec-label">${t('room_presets')}</span>
          <div class="preset-row">
            ${Object.entries(ROOM_PRESETS).map(([id, preset]) => `
              <button class="room-card" data-preset="${id}">
                <span class="preset-colors" aria-hidden="true">${[preset.wall, preset.sofa, preset.chair, preset.accent].map(hex =>
                  `<i style="background:${hex}"></i>`).join('')}</span>
                ${t('preset_' + id)}
              </button>`).join('')}
          </div>
          ${s.room === 'living' ? `<div class="preset-row" role="group" aria-label="${t('seating_layout')}">
            ${['conversation', 'open', 'lounge'].map(id =>
              `<button class="chip ${s.decor.layout === id ? 'active' : ''}" data-seating="${id}">${t('seating_' + id)}</button>`).join('')}
          </div>` : ''}
          ${this.roomPast.length || this.roomFuture.length ? `<div class="room-cards">
            <button class="chip" data-room-history="undo" ${this.roomPast.length ? '' : 'disabled'}>${t('undo')}</button>
            <button class="chip" data-room-history="redo" ${this.roomFuture.length ? '' : 'disabled'}>${t('redo')}</button>
          </div>` : ''}
        </div>

        <label class="sec-row" style="cursor:pointer;padding:4px 2px">
          <span class="sec-label">${t('show_furniture')}</span>
          <input id="chk-furniture" type="checkbox" ${s.showFurniture ? 'checked' : ''}>
        </label>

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

  _renderAdminRowsHTML() {
    const db = this.act.getCatalogDB();
    const q = this.adminSearch.trim().toLowerCase();
    let list = q ? db.getAll() : db.getByCategory(this.adminCat);
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q));

    const limit = (!q && this.adminCat === 'all' && !this.adminShowAllRows) ? 120 : list.length;
    const slice = list.slice(0, limit);

    const rowsHtml = slice.map((p) => {
      const has3d = Boolean(p.modelMeta || p.preview);
      const statusTxt = p.modelMeta
        ? `✓ ${esc(p.modelMeta.fileName)} (${fmtSize(p.modelMeta.size)})`
        : p.preview
          ? `✓ ${t('publish_live')} · 360°`
          : t('admin_status_none');
      return `<div class="admin-row ${has3d ? 'has-3d' : ''}" data-adm-row="${esc(p.id)}">
        <div class="admin-row-thumb">
          ${p.thumb
            ? `<img src="${esc(p.thumb)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none'">`
            : `<span>💡</span>`
          }
        </div>
        <div class="admin-row-info">
          <strong>${esc(p.name)} ${p.draft ? `<em class="draft-label">${t('publish_draft')}</em>` : ''}</strong>
          <small>${t('cat_' + p.category)} · ${t('mnt_' + p.mount)}</small>
        </div>
        <div class="admin-row-status ${has3d ? 'ok' : ''}">${statusTxt}</div>
        <div class="admin-row-btns">
          ${!p.draft && (has3d || !db.seed.has(p.id)) ? `<a class="btn-ghost" href="${esc(productLink(p.id))}" target="_blank" rel="noopener">${t('publish_link')}</a>` : ''}
          <label class="btn-upload-3d">
            ${ICON.up}<span>${t(has3d ? 'admin_replace_3d' : 'admin_upload_3d')}</span>
            <input type="file" data-adm-upload="${esc(p.id)}" accept="${SUPPORTED_EXTENSIONS.join(',')}">
          </label>
          <button class="btn-ghost" data-adm-preview="${esc(p.id)}">${t('admin_preview_3d')}</button>
          ${has3d ? `<button class="btn-danger-sm" data-adm-del3d="${esc(p.id)}">${t('admin_del_3d')}</button>` : ''}
          <button class="btn-danger-sm" data-adm-delprod="${esc(p.id)}" title="${t('admin_del_prod')}">×</button>
        </div>
      </div>`;
    }).join('');

    const moreBtn = list.length > limit
      ? `<button class="btn-ghost" id="adm-show-more" style="justify-self:center;margin-top:6px">แสดงทั้งหมดทุกหมวด (${list.length} รุ่น)</button>`
      : '';
    return (rowsHtml || `<div style="text-align:center;padding:24px;color:var(--muted)">${t('no_products')}</div>`) + moreBtn;
  }

  _renderAdmin() {
    const shell = this.root.querySelector('#admin-shell');
    if (!shell) return;
    const db = this.act.getCatalogDB();
    if (!db.unlocked) {
      showLogin(shell, db, () => {
        this.resetLockTimer();
        this.refreshAll();
      });
      return;
    }
    shell.classList.remove('login-shell');
    const totalCount = db.getAll().length;
    const totalUp = db.countUploaded();
    const pending = db.changes().length;

    const drive = this.act.getDriveSession?.();
    const driveOn = Boolean(drive?.connected);
    const addCategory = this.adminCat === 'all' ? 'modern' : this.adminCat;
    const addMount = LUXE_CATEGORIES.find(c => c.id === addCategory)?.mount;
    shell.innerHTML = `
      <div class="admin-head">
        <div>
          <h2>${t('admin_title')}</h2>
          <p>${t('admin_sub')} (${totalCount} รุ่น · อัปโหลด 3D แล้ว ${totalUp} รุ่น)</p>
        </div>
        <div class="admin-head-actions">
          <button class="btn-primary" id="adm-publish">${ICON.up} ${t('publish_btn')} (${pending})</button>
          <button class="btn-ghost ${driveOn ? 'connected' : ''}" id="adm-drive">${ICON.cloud} ${t(driveOn ? 'drive_btn_on' : 'drive_btn')}</button>
          <button class="btn-ghost" id="adm-export">${t('admin_export')}</button>
          <label class="btn-ghost">${t('admin_import')}<input id="adm-import" type="file" accept=".json"></label>
          <button class="btn-ghost" id="adm-close">${t('admin_back')}</button>
        </div>
      </div>

      <div id="admin-status" class="${this.adminError ? 'error' : ''}" role="status">${esc(this.adminMessage)}</div>
      <div class="admin-toolbar">
        <div class="admin-cat-tabs">
          <button class="chip ${this.adminCat === 'all' ? 'active' : ''}" data-adm-cat="all">
            ${t('filter_all')} (${totalCount}${totalUp ? ` · ${totalUp} 3D` : ''})
          </button>
          ${LUXE_CATEGORIES.map((c) => {
            const cnt = db.getByCategory(c.id).length;
            const up = db.countUploaded(c.id);
            return `<button class="chip ${this.adminCat === c.id ? 'active' : ''}" data-adm-cat="${c.id}">
              ${t('cat_' + c.id)} (${cnt}${up ? ` · ${up} 3D` : ''})
            </button>`;
          }).join('')}
        </div>
        <div class="admin-search-wrap">
          <input class="search-input" id="adm-search" type="search" placeholder="${t('prod_search')}" value="${esc(this.adminSearch)}">
          <button class="btn-primary" id="adm-toggle-add">${t('admin_add_btn')}</button>
        </div>
      </div>

      <form class="admin-add-form ${this.adminAddOpen ? 'open' : ''}" id="adm-add-form">
        <div class="f-col">
          <label>${t('admin_f_name')}</label>
          <input id="add-name" type="text" required placeholder="เช่น Pendant N-2099">
        </div>
        <div class="f-col">
          <label>${t('admin_f_cat')}</label>
          <select id="add-cat">
            ${LUXE_CATEGORIES.map((c) =>
              `<option value="${c.id}" ${c.id === addCategory ? 'selected' : ''}>${t('cat_' + c.id)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="f-col">
          <label>${t('admin_f_mount')}</label>
          <select id="add-mount">
            <option value="ceiling" ${addMount === 'ceiling' ? 'selected' : ''}>${t('mnt_ceiling')}</option>
            <option value="wall" ${addMount === 'wall' ? 'selected' : ''}>${t('mnt_wall')}</option>
            <option value="floor" ${addMount === 'floor' ? 'selected' : ''}>${t('mnt_floor')}</option>
          </select>
        </div>
        <div class="f-col">
          <label>${t('admin_f_url')}</label>
          <input id="add-url" type="url" pattern="https?://.+" placeholder="https://luxedelier.com/product/...">
        </div>
        <div class="f-col">
          <label>${t('admin_f_thumb')}</label>
          <input id="add-thumb" type="file" accept="image/*">
        </div>
        <div class="f-col">
          <label>${t('admin_f_model')}</label>
          <input id="add-model" type="file" accept="${SUPPORTED_EXTENSIONS.join(',')}">
        </div>
        <div class="admin-add-actions">
          <button type="button" class="btn-ghost" id="add-cancel">${t('admin_f_cancel')}</button>
          <button type="submit" class="btn-primary">${t('admin_f_save')}</button>
        </div>
      </form>

      <div class="admin-list" id="adm-list">
        ${this._renderAdminRowsHTML()}
      </div>
    `;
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

    // Delegated Storefront panel-body events
    const body = r.querySelector('#panel-body');
    body.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'btn-open-admin-inline') {
        this.openAdmin(true, this.state.category);
      } else if (btn.dataset.cat) {
        this.state.category = btn.dataset.cat;
        this.storeSearch = '';
        this.act.onSelectCategory(btn.dataset.cat);
        this._renderPanelBody();
      } else if (btn.dataset.pfilter) {
        this.storeOnlyUploaded = btn.dataset.pfilter === '3d';
        this._renderPanelBody();
      } else if (btn.dataset.prod) {
        this.act.onSelectProduct(btn.dataset.prod);
        this._renderPanelBody();
      } else if (btn.dataset.roomCard) {
        this.selectRoom(btn.dataset.roomCard);
      } else if (btn.dataset.preset || btn.dataset.seating || btn.dataset.roomHistory) {
        this._changeRoomSettings(btn.dataset);
      } else if (btn.dataset.wallSwatch) {
        this.state.materials.plaster = btn.dataset.wallSwatch;
        this._renderPanelBody();
        this.act.onMaterialChange();
      } else if (btn.dataset.sizeStep) {
        const met = this.act.getFixtureMetrics();
        const nextCm = Math.max(5, met.spanCm + Number(btn.dataset.sizeStep));
        this.state.fixture.scale = nextCm / Math.max(met.baseSpanCm, 1);
        this.act.onFixtureTransform();
        this.syncFixtureSliders();
      } else if (btn.dataset.heightStep) {
        const nextCm = Math.round(this.state.fixture.heightOffset * 100) + Number(btn.dataset.heightStep);
        this.state.fixture.heightOffset = nextCm / 100;
        this.act.onFixtureTransform();
        this.syncFixtureSliders();
      } else if (btn.dataset.fstyle) {
        this.state.floorStyle = btn.dataset.fstyle;
        this._renderPanelBody();
        this.act.onMaterialChange();
      }
    });

    body.addEventListener('change', (e) => {
      if (e.target.id === 'chk-furniture') {
        this.state.showFurniture = e.target.checked;
        this.act.onToggleFurniture(this.state.showFurniture);
      } else if (e.target.id === 'sl-height' || e.target.id === 'sl-scale') {
        // When user drags slider all the way to the edge and releases, dynamically expand range endlessly!
        this.syncFixtureSliders();
      }
    });

    body.addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'prod-search') {
        this.storeSearch = el.value;
        const grid = body.querySelector('#prod-grid');
        if (grid) grid.innerHTML = this._renderProductCardsHTML();
      } else if (el.dataset.matInput) {
        const k = el.dataset.matInput;
        this.state.materials[k] = el.value;
        el.parentElement.style.setProperty('--c', el.value);
        this.act.onMaterialChange();
      } else if (el.id === 'sl-scale' || el.id === 'num-size-cm') {
        const raw = Number(el.value);
        if (!Number.isFinite(raw) || raw < 5) return;
        const met = this.act.getFixtureMetrics();
        this.state.fixture.scale = raw / Math.max(met.baseSpanCm, 1);
        this.act.onFixtureTransform();
        this.syncFixtureSliders(el.id);
      } else if (el.id === 'sl-height' || el.id === 'num-height-cm') {
        const raw = Number(el.value);
        if (!Number.isFinite(raw)) return;
        this.state.fixture.heightOffset = raw / 100;
        this.act.onFixtureTransform();
        this.syncFixtureSliders(el.id);
      } else if (el.id === 'sl-rot') {
        this.state.fixture.rotDeg = +el.value;
        const out = body.querySelector('#out-rot');
        if (out) out.textContent = `${Math.round(this.state.fixture.rotDeg)}°`;
        this.act.onFixtureTransform();
      }
    });

    // Delegated Admin Back-Office events
    const modal = r.querySelector('#admin-modal');
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { this.openAdmin(false); return; }
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'adm-close') { this.openAdmin(false); return; }
      if (!this.act.getCatalogDB().unlocked || this.adminBusy) return;
      if (btn.id === 'adm-toggle-add') {
        this.adminAddOpen = !this.adminAddOpen;
        this._renderAdmin();
      } else if (btn.id === 'add-cancel') {
        this.adminAddOpen = false;
        this._renderAdmin();
      } else if (btn.id === 'adm-publish') {
        openPublication(this.act.getCatalogDB(), this.act.onPublish, () => {
          this.setAdminStatus(t('publish_done'));
          this.refreshAll();
        });
      } else if (btn.id === 'adm-drive') {
        const drive = this.act.getDriveSession?.();
        if (!drive) return;
        openDriveBackup(drive, {
          onBackup: this.act.onDriveBackup,
          onRestore: this.act.onDriveRestore,
          onStateChange: () => {
            this.resetLockTimer?.();
            const driveBtn = modal.querySelector('#adm-drive');
            if (driveBtn) {
              driveBtn.classList.toggle('connected', drive.connected);
              driveBtn.innerHTML = `${ICON.cloud} ${t(drive.connected ? 'drive_btn_on' : 'drive_btn')}`;
            }
          },
        });
      } else if (btn.id === 'adm-export') {
        this.act.onAdminExport();
      } else if (btn.dataset.admCat) {
        this.adminCat = btn.dataset.admCat;
        this.adminSearch = '';
        this.adminShowAllRows = false;
        this._renderAdmin();
      } else if (btn.id === 'adm-show-more') {
        this.adminShowAllRows = true;
        const listEl = modal.querySelector('#adm-list');
        if (listEl) listEl.innerHTML = this._renderAdminRowsHTML();
      } else if (btn.dataset.admPreview) {
        const pid = btn.dataset.admPreview;
        this.openAdmin(false, null, true);
        this.act.onSelectProduct(pid);
        this._renderPanelBody();
      } else if (btn.dataset.admDel3d) {
        this.act.onAdminDeleteModel(btn.dataset.admDel3d);
      } else if (btn.dataset.admDelprod) {
        this.act.onAdminDeleteProduct(btn.dataset.admDelprod);
      }
    });

    modal.addEventListener('input', (e) => {
      if (!this.act.getCatalogDB().unlocked || this.adminBusy) return;
      if (e.target.id === 'adm-search') {
        this.adminSearch = e.target.value;
        const listEl = modal.querySelector('#adm-list');
        if (listEl) listEl.innerHTML = this._renderAdminRowsHTML();
      }
    });

    modal.addEventListener('change', (e) => {
      if (!this.act.getCatalogDB().unlocked || this.adminBusy) return;
      const el = e.target;
      if (el.dataset.admUpload && el.files?.[0]) {
        const pid = el.dataset.admUpload;
        const file = el.files[0];
        el.value = '';
        this.act.onAdminUploadModel(pid, file);
      } else if (el.id === 'adm-import' && el.files?.[0]) {
        const file = el.files[0];
        el.value = '';
        this.act.onAdminImport(file);
      } else if (el.id === 'add-cat') {
        const cat = LUXE_CATEGORIES.find((c) => c.id === el.value);
        const mSel = modal.querySelector('#add-mount');
        if (cat && mSel) mSel.value = cat.mount;
      }
    });

    modal.addEventListener('submit', (e) => {
      if (!this.act.getCatalogDB().unlocked || this.adminBusy) return;
      if (e.target.id !== 'adm-add-form') return;
      e.preventDefault();
      const name = modal.querySelector('#add-name').value.trim();
      if (!name) return;
      const category = modal.querySelector('#add-cat').value;
      const mount = modal.querySelector('#add-mount').value;
      const url = modal.querySelector('#add-url').value.trim();
      const thumbFile = modal.querySelector('#add-thumb').files?.[0] || null;
      const modelFile = modal.querySelector('#add-model').files?.[0] || null;
      this.adminAddOpen = false;
      this.adminCat = category;
      this.act.onAdminAddProduct({ name, category, mount, url, thumbFile, modelFile });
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
    r.querySelector('#btn-lock').addEventListener('click', () => this.openAdmin(false));
    r.querySelector('#btn-admin').addEventListener('click', () => this.openAdmin(!this.adminOpen));
    r.querySelector('#btn-view').addEventListener('click', () => togglePop('view'));
    r.querySelector('#btn-settings').addEventListener('click', () => togglePop('settings'));
    r.querySelector('#btn-save').addEventListener('click', () => this.act.onSavePicture());
    r.querySelector('#btn-hide').addEventListener('click', () => this.toggleHidden(true));
    r.querySelector('#btn-show-ui').addEventListener('click', () => this.toggleHidden(false));

    // Viewpoints
    r.querySelector('#btn-back-room').addEventListener('click', () => this.selectView('room'));
    r.querySelector('#btn-catalog').addEventListener('click', (e) => {
      e.currentTarget.setAttribute('aria-expanded', String(r.classList.toggle('catalog-open')));
    });
    r.querySelectorAll('[data-view]').forEach((b) =>
      b.addEventListener('click', () => this.selectView(b.dataset.view))
    );
    r.querySelector('#sl-zoom').addEventListener('input', e => this.act.onZoom(e.target.valueAsNumber));
    r.querySelector('#btn-zoom-out').addEventListener('click', () => this.act.onZoom(viewZoom(this.state) - ZOOM.step));
    r.querySelector('#btn-zoom-in').addEventListener('click', () => this.act.onZoom(viewZoom(this.state) + ZOOM.step));
    r.querySelector('#btn-zoom-reset').addEventListener('click', () => this.act.onZoom(100));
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

  clearRoomHistory() {
    this.roomPast = [];
    this.roomFuture = [];
  }

  _changeRoomSettings({ preset, seating, roomHistory }) {
    const s = this.state;
    const { materials, lamps, floorStyle, time, clouds, playing, decor, showFurniture } = s;
    const current = structuredClone({ materials, lamps, floorStyle, time, clouds, playing, decor, showFurniture });
    if (roomHistory) {
      const undo = roomHistory === 'undo';
      const source = undo ? this.roomPast : this.roomFuture;
      if (!source.length) return;
      (undo ? this.roomFuture : this.roomPast).push(current);
      Object.assign(s, source.pop());
    } else {
      this.roomPast.push(current);
      if (this.roomPast.length > 20) this.roomPast.shift();
      this.roomFuture = [];
      if (preset) setRoomPreset(s, preset);
      else {
        s.showFurniture = s.decor.seating = true;
        s.decor.layout = seating;
      }
    }
    this.act.onRoomSettings();
    this._syncPlayBtn();
    this.syncTimeSliders();
    this.syncAllLamps();
    this._renderPanelBody();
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

  syncZoom() {
    const percent = viewZoom(this.state);
    const slider = this.root.querySelector('#sl-zoom');
    slider.value = String(percent);
    slider.setAttribute('aria-valuetext', `${percent}%`);
    this.root.querySelector('#btn-zoom-reset').textContent = `${percent}%`;
    this.root.querySelector('#btn-zoom-out').disabled = percent <= ZOOM.min;
    this.root.querySelector('#btn-zoom-in').disabled = percent >= ZOOM.max;
  }

  syncFixtureSliders(skipId = null) {
    const f = this.state.fixture;
    const body = this.root.querySelector('#panel-body');
    if (!body) return;
    const met = this.act.getFixtureMetrics();
    const spanVal = Math.max(5, met.spanCm);
    const hOffVal = met.heightOffsetCm;

    const s = body.querySelector('#sl-scale'), sNum = body.querySelector('#num-size-cm');
    const h = body.querySelector('#sl-height'), hNum = body.querySelector('#num-height-cm');
    const rt = body.querySelector('#sl-rot'), meta = body.querySelector('#out-dim-meta');

    if (s && skipId !== 'sl-scale') {
      const sMax = Math.max(350, Math.ceil((spanVal + 50) / 50) * 50);
      if (Number(s.max) < sMax) s.max = String(sMax);
      s.value = String(spanVal);
    }
    if (sNum && skipId !== 'num-size-cm') sNum.value = String(spanVal);
    if (h && skipId !== 'sl-height') {
      // Auto-expand slider range endlessly whenever user approaches/passes either end!
      const curMax = Number(h.max) || 500;
      const curMin = Number(h.min) || -400;
      if (hOffVal >= curMax - 20) h.max = String(Math.ceil((hOffVal + 200) / 100) * 100);
      if (hOffVal <= curMin + 20) h.min = String(Math.floor((hOffVal - 200) / 100) * 100);
      h.value = String(hOffVal);
    }
    if (hNum && skipId !== 'num-height-cm') hNum.value = String(hOffVal);
    if (rt) { rt.value = String(Math.round(f.rotDeg)); body.querySelector('#out-rot').textContent = `${Math.round(f.rotDeg)}°`; }
    if (meta) {
      meta.innerHTML = `<span>${t('dim_height')} ${met.hCm} ${t('unit_cm')}</span><span>${t('dim_floor')} ${met.floorClearanceCm} ${t('unit_cm')}</span>`;
    }
  }

  setMode(mode) {
    this.state.mode = mode;
    this.root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    this.root.querySelector('#move-actions').classList.toggle('show', mode === 'move');
    this.showHint(t(mode === 'move' ? 'hint_move' : 'hint_look'));
    this.act.onModeChange(mode);
  }

  fixtureViewport() {
    const width = innerWidth, height = innerHeight;
    const hidden = document.body.classList.contains('ui-hidden');
    const rect = selector => this.root.querySelector(selector).getBoundingClientRect();
    return {
      width, height,
      left: hidden || width <= 780 ? 0 : rect('.left-panel').right + 12,
      top: hidden ? 0 : Math.min(height * 0.22, rect('.top-center').bottom + 12),
      bottom: hidden ? 0 : Math.min(height * 0.30, height - rect('.bottom-dock').top + 12),
    };
  }

  selectView(name, { keepCatalog = false } = {}) {
    this.state.view = name;
    this.syncZoom();
    this.root.classList.toggle('fixture-focus', name === 'chandelier');
    if (!keepCatalog) {
      this.root.classList.remove('catalog-open');
      this.root.querySelector('#btn-catalog').setAttribute('aria-expanded', 'false');
    }
    if (this.openPopover === 'view') {
      this.openPopover = null;
      this._syncPopovers();
    }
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
    this.act.onVisibilityChange();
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
