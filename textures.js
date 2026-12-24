import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// Seeded PRNG so procedural wood & plaster textures stay consistent
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ── Herringbone / Parquet Oak Wood Floor ───────────────────────────────────
export function createHerringboneTextures() {
  const S = 512;
  const [diffC, dCtx] = makeCanvas(S, S);
  const [bumpC, bCtx] = makeCanvas(S, S);
  const rand = rng(42);

  dCtx.fillStyle = '#5c402c';
  dCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, S, S);

  const cols = 8;
  const cell = S / cols; // 64px

  function drawPlank(x, y, w, h, vertical) {
    const tone = (rand() - 0.5) * 26;
    const r = Math.min(255, Math.max(0, 148 + tone));
    const g = Math.min(255, Math.max(0, 108 + tone * 0.8));
    const b = Math.min(255, Math.max(0, 74 + tone * 0.6));

    // Diffuse plank fill
    dCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    dCtx.fillRect(x + 1, y + 1, w - 2, h - 2);

    // Subtle wood grain lines
    dCtx.save();
    dCtx.beginPath();
    dCtx.rect(x + 1, y + 1, w - 2, h - 2);
    dCtx.clip();
    const lines = 14;
    for (let i = 0; i < lines; i++) {
      const a = 0.05 + rand() * 0.09;
      dCtx.strokeStyle = rand() > 0.5 ? `rgba(55,32,16,${a})` : `rgba(215,175,130,${a * 0.7})`;
      dCtx.lineWidth = 1 + rand() * 1.5;
      dCtx.beginPath();
      if (vertical) {
        const lx = x + (i / lines) * w;
        dCtx.moveTo(lx, y);
        dCtx.bezierCurveTo(lx + (rand() - 0.5) * 4, y + h * 0.33, lx + (rand() - 0.5) * 4, y + h * 0.66, lx, y + h);
      } else {
        const ly = y + (i / lines) * h;
        dCtx.moveTo(x, ly);
        dCtx.bezierCurveTo(x + w * 0.33, ly + (rand() - 0.5) * 4, x + w * 0.66, ly + (rand() - 0.5) * 4, x + w, ly);
      }
      dCtx.stroke();
    }
    dCtx.restore();

    // Bump height (bright inside plank, dark groove along edges)
    const bv = (195 + (rand() - 0.5) * 24) | 0;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  // Classic 2x1 basket-weave / herringbone grid that tiles seamlessly
  for (let gy = -2; gy < cols + 2; gy++) {
    for (let gx = -2; gx < cols + 2; gx++) {
      const phase = ((gx + gy) % 2 + 2) % 2;
      if (phase === 0) {
        // Horizontal plank spanning 2 cells wide
        if (((gx - gy) % 4 + 4) % 4 === 0) {
          drawPlank(gx * cell, gy * cell, cell * 2, cell, false);
        }
      } else {
        // Vertical plank spanning 2 cells tall
        if (((gx - gy) % 4 + 4) % 4 === 1) {
          drawPlank(gx * cell, gy * cell, cell, cell * 2, true);
        }
      }
    }
  }

  // Rotate 45 deg seamlessly? Even simpler: repeat with 45 deg rotation in texture!
  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.4, 3.8);
  map.rotation = Math.PI / 4;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.4, 3.8);
  bumpMap.rotation = Math.PI / 4;
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

// ── Subtle Plaster Wall Bump Texture ───────────────────────────────────────
export function createPlasterBump() {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const rand = rng(107);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + (rand() - 0.5) * 34;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

// ── Woven Area Rug Texture ─────────────────────────────────────────────────
export function createRugTexture() {
  const [c, ctx] = makeCanvas(512, 384);
  const rand = rng(99);
  ctx.fillStyle = '#d9d0c0';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle woven threads
  for (let y = 0; y < 384; y += 3) {
    ctx.fillStyle = `rgba(90,78,64,${0.03 + rand() * 0.05})`;
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = `rgba(255,250,242,${0.04 + rand() * 0.06})`;
    ctx.fillRect(x, 0, 1.5, 384);
  }

  // Classical double border frame
  ctx.strokeStyle = 'rgba(122, 102, 78, 0.38)';
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, 460, 332);
  ctx.strokeStyle = 'rgba(170, 146, 112, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 428, 300);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ── Soft Radial Glow Sprite for Candle Bulbs ───────────────────────────────
export function createGlowTexture() {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.22, 'rgba(255,244,225,0.65)');
  g.addColorStop(0.55, 'rgba(255,220,175,0.16)');
  g.addColorStop(1.0, 'rgba(255,200,150,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
