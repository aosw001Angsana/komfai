import { looks, styled, localDesign, roomSettings, snapshot } from '../design/room.js';
import { validPrompt, instructions, validateDesign } from '../design/schema.js';

const words = {
  th: {
    open: 'ออกแบบห้อง', title: 'สตูดิโอออกแบบ', back: 'ปิด', mini: 'ดูห้อง', expand: 'แก้ไข', quick: 'ปรับทันที', gpt: 'ใช้ GPT',
    prompt: 'อยากปรับห้องอย่างไร', example: 'ลองพิมพ์ “โซฟาสีครีม พื้นหินอ่อน แสงอุ่นตอนเย็น”',
    label: 'แบบห้อง', ivory: 'งาช้าง', grove: 'สวนยามเช้า', dusk: 'ยามค่ำ',
    send: 'ปรับห้อง', ask: 'ส่งให้ GPT', undo: 'ย้อนกลับ', redo: 'ทำซ้ำ',
    info: 'คำสั่งในเครื่องรองรับสี เฟอร์นิเจอร์ พื้น และแสง ไม่ใช้ AI',
    privacy: 'คำสั่งและค่าห้องจะส่งผ่าน GitHub ไปยัง OpenAI ค่าตกแต่งผลลัพธ์เป็นสาธารณะ ไม่มีการส่งไฟล์ 3D มีค่าใช้จ่าย API',
    copy: 'คัดลอกโจทย์ไปใช้ใน ChatGPT',
    copied: 'วางโจทย์ใน ChatGPT แล้วนำคำตอบ JSON กลับมาวางในช่องนี้ กด “ปรับห้อง”',
    manual: 'แบบใช้แชตเองจะคัดลอกเฉพาะโจทย์และค่าตกแต่ง ไม่ต้องใช้ API',
    copyError: 'คัดลอกไม่สำเร็จ โปรดอนุญาตการใช้คลิปบอร์ด',
    login: 'เข้าสู่หลังบ้านเพื่อใช้ GPT', cancel: 'หยุดรอ', wait: 'กำลังรอ GPT ผ่าน GitHub Actions…',
    applied: 'ปรับห้องแล้ว บันทึกเฉพาะในเครื่องนี้', generated: 'จัดห้องตามแบบของ GPT แล้ว',
    empty: 'ยังปรับตามคำนี้ไม่ได้ ลอง “พื้นไม้ โซฟาเขียว ตอนเช้า”',
    invalid: 'ตรวจข้อความหรือรูปแบบคำตอบ ห้ามใส่รหัสลับ',
    setup: 'เจ้าของเว็บต้องตั้งค่า OPENAI_API_KEY ใน GitHub Actions ก่อนใช้ GPT',
    configure: 'ตั้งค่า Secret ใน GitHub', limit: 'ถึงขีดจำกัดการใช้งาน ลองอีกครั้งภายหลัง',
    failed: 'เชื่อมต่อ GPT ไม่สำเร็จ ตรวจ GitHub Actions หรือใช้โหมดปรับทันที',
    denied: 'ตรวจสิทธิ์เขียน Contents ของโทเคน GitHub',
    timeout: 'ยังไม่ได้รับคำตอบ ลองอีกครั้งภายหลัง', again: 'ห้องเปลี่ยนไปแล้ว กรุณาส่งคำสั่งใหม่',
    layout: 'จัดที่นั่ง', conversation: 'ล้อมวง', openPlan: 'โปร่ง', lounge: 'พักผ่อน',
    examples: ['โซฟาเขียว พื้นไม้', 'เพิ่มโคมข้าง', 'ซ่อนพรม', 'แสงอุ่น 18:30'],
  },
  en: {
    open: 'Design room', title: 'Design studio', back: 'Close', mini: 'View', expand: 'Edit', quick: 'Instant', gpt: 'Use GPT',
    prompt: 'How should the room feel?', example: 'Try “Cream sofa, marble floor and warm evening light”',
    label: 'Room palettes', ivory: 'Ivory', grove: 'Grove', dusk: 'Dusk',
    send: 'Apply', ask: 'Ask GPT', undo: 'Undo', redo: 'Redo',
    info: 'On-device commands for colors, furniture, floors and lighting. No AI.',
    privacy: 'Sends text and room settings via GitHub to OpenAI. Resulting settings are public. 3D files stay local. API charges apply.',
    copy: 'Copy brief for ChatGPT',
    copied: 'Paste the brief in ChatGPT, then paste the returned JSON here and press Apply.',
    manual: 'Manual mode copies only your brief and decor settings. No API key required.',
    copyError: 'Clipboard unavailable. Allow clipboard access and try again.',
    login: 'Sign in to Admin for GPT', cancel: 'Stop waiting', wait: 'Waiting for GPT via GitHub Actions…',
    applied: 'Applied and saved in this browser', generated: 'Applied the design from GPT',
    empty: 'Try “Oak floor, green sofa, morning”.', invalid: 'Invalid request or response. Never enter credentials.',
    setup: 'The owner must configure OPENAI_API_KEY in GitHub Actions first.',
    configure: 'Set GitHub secret', limit: 'Usage limit reached. Try again later.',
    failed: 'Could not reach GPT. Check GitHub Actions or use Instant.',
    denied: 'Check the GitHub token for Contents write access.', timeout: 'Request timed out. Try again later.',
    again: 'The room has changed. Please submit again.',
    layout: 'Seating', conversation: 'Gather', openPlan: 'Open', lounge: 'Lounge',
    examples: ['Green sofa, oak', 'Add side lamps', 'Hide rug', 'Warm light 18:30'],
  },
};

const star = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M10 3Q10 12 2 13Q10 13 10 22Q11 13 19 13Q11 12 10 3ZM18 1Q18 6 14 6Q18 6 18 11Q18 6 22 6Q18 6 18 1Z"/></svg>';

export class Studio {
  constructor(ui) {
    this.ui = ui;
    this.open = ['#design', '#gpt'].includes(location.hash);
    this.ai = location.hash === '#gpt';
    this.past = [];
    this.future = [];
  }

  mount(panel) {
    const w = words[this.ui.state.lang] || words.th;
    this.words = w;
    this.panel = panel;
    panel.insertAdjacentHTML('afterbegin', `
      <button type="button" class="studio-launch" id="open-studio">${star}${w.open}<span>GPT</span></button>
      <section class="studio" aria-label="${w.title}">
        <header><strong>${star}${w.title}</strong><button id="studio-mini"></button><button id="studio-close">${w.back} ×</button></header>
        <div class="studio-looks" aria-label="${w.label}">
          ${Object.entries(looks).map(([id, look]) => `<button data-look="${id}">
            <span>${[look.wall, look.sofa, look.chair, look.accent].map(c => `<i style="background:${c}"></i>`).join('')}</span>${w[id]}</button>`).join('')}
        </div>
        <div class="studio-layout" aria-label="${w.layout}">
          ${['conversation','open','lounge'].map(id => `<button data-layout="${id}">${w[id === 'open' ? 'openPlan' : id]}</button>`).join('')}
        </div>
        <form id="studio-form">
          <div class="studio-modes"><button type="button" data-engine="local">${w.quick}</button>
            <button type="button" data-engine="gpt">${star}${w.gpt}</button></div>
          <label for="studio-prompt">${w.prompt}</label>
          <textarea id="studio-prompt" rows="3" required maxlength="500" autocomplete="off" placeholder="${w.example}"></textarea>
          <div class="studio-examples">${w.examples.map(e => `<button type="button">${e}</button>`).join('')}</div>
          <small id="studio-info"></small>
          <button type="submit" class="studio-submit"></button>
          <button type="button" id="studio-login">${w.login}</button>
          <details id="studio-manual"><summary>${w.copy}</summary>
            <small>${w.manual}</small>
            <button type="button" id="studio-copy">${w.copy}</button>
          </details>
          <button type="button" id="studio-cancel">${w.cancel}</button>
        </form>
        <div class="studio-result" role="status" aria-live="polite"></div>
        <a id="studio-secret" href="https://github.com/aosw001Angsana/komfai/settings/secrets/actions/new" target="_blank" rel="noreferrer" hidden>${w.configure}</a>
        <footer><button id="studio-undo">↶ ${w.undo}</button><button id="studio-redo">↷ ${w.redo}</button></footer>
      </section>`);
    this.input = panel.querySelector('#studio-prompt');
    panel.querySelector('#open-studio').onclick = () => this.toggle(true);
    panel.querySelector('#studio-mini').onclick = () => {
      this.compact = !this.compact;
      this.sync();
    };
    panel.querySelector('#studio-close').onclick = () => this.toggle(false);
    panel.querySelectorAll('[data-engine]').forEach(button => button.onclick = () => {
      this.ai = button.dataset.engine === 'gpt';
      this.message();
      this.sync();
    });
    panel.querySelectorAll('[data-look]').forEach(button => button.onclick = () => this.apply(styled(button.dataset.look)));
    panel.querySelectorAll('[data-layout]').forEach(button => button.onclick = () => this.apply({
      layout: button.dataset.layout, furniture: true, seating: true, room: 'living',
    }));
    panel.querySelectorAll('.studio-examples button').forEach(button => button.onclick = () => {
      this.input.value = button.textContent;
      this.input.focus();
    });
    panel.querySelector('#studio-undo').onclick = () => this.restore(this.past, this.future);
    panel.querySelector('#studio-redo').onclick = () => this.restore(this.future, this.past);
    panel.querySelector('#studio-login').onclick = () => {
      this.resume = true;
      this.ui.openAdmin(true);
    };
    panel.querySelector('#studio-copy').onclick = async () => {
      const request = this.input.value.trim();
      if (!validPrompt(request)) {
        this.input.focus();
        return this.message('invalid');
      }
      try {
        const current = roomSettings(this.ui.state);
        const format = 'Return one compact JSON object on one line under 500 characters, without code fences.';
        await navigator.clipboard.writeText([instructions, format, JSON.stringify({ request, current })].join('\n'));
        this.ai = false;
        this.sync();
        this.input.select();
        this.message('copied');
      } catch { this.message('copyError'); }
    };
    panel.querySelector('#studio-cancel').onclick = () => this.stop();
    panel.querySelector('#studio-form').onsubmit = e => {
      e.preventDefault();
      this.submit();
    };
    this.input.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (!this.panel.querySelector('.studio-submit').hidden) this.input.form.requestSubmit();
      }
    };
    this.sync();
  }

  toggle(open) {
    if (!open) {
      this.stop();
      if (['#design', '#gpt'].includes(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    }
    this.compact = false;
    this.open = open;
    this.sync();
    if (open && innerWidth > 780) this.input.focus();
  }

  stop() {
    this.pending?.abort();
    this.pending = null;
    this.message();
    this.sync();
  }

  message(key) {
    const result = this.panel.querySelector('.studio-result');
    result.textContent = key ? this.words[key] || this.words.failed : '';
    this.panel.querySelector('#studio-secret').hidden = key !== 'setup';
    if (key) result.scrollIntoView({ block: 'nearest' });
  }

  sync() {
    const p = this.panel, w = this.words;
    const busy = !!this.pending || this.applying;
    p.classList.toggle('designing', this.open);
    p.classList.toggle('compact', !!this.compact);
    p.querySelector('#studio-mini').textContent = this.compact ? w.expand : w.mini;
    const login = this.ai && !this.ui.act.getCatalogDB().unlocked;
    p.querySelector('#studio-login').hidden = !login;
    p.querySelector('#studio-manual').hidden = !this.ai || !!this.pending;
    p.querySelector('#studio-cancel').hidden = !this.pending;
    p.querySelector('.studio-submit').hidden = login || !!this.pending;
    p.querySelector('.studio-submit').textContent = this.ai ? w.ask : w.send;
    p.querySelector('#studio-info').textContent = this.ai ? w.privacy : w.info;
    p.querySelectorAll('.studio button:not(#studio-close, #studio-cancel)').forEach(b => b.disabled = !!busy);
    this.input.readOnly = !!busy;
    p.querySelectorAll('[data-engine]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.engine === 'gpt') === this.ai));
    p.querySelector('.studio-layout').hidden = this.ui.state.room !== 'living';
    p.querySelectorAll('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === this.ui.state.decor.layout));
    p.querySelector('#studio-undo').disabled = busy || !this.past.length;
    p.querySelector('#studio-redo').disabled = busy || !this.future.length;
  }

  async submit() {
    const text = this.input.value.trim();
    if (this.pending || this.applying) return;
    if (!validPrompt(text)) return this.message('invalid');
    const db = this.ui.act.getCatalogDB();
    const current = roomSettings(this.ui.state);
    const controller = new AbortController();
    if (this.ai) {
      if (!db.unlocked) return;
      this.pending = controller;
      this.sync();
      this.message('wait');
    }
    try {
      let plan;
      if (this.ai) plan = await db.design(text, current, controller.signal);
      else if (text.startsWith('{')) plan = validateDesign(JSON.parse(text));
      else plan = localDesign(text);
      if (controller.signal.aborted) return;
      const latest = roomSettings(this.ui.state);
      if (Object.keys(plan).some(k => latest[k] !== current[k] && !(k === 'time' && this.ui.state.playing))
        || latest.room !== current.room) return this.message('again');
      await this.apply(plan, this.ai);
    } catch (error) {
      if (!controller.signal.aborted) this.message(error instanceof SyntaxError ? 'invalid' : error.message);
    } finally {
      if (this.pending === controller) this.pending = null;
      this.sync();
    }
  }

  async apply(plan, gpt = false) {
    if (!Object.keys(plan).length) return this.message('empty');
    const previous = snapshot(this.ui.state);
    const success = await this.update({ plan });
    if (!success) return;
    this.past.push(previous);
    if (this.past.length > 20) this.past.shift();
    this.future = [];
    if (innerWidth <= 780) this.compact = true;
    this.sync();
    this.message(gpt ? 'generated' : 'applied');
  }

  async restore(from, to) {
    if (!from.length || this.applying) return;
    const current = snapshot(this.ui.state);
    if (await this.update({ saved: from.at(-1) })) {
      from.pop();
      to.push(current);
      this.message();
      this.sync();
    }
  }

  async update(change) {
    this.applying = true;
    this.sync();
    try {
      await this.ui.act.onDesign(change);
      return true;
    } catch {
      this.message('failed');
      return false;
    } finally {
      this.applying = false;
      this.sync();
    }
  }
}
