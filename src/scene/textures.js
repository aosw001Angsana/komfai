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

    const baseRough = finish === 'gloss' ? 28 : finish === 'satin' ? 98 : 185;
    const groutPx = Math.max(2, Math.round((grout / 0.008) * 9.5));

    // Fill grout background
    dCtx.fillStyle = `rgb(${gr},${gg},${gb})`;
    dCtx.fillRect(0, 0, S, S);
    bCtx.fillStyle = 'rgb(28,28,28)';
    bCtx.fillRect(0, 0, S, S);
    rCtx.fillStyle = 'rgb(242,242,242)';
    rCtx.fillRect(0, 0, S, S);

    const rand = rng(731);

    const drawRectTile = (x, y, w, h) => {
      const pad = groutPx * 0.5;
      const rx = x + pad, ry = y + pad, rw = Math.max(2, w - groutPx), rh = Math.max(2, h - groutPx);

      // Per-tile handmade tonal & warmth variation
      const v = (rand() - 0.5) * 34 * handmade;
      const warm = (rand() - 0.5) * 14 * handmade;
      const r = clampByte(tr + v + warm);
      const g = clampByte(tg + v + warm * 0.35);
      const b = clampByte(tb + v - warm * 0.65);

      // Subtle ceramic glaze edge darkening (handmade kiln pool effect)
      const grad = dCtx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      const edge = Math.round(12 * handmade);
      grad.addColorStop(0, `rgb(${clampByte(r - edge)},${clampByte(g - edge)},${clampByte(b - edge)})`);
      grad.addColorStop(0.22, `rgb(${r},${g},${b})`);
      grad.addColorStop(0.78, `rgb(${clampByte(r + edge * 0.5)},${clampByte(g + edge * 0.5)},${clampByte(b + edge * 0.5)})`);
      grad.addColorStop(1, `rgb(${clampByte(r - edge * 0.8)},${clampByte(g - edge * 0.8)},${clampByte(b - edge * 0.8)})`);

      dCtx.fillStyle = grad;
      dCtx.fillRect(rx, ry, rw, rh);

      // Handmade wavy surface pillow in bump map (gives realistic uneven specular catchlights!)
      const bGrad = bCtx.createRadialGradient(
        rx + rw * (0.35 + rand() * 0.3), ry + rh * (0.35 + rand() * 0.3), 2,
        rx + rw * 0.5, ry + rh * 0.5, Math.max(rw, rh) * 0.72
      );
      const peak = clampByte(226 + (rand() - 0.5) * 26 * handmade);
      const rim = clampByte(188 - 30 * handmade);
      bGrad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
      bGrad.addColorStop(0.75, `rgb(${clampByte(peak - 16 * handmade)},${clampByte(peak - 16 * handmade)},${clampByte(peak - 16 * handmade)})`);
      bGrad.addColorStop(1, `rgb(${rim},${rim},${rim})`);
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(rx, ry, rw, rh);

      // Slight roughness variation across tiles
      const rv = clampByte(baseRough + (rand() - 0.5) * 24 * handmade);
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
      bCtx.fillStyle = 'rgb(160,160,160)';
      bCtx.fillRect(0, 0, S, S);
      rCtx.fillStyle = 'rgb(148,148,148)';
      rCtx.fillRect(0, 0, S, S);

      // Subtle mineral clouding
      for (let i = 0; i < 420; i++) {
        const x = rand() * S, y = rand() * S, r = 4 + rand() * 24;
        const d = (rand() - 0.5) * 18;
        dCtx.fillStyle = `rgba(${clampByte(br + d)},${clampByte(bg + d)},${clampByte(bb + d)},0.25)`;
        dCtx.beginPath();
        dCtx.arc(x, y, r, 0, Math.PI * 2);
        dCtx.fill();
      }

      // Subtle natural stone aggregate chips (soft architectural terrazzo, matching reference)
      const chips = [
        [clampByte(br + 30), clampByte(bg + 28), clampByte(bb + 24)],
        [clampByte(br - 24), clampByte(bg - 24), clampByte(bb - 22)],
        [clampByte(br + 16), clampByte(bg + 12), clampByte(bb + 6)],
        [clampByte(br - 42), clampByte(bg - 40), clampByte(bb - 38)],
        [clampByte(br + 44), clampByte(bg + 40), clampByte(bb + 34)],
      ];
      for (let i = 0; i < 820; i++) {
        const cx = rand() * S, cy = rand() * S;
        const sz = 1.5 + Math.pow(rand(), 2.2) * 6.5;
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
          rCtx.fillStyle = 'rgb(112,112,112)';
          rCtx.fill();
        };
        drawChip(0, 0);
        if (cx < 12) drawChip(S, 0);
        if (cx > S - 12) drawChip(-S, 0);
        if (cy < 12) drawChip(0, S);
        if (cy > S - 12) drawChip(0, -S);
      }

      // Large subtle architectural floor slab seams (2x2 slabs per tile)
      dCtx.strokeStyle = `rgba(${clampByte(br - 40)},${clampByte(bg - 40)},${clampByte(bb - 40)},0.45)`;
      dCtx.lineWidth = 2;
      bCtx.strokeStyle = 'rgb(70,70,70)';
      bCtx.lineWidth = 3;
      [0, S / 2].forEach((p) => {
        dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, S); dCtx.stroke();
        dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(S, p); dCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, S); bCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(S, p); bCtx.stroke();
      });

      [this.map, this.bumpMap, this.roughnessMap].forEach((t) => {
        t.rotation = 0;
        t.repeat.set(3.0, 3.2);
      });
    } else {
      // Oak Herringbone Parquet Floor
      dCtx.fillStyle = `rgb(${clampByte(br * 0.45)},${clampByte(bg * 0.42)},${clampByte(bb * 0.38)})`;
      dCtx.fillRect(0, 0, S, S);
      bCtx.fillStyle = 'rgb(40,40,40)';
      bCtx.fillRect(0, 0, S, S);
      rCtx.fillStyle = 'rgb(200,200,200)';
      rCtx.fillRect(0, 0, S, S);

      const cols = 8, cell = S / cols;
      const drawPlank = (x, y, w, h, vert) => {
        const tone = (rand() - 0.5) * 28;
        const r = clampByte(br + tone), g = clampByte(bg + tone * 0.85), b = clampByte(bb + tone * 0.7);
        dCtx.fillStyle = `rgb(${r},${g},${b})`;
        dCtx.fillRect(x + 1, y + 1, w - 2, h - 2);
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

      for (let gy = -2; gy < cols + 2; gy++) {
        for (let gx = -2; gx < cols + 2; gx++) {
          const phase = ((gx + gy) % 2 + 2) % 2;
          if (phase === 0 && (((gx - gy) % 4) + 4) % 4 === 0) drawPlank(gx * cell, gy * cell, cell * 2, cell, false);
          else if (phase === 1 && (((gx - gy) % 4) + 4) % 4 === 1) drawPlank(gx * cell, gy * cell, cell, cell * 2, true);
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
