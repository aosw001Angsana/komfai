// Material slots, swatches, and presets for the clean Chandelier Room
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
  metal: '#e5be73',
  metalPreset: 'brass',
  metalRough: 0.18,
  metalness: 0.94,
  frame: '#f1eee7',
  sill: '#efece6',
  door: '#eee9df',
};

export const THING_GROUPS = [
  {
    id: 'chandelier',
    metal: true,
    slots: [{ key: 'metal', label: 'm_metal', presets: ['#e5be73', '#e2e5e8', '#de9270', '#292827', '#cbc3b6'] }],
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
];

export const ROOM_PRESETS = {
  ivory: {
    floor: 'marble', floorColor: '#efe8dc', wall: '#e1d4c2', ceiling: '#f0ebe1', sofa: '#e6d4b6', chair: '#61796d',
    accent: '#a65337', curtain: '#d4bd9c', metal: 'brass', time: 16.75, clouds: 0.22,
    light: '#ffd39e', brightness: 1, coveBrightness: 1, layout: 'conversation',
  },
  grove: {
    floor: 'oak', floorColor: '#c89e77', wall: '#ede6d6', ceiling: '#fffaf0', sofa: '#52695a', chair: '#e6dac0',
    accent: '#d09b60', curtain: '#bcbd9e', metal: 'copper', time: 9.5, clouds: 0.16,
    light: '#ffe9cb', brightness: 0.72, coveBrightness: 0.52, layout: 'open',
  },
  dusk: {
    floor: 'terrazzo', floorColor: '#71665b', wall: '#35444a', ceiling: '#c9b69c', sofa: '#9b5035', chair: '#ccb591',
    accent: '#465f64', curtain: '#6b7169', metal: 'brass', time: 18.55, clouds: 0.12,
    light: '#ffba72', brightness: 1.48, coveBrightness: 1.18, layout: 'lounge',
  },
};
