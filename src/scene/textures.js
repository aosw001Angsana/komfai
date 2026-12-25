import * as THREE from 'three/webgpu';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// ── Dynamic Handmade Ceramic Tile PBR Generator ────────────────────────────
// Supports 5 shapes: metro, square, vertical, hexagon, herringbone
// Generates synchronized diffuse, bump (handmade wavy relief + recessed grout), and roughness maps.
export class TileTextureSet {
  constructor() {
    this.size = 512;
    [this.diffC, this.dCtx] = makeCanvas(this.size, this.size);
    [this.bumpC, this.bCtx] = makeCanvas(this.size, this.size);
    [this.roughC, this.rCtx] = makeCanvas(this.size, this.size);

    this.map = new THREE.CanvasTexture(this.diffC);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.bumpMap = new THREE.CanvasTexture(this.bumpC);
    this.roughnessMap = new THREE.CanvasTexture(this.roughC);

    [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }

  update({ color = '#f0ede6', groutColor = '#b8b0a3', shape = 'metro', handmade = 0.55, grout = 0.003, finish = 'gloss' }) {
    const S = this.size;
    const { dCtx, bCtx, rCtx } = this;
    const [tr, tg, tb] = hexToRgb(color);
    const [gr, gg, gb] = hexToRgb(groutColor);

    const baseRough = finish === 'gloss' ? 32 : finish === 'satin' ? 92 : 178;
    const groutPx = Math.max(2, Math.round((grout / 0.008) * 7.5));

    // Fill grout background
    dCtx.fillStyle = `rgb(${gr},${gg},${gb})`;
    dCtx.fillRect(0, 0, S, S);
    bCtx.fillStyle = 'rgb(42,42,42)';
    bCtx.fillRect(0, 0, S, S);
    rCtx.fillStyle = 'rgb(236,236,236)';
    rCtx.fillRect(0, 0, S, S);

    const rand = rng(731);

    const drawRectTile = (x, y, w, h) => {
      const pad = groutPx * 0.5;
      const rx = x + pad, ry = y + pad, rw = Math.max(2, w - groutPx), rh = Math.max(2, h - groutPx);

      // Subtle, authentic artisan ceramic kiln tonal variation (smooth porcelain, never gritty)
      const v = (rand() - 0.5) * 20 * handmade;
      const warm = (rand() - 0.5) * 9 * handmade;
      const r = clampByte(tr + v + warm);
      const g = clampByte(tg + v + warm * 0.35);
      const b = clampByte(tb + v - warm * 0.55);

      const grad = dCtx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      const edge = Math.round(7 * handmade);
      grad.addColorStop(0, `rgb(${clampByte(r - edge)},${clampByte(g - edge)},${clampByte(b - edge)})`);
      grad.addColorStop(0.24, `rgb(${r},${g},${b})`);
      grad.addColorStop(0.76, `rgb(${clampByte(r + edge * 0.45)},${clampByte(g + edge * 0.45)},${clampByte(b + edge * 0.45)})`);
      grad.addColorStop(1, `rgb(${clampByte(r - edge * 0.65)},${clampByte(g - edge * 0.65)},${clampByte(b - edge * 0.65)})`);

      dCtx.fillStyle = grad;
      dCtx.fillRect(rx, ry, rw, rh);

      // Gentle handmade pillowed ceramic face (subtle specular shimmer across tiles)
      const bGrad = bCtx.createRadialGradient(
        rx + rw * (0.38 + rand() * 0.24), ry + rh * (0.38 + rand() * 0.24), 2,
        rx + rw * 0.5, ry + rh * 0.5, Math.max(rw, rh) * 0.72
      );
      const peak = clampByte(226 + (rand() - 0.5) * 16 * handmade);
      const rim = clampByte(198 - 22 * handmade);
      bGrad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
      bGrad.addColorStop(0.78, `rgb(${clampByte(peak - 10 * handmade)},${clampByte(peak - 10 * handmade)},${clampByte(peak - 10 * handmade)})`);
      bGrad.addColorStop(1, `rgb(${rim},${rim},${rim})`);
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(rx, ry, rw, rh);

      const rv = clampByte(baseRough + (rand() - 0.5) * 16 * handmade);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(rx, ry, rw, rh);
    };

    const drawPolyTile = (pts, cx, cy, rad) => {
      const v = (rand() - 0.5) * 34 * handmade;
      const warm = (rand() - 0.5) * 14 * handmade;
      const r = clampByte(tr + v + warm);
      const g = clampByte(tg + v + warm * 0.35);
      const b = clampByte(tb + v - warm * 0.65);

      const pathOn = (ctx) => {
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.closePath();
      };

      pathOn(dCtx);
      dCtx.fillStyle = `rgb(${r},${g},${b})`;
      dCtx.fill();

      const peak = clampByte(225 + (rand() - 0.5) * 26 * handmade);
      const rim = clampByte(184 - 28 * handmade);
      const bGrad = bCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      bGrad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
      bGrad.addColorStop(1, `rgb(${rim},${rim},${rim})`);
      pathOn(bCtx);
      bCtx.fillStyle = bGrad;
      bCtx.fill();

      const rv = clampByte(baseRough + (rand() - 0.5) * 22 * handmade);
      pathOn(rCtx);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();
    };

    if (shape === 'metro') {
      const cols = 4, rows = 8;
      const cw = S / cols, ch = S / rows;
      for (let ry = 0; ry < rows; ry++) {
        const off = (ry % 2) * (cw * 0.5);
        for (let cx = -1; cx <= cols; cx++) {
          drawRectTile(cx * cw + off, ry * ch, cw, ch);
        }
      }
    } else if (shape === 'square') {
      const n = 5;
      const c = S / n;
      for (let ry = 0; ry < n; ry++) {
        for (let cx = 0; cx < n; cx++) drawRectTile(cx * c, ry * c, c, c);
      }
    } else if (shape === 'vertical') {
      const cols = 8, rows = 3;
      const cw = S / cols, ch = S / rows;
      for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) drawRectTile(cx * cw, ry * ch, cw, ch);
      }
    } else if (shape === 'hexagon') {
      const cols = 6;
      const dx = S / cols;
      const r = dx / Math.sqrt(3);
      const dy = r * 1.5;
      const rows = Math.ceil(S / dy) + 2;
      const shrink = Math.max(0.65, 1 - groutPx / (r * 2.1));
      for (let row = -1; row <= rows; row++) {
        for (let col = -1; col <= cols + 1; col++) {
          const cx = col * dx + (row & 1 ? dx * 0.5 : 0);
          const cy = row * dy;
          const pts = [];
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + Math.PI / 6;
            pts.push([cx + Math.cos(a) * r * shrink, cy + Math.sin(a) * r * shrink]);
          }
          drawPolyTile(pts, cx, cy, r);
        }
      }
    } else if (shape === 'herringbone') {
      // Exact 100%-coverage 2:1 herringbone tiling (m = (gx - gy) mod 4: 0->H, 3->V)
      const cols = 8;
      const cell = S / cols;
      for (let gy = -2; gy < cols + 2; gy++) {
        for (let gx = -2; gx < cols + 2; gx++) {
          const m = (((gx - gy) % 4) + 4) % 4;
          if (m === 0) {
            drawRectTile(gx * cell, gy * cell, cell * 2, cell);
          } else if (m === 3) {
            drawRectTile(gx * cell, gy * cell, cell, cell * 2);
          }
        }
      }
    }

    const rot = shape === 'herringbone' ? Math.PI / 4 : 0;
    [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
      t.rotation = rot;
      t.source.needsUpdate = true;
      t.needsUpdate = true;
    });
  }
}

// ── Terrazzo / Oak Herringbone Floor Texture Generator ─────────────────────
export class FloorTextureSet {
  constructor() {
    this.size = 512;
    [this.diffC, this.dCtx] = makeCanvas(this.size, this.size);
    [this.bumpC, this.bCtx] = makeCanvas(this.size, this.size);
    [this.roughC, this.rCtx] = makeCanvas(this.size, this.size);

    this.map = new THREE.CanvasTexture(this.diffC);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.bumpMap = new THREE.CanvasTexture(this.bumpC);
    this.roughnessMap = new THREE.CanvasTexture(this.roughC);

    [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(3.2, 3.4);
      t.anisotropy = 8;
    });
  }

  update(color = '#b4aa9a', style = 'terrazzo') {
    const S = this.size;
    const { dCtx, bCtx, rCtx } = this;
    const [br, bg, bb] = hexToRgb(color);
    const rand = rng(512);

    if (style === 'terrazzo') {
      dCtx.fillStyle = `rgb(${br},${bg},${bb})`;
      dCtx.fillRect(0, 0, S, S);
      bCtx.fillStyle = 'rgb(165,165,165)';
      bCtx.fillRect(0, 0, S, S);
      rCtx.fillStyle = 'rgb(112,112,112)';
      rCtx.fillRect(0, 0, S, S);

      // Subtle mineral clouding
      for (let i = 0; i < 420; i++) {
        const x = rand() * S, y = rand() * S, r = 5 + rand() * 26;
        const d = (rand() - 0.5) * 14;
        dCtx.fillStyle = `rgba(${clampByte(br + d)},${clampByte(bg + d)},${clampByte(bb + d)},0.22)`;
        dCtx.beginPath();
        dCtx.arc(x, y, r, 0, Math.PI * 2);
        dCtx.fill();
      }

      // Fine architectural honed-stone terrazzo chips
      const chips = [
        [clampByte(br + 24), clampByte(bg + 22), clampByte(bb + 19)],
        [clampByte(br - 20), clampByte(bg - 20), clampByte(bb - 18)],
        [clampByte(br + 14), clampByte(bg + 10), clampByte(bb + 6)],
        [clampByte(br - 32), clampByte(bg - 30), clampByte(bb - 28)],
        [clampByte(br + 34), clampByte(bg + 30), clampByte(bb + 26)],
      ];
      for (let i = 0; i < 1100; i++) {
        const cx = rand() * S, cy = rand() * S;
        const sz = 1.2 + Math.pow(rand(), 2.4) * 5.2;
        const col = chips[Math.floor(rand() * chips.length)];
        const sides = 4 + Math.floor(rand() * 3);
        const rot = rand() * Math.PI * 2;
        const drawChip = (ox, oy) => {
          dCtx.beginPath();
          rCtx.beginPath();
          for (let k = 0; k < sides; k++) {
            const a = rot + (k / sides) * Math.PI * 2;
            const rad = sz * (0.65 + rand() * 0.45);
            const px = cx + ox + Math.cos(a) * rad;
            const py = cy + oy + Math.sin(a) * rad;
            if (k === 0) { dCtx.moveTo(px, py); rCtx.moveTo(px, py); }
            else { dCtx.lineTo(px, py); rCtx.lineTo(px, py); }
          }
          dCtx.closePath();
          dCtx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
          dCtx.fill();
          rCtx.closePath();
          rCtx.fillStyle = 'rgb(88,88,88)';
          rCtx.fill();
        };
        drawChip(0, 0);
        if (cx < 10) drawChip(S, 0);
        if (cx > S - 10) drawChip(-S, 0);
        if (cy < 10) drawChip(0, S);
        if (cy > S - 10) drawChip(0, -S);
      }

      // Crisp architectural large-format floor slab joints
      dCtx.strokeStyle = `rgba(${clampByte(br - 32)},${clampByte(bg - 32)},${clampByte(bb - 32)},0.40)`;
      dCtx.lineWidth = 1.5;
      bCtx.strokeStyle = 'rgb(95,95,95)';
      bCtx.lineWidth = 2;
      [0, S / 2].forEach((p) => {
        dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, S); dCtx.stroke();
        dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(S, p); dCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, S); bCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(S, p); bCtx.stroke();
      });

      [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
        t.rotation = 0;
        t.repeat.set(3.2, 3.4);
      });
    } else {
      // Oak Herringbone Parquet Floor
      dCtx.fillStyle = `rgb(${clampByte(br * 0.45)},${clampByte(bg * 0.42)},${clampByte(bb * 0.38)})`;
      dCtx.fillRect(0, 0, S, S);
      bCtx.fillStyle = 'rgb(40,40,40)';
      bCtx.fillRect(0, 0, S, S);
      rCtx.fillStyle = 'rgb(200,200,200)';
      rCtx.fillRect(0, 0, S, S);

      const cols = 16, cell = S / cols;
      const drawPlank = (x, y, w, h, vert, rand) => {
        const tone = (rand() - 0.5) * 28;
        const r = clampByte(br * 0.82 + tone);
        const g = clampByte(bg * 0.65 + tone * 0.85);
        const b = clampByte(bb * 0.49 + tone * 0.7);
        dCtx.fillStyle = `rgb(${r},${g},${b})`;
        dCtx.fillRect(x + 0.32, y + 0.32, w - 0.64, h - 0.64);
        dCtx.save();
        dCtx.beginPath(); dCtx.rect(x + 1, y + 1, w - 2, h - 2); dCtx.clip();
        for (let i = 0; i < 12; i++) {
          dCtx.strokeStyle = rand() > 0.5 ? 'rgba(55,34,18,0.08)' : 'rgba(225,195,158,0.06)';
          dCtx.lineWidth = 1.2;
          dCtx.beginPath();
          if (vert) {
            const lx = x + (i / 12) * w;
            dCtx.moveTo(lx, y); dCtx.lineTo(lx + (rand() - 0.5) * 3, y + h);
          } else {
            const ly = y + (i / 12) * h;
            dCtx.moveTo(x, ly); dCtx.lineTo(x + w, ly + (rand() - 0.5) * 3);
          }
          dCtx.stroke();
        }
        dCtx.restore();
        const bv = clampByte(195 + (rand() - 0.5) * 20);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
        const rv = clampByte(112 + (rand() - 0.5) * 28);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
      };

      // A horizontal board covers diagonals 0–3, the adjoining upright
      // covers 7–4. Wrap boundary boards with the same grain and tint.
      const boardLength = cell * 4;
      for (let gy = 0; gy < cols; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const diagonal = (gx - gy + cols) % 8;
          if (diagonal !== 0 && diagonal !== 7) continue;
          const vertical = diagonal === 7;
          const w = vertical ? cell : boardLength;
          const h = vertical ? boardLength : cell;
          const x = gx * cell, y = gy * cell;
          const seed = ((gy * cols + gx) + 1) * 1739;
          drawPlank(x, y, w, h, vertical, rng(seed));
          if (x + w > S) drawPlank(x - S, y, w, h, vertical, rng(seed));
          if (y + h > S) drawPlank(x, y - S, w, h, vertical, rng(seed));
        }
      }

      [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
        t.rotation = Math.PI / 4;
        t.repeat.set(2.8, 3.0);
      });
    }

    [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
      t.source.needsUpdate = true;
      t.needsUpdate = true;
    });
  }
}

// ── Marble Veining Texture Generator ───────────────────────────────────────
export class MarbleTexture {
  constructor() {
    this.size = 256;
    [this.c, this.ctx] = makeCanvas(this.size, this.size);
    this.map = new THREE.CanvasTexture(this.c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping;
  }

  update(color = '#efece6', veining = 0.35) {
    const S = this.size, { ctx } = this;
    const [r, g, b] = hexToRgb(color);
    const rand = rng(904);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, S, S);

    if (veining > 0.01) {
      const dark = r * 0.299 + g * 0.587 + b * 0.114 < 110;
      const vr = dark ? clampByte(r + 65) : clampByte(r - 48);
      const vg = dark ? clampByte(g + 62) : clampByte(g - 46);
      const vb = dark ? clampByte(b + 58) : clampByte(b - 42);

      for (let i = 0; i < 16; i++) {
        let x = rand() * S, y = 0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.strokeStyle = `rgba(${vr},${vg},${vb},${(0.14 + rand() * 0.22) * veining})`;
        ctx.lineWidth = 0.8 + rand() * 2.4;
        for (let step = 0; step < 14; step++) {
          x += (rand() - 0.35) * 32;
          y += S / 13;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    this.map.source.needsUpdate = true;
    this.map.needsUpdate = true;
  }
}

// ── Wood Grain Texture (white/greyscale multiplied by material.color) ──────
export function createWoodGrainTexture() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const rand = rng(303);
  ctx.fillStyle = '#edeae4';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const d = 225 + Math.sin(y * 0.18) * 14 + (rand() - 0.5) * 18;
    ctx.fillStyle = `rgb(${clampByte(d)},${clampByte(d - 3)},${clampByte(d - 6)})`;
    ctx.fillRect(0, y, S, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ── Subtle Woven Fabric & Plaster Bump ─────────────────────────────────────
export function createPlasterBump() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const rand = rng(107);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (rand() - 0.5) * 28;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

export function createWovenBump() {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const rand = rng(221);
  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) {
    for (let x = 0; x < S; x += 4) {
      const v = clampByte((((x + y) / 4) % 2 === 0 ? 156 : 102) + (rand() - 0.5) * 22);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// Tint recessed edges and give broad, uniformly lit surfaces a little variation.
export function createSurfaceTexture(edgeDepth, grain) {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = rng(5188);
  const img = ctx.createImageData(size, size);
  const falloff = Array.from({ length: size }, (_, i) => {
    const distance = Math.min(i, size - i - 1) / size;
    return 1 - edgeDepth * (0.65 * Math.exp(-distance * 12) + 0.35 * Math.exp(-distance * 60));
  });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      const noise = (rand() - 0.5) * grain;
      const value = falloff[x] * falloff[y] * (247 - grain / 3 + noise);
      img.data[offset] = img.data[offset + 1] = img.data[offset + 2] = value;
      img.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// ── Photorealistic Diamond-Tufted Velvet Bump & Micro-Nap Roughness ────────
export function createTuftedVelvetBump() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const rand = rng(4491);
  ctx.fillStyle = 'rgb(195,195,195)';
  ctx.fillRect(0, 0, S, S);

  // Soft diamond Chesterfield tufting pleats + button dimples
  const step = 64;
  for (let row = -1; row <= 5; row++) {
    for (let col = -1; col <= 5; col++) {
      const cx = col * step + (row & 1 ? step * 0.5 : 0);
      const cy = row * (step * 0.68);
      // Soft pillowed diamond swell around button
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, step * 0.52);
      grad.addColorStop(0.0, 'rgb(36,36,36)');
      grad.addColorStop(0.18, 'rgb(96,96,96)');
      grad.addColorStop(0.55, 'rgb(188,188,188)');
      grad.addColorStop(1.0, 'rgb(225,225,225)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Subtle diagonal tuck creases connecting neighboring tuft buttons
      ctx.strokeStyle = 'rgba(110,110,110,0.32)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy); ctx.lineTo(cx + step * 0.5, cy + step * 0.68);
      ctx.moveTo(cx, cy); ctx.lineTo(cx - step * 0.5, cy + step * 0.68);
      ctx.stroke();
    }
  }

  // Fine velvet nap micro-grain
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    img.data[i] = clampByte(img.data[i] + n);
    img.data[i + 1] = clampByte(img.data[i + 1] + n);
    img.data[i + 2] = clampByte(img.data[i + 2] + n);
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1.8);
  return tex;
}

// ── High-Resolution Polished Calacatta Marble Floor Texture + Roughness ────
export function createCalacattaFloorTextures(baseHex = '#f1ede5') {
  const S = 1024;
  const [diffC, dCtx] = makeCanvas(S, S);
  const [roughC, rCtx] = makeCanvas(S, S);
  const rand = rng(8821);
  const [br, bg, bb] = hexToRgb(baseHex);

  dCtx.fillStyle = `rgb(${br},${bg},${bb})`;
  dCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = 'rgb(34,34,34)'; // high gloss polished marble (~0.13 roughness)
  rCtx.fillRect(0, 0, S, S);

  // Soft warm cloudy mineral pools
  for (let i = 0; i < 65; i++) {
    const x = rand() * S, y = rand() * S, rad = 45 + rand() * 140;
    const rg = dCtx.createRadialGradient(x, y, 5, x, y, rad);
    const warm = rand() > 0.4;
    rg.addColorStop(0, warm ? 'rgba(218,205,184,0.16)' : 'rgba(182,178,170,0.12)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    dCtx.fillStyle = rg;
    dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.fill();
  }

  // Natural branching Calacatta gold & soft grey marble veins
  for (let i = 0; i < 36; i++) {
    let x = rand() * S, y = 0;
    const isGold = rand() > 0.55;
    dCtx.beginPath(); dCtx.moveTo(x, y);
    rCtx.beginPath(); rCtx.moveTo(x, y);
    dCtx.strokeStyle = isGold
      ? `rgba(176,149,106,${0.10 + rand() * 0.14})`
      : `rgba(135,130,122,${0.09 + rand() * 0.15})`;
    rCtx.strokeStyle = 'rgba(78,78,78,0.45)';
    const lw = 0.8 + rand() * 3.8;
    dCtx.lineWidth = lw; rCtx.lineWidth = lw * 1.4;
    for (let k = 0; k < 18; k++) {
      x += (rand() - 0.42) * 72;
      y += S / 17;
      dCtx.lineTo(x, y);
      rCtx.lineTo(x, y);
    }
    dCtx.stroke();
    rCtx.stroke();
  }

  // Subtle architectural large-format marble slab joints (4×4 grid)
  dCtx.strokeStyle = 'rgba(155,148,136,0.22)';
  dCtx.lineWidth = 1.5;
  rCtx.strokeStyle = 'rgb(165,165,165)';
  rCtx.lineWidth = 2.5;
  for (let i = 0; i <= 4; i++) {
    const p = (i / 4) * S;
    dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, S); dCtx.stroke();
    dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(S, p); dCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(p, 0); rCtx.lineTo(p, S); rCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(0, p); rCtx.lineTo(S, p); rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughC);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 2.2);
    t.anisotropy = 8;
  });
  return { map, roughnessMap };
}
