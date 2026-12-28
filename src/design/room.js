import { METALS } from '../scene/palette.js';
import { validateDesign } from './schema.js';

export const looks = {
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

export function styled(id) {
  return { ...looks[id], furniture: true, seating: true, plants: true, rug: true, sideLamps: true, chandelier: true, cove: true };
}

export function roomSettings(s) {
  const m = s.materials, main = s.lamps.main, cove = s.lamps.cove;
  return validateDesign({
    room: s.room, floor: s.floorStyle, floorColor: m.floor, wall: m.plaster, ceiling: m.ceiling,
    sofa: m.sofa, chair: m.chair, accent: m.accent, curtain: m.curtain,
    ...(Object.hasOwn(METALS, m.metalPreset) ? { metal: m.metalPreset } : {}),
    time: Math.min(s.time, 23.99), clouds: s.clouds, furniture: s.showFurniture,
    seating: s.decor.seating, rug: s.decor.rug, plants: s.decor.plants,
    sideLamps: s.decor.sideLamps, layout: s.decor.layout,
    light: main.color, chandelier: main.on, brightness: main.brightness, cove: cove.on, coveBrightness: cove.brightness,
  });
}

// Leave uploaded products, camera, account and catalogue data outside the design history.
export function snapshot(s) {
  return structuredClone({
    room: s.room, floorStyle: s.floorStyle, materials: s.materials, time: s.time, clouds: s.clouds,
    showFurniture: s.showFurniture, lamps: s.lamps, decor: s.decor, playing: s.playing,
  });
}

export function applyDesign(s, patch) {
  const p = validateDesign(patch);
  if (!Object.keys(p).length) throw new Error('empty');
  if (p.room) s.room = p.room;
  if (p.floor) s.floorStyle = p.floor;
  for (const [key, slot] of Object.entries({
    wall: 'plaster', floorColor: 'floor', ceiling: 'ceiling', sofa: 'sofa',
    chair: 'chair', accent: 'accent', curtain: 'curtain',
  })) if (p[key]) s.materials[slot] = p[key];
  if (p.metal) {
    const m = METALS[p.metal];
    Object.assign(s.materials, { metal: m.color, metalPreset: p.metal, metalRough: m.roughness, metalness: m.metalness });
  }
  if (p.time != null) { s.time = p.time; s.playing = false; }
  if (p.clouds != null) s.clouds = p.clouds;
  for (const key of ['plants', 'rug', 'seating', 'sideLamps', 'layout']) {
    if (p[key] != null) s.decor[key] = p[key];
  }
  if (p.furniture != null) s.showFurniture = p.furniture;
  for (const [key, on, level] of [['main', 'chandelier', 'brightness'], ['cove', 'cove', 'coveBrightness']]) {
    const lamp = s.lamps[key];
    if (p.light) lamp.color = p.light;
    if (p[on] != null) lamp.on = p[on];
    if (p[level] != null) lamp.brightness = p[level];
  }
}

const shades = [
  [/ครีม|ไอวอรี่|cream|ivory/, '#efdfc6'], [/ขาว|white/, '#faf8ef'], [/เบจ|beige/, '#ceba9e'],
  [/เขียว|โอลีฟ|มะกอก|green|sage|olive/, '#4f6957'], [/น้ำเงิน|กรมท่า|navy/, '#293e5b'],
  [/ฟ้า|blue/, '#779daf'], [/น้ำตาล|brown/, '#815139'], [/ส้ม|อิฐ|terracotta|orange/, '#b86340'],
  [/ชมพู|pink/, '#e4afad'], [/แดง|red/, '#983d35'], [/ดำ|black/, '#242627'], [/เทา|gr[ae]y/, '#93918d'],
  [/ทอง|gold/, '#dbb472'], [/เหลือง|yellow/, '#eec46c'],
];

const parts = {
  sofa: 'โซฟา|sofa|couch', chair: 'เก้าอี้|armchairs?|chairs?', wall: 'ผนัง|กำแพง|walls?',
  curtain: 'ม่าน|curtains?', ceiling: 'เพดาน|ฝ้า|ceiling', accent: 'หมอน|cushions?|pillows?',
  floorColor: 'พื้น|floor',
};

// Deliberately limited offline commands. Never pretend this parser is a model.
export function localDesign(text) {
  const q = text.toLowerCase().trim();
  const plan = /modern luxury|โมเดิร์น|หรูหรา|ไอวอรี่|modern luxe/.test(q) ? styled('ivory')
    : /ธรรมชาติ|รีสอร์ท|japandi|natural|resort/.test(q) ? styled('grove')
    : /ยามค่ำ|midnight|ดินเนอร์|candlelit/.test(q) ? styled('dusk') : {};
  if (/ห้องรับแขก|ห้องนั่งเล่น|living room/.test(q)) plan.room = 'living';
  else if (/บันได|stair|foyer/.test(q)) plan.room = 'staircase';
  if (/หินอ่อน|marble/.test(q)) Object.assign(plan, { floor: 'marble', floorColor: '#efe9de' });
  else if (/พื้นไม้|โอ๊ค|oak|wood(en)? floor/.test(q)) Object.assign(plan, { floor: 'oak', floorColor: '#c89e77' });
  else if (/หินขัด|เทอร์ราซโซ|terrazzo/.test(q)) Object.assign(plan, { floor: 'terrazzo', floorColor: '#c2b7a7' });
  const targets = new RegExp(Object.values(parts).join('|'), 'g');
  const hits = [...q.matchAll(targets)];
  for (const [i, match] of hits.entries()) {
    const key = Object.keys(parts).find(k => new RegExp('^(?:' + parts[k] + ')$').test(match[0]));
    const after = q.slice(match.index + match[0].length, hits[i + 1]?.index).split(/[,，\n]|และ|\band\b|แสง|ไฟ/)[0].slice(0, 20);
    const before = q.slice(0, match.index).match(/(?:#[0-9a-f]{6}|[a-z]+)\s+$/)?.[0] || '';
    const named = shades.some(([exp]) => exp.test(before)) || before.startsWith('#');
    const phrase = /[a-z]/.test(match[0]) && named ? before : after;
    const color = phrase.match(/#[0-9a-f]{6}/)?.[0] || shades.find(([exp]) => exp.test(phrase))?.[1];
    if (color) plan[key] = color;
  }
  for (const [key, subject] of Object.entries({
    furniture: 'เฟอร์นิเจอร์|ของตกแต่ง|furniture', rug: 'พรม|rug|carpet', plants: 'ต้นไม้|ต้นปาล์ม|plants?',
    seating: 'โซฟา|ชุดที่นั่ง|sofa|seating', sideLamps: 'โคมไฟตั้งโต๊ะ|โคมตั้งโต๊ะ|โคมข้าง|table lamps?|side lamps?',
    cove: 'ไฟซ่อน|ไฟหลืบ|cove', chandelier: 'ไฟหลัก|โคมหลัก|แชนเดอเลียร์|chandelier',
  })) {
    if (new RegExp('(?:ซ่อน|(?<!เ)ปิด|เอาออก|ไม่เอา|ไม่มี|ลบ|hide|remove|no|turn off)\\s*(?:' + subject + ')').test(q)) plan[key] = false;
    else if (new RegExp('(?:' + subject + ')\\s*ออก').test(q)) plan[key] = false;
    else if (new RegExp('(?:เพิ่ม|เปิด|ใส่|แสดง|วาง|show|add|turn on)\\s*(?:' + subject + ')').test(q)) plan[key] = true;
  }
  if (/โล่ง|โปร่ง|open layout/.test(q)) plan.layout = 'open';
  if (/จัดชิด|ล้อมวง|conversation/.test(q)) plan.layout = 'conversation';
  if (/เลานจ์|พักผ่อน|lounge/.test(q)) plan.layout = 'lounge';
  if (plan.sofa || plan.chair || plan.layout || plan.seating || plan.sideLamps) {
    plan.room ??= 'living';
    plan.seating ??= true;
  }
  if (plan.seating || plan.rug || plan.sideLamps || plan.plants) plan.furniture ??= true;
  if (/ทองเหลือง|brass/.test(q)) plan.metal = 'brass';
  else if (/โครม|chrome/.test(q)) plan.metal = 'chrome';
  else if (/ทองแดง|copper/.test(q)) plan.metal = 'copper';
  if (/แสงอุ่น|ไฟอุ่น|อบอุ่น|วอร์ม|warm/.test(q)) plan.light = '#ffb76d';
  else if (/แสงขาว|ไฟขาว|cool light/.test(q)) plan.light = '#e6f0ff';
  if (/ปิดไฟทั้งหมด|ปิดไฟ$|all lights off/.test(q)) plan.chandelier = plan.cove = false;
  if (/เปิดไฟทั้งหมด|เปิดไฟ$|all lights on/.test(q)) plan.chandelier = plan.cove = true;
  if (/สว่าง|bright/.test(q)) Object.assign(plan, { brightness: 1.7, chandelier: true, cove: true, coveBrightness: 1.4 });
  if (/หรี่ไฟ|dim/.test(q)) Object.assign(plan, { brightness: 0.52, coveBrightness: 0.44 });
  const clock = q.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (clock) plan.time = Number(clock[1]) + Number(clock[2]) / 60;
  else if (/เช้า|morning/.test(q)) plan.time = 8.5;
  else if (/เที่ยง|noon/.test(q)) plan.time = 12;
  else if (/กลางคืน|ตอนค่ำ|night/.test(q)) plan.time = 21;
  else if (/เย็น|อาทิตย์ตก|sunset|evening/.test(q)) plan.time = 17.75;
  return validateDesign(plan);
}
