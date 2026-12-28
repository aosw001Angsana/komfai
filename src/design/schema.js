// This is the entire vocabulary shared by the model, renderer and local tools.
// No user-supplied paths, shader code, URLs, model data or account fields.
export const choices = {
  room: ['living', 'staircase'],
  floor: ['marble', 'oak', 'terrazzo'],
  metal: ['brass', 'chrome', 'copper', 'black', 'nickel'],
  layout: ['conversation', 'open', 'lounge'],
};
export const colors = ['wall', 'sofa', 'chair', 'accent', 'curtain', 'floorColor', 'ceiling', 'light'];
export const switches = ['furniture', 'plants', 'rug', 'sideLamps', 'seating', 'chandelier', 'cove'];
export const ranges = { time: [0, 23.99], clouds: [0, 1], brightness: [0.1, 2.5], coveBrightness: [0.1, 2.5] };

export function validateDesign(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid');
  const plan = {};
  for (const [key, item] of Object.entries(value)) {
    if (Object.hasOwn(choices, key) && choices[key].includes(item)) plan[key] = item;
    else if (colors.includes(key) && typeof item === 'string' && /^#[a-fA-F0-9]{6}$/.test(item)) plan[key] = item.toLowerCase();
    else if (switches.includes(key) && typeof item === 'boolean') plan[key] = item;
    else if (Object.hasOwn(ranges, key) && Number.isFinite(item) && item >= ranges[key][0] && item <= ranges[key][1]) {
      plan[key] = Math.round(item * 100) / 100;
    } else throw new Error('invalid');
  }
  return plan;
}

export function validPrompt(input) {
  return typeof input === 'string' && input.trim().length > 0 && input.length <= 500 &&
    !/(github_pat_|gh[pousr]_|sk-(?:proj-)?[a-z0-9_-]{14,}|-----BEGIN|data:.*base64)/i.test(input);
}

export const instructions = [
  'You are an interior designer for a Thai lighting showroom. Interpret Thai or English. Return only a JSON object of changed fields. No markup, prose, code or unlisted keys. For an unsupported or unrelated request return {}.',
  'The input is a request and current room settings. Preserve unspecified settings. For a mood or style choose a coherent palette, time, layout and lighting. Avoid hiding the featured chandelier unless requested. Never include input text in your output.',
  'Enums: ' + JSON.stringify(choices),
  'Colors as #rrggbb: ' + colors.join(', ') + '. light is the lamp color, accent is the accent textiles.',
  'Booleans: ' + switches.join(', ') + '. furniture is the master switch. cove is the indirect lighting.',
  'Numbers with inclusive limits: ' + JSON.stringify(ranges) + '. time is decimal local hour. Normal brightness is 1.',
  'Sofa, chair, seating, sideLamps and layout apply to living only. Select living and enable furniture for requests to add those. Plants and rug exist in both rooms. Use open for space, lounge for relaxed seating, conversation for a closer layout.',
].join('\n');

// Compact positional format keeps all possible settings within a job title.
const fields = [...Object.keys(choices), ...colors, ...switches, ...Object.keys(ranges)];
export function packDesign(value) {
  const plan = validateDesign(value);
  return 'v1.' + fields.map(key => {
    const item = plan[key];
    if (typeof item === 'boolean') return item ? 'y' : 'n';
    if (typeof item === 'number') return Math.round(item * 100);
    return item?.replace('#', '') ?? '';
  }).join('.');
}

export function unpackDesign(value) {
  const [version, ...items] = value.split('.');
  if (version !== 'v1' || items.length !== fields.length) throw new Error('invalid');
  const patch = {};
  items.forEach((item, i) => {
    if (!item) return;
    const key = fields[i];
    if (switches.includes(key) && ['y', 'n'].includes(item)) patch[key] = item === 'y';
    else if (colors.includes(key)) patch[key] = '#' + item;
    else if (Object.hasOwn(ranges, key) && /^\d{1,4}$/.test(item)) patch[key] = Number(item) / 100;
    else patch[key] = item;
  });
  return validateDesign(patch);
}
