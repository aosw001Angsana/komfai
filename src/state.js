import { DEFAULT_MATERIALS, ROOM_PRESETS, METALS } from './scene/palette.js';

const STORAGE_KEY = 'luxedelier-3d-showroom-v8';

export function defaultState() {
  return {
    lang: 'th',
    tab: 'products', // 'products' | 'room'
    room: 'living', // default to richly furnished Grand Living Salon or Staircase Foyer (both 1-click switchable!)
    category: 'modern_luxury', // LUXE_CATEGORIES id
    productId: 'modern_luxury_pendant-c-6128g',
    showFurniture: true,
    decor: { seating: true, plants: true, sideLamps: true, rug: true, layout: 'conversation' },
    mode: 'look', // 'look' | 'move'
    quality: 'auto',
    denoise: false, // Optional SSGI (off by default for locked 60 FPS)
    showStats: false,
    compass: 153,
    exposure: -0.15,
    eyeLevel: 1.70,
    fov: 65,
    roomZoom: 100,
    fixtureZoom: 100,
    view: 'room',
    time: 16.75, // warm golden afternoon showroom light (highlights golden cove LEDs + sparkling crystals!)
    clouds: 0.22,
    playing: false,
    floorStyle: 'marble', // marble | terrazzo | oak
    fixture: {
      scale: 1.0,
      heightOffset: 0.0,
      rotDeg: 0,
      offsetX: 0,
      offsetZ: 0,
    },
    materials: {
      ...DEFAULT_MATERIALS,
      plaster: '#e1d4c2',
      sofa: '#e6d4b6',
      chair: '#61796d',
      accent: '#a65337',
      curtain: '#d4bd9c',
      ceiling: '#f0ebe1',
      frame: '#f6f3ec',
      floor: '#eeeae2',
    },
    lamps: {
      main: { on: true, color: '#ffd39e', brightness: 1.0 },
      cove: { on: true, color: '#ffd08a', brightness: 1.0 },
    },
  };
}

export function setRoomPreset(state, name) {
  if (!Object.hasOwn(ROOM_PRESETS, name)) return;
  const p = ROOM_PRESETS[name];
  const metal = METALS[p.metal];
  Object.assign(state.materials, {
    plaster: p.wall, ceiling: p.ceiling, floor: p.floorColor, sofa: p.sofa,
    chair: p.chair, curtain: p.curtain, accent: p.accent, metalPreset: p.metal,
    metal: metal.color, metalRough: metal.roughness, metalness: metal.metalness,
  });
  state.floorStyle = p.floor;
  state.time = p.time;
  state.clouds = p.clouds;
  state.playing = false;
  state.showFurniture = true;
  state.decor = { seating: true, plants: true, rug: true, sideLamps: true, layout: p.layout };
  state.lamps.main = { on: true, color: p.light, brightness: p.brightness };
  state.lamps.cove = { on: true, color: p.light, brightness: p.coveBrightness };
}

export function showSideLamps(decor, mount) {
  return Boolean(decor?.sideLamps) && mount !== 'floor';
}

export const ZOOM = { min: 50, max: 250, step: 10 };

function clampZoom(value) {
  return Number.isFinite(value) ? Math.min(ZOOM.max, Math.max(ZOOM.min, Math.round(value))) : 100;
}

export function viewZoom(state, view = state.view) {
  return view === 'chandelier' ? state.fixtureZoom : state.roomZoom;
}

export function setViewZoom(state, percent) {
  const key = state.view === 'chandelier' ? 'fixtureZoom' : 'roomZoom';
  state[key] = clampZoom(percent);
  return state[key];
}

export function loadState() {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    return {
      ...base,
      ...saved,
      roomZoom: clampZoom(saved.roomZoom),
      fixtureZoom: clampZoom(saved.fixtureZoom),
      decor: { ...base.decor, ...(saved.decor || {}) },
      fixture: { ...base.fixture, ...(saved.fixture || {}) },
      materials: { ...base.materials, ...(saved.materials || {}) },
      lamps: Object.fromEntries(
        Object.keys(base.lamps).map((k) => [k, { ...base.lamps[k], ...(saved.lamps?.[k] || {}) }])
      ),
    };
  } catch {
    return base;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, playing: false }));
  } catch { /* ignore */ }
}

export function clearSavedState() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

export class LayoutHistory {
  constructor() {
    this.stack = [];
    this.idx = -1;
  }
  push(snap) {
    this.stack = this.stack.slice(0, this.idx + 1);
    this.stack.push(structuredClone(snap));
    if (this.stack.length > 40) this.stack.shift();
    this.idx = this.stack.length - 1;
  }
  canUndo() { return this.idx > 0; }
  canRedo() { return this.idx < this.stack.length - 1; }
  undo() { return this.canUndo() ? structuredClone(this.stack[--this.idx]) : null; }
  redo() { return this.canRedo() ? structuredClone(this.stack[++this.idx]) : null; }
}
