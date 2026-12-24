// Material slots, swatches, and presets for the Chandelier Salon
export const TILE_SWATCHES = [
  ['green', '#1f6b45'],
  ['sage', '#8a9f86'],
  ['emerald', '#127a55'],
  ['olive', '#6b6b2f'],
  ['teal', '#1f4f5c'],
  ['blue', '#1f3a8a'],
  ['terracotta', '#b5452a'],
  ['mustard', '#c1933a'],
  ['pink', '#d6938f'],
  ['cream', '#e5dccb'],
  ['white', '#f0ede6'],
  ['black', '#1c1d22'],
];

export const METALS = {
  brass:  { color: '#e5be73', metalness: 0.94, roughness: 0.18 },
  chrome: { color: '#e2e5e8', metalness: 0.98, roughness: 0.08 },
  copper: { color: '#de9270', metalness: 0.93, roughness: 0.20 },
  black:  { color: '#292827', metalness: 0.55, roughness: 0.38 },
  nickel: { color: '#cbc3b6', metalness: 0.92, roughness: 0.24 },
};

export const LAMP_PRESETS = [
  ['warm', '#ffb56b'],
  ['neutral', '#ffe1ba'],
  ['cool', '#e4eeff'],
];

export const DEFAULT_MATERIALS = {
  tile: '#f0ede6',
  grout: '#b8b0a3',
  plaster: '#e9e2d4',
  ceiling: '#f3efe6',
  floor: '#b4aa9a',
  cabinet: '#b2885c',
  cabinetPainted: false,
  counter: '#efece6',
  counterVein: 0.35,
  sofa: '#efeae0',
  cushion: '#8fa895',
  tableTop: '#efece6',
  tableBase: '#8c6642',
  metal: '#e5be73',
  metalPreset: 'brass',
  metalRough: 0.18,
  metalness: 0.94,
  rug: '#dfd6c5',
  stool: '#6e4228',
  throwA: '#f0ece4',
  throwB: '#8ea896',
  frame: '#f1eee7',
  sill: '#efece6',
  door: '#eee9df',
  pot: '#be7550',
  leaf: '#4d7337',
  tray: '#a88154',
  candle: '#f2e8d5',
  bottle: '#5e3518',
  vase: '#d89854',
  mug: '#89bab7',
  bowl: '#e3ceb5',
};

export const THING_GROUPS = [
  {
    id: 'chandelier',
    metal: true,
    slots: [{ key: 'metal', label: 'm_metal', presets: ['#e5be73', '#e2e5e8', '#de9270', '#292827', '#cbc3b6'] }],
  },
  {
    id: 'cabinet',
    cabinetMode: true,
    slots: [{ key: 'cabinet', label: 'm_wood', presets: ['#b2885c', '#c9a980', '#7a5233', '#493122', '#2f4538', '#e8e2d5'] }],
  },
  {
    id: 'counter',
    veinSlider: true,
    slots: [{ key: 'counter', label: 'm_stone', presets: ['#efece6', '#e4dfd5', '#cbc6be', '#474542', '#262524', '#d8cfc0'] }],
  },
  {
    id: 'sofa',
    slots: [
      { key: 'sofa', label: 'm_fabric', presets: ['#efeae0', '#dfd5c3', '#a6b3a4', '#b88b76', '#4a5564', '#33312f'] },
      { key: 'cushion', label: 'm_cushion', presets: ['#8fa895', '#d59a6a', '#c98880', '#5a6f82', '#e7dfd0', '#4a4642'] },
    ],
  },
  {
    id: 'table',
    slots: [
      { key: 'tableTop', label: 'm_top', presets: ['#efece6', '#e0d8cc', '#423f3c', '#b48a5f', '#72482c'] },
      { key: 'tableBase', label: 'm_base', presets: ['#8c6642', '#b89066', '#563622', '#2b2a29', '#e8e2d7'] },
    ],
  },
  {
    id: 'rug',
    slots: [{ key: 'rug', label: 'm_rug', presets: ['#dfd6c5', '#c8beae', '#a5b0a2', '#c8a68a', '#64625e', '#f0ece4'] }],
  },
  {
    id: 'stool',
    slots: [
      { key: 'stool', label: 'm_stool', presets: ['#6e4228', '#9b6f47', '#c5a076', '#3d281c', '#2a2928'] },
      { key: 'throwA', label: 'm_textile1', presets: ['#f0ece4', '#d8cfc0', '#9ab09e', '#c68d76', '#6b7d8e'] },
      { key: 'throwB', label: 'm_textile2', presets: ['#8ea896', '#d4a674', '#b87765', '#4c5e70', '#e6dfd1'] },
    ],
  },
  {
    id: 'plant',
    slots: [
      { key: 'pot', label: 'm_pot', presets: ['#be7550', '#d8cab8', '#8d877f', '#353432', '#526b5c'] },
      { key: 'leaf', label: 'm_leaf', presets: ['#4d7337', '#3a5d2e', '#65854d', '#5c785c', '#2e4a2b'] },
    ],
  },
  {
    id: 'window',
    slots: [
      { key: 'frame', label: 'm_frame', presets: ['#f1eee7', '#e3dcd0', '#2b2b2b', '#5c402c', '#45594e'] },
      { key: 'sill', label: 'm_sill', presets: ['#efece6', '#dcd5c8', '#b8b0a3', '#3b3a38'] },
    ],
  },
  {
    id: 'door',
    slots: [{ key: 'door', label: 'm_door', presets: ['#eee9df', '#d7cebe', '#8d6542', '#3f5448', '#2f3a47', '#2b2a29'] }],
  },
  {
    id: 'decor',
    slots: [
      { key: 'tray', label: 'm_tray', presets: ['#a88154', '#744c2e', '#cfb289', '#3a342e'] },
      { key: 'candle', label: 'm_candle', presets: ['#f2e8d5', '#e4cbb2', '#c8d4c5', '#d9a49c'] },
      { key: 'bottle', label: 'm_bottle', presets: ['#5e3518', '#2a4d3c', '#3c4b5c', '#d5c9b8', '#242322'] },
      { key: 'vase', label: 'm_vase', presets: ['#d89854', '#b96747', '#e5ddd0', '#5e7a6d', '#3e4c5e'] },
      { key: 'mug', label: 'm_mug', presets: ['#89bab7', '#e8e1d5', '#c87e62', '#d7b269', '#4c5f70'] },
      { key: 'bowl', label: 'm_bowl', presets: ['#e3ceb5', '#f0ece4', '#b98967', '#899f8c', '#4b4946'] },
    ],
  },
];
