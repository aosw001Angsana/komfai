import { DEFAULT_MATERIALS } from './scene/palette.js';

const STORAGE_KEY = 'komfai-chandelier-room-v2';

export function defaultState() {
  return {
    lang: 'th',
    tab: 'walls',
    mode: 'look', // 'look' | 'move'
    quality: 'auto', // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
    denoise: true, // Intel OIDN WebGPU AI Denoiser
    showStats: true,
    compass: 115, // 90..270 degrees (window orientation)
    exposure: 0.05, // -2..+2 EV
    eyeLevel: 1.52, // 1.00..1.95 m
    fov: 68, // 28..82 deg
    view: 'room',
    time: 6.55, // 06:33 morning default matching cozy reference look
    clouds: 0.25,
    playing: false,
    tile: {
      shape: 'metro', // metro | square | vertical | hexagon | herringbone
      finish: 'gloss', // gloss | satin | matt
      handmade: 0.55,
      grout: 0.003,
    },
    floorStyle: 'terrazzo', // terrazzo | oak
    materials: { ...DEFAULT_MATERIALS },
    lamps: {
      chandelier: { on: true, color: '#ffb86c', brightness: 1.0 },
      sconceL:    { on: true, color: '#ffb86c', brightness: 1.0 },
      sconceR:    { on: true, color: '#ffb86c', brightness: 1.0 },
      candle:     { on: true, color: '#ffaa4c', brightness: 1.0 },
      float:      { on: false, color: '#ffe1ba', brightness: 1.0 },
    },
    layout: {}, // movableKey -> { x, y, z, rot }
  };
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
      tile: { ...base.tile, ...(saved.tile || {}) },
      materials: { ...base.materials, ...(saved.materials || {}) },
      lamps: Object.fromEntries(
        Object.keys(base.lamps).map((k) => [k, { ...base.lamps[k], ...(saved.lamps?.[k] || {}) }])
      ),
      layout: saved.layout || {},
    };
  } catch {
    return base;
  }
}

export function saveState(state) {
  try {
    const toSave = { ...state, playing: false };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // ignore quota/private-mode errors
  }
}

export function clearSavedState() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

// Undo/Redo history for movable furniture layout
export class LayoutHistory {
  constructor() {
    this.stack = [];
    this.idx = -1;
  }
  push(snapshot) {
    this.stack = this.stack.slice(0, this.idx + 1);
    this.stack.push(structuredClone(snapshot));
    if (this.stack.length > 40) this.stack.shift();
    this.idx = this.stack.length - 1;
  }
  canUndo() { return this.idx > 0; }
  canRedo() { return this.idx < this.stack.length - 1; }
  undo() { return this.canUndo() ? structuredClone(this.stack[--this.idx]) : null; }
  redo() { return this.canRedo() ? structuredClone(this.stack[++this.idx]) : null; }
}
