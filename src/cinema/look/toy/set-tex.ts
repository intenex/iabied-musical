import * as THREE from 'three';

/**
 * THE KITCHEN'S PRINTED THINGS: canvas textures for the toy set (floor, table,
 * tiles, the offer letter, Ada's homework, screens, art, labels). Everything is
 * drawn by code from a seeded random, so it's the same on every render.
 * All words on screen live here (search this file to change any of them).
 */

export const COPY = {
  letter: {
    company: 'GALVANIC',
    title: ['Offer of', 'Employment'],
    role: 'Senior Infrastructure Engineer',
    deadline: 'Please reply by 9:00 a.m.',
    perks: ['Stock options', 'Relocation support', 'Company fleece vest'],
    sign: 'Talent Team',
  },
  homework: {
    title: 'PRIME NUMBERS',
    name: 'Ada',
    // a prime can't be laid out in neat rows: the sheet shows it in dots
    rows: [
      { n: 6, r: 2, c: 3, note: 'rows!' },
      { n: 7, r: 1, c: 7, note: 'PRIME' },
      { n: 12, r: 3, c: 4, note: 'rows!' },
    ],
    list: '2  3  5  7  11  13  17  19  23',
  },
  phone: { app: 'Galvanic', title: 'Welcome aboard?', body: 'Your offer expires at 9:00 a.m.' },
  door: '7B',
  neighbour: '7C',
  mat: 'HELLO',
  adaDoor: 'ADA',
  carton: ['VANILLA', 'ice cream'],
  exit: 'EXIT',
};

// ---------------------------------------------------------------- helpers
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
export function tex(c: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** deterministic random */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const SANS = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';
const HAND = '"Chalkboard SE", "Marker Felt", "Comic Sans MS", "Bradley Hand", cursive';

// ---------------------------------------------------------------- floor and wood
/**
 * herringbone oak: planks L = 4W laid at 45°. In plank space the pattern is periodic by
 * (W, W) and (-L, L), i.e. by √2W across and √2L down after the 45° turn, so a square tile of
 * 16 × √2W holds a whole number of repeats and tiles seamlessly (one tile = HERRING_TILE metres).
 */
export const HERRING_TILE = 1.8;
export function herringbone(seed = 7) {
  const S = 1024;
  const { c, g } = canvas(S, S);
  const unit = S / 16; // √2·W in px
  const W = unit / Math.SQRT2;
  const L = 4 * W;
  const tones = ['#c49c70', '#b88d63', '#cba57b', '#b0865c', '#c19569', '#d1ad84', '#bd9166', '#c7a074'];
  const hash = (a: number, b: number, k: number) => {
    const x = Math.sin(a * 127.1 + b * 311.7 + k * 74.7 + seed * 19.3) * 43758.5453;
    return x - Math.floor(x);
  };
  g.fillStyle = '#6a4428';
  g.fillRect(0, 0, S, S);
  g.save();
  g.translate(0, 0);
  g.rotate(Math.PI / 4);
  const plank = (x0: number, y0: number, w: number, h: number, i: number, j: number, k: number) => {
    const im = ((i % 16) + 16) % 16, jm = ((j % 4) + 4) % 4;
    const r = hash(im, jm, k);
    g.fillStyle = tones[Math.floor(r * tones.length)];
    g.beginPath();
    g.roundRect(x0 + 0.9, y0 + 0.9, w - 1.8, h - 1.8, 1.6);
    g.fill();
    // grain along the plank's length, and a soft sheen band
    const along = w > h;
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    g.globalAlpha = 0.1;
    g.strokeStyle = '#5a3a22';
    g.lineWidth = 0.9;
    for (let q = 0; q < 5; q++) {
      const off = (q + 0.3 + hash(im, jm, k + q + 3) * 0.5) / 5;
      g.beginPath();
      if (along) {
        const yy = y0 + off * h;
        g.moveTo(x0, yy);
        g.bezierCurveTo(x0 + w * 0.3, yy + (hash(im, q, k) - 0.5) * 3, x0 + w * 0.7, yy + (hash(jm, q, k) - 0.5) * 3, x0 + w, yy);
      } else {
        const xx = x0 + off * w;
        g.moveTo(xx, y0);
        g.bezierCurveTo(xx + (hash(im, q, k) - 0.5) * 3, y0 + h * 0.3, xx + (hash(jm, q, k) - 0.5) * 3, y0 + h * 0.7, xx, y0 + h);
      }
      g.stroke();
    }
    g.globalAlpha = 0.06 + 0.06 * hash(im, jm, k + 9);
    g.fillStyle = r > 0.5 ? '#fff2dc' : '#4a2a14';
    g.fillRect(x0, y0, w, h);
    g.restore();
    g.globalAlpha = 1;
  };
  // cover the rotated canvas generously
  const R = 40;
  for (let i = -R; i <= R; i++)
    for (let j = -R / 2; j <= R / 2; j++) {
      const hx = i * W - j * L, hy = i * W + j * L;
      // reject planks far from the canvas (in rotated space the canvas spans x∈[0,√2 S], y∈[-S/√2, S/√2])
      if (hx < -L * 2 || hx > S * 1.5 + L || hy < -S * 0.8 - L || hy > S * 0.8 + L) continue;
      plank(hx, hy, L, W, i, j, 0);
      plank(hx + L, hy - L + W, W, L, i, j, 1);
    }
  g.restore();
  return tex(c, true, true);
}

/** plain oak boards (table top, shelves): the grain runs along u */
export function oak(seed = 19, base = '#c9a27a', dark = '#7a5434', boards = 4, w = 1024, h = 512) {
  const { c, g } = canvas(w, h);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const bh = h / boards;
  for (let i = 0; i < boards; i++) {
    g.globalAlpha = 0.06 + r() * 0.08;
    g.fillStyle = r() > 0.5 ? dark : '#fff4e0';
    g.fillRect(0, i * bh, w, bh);
    g.globalAlpha = 0.08;
    g.strokeStyle = dark;
    g.lineWidth = 1.3;
    for (let k = 0; k < 10; k++) {
      const y0 = i * bh + r() * bh;
      g.beginPath();
      g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 24) g.lineTo(x, y0 + Math.sin(x * 0.008 + k + i) * 3 + Math.sin(x * 0.031 + r()) * 1.2);
      g.stroke();
    }
    g.globalAlpha = 0.28;
    g.fillStyle = dark;
    g.fillRect(0, i * bh, w, 1.5);
  }
  g.globalAlpha = 1;
  return tex(c);
}

// ---------------------------------------------------------------- lattice noise for the per-pixel textures
/** a tiling value-noise lattice (256²): `n(x, y)` in 0..1, smooth, period 256 in both axes */
export function lattice(seed: number) {
  const N = 256;
  const tab = new Float32Array(N * N);
  const r = rng(seed * 7919 + 13);
  for (let i = 0; i < tab.length; i++) tab[i] = r();
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
    return (tab[y0 + x0] * (1 - u) + tab[y0 + x1] * u) * (1 - v) + (tab[y1 + x0] * (1 - u) + tab[y1 + x1] * u) * v;
  };
}

/**
 * WOOD BOARDS, per pixel: boards laid side by side with the grain along u. Each board has its own tone, growth rings
 * (dark latewood lines that wander, some boards with an arched "cathedral" figure), fine pore streaks and a dark joint
 * to its neighbour. Returns the colour map and a data map for the surface (R the height: the latewood and the joints
 * sit a hair low; G a roughness factor: the latewood a touch rougher), so the lamp's sheen breaks along the grain.
 *   lengthM × widthM: the piece of wood one tile shows (m) · boards: how many across the width
 *   base: the wood's colour (sRGB 0..255) · figure: the rings' darkness (0..1) · tone: board-to-board variation
 */
export function woodBoards(o: { seed: number; w?: number; h?: number; lengthM: number; widthM: number; boards: number; base: [number, number, number]; figure?: number; tone?: number; joint?: number; rings?: number }) {
  const W = o.w ?? 2048, H = o.h ?? 1024;
  const { c, g } = canvas(W, H);
  const d = canvas(W, H);
  const img = g.createImageData(W, H), dat = d.g.createImageData(W, H);
  const P = img.data, D = dat.data;
  const r = rng(o.seed);
  const n = lattice(o.seed);
  const figure = o.figure ?? 0.2, tone = o.tone ?? 0.07, joint = o.joint ?? 0.38;
  const B = o.boards;
  const bw = o.widthM / B; // a board's width (m)
  const boards = Array.from({ length: B }, (_, b) => {
    const arch = r() < 0.4;
    return {
      tone: (r() - 0.5) * 2 * tone,
      warm: (r() - 0.5) * 0.05,
      // rings per board width, the figure's centre line (in board widths; outside 0..1 = straight grain), the arches' pitch
      fr: (o.rings ?? 9) * (0.7 + 0.7 * r()),
      ya: arch ? 0.25 + 0.5 * r() : (r() < 0.5 ? -1 : 2) * (0.8 + r()),
      A: arch ? 5 + 5 * r() : 0,
      sg: 0.16 + 0.12 * r(),
      off: r() * 64,
      b,
    };
  });
  for (let py = 0; py < H; py++) {
    const yb = (py / H) * B;
    const bi = Math.min(B - 1, Math.floor(yb));
    const bd = boards[bi];
    const Y = yb - bi; // 0..1 across the board
    const edge = Math.min(Y, 1 - Y) * (H / B); // px to the joint
    for (let px = 0; px < W; px++) {
      const X = (px / W) * o.lengthM; // m along the grain
      // the growth rings: distance from the figure's centre line, pushed along the board inside the arch's band
      const dy = Y - bd.ya;
      const gband = bd.A ? Math.exp(-(dy * dy) / (bd.sg * bd.sg)) : 0;
      const wander = 1.6 * (n(X * 2.2 + bd.off, bi * 9.7) - 0.5) + 0.35 * (n(X * 9 + bd.off, Y * 2.5 + bi * 3.1) - 0.5);
      let p = bd.fr * Math.sqrt(dy * dy + 0.004) + bd.A * gband * X + wander;
      p += 0.5 * n(p * 0.9 + bd.off, bi * 5.3);
      const ring = p - Math.floor(p);
      const ringK = 0.45 + 0.55 * n(Math.floor(p) * 3.7 + bd.off, bi * 1.9);
      const late = ring * ring * ring * ringK * (1 - Math.max(0, (ring - 0.93) / 0.07));
      // pores: short fine streaks along the grain
      const pore = n(X * 140 + bd.off, py * 0.55);
      const streak = Math.max(0, pore - 0.62) * 2.2;
      // a slow blotch along the board (light and dark stretches)
      const blotch = n(X * 1.1 + bd.off * 3, bi * 2.3 + Y * 0.7) - 0.5;
      let k = 1 + bd.tone + 0.07 * blotch - figure * late - 0.06 * streak;
      const j = edge < 1.6 ? joint * (1 - edge / 1.6) : edge < 3.4 ? -0.035 : 0;
      k *= 1 - j;
      const dark = figure * late + Math.max(0, j);
      const i = (py * W + px) * 4;
      P[i] = Math.max(0, Math.min(255, o.base[0] * k * (1 + bd.warm)));
      P[i + 1] = Math.max(0, Math.min(255, o.base[1] * k * (1 - 0.1 * dark)));
      P[i + 2] = Math.max(0, Math.min(255, o.base[2] * k * (1 - bd.warm) * (1 - 0.22 * dark)));
      P[i + 3] = 255;
      const hgt = 1 - 0.55 * late - 0.25 * streak - (edge < 2.2 ? 0.9 * (1 - edge / 2.2) : 0);
      D[i] = Math.max(0, Math.min(255, 255 * hgt));
      D[i + 1] = Math.max(0, Math.min(255, 255 * (0.8 + 0.2 * late + 0.1 * streak)));
      D[i + 2] = 0;
      D[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  d.g.putImageData(dat, 0, 0);
  return { map: tex(c, true, true), data: tex(d.c, false, true) };
}

// ---------------------------------------------------------------- cardboard
/** kraft liner: a warm tan with paper fibre and the flutes faintly ghosting through (tiles; one tile = KRAFT_TILE m) */
export const KRAFT_TILE = 0.256;
export function kraft(seed = 61, base: [number, number, number] = [186, 146, 102]) {
  const S = 512;
  const { c, g } = canvas(S, S);
  const img = g.createImageData(S, S);
  const P = img.data;
  const n = lattice(seed);
  const pitch = S / 32; // a flute every 8 mm
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      // (every noise term is sampled at whole periods of the 256 lattice, so the tile is seamless)
      const fib = n(x * 0.5, y * 4) - 0.5;
      const fib2 = n(x * 4 + 91, y * 0.5 + 17) - 0.5;
      const cloud = 0.25 * (Math.sin((x / S) * Math.PI * 6 + 1.3) * Math.sin((y / S) * Math.PI * 4 + 0.4) + Math.sin(((x + y) / S) * Math.PI * 10));
      const flute = Math.cos((x / pitch) * Math.PI * 2);
      const k = 1 + 0.07 * fib + 0.05 * fib2 + 0.08 * cloud + 0.018 * flute;
      const i = (y * S + x) * 4;
      P[i] = Math.min(255, base[0] * k);
      P[i + 1] = Math.min(255, base[1] * k);
      P[i + 2] = Math.min(255, base[2] * (k - 0.02 * cloud));
      P[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  // a few darker fibres and pale flecks
  const r = rng(seed);
  for (let i = 0; i < 900; i++) {
    g.globalAlpha = 0.1 + 0.12 * r();
    g.strokeStyle = r() > 0.45 ? '#6f5034' : '#e9d3ae';
    g.lineWidth = 0.7 + r() * 0.6;
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 2 + r() * 5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
  return tex(c, true, true);
}
/** corrugated board seen edge-on: two liners with the fluted medium waving between them (u: along the edge, one flute
 *  per unit; v: across the board's thickness) */
export function fluteEdge() {
  const W = 64, H = 64;
  const { c, g } = canvas(W, H);
  g.fillStyle = '#5b4028';
  g.fillRect(0, 0, W, H);
  // the medium: a sine wave between the liners
  g.strokeStyle = '#c79d6e';
  g.lineWidth = 9;
  g.lineJoin = 'round';
  g.beginPath();
  for (let x = -8; x <= W + 8; x += 2) {
    const y = H / 2 + Math.sin((x / W) * Math.PI * 2) * (H * 0.24);
    if (x === -8) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = '#d2a878';
  g.fillRect(0, 0, W, 11);
  g.fillRect(0, H - 11, W, 11);
  g.fillStyle = 'rgba(255,240,215,0.25)';
  g.fillRect(0, 0, W, 3);
  g.fillRect(0, H - 3, W, 3);
  const t = tex(c, true, true);
  return t;
}

/** a succulent's leaf (u: base to tip, v: across): jade deepening to the heart, a paler waxy margin, a warm tip */
export function succulentLeaf() {
  const W = 64, H = 128;
  const { c, g } = canvas(W, H);
  const img = g.createImageData(W, H);
  const P = img.data;
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
  const base = [34, 84, 60], mid = [62, 128, 84], tipc = [112, 166, 100], rim = [150, 192, 132], blush = [190, 124, 92];
  for (let y = 0; y < H; y++) {
    // (canvas y runs down; uv.y = 0 is the leaf's base: drawn at the bottom row)
    const u = 1 - y / (H - 1);
    for (let x = 0; x < W; x++) {
      const v = Math.abs((x / (W - 1)) * 2 - 1);
      let col = u < 0.55 ? mix(base, mid, u / 0.55) : mix(mid, tipc, (u - 0.55) / 0.45);
      const m = Math.max(0, (v - 0.55) / 0.45);
      col = mix(col, rim, 0.55 * m * m * (0.3 + 0.7 * u));
      col = mix(col, blush, 0.5 * Math.max(0, (u - 0.9) / 0.1));
      const i = (y * W + x) * 4;
      P[i] = col[0];
      P[i + 1] = col[1];
      P[i + 2] = col[2];
      P[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return tex(c);
}

/** a notebook's cover: bookcloth with a fine weave, a blind-stamped panel and an elastic band down its fore edge */
export function notebookCover(seed = 23, base: [number, number, number] = [132, 124, 114]) {
  const W = 384, H = 544;
  const { c, g } = canvas(W, H);
  const img = g.createImageData(W, H);
  const P = img.data;
  const n = lattice(seed);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const weave = 0.03 * (((x >> 1) + (y >> 1)) & 1 ? 1 : -1) + 0.06 * (n(x * 0.9, y * 0.9) - 0.5) + 0.05 * (n(x / 40, y / 40) - 0.5);
      const k = 1 + weave;
      const i = (y * W + x) * 4;
      P[i] = base[0] * k;
      P[i + 1] = base[1] * k;
      P[i + 2] = base[2] * k;
      P[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(40,34,30,0.28)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(64, 60, W - 150, 96, 6);
  g.stroke();
  g.fillStyle = 'rgba(40,34,30,0.3)';
  g.fillRect(84, 92, 120, 7);
  g.fillRect(84, 114, 80, 6);
  // the elastic
  g.fillStyle = '#3a3836';
  g.fillRect(W - 54, 0, 18, H);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(W - 52, 0, 3, H);
  return tex(c);
}

/** glossy handmade tiles (backsplash): vertical rectangles, each its own tone */
export function tiles(seed = 31, base: [number, number, number] = [236, 230, 218]) {
  const S = 512;
  const { c, g } = canvas(S, S);
  const r = rng(seed);
  g.fillStyle = '#bdb4a6';
  g.fillRect(0, 0, S, S);
  const tw = S / 8;
  const th = S / 4;
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 8; col++) {
      const k = 0.92 + r() * 0.12;
      g.fillStyle = `rgb(${Math.round(base[0] * k)},${Math.round(base[1] * k)},${Math.round(base[2] * (k * 0.98))})`;
      g.beginPath();
      g.roundRect(col * tw + 2, row * th + 2, tw - 4, th - 4, 5);
      g.fill();
      // a glaze pool
      const gr = g.createRadialGradient(col * tw + tw * (0.3 + r() * 0.4), row * th + th * (0.3 + r() * 0.4), 2, col * tw + tw / 2, row * th + th / 2, th * 0.7);
      gr.addColorStop(0, 'rgba(255,255,255,0.18)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(col * tw, row * th, tw, th);
    }
  return tex(c, true, true);
}

/**
 * r3:set2: THE BACKSPLASH'S GLAZED TILES, one tile of 8 x 4 squares (0.6 m x 0.3 m on the wall). The colour map: grey
 * grout, each tile its own tone with the glaze thinner (darker, warmer) toward its edges and a pale pool where it ran.
 * The data map: red is height (the grout low, each tile pillowed at its edge and tilted a hair its own way, so a light
 * reflected in the wall breaks from tile to tile), green is roughness (the glaze glossy, the grout matte).
 */
export function glazedTiles(seed = 31, base: [number, number, number] = [236, 230, 218]) {
  const W = 1024, H = 512, T = 128;
  const { c, g } = canvas(W, H);
  const d = canvas(W, H);
  const r = rng(seed);
  g.fillStyle = '#a39a8c';
  g.fillRect(0, 0, W, H);
  d.g.fillStyle = 'rgb(96,255,0)';
  d.g.fillRect(0, 0, W, H);
  const gap = 4, rad = 7;
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 8; col++) {
      const x = col * T + gap, y = row * T + gap, w = T - 2 * gap;
      const k = 0.9 + r() * 0.13, warm = (r() - 0.5) * 0.03;
      const rgb = (m: number) => `rgb(${Math.round(base[0] * k * m * (1 + warm))},${Math.round(base[1] * k * m)},${Math.round(base[2] * k * m * (0.98 - warm))})`;
      g.save();
      g.beginPath();
      g.roundRect(x, y, w, w, rad);
      g.clip();
      g.fillStyle = rgb(1);
      g.fillRect(x, y, w, w);
      // the glaze thins at the edge
      for (const [lw, al] of [[18, 0.05], [10, 0.07], [5, 0.1]] as const) {
        g.strokeStyle = `rgba(120,96,70,${al})`;
        g.lineWidth = lw;
        g.beginPath();
        g.roundRect(x, y, w, w, rad);
        g.stroke();
      }
      // a pool where it ran
      const px = x + w * (0.3 + r() * 0.4), py = y + w * (0.3 + r() * 0.4);
      const gr = g.createRadialGradient(px, py, 2, x + w / 2, y + w / 2, w * 0.7);
      gr.addColorStop(0, 'rgba(255,255,255,0.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, w, w);
      g.restore();
      // height: a plane tilted this tile's own way, pillowed at the edge; roughness: the glaze
      const ang = r() * Math.PI * 2, tilt = 14 + r() * 26, lift = 176 + r() * 16;
      const dx = Math.cos(ang) * w * 0.5, dy = Math.sin(ang) * w * 0.5;
      const lg = d.g.createLinearGradient(x + w / 2 - dx, y + w / 2 - dy, x + w / 2 + dx, y + w / 2 + dy);
      const gl = Math.round(52 + r() * 14);
      lg.addColorStop(0, `rgb(${Math.round(lift - tilt)},${gl},0)`);
      lg.addColorStop(1, `rgb(${Math.round(lift + tilt)},${gl},0)`);
      d.g.save();
      d.g.beginPath();
      d.g.roundRect(x, y, w, w, rad);
      d.g.clip();
      d.g.fillStyle = lg;
      d.g.fillRect(x, y, w, w);
      for (const [lw, al] of [[14, 0.1], [8, 0.16], [4, 0.24]] as const) {
        d.g.strokeStyle = `rgba(96,${gl},0,${al})`;
        d.g.lineWidth = lw;
        d.g.beginPath();
        d.g.roundRect(x, y, w, w, rad);
        d.g.stroke();
      }
      d.g.restore();
    }
  return { map: tex(c, true, true), data: tex(d.c, false, true) };
}

/** r3:set2: the under-shelf strip's glint in the glazed wall below it: `cols` x `rows` tiles, brightest in the row under
 * the shelf, each tile's glint its own strength and place (the tiles are not one plane), nothing on the grout */
export function tileGlint(cols: number, rows: number, seed = 5) {
  const T = 48;
  const { c, g } = canvas(cols * T, rows * T);
  const r = rng(seed);
  g.fillStyle = '#000';
  g.fillRect(0, 0, cols * T, rows * T);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = col * T + 2, y = row * T + 2, w = T - 4;
      const fall = Math.exp(-row / 1.1) * (0.55 + 0.75 * r());
      const edge = Math.min(1, Math.min(col + 0.5, cols - col - 0.5) / 2.5);
      const cx = x + w * (0.35 + 0.3 * r()), cy = y + w * (0.15 + 0.3 * r());
      const gr = g.createRadialGradient(cx, cy, 1, cx, cy + w * 0.25, w * (0.7 + 0.5 * r()));
      const v = Math.round(255 * Math.min(1, fall * edge));
      gr.addColorStop(0, `rgb(${v},${v},${v})`);
      gr.addColorStop(0.5, `rgb(${Math.round(v * 0.35)},${Math.round(v * 0.35)},${Math.round(v * 0.35)})`);
      gr.addColorStop(1, 'rgb(0,0,0)');
      g.save();
      g.beginPath();
      g.roundRect(x, y, w, w, 3);
      g.clip();
      g.fillStyle = gr;
      g.fillRect(x, y, w, w);
      g.restore();
    }
  return tex(c, true, false);
}

/** r3:set2: a sticky note with a few pen lines */
export function stickyNote(seed: number, paper: string) {
  const { c, g } = canvas(128, 128);
  const r = rng(seed);
  g.fillStyle = paper;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0.06)';
  g.fillRect(0, 0, 128, 14);
  g.strokeStyle = 'rgba(40,44,70,0.75)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y = 34 + i * 22, x1 = 60 + r() * 52;
    g.beginPath();
    g.moveTo(14, y + (r() - 0.5) * 3);
    for (let x = 22; x < x1; x += 8) g.lineTo(x, y + (r() - 0.5) * 5);
    g.stroke();
  }
  return tex(c);
}

/** r3:set2: a brushed finish for enamel and steel, as a data map (green: roughness in fine vertical streaks) */
export function brushed(seed = 9) {
  const W = 256, H = 64;
  const { c, g } = canvas(W, H);
  const r = rng(seed);
  for (let x = 0; x < W; x++) {
    const v = Math.round(255 * (0.68 + 0.32 * r() * (0.6 + 0.4 * r())));
    g.fillStyle = `rgb(255,${v},0)`;
    g.fillRect(x, 0, 1, H);
  }
  return tex(c, false, true);
}

/** a woven rug: a soft border and a fleck */
export function rug(seed = 41) {
  const S = 1024;
  const { c, g } = canvas(S, S);
  const r = rng(seed);
  g.fillStyle = '#c8774f';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = '#e8c48a';
  g.lineWidth = 26;
  g.beginPath();
  g.roundRect(70, 70, S - 140, S - 140, 60);
  g.stroke();
  g.strokeStyle = '#8a4a32';
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(120, 120, S - 240, S - 240, 40);
  g.stroke();
  // a quiet diamond in the middle
  g.fillStyle = 'rgba(232,196,138,0.5)';
  g.beginPath();
  g.moveTo(S / 2, S * 0.33);
  g.lineTo(S * 0.67, S / 2);
  g.lineTo(S / 2, S * 0.67);
  g.lineTo(S * 0.33, S / 2);
  g.closePath();
  g.fill();
  // weave fleck
  for (let i = 0; i < 9000; i++) {
    g.globalAlpha = 0.08;
    g.fillStyle = r() > 0.5 ? '#fff0d8' : '#5a2a18';
    g.fillRect(r() * S, r() * S, 3, 1.5);
  }
  g.globalAlpha = 1;
  return tex(c);
}

// ---------------------------------------------------------------- the offer letter
/** paper: a warm white with fibre, the faint shade of a tri-fold's two creases (drawn under the print) */
function paper(g: CanvasRenderingContext2D, W: number, H: number, col: [number, number, number], seed: number) {
  const img = g.createImageData(W, H);
  const P = img.data;
  const n = lattice(seed);
  for (let y = 0; y < H; y++) {
    // the creases at one and two thirds: a soft dark line with a light shoulder
    const f = Math.min(Math.abs(y - H / 3), Math.abs(y - (2 * H) / 3));
    const fold = f < 2 ? -0.05 : f < 14 ? 0.012 * (1 - f / 14) : 0;
    for (let x = 0; x < W; x++) {
      const k = 1 + 0.022 * (n(x * 0.7, y * 0.7) - 0.5) + 0.02 * (n(x / 23, y / 23) - 0.5) + fold;
      const i = (y * W + x) * 4;
      P[i] = Math.min(255, col[0] * k);
      P[i + 1] = Math.min(255, col[1] * k);
      P[i + 2] = Math.min(255, col[2] * k);
      P[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}
/**
 * GALVANIC · Offer of Employment · Senior Infrastructure Engineer · reply by 9:00 a.m. (A4-ish, 0.21 × 0.297): a
 * letterhead (the mark, the name, an address block), the date and the addressee, the heading, two paragraphs of grey
 * text, the perks, the highlighted deadline, a signature over its rule, a footer
 */
export function letterFront() {
  const W = 1024, H = 1448;
  const { c, g } = canvas(W, H);
  const L = COPY.letter;
  const k = W / 840;
  paper(g, W, H, [251, 248, 241], 71);
  g.save();
  g.scale(k, k);
  const w = 840;
  // the lab's mark: a soft hexagon with a spark (Galvanic: the book's fictional lab)
  const mx = 96, my = 104;
  g.fillStyle = '#2f5bd8';
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = mx + Math.cos(a) * 36, py = my + Math.sin(a) * 36;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.fillStyle = '#fbf8f1';
  g.beginPath();
  g.moveTo(mx + 4, my - 23);
  g.lineTo(mx - 12, my + 4);
  g.lineTo(mx + 1, my + 4);
  g.lineTo(mx - 5, my + 24);
  g.lineTo(mx + 14, my - 6);
  g.lineTo(mx + 1, my - 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#1d2333';
  g.font = `800 44px ${SANS}`;
  g.fillText(L.company, 150, 120);
  // the address block, right (grey bars: too small to read, as printed small type is at this size)
  g.fillStyle = 'rgba(29,35,51,0.34)';
  [150, 118, 136].forEach((bw, i) => g.fillRect(w - 66 - bw, 80 + i * 17, bw, 7));
  g.fillStyle = '#2f5bd8';
  g.fillRect(66, 176, w - 132, 4);
  // the date and the addressee
  g.fillStyle = 'rgba(29,35,51,0.42)';
  g.fillRect(66, 206, 150, 9);
  g.fillRect(66, 236, 196, 9);
  g.fillRect(66, 254, 164, 9);
  g.fillStyle = '#1d2333';
  g.font = `800 88px ${SANS}`;
  g.fillText(L.title[0], 66, 366);
  g.fillText(L.title[1], 66, 458);
  g.font = `600 36px ${SANS}`;
  g.fillStyle = '#2f5bd8';
  g.fillText(L.role, 66, 518);
  // two paragraphs of body text
  g.fillStyle = 'rgba(29,35,51,0.3)';
  const para = (y0: number, lines: number, seed: number) => {
    for (let i = 0; i < lines; i++) {
      const last = i === lines - 1;
      const len = last ? (w - 132) * (0.35 + 0.3 * (((seed * 7 + i * 3) % 5) / 5)) : w - 132 - ((i * 53 + seed * 31) % 46);
      g.fillRect(66, y0 + i * 24, len, 8);
    }
  };
  para(562, 5, 1);
  para(700, 4, 2);
  g.font = `600 29px ${SANS}`;
  L.perks.forEach((p, i) => {
    g.fillStyle = '#2f5bd8';
    g.beginPath();
    g.arc(80, 826 + i * 42, 6.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3b4256';
    g.fillText(p, 100, 836 + i * 42);
  });
  // the deadline, highlighted
  g.fillStyle = 'rgba(255, 205, 60, 0.82)';
  g.beginPath();
  g.roundRect(58, 962, 560, 56, 8);
  g.fill();
  g.fillStyle = '#1d2333';
  g.font = `800 37px ${SANS}`;
  g.fillText(L.deadline, 72, 1003);
  // the signature over its rule
  g.strokeStyle = '#22306a';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(84, 1098);
  g.bezierCurveTo(118, 1040, 150, 1126, 196, 1066);
  g.bezierCurveTo(226, 1034, 250, 1104, 300, 1080);
  g.bezierCurveTo(330, 1066, 346, 1090, 384, 1072);
  g.stroke();
  g.strokeStyle = 'rgba(29,35,51,0.5)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(66, 1110);
  g.lineTo(400, 1110);
  g.stroke();
  g.font = `500 23px ${SANS}`;
  g.fillStyle = '#5a6176';
  g.fillText(L.sign, 66, 1140);
  // the footer
  g.fillStyle = 'rgba(29,35,51,0.22)';
  g.fillRect(66, 1158, w - 132, 1.5);
  [220, 180, 150].forEach((bw, i) => g.fillRect(66 + i * 250, 1170, bw, 6));
  g.restore();
  return tex(c);
}
/** the back of the letter: blank paper, the print showing through (mirrored), the creases */
export function letterBack() {
  const W = 512, H = 724;
  const { c, g } = canvas(W, H);
  paper(g, W, H, [247, 243, 234], 73);
  const k = W / 420;
  g.save();
  g.translate(W, 0);
  g.scale(-k, k);
  g.globalAlpha = 0.07;
  g.fillStyle = '#1d2333';
  g.fillRect(33, 150, 300, 40);
  g.fillRect(33, 196, 260, 40);
  g.fillRect(33, 86, 354, 2);
  for (let i = 0; i < 5; i++) g.fillRect(33, 281 + i * 12, 354 - ((i * 37) % 30), 4);
  for (let i = 0; i < 4; i++) g.fillRect(33, 350 + i * 12, 354 - ((i * 53) % 30), 4);
  g.fillRect(29, 481, 280, 28);
  g.restore();
  g.globalAlpha = 1;
  return tex(c);
}

// ---------------------------------------------------------------- Ada's homework
/** PRIME NUMBERS in a nine-year-old's hand: dots in rows (not prime) and a lonely line (prime), a gold star */
export function homework() {
  const W = 840, H = 1100;
  const { c, g } = canvas(W, H);
  const r = rng(91);
  const Hw = COPY.homework;
  g.fillStyle = '#fdfbf4';
  g.fillRect(0, 0, W, H);
  // ruled lines and a margin
  g.strokeStyle = 'rgba(80,140,210,0.35)';
  g.lineWidth = 2;
  for (let y = 150; y < H; y += 52) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(230,90,90,0.45)';
  g.beginPath();
  g.moveTo(90, 0);
  g.lineTo(90, H);
  g.stroke();
  // a wobbly hand: each letter jittered
  const write = (s: string, x: number, y: number, size: number, col: string, weight = 700) => {
    g.font = `${weight} ${size}px ${HAND}`;
    g.fillStyle = col;
    let cx = x;
    for (const ch of s) {
      g.save();
      g.translate(cx, y + (r() - 0.5) * size * 0.08);
      g.rotate((r() - 0.5) * 0.12);
      g.fillText(ch, 0, 0);
      g.restore();
      cx += g.measureText(ch).width * (0.98 + r() * 0.06);
    }
    return cx;
  };
  write(Hw.title, 112, 140, 66, '#2b55c9');
  write(Hw.name, W - 150, 205, 38, '#444');
  // rows of dots
  const dot = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, 11 + r() * 2, 0, Math.PI * 2);
    g.fill();
  };
  let y = 270;
  for (const row of Hw.rows) {
    write(String(row.n), 120, y + 20, 64, '#222');
    const x0 = 230;
    const prime = row.note === 'PRIME';
    for (let i = 0; i < row.r; i++) for (let j = 0; j < row.c; j++) dot(x0 + j * 36, y - 10 + i * 34, prime ? '#e8792f' : '#3a8f5a');
    const noteX = x0 + row.c * 36 + 30;
    if (prime) {
      write(row.note + '!', noteX, y + 18, 54, '#e04a3a');
    } else write(row.note, noteX, y + 18, 44, '#3a8f5a', 600);
    y += Math.max(1, row.r) * 34 + 110;
  }
  // the list, with the 7 circled (find where it lands)
  g.font = `600 46px ${HAND}`;
  const before = Hw.list.slice(0, Hw.list.indexOf('7'));
  const x7 = 120 + g.measureText(before).width + g.measureText('7').width / 2;
  write(Hw.list, 120, y + 30, 46, '#222', 600);
  g.strokeStyle = '#e04a3a';
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(x7, y + 14, 30, 30, -0.1, 0, Math.PI * 2);
  g.stroke();
  // the teacher's gold star
  const sx = W - 150, sy = H - 170;
  g.fillStyle = '#f2c230';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? 34 : 80;
    g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.font = `700 34px ${HAND}`;
  g.fillStyle = '#c0392b';
  g.fillText('Great!', sx - 70, sy + 120);
  return tex(c);
}

// ---------------------------------------------------------------- screens
/** June's laptop: a document with a rising curve (her old job's dashboard) */
export function laptopScreen() {
  const { c, g } = canvas(768, 480);
  g.fillStyle = '#0b1a3e';
  g.fillRect(0, 0, 768, 480);
  g.fillStyle = '#16306e';
  g.fillRect(0, 0, 768, 40);
  g.fillStyle = '#3d7bff';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(22 + i * 20, 20, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#dce8ff';
  g.fillRect(44, 76, 280, 18);
  g.globalAlpha = 0.55;
  for (let i = 0; i < 8; i++) g.fillRect(44, 114 + i * 22, 250 + ((i * 37) % 60), 8);
  g.globalAlpha = 1;
  g.strokeStyle = '#7fb0ff';
  g.lineWidth = 2;
  g.strokeRect(380, 76, 330, 210);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const yy = 276 - 190 * Math.pow(u, 3.2);
    if (i === 0) g.moveTo(390 + u * 310, yy);
    else g.lineTo(390 + u * 310, yy);
  }
  g.stroke();
  g.globalAlpha = 0.5;
  g.fillStyle = '#dce8ff';
  for (let i = 0; i < 5; i++) g.fillRect(44, 330 + i * 22, 620 - ((i * 53) % 140), 8);
  g.globalAlpha = 1;
  return tex(c);
}

/**
 * Felix's phone at a given clock (hours after midnight): a lock screen with the time and, from
 * 3:38 a.m. (scene 11's chime), Galvanic's notification; before that, a feed he's scrolling (scene 02)
 */
export function drawPhone(c: HTMLCanvasElement, clock: number) {
  const W = c.width, H = c.height;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#1b2f6e');
  gr.addColorStop(1, '#0a1230');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  const h = ((Math.floor(clock) % 12) + 12) % 12 || 12;
  const m = Math.floor((((clock % 1) + 1) % 1) * 60);
  const time = `${h}:${String(m).padStart(2, '0')}`;
  const notify = clock >= 3.6 && clock < 7;
  g.textAlign = 'center';
  if (notify) {
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = `300 92px ${SANS}`;
    g.fillText(time, W / 2, 190);
    g.font = `500 22px ${SANS}`;
    g.fillText('Thursday', W / 2, 228);
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.beginPath();
    g.roundRect(18, 300, W - 36, 128, 22);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#2f5bd8';
    g.beginPath();
    g.roundRect(36, 320, 40, 40, 10);
    g.fill();
    g.fillStyle = '#1d2333';
    g.font = `700 20px ${SANS}`;
    g.fillText(COPY.phone.app, 88, 340);
    g.font = `700 24px ${SANS}`;
    g.fillText(COPY.phone.title, 36, 392);
    g.font = `400 19px ${SANS}`;
    g.fillStyle = '#3b4256';
    g.fillText(COPY.phone.body, 36, 416);
  } else {
    // a feed: a status bar, then posts with pictures
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = `600 20px ${SANS}`;
    g.fillText(time, 44, 30);
    const cols = ['#e0a43a', '#3a8f9a', '#d0674c', '#5b8fd6', '#3a8f5a'];
    for (let i = 0; i < 3; i++) {
      const y0 = 56 + i * 236;
      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.beginPath();
      g.roundRect(14, y0, W - 28, 222, 16);
      g.fill();
      g.fillStyle = cols[(i * 2) % cols.length];
      g.beginPath();
      g.arc(42, y0 + 28, 14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(30,35,50,0.6)';
      g.fillRect(64, y0 + 20, 120 + i * 20, 9);
      g.fillStyle = cols[(i * 2 + 1) % cols.length];
      g.beginPath();
      g.roundRect(26, y0 + 54, W - 52, 150, 10);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.arc(W / 2 + (i - 1) * 40, y0 + 120, 34, 0, Math.PI * 2);
      g.fill();
    }
  }
}
export function phoneScreen(clock = 3.7) {
  const { c } = canvas(360, 760);
  drawPhone(c, clock);
  return tex(c);
}

// ---------------------------------------------------------------- art and labels
/** a modern print: overlapping soft shapes */
export function print(seed: number, pal: string[]) {
  const W = 512, H = 680;
  const { c, g } = canvas(W, H);
  const r = rng(seed);
  g.fillStyle = pal[0];
  g.fillRect(0, 0, W, H);
  for (let i = 1; i < pal.length; i++) {
    g.fillStyle = pal[i];
    const k = r();
    g.beginPath();
    if (k < 0.4) g.arc(W * (0.25 + r() * 0.5), H * (0.2 + r() * 0.6), W * (0.18 + r() * 0.2), 0, Math.PI * 2);
    else if (k < 0.7) g.roundRect(W * r() * 0.5, H * (0.3 + r() * 0.4), W * (0.3 + r() * 0.4), H * (0.2 + r() * 0.3), 30);
    else {
      g.moveTo(W * r(), H);
      g.lineTo(W * (0.3 + r() * 0.4), H * (0.25 + r() * 0.3));
      g.lineTo(W * r(), H);
    }
    g.fill();
  }
  return tex(c);
}

/** a child's crayon drawing: a family of three under a sun, "ME + DAD + AUNT JUNE" */
export function crayon() {
  const W = 600, H = 450;
  const { c, g } = canvas(W, H);
  const r = rng(77);
  g.fillStyle = '#fbf7ee';
  g.fillRect(0, 0, W, H);
  const scrib = (pts: [number, number][], col: string, w = 7) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.globalAlpha = 0.75;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3) : g.moveTo(x, y)));
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  // sun
  const sun: [number, number][] = [];
  for (let i = 0; i <= 24; i++) sun.push([500 + Math.cos(i / 3.8) * 40, 80 + Math.sin(i / 3.8) * 40]);
  scrib(sun, '#f2b52c', 9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    scrib([[500 + Math.cos(a) * 55, 80 + Math.sin(a) * 55], [500 + Math.cos(a) * 80, 80 + Math.sin(a) * 80]], '#f2b52c', 6);
  }
  // three figures
  const fig = (x: number, h: number, col: string) => {
    const head: [number, number][] = [];
    for (let i = 0; i <= 20; i++) head.push([x + Math.cos(i / 3.2) * 22, 360 - h + Math.sin(i / 3.2) * 22]);
    scrib(head, '#333', 5);
    scrib([[x, 382 - h], [x, 330]], col, 10);
    scrib([[x - 30, 300 - h * 0.4], [x, 340 - h * 0.6], [x + 30, 300 - h * 0.4]], col, 7);
    scrib([[x - 18, 400], [x, 330], [x + 18, 400]], '#333', 6);
  };
  fig(150, 190, '#2f6fd8');
  fig(260, 120, '#e8792f');
  fig(370, 175, '#3a8f5a');
  g.font = `700 34px ${HAND}`;
  g.fillStyle = '#c0392b';
  g.fillText('DAD   ME   AUNT JUNE', 80, 440);
  return tex(c);
}

/** a sign: text on a coloured rounded plate */
export function plate(text: string, o: { w?: number; h?: number; bg?: string; fg?: string; font?: string; size?: number; radius?: number } = {}) {
  const W = o.w ?? 512, H = o.h ?? 256;
  const { c, g } = canvas(W, H);
  g.fillStyle = o.bg ?? '#ffffff';
  g.beginPath();
  g.roundRect(0, 0, W, H, o.radius ?? 0);
  g.fill();
  g.fillStyle = o.fg ?? '#1d2333';
  g.font = `${o.font ?? '800'} ${o.size ?? H * 0.55}px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + 4);
  return tex(c);
}

/** the doormat: coir with HELLO */
export function doormat() {
  const W = 800, H = 500;
  const { c, g } = canvas(W, H);
  const r = rng(5);
  g.fillStyle = '#b8874f';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14000; i++) {
    g.globalAlpha = 0.18;
    g.fillStyle = r() > 0.5 ? '#e0b47a' : '#6a4a28';
    g.fillRect(r() * W, r() * H, 2, 5);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#2a2420';
  g.font = `900 170px ${SANS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(COPY.mat, W / 2, H / 2 + 8);
  return tex(c);
}

/** the ice-cream carton's wrap */
export function cartonLabel() {
  const W = 1024, H = 384;
  const { c, g } = canvas(W, H);
  g.fillStyle = '#fbf3df';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#5b8fd6';
  g.fillRect(0, 0, W, 54);
  g.fillRect(0, H - 54, W, 54);
  for (let k = 0; k < 2; k++) {
    const x = W * (0.25 + k * 0.5);
    g.fillStyle = '#e8792f';
    g.beginPath();
    g.arc(x, H / 2 - 30, 52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fbf3df';
    g.beginPath();
    g.arc(x - 16, H / 2 - 44, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a2a3a';
    g.font = `900 70px ${SANS}`;
    g.textAlign = 'center';
    g.fillText(COPY.carton[0], x, H / 2 + 80);
    g.font = `500 30px ${SANS}`;
    g.fillText(COPY.carton[1], x, H / 2 + 118);
  }
  return tex(c);
}

/** a wall clock face (the hands are 3D) */
export function clockFace() {
  const S = 512;
  const { c, g } = canvas(S, S);
  g.fillStyle = '#f4efe6';
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#22262e';
  g.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 16 : 8;
    g.beginPath();
    g.moveTo(S / 2 + Math.sin(a) * 196, S / 2 - Math.cos(a) * 196);
    g.lineTo(S / 2 + Math.sin(a) * 226, S / 2 - Math.cos(a) * 226);
    g.stroke();
  }
  return tex(c);
}

/** the sandwich's cut face: bread, lettuce, tomato, cheese */
export function sandwichFace() {
  const W = 256, H = 256;
  const { c, g } = canvas(W, H);
  g.fillStyle = '#e8c88f';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#f6e6c4';
  g.fillRect(0, 0, W, 80);
  g.fillRect(0, 176, W, 80);
  g.fillStyle = '#7fb24a';
  g.fillRect(0, 80, W, 22);
  g.fillStyle = '#e0563a';
  g.fillRect(0, 102, W, 28);
  g.fillStyle = '#f2c04a';
  g.fillRect(0, 130, W, 22);
  g.fillStyle = '#d99a8a';
  g.fillRect(0, 152, W, 24);
  return tex(c);
}

/** a book spine strip for the shelves (many spines in one texture, sampled by u) */
export function spines(seed = 3) {
  const W = 1024, H = 128;
  const { c, g } = canvas(W, H);
  const r = rng(seed);
  const cols = ['#2f5a6e', '#d0674c', '#e0a43a', '#ece6dc', '#46695a', '#22262e', '#9a6fb0', '#c9a27a', '#5b8fd6'];
  let x = 0;
  while (x < W) {
    const w = 18 + r() * 34;
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    g.fillRect(x, 0, w - 2, H);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x + w * 0.2, H * 0.15, w * 0.5, 4);
    g.fillRect(x + w * 0.2, H * 0.8, w * 0.5, 4);
    x += w;
  }
  return tex(c);
}
