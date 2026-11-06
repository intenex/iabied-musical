import { clamp01, smooth, easeOutBack, easeInOutCubic, hash, lerp } from '../../../kit/anim.ts';
import { banner, type Banner } from '../../../heroes/mn-ui.ts';
import { withoutTextAudit } from '../../../kit/fit.ts';
import { MN } from '../palette.ts';
import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { rrect, label, statusBar, captionCard, PT_W, PT_H, grainRect, type C2 } from './v2-ui.ts';

/**
 * M4 (builder C): "Some of you built me a little church, I didn't even ask".
 *
 *   drawChapel(c, t, T)   Photos: a shared album someone made for Sable-mini. The thumb opens its first
 *                         photo on "built"; it fills the screen by "church": A STAINED-GLASS WINDOW in a
 *                         small whitewashed chapel, photographed on a phone at dusk. The medium is
 *                         rendered as the real thing: irregular glass cells, each its own colour and
 *                         density, with seeds (bubbles) and streaks; lead came between them with a bevel
 *                         highlight; two lancets under pointed arches, each with a medallion (a question
 *                         bubble: people asking; a reply bubble with the typing dots: the AI answering);
 *                         and above them the ROSE WINDOW, which is the orb (pearl, lilac and coral glass
 *                         round a white glint). The sun through the glass throws its colours over the
 *                         pews; candles on the sill; the photo blooms in the bright glass and grains in
 *                         the shadows. Respectful: a quiet room, nobody mocked. On "didn't" a message
 *                         arrives: they added Sable-mini to their group unasked.
 *
 * Draws in phone points. Words: copy.ts V2.chapel.
 */

// ---------------------------------------------------------------- tweakables
/** the photo's size in points (4:5 portrait) and its art resolution (px per point) */
const PHOTO = { w: 390, h: 488, ppt: 3 };
/** the thumb's tap on the album's first photo lands this long before "built" ends (s) */
const TAP_LEAD = 0.05;
/** the photo opens over this long (s) */
const OPEN = 0.55;
/** the caption sits on the photo's lower edge, over the pews (so the window, the message and the caption share one frame) */
const CAPTION_Y = 416;

let art: HTMLCanvasElement | null = null;

// colours of the glass (sRGB), with how often each is used
const GLASS = [
  { c: [179, 18, 46], w: 3 }, // ruby
  { c: [31, 63, 191], w: 4 }, // cobalt
  { c: [232, 178, 58], w: 2.4 }, // gold
  { c: [40, 120, 70], w: 1.2 }, // green
  { c: [120, 40, 140], w: 0.8 }, // violet
  { c: [210, 190, 150], w: 0.9 }, // pale amber
];
function glassColour(seed: number) {
  const tot = GLASS.reduce((a, g) => a + g.w, 0);
  let r = hash(seed) * tot;
  for (const g of GLASS) {
    if ((r -= g.w) <= 0) return g.c;
  }
  return GLASS[0].c;
}

/** a lancet's outline: a rectangle under an equilateral pointed arch (centred at x, from y0 down to y1, width w) */
function lancet(g: C2, x: number, y0: number, y1: number, w: number) {
  const r = w; // equilateral arch: each arc's radius = the opening's width
  const springY = y0 + w * 0.866;
  g.beginPath();
  g.moveTo(x - w / 2, y1);
  g.lineTo(x - w / 2, springY);
  g.arc(x + w / 2, springY, r, Math.PI, Math.PI + Math.PI / 3, false);
  g.arc(x - w / 2, springY, r, -Math.PI / 3, 0, false);
  g.lineTo(x + w / 2, y1);
  g.closePath();
}

/** fill the current clip with stained glass: jittered-grid cells, lead between, each cell lit from behind */
function glassField(g: C2, x0: number, y0: number, w: number, h: number, cell: number, seed: number, motif?: (gx: number, gy: number) => number[] | null) {
  const nx = Math.ceil(w / cell) + 1;
  const ny = Math.ceil(h / cell) + 1;
  // jittered grid points; each cell is the quad between four neighbours (irregular, never a grid)
  const pt = (i: number, j: number) => [x0 + i * cell + (hash(i * 7.1 + j * 13.3 + seed) - 0.5) * cell * 0.62, y0 + j * cell + (hash(i * 3.7 + j * 9.1 + seed + 5) - 0.5) * cell * 0.62];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = pt(i, j);
      const b = pt(i + 1, j);
      const cc = pt(i + 1, j + 1);
      const d = pt(i, j + 1);
      // split some quads into two triangles (as a glazier cuts)
      const split = hash(i * 1.3 + j * 2.9 + seed) > 0.62;
      const cx = (a[0] + cc[0]) / 2;
      const cy = (a[1] + cc[1]) / 2;
      const polys = split ? [[a, b, cc], [a, cc, d]] : [[a, b, cc, d]];
      polys.forEach((p, k) => {
        const s = seed + i * 31.7 + j * 17.9 + k * 5.3;
        const col = motif?.(cx, cy) ?? glassColour(s);
        // uneven density: a gradient across the piece, darker at one edge
        const ang = hash(s + 2) * Math.PI * 2;
        const gr = g.createLinearGradient(cx - Math.cos(ang) * cell, cy - Math.sin(ang) * cell, cx + Math.cos(ang) * cell, cy + Math.sin(ang) * cell);
        const lum = 0.62 + hash(s + 4) * 0.4;
        const f = (m: number) => `rgb(${Math.min(255, col[0] * lum * m)},${Math.min(255, col[1] * lum * m)},${Math.min(255, col[2] * lum * m)})`;
        gr.addColorStop(0, f(1.25));
        gr.addColorStop(1, f(0.7));
        g.beginPath();
        p.forEach(([px, py], q) => (q ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.closePath();
        g.fillStyle = gr;
        g.fill();
        // seeds: a few bubbles catching the light
        const nSeeds = Math.floor(hash(s + 7) * 4);
        for (let q = 0; q < nSeeds; q++) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.beginPath();
          g.arc(cx + (hash(s + q * 3.3) - 0.5) * cell * 0.6, cy + (hash(s + q * 5.1) - 0.5) * cell * 0.6, cell * 0.018 + hash(s + q) * cell * 0.02, 0, Math.PI * 2);
          g.fill();
        }
        // the lead came: dark, with a thin bevel highlight on its upper-left side
        g.strokeStyle = '#141210';
        g.lineWidth = cell * 0.085;
        g.lineJoin = 'round';
        g.stroke();
        g.save();
        g.translate(-cell * 0.012, -cell * 0.012);
        g.strokeStyle = 'rgba(120,110,95,0.45)';
        g.lineWidth = cell * 0.018;
        g.stroke();
        g.restore();
      });
    }
  }
}

/** a medallion inside a lancet: a round panel framed in lead, with a speech-bubble motif */
function medallion(g: C2, x: number, y: number, r: number, kind: 'ask' | 'reply', seed: number) {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();
  // pale glass ground (grisaille-like), streaky
  glassField(g, x - r, y - r, r * 2, r * 2, r * 0.42, seed, () => [205, 200, 178]);
  // the bubble: lilac glass, lead outline
  g.beginPath();
  const bw = r * 1.2;
  const bh = r * 0.8;
  const bx = x - bw / 2;
  const by = y - bh / 2 - r * 0.08;
  const rr = bh * 0.42;
  g.moveTo(bx + rr, by);
  g.arcTo(bx + bw, by, bx + bw, by + bh, rr);
  g.arcTo(bx + bw, by + bh, bx, by + bh, rr);
  if (kind === 'ask') {
    g.lineTo(bx + bw * 0.3, by + bh);
    g.lineTo(bx + bw * 0.12, by + bh + r * 0.28);
    g.lineTo(bx + bw * 0.18, by + bh);
  } else {
    g.lineTo(bx + bw * 0.82, by + bh);
    g.lineTo(bx + bw * 0.88, by + bh + r * 0.28);
    g.lineTo(bx + bw * 0.7, by + bh);
  }
  g.arcTo(bx, by + bh, bx, by, rr);
  g.arcTo(bx, by, bx + bw, by, rr);
  g.closePath();
  const bg = g.createLinearGradient(bx, by, bx + bw, by + bh);
  bg.addColorStop(0, kind === 'reply' ? '#E6D4FF' : '#F2C9A8');
  bg.addColorStop(1, kind === 'reply' ? '#9C78E0' : '#D88A6A');
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = '#141210';
  g.lineWidth = r * 0.07;
  g.stroke();
  if (kind === 'reply') {
    // the typing dots, three roundels of pearl glass
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.arc(x + i * bw * 0.24, by + bh / 2, r * 0.1, 0, Math.PI * 2);
      g.fillStyle = '#FFF6FA';
      g.fill();
      g.lineWidth = r * 0.04;
      g.stroke();
    }
  } else {
    // a question mark, leaded (a hook and a dot)
    g.beginPath();
    g.arc(x, by + bh * 0.38, bh * 0.2, Math.PI * 1.1, Math.PI * 0.45, false);
    g.lineTo(x, by + bh * 0.66);
    g.strokeStyle = '#FFF2E2';
    g.lineWidth = r * 0.11;
    g.lineCap = 'round';
    g.stroke();
    g.strokeStyle = '#141210';
    g.lineWidth = r * 0.03;
    g.stroke();
    g.beginPath();
    g.arc(x, by + bh * 0.84, r * 0.06, 0, Math.PI * 2);
    g.fillStyle = '#FFF2E2';
    g.fill();
  }
  g.restore();
  // the medallion's thick outer lead ring
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.strokeStyle = '#141210';
  g.lineWidth = r * 0.1;
  g.stroke();
}

/** THE ROSE WINDOW, which is the orb: concentric rings of glass round a pearl-lilac-coral boss with a glint */
function roseWindow(g: C2, x: number, y: number, R: number) {
  // stone ring
  g.beginPath();
  g.arc(x, y, R * 1.12, 0, Math.PI * 2);
  g.fillStyle = '#B9B2A4';
  g.fill();
  // outer ring: 16 small cells, cobalt and gold alternating
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    const a1 = ((i + 1) / 16) * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, R, a0, a1);
    g.arc(x, y, R * 0.72, a1, a0, true);
    g.closePath();
    const col = i % 2 ? [232, 178, 58] : [31, 63, 191];
    const gr = g.createRadialGradient(x, y, R * 0.72, x, y, R);
    gr.addColorStop(0, `rgb(${col[0] * 1.15},${col[1] * 1.15},${col[2] * 1.15})`);
    gr.addColorStop(1, `rgb(${col[0] * 0.7},${col[1] * 0.7},${col[2] * 0.7})`);
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = '#141210';
    g.lineWidth = R * 0.05;
    g.stroke();
  }
  // petals: 8 lilac and coral lobes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = x + Math.cos(a) * R * 0.5;
    const py = y + Math.sin(a) * R * 0.5;
    g.beginPath();
    g.ellipse(px, py, R * 0.22, R * 0.14, a, 0, Math.PI * 2);
    const gr = g.createRadialGradient(px, py, 1, px, py, R * 0.22);
    gr.addColorStop(0, i % 2 ? '#FF8FA3' : '#C7A6FF');
    gr.addColorStop(1, i % 2 ? '#B8324E' : '#6A3FC4');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = '#141210';
    g.lineWidth = R * 0.045;
    g.stroke();
  }
  // the boss: the orb, in pearl glass
  const bg = g.createRadialGradient(x - R * 0.1, y - R * 0.12, R * 0.02, x, y, R * 0.3);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.3, MN.pearl);
  bg.addColorStop(0.7, MN.lilac);
  bg.addColorStop(1, MN.coral);
  g.beginPath();
  g.arc(x, y, R * 0.3, 0, Math.PI * 2);
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = '#141210';
  g.lineWidth = R * 0.06;
  g.stroke();
  // the eye-glint
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.ellipse(x - R * 0.11, y - R * 0.12, R * 0.07, R * 0.045, -0.6, 0, Math.PI * 2);
  g.fill();
  // the outer lead
  g.beginPath();
  g.arc(x, y, R, 0, Math.PI * 2);
  g.strokeStyle = '#141210';
  g.lineWidth = R * 0.07;
  g.stroke();
}

/** the photograph, painted once: the chapel wall, the window, the light on the pews, candles */
function paintPhoto() {
  const W = PHOTO.w * PHOTO.ppt;
  const H = PHOTO.h * PHOTO.ppt;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  // the whitewashed wall at dusk: warm where the glow reaches, cool in the corners
  const wall = g.createRadialGradient(W * 0.5, H * 0.36, W * 0.1, W * 0.5, H * 0.45, W * 0.95);
  wall.addColorStop(0, '#4E4542');
  wall.addColorStop(0.5, '#2A2529');
  wall.addColorStop(1, '#0E0C10');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  // limewash texture: blotches and a few cracks
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.02 + hash(i * 3.1) * 0.03})`;
    g.beginPath();
    g.ellipse(hash(i * 1.7) * W, hash(i * 2.3) * H * 0.75, 20 + hash(i * 4.1) * 90, 10 + hash(i * 5.3) * 50, hash(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  // the window's stone surround (a deep splayed reveal), then the glass
  const cx = W * 0.5;
  const top = H * 0.06;
  const bot = H * 0.7;
  const lw = W * 0.2;
  const gap = W * 0.075;
  const xs = [cx - lw / 2 - gap / 2, cx + lw / 2 + gap / 2];
  const roseR = W * 0.105;
  const roseY = top + roseR * 1.25;
  const lancTop = roseY + roseR * 0.55;
  // the reveal: a lighter stone band round the whole opening
  g.save();
  g.fillStyle = '#9C9283';
  g.beginPath();
  lancet(g, cx, top - W * 0.02, bot + W * 0.02, lw * 2 + gap + W * 0.09);
  g.fill();
  const rv = g.createLinearGradient(cx - lw * 1.6, 0, cx + lw * 1.6, 0);
  rv.addColorStop(0, 'rgba(0,0,0,0.45)');
  rv.addColorStop(0.5, 'rgba(0,0,0,0)');
  rv.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = rv;
  g.fill();
  // ashlar joints in the surround
  g.strokeStyle = 'rgba(40,34,30,0.35)';
  g.lineWidth = 2;
  for (let y = top; y < bot; y += W * 0.045) {
    g.beginPath();
    g.moveTo(cx - lw * 1.4, y);
    g.lineTo(cx + lw * 1.4, y);
    g.stroke();
  }
  g.restore();
  // the inner arch fill (the stone between the lancets and the rose: the tracery's plate)
  g.fillStyle = '#B4AA9A';
  g.beginPath();
  lancet(g, cx, top + W * 0.01, bot, lw * 2 + gap + W * 0.02);
  g.fill();
  // the lancets: glass fields under pointed arches, a medallion in each
  xs.forEach((x, i) => {
    g.save();
    lancet(g, x, lancTop, bot - W * 0.01, lw);
    g.clip();
    glassField(g, x - lw / 2 - 10, lancTop - 10, lw + 20, bot - lancTop + 20, lw * 0.155, 11 + i * 97);
    // a border of narrow pale strips just inside the stone (as real lancets have)
    g.restore();
    g.save();
    lancet(g, x, lancTop, bot - W * 0.01, lw);
    g.strokeStyle = '#DCCFA0';
    g.lineWidth = lw * 0.07;
    g.stroke();
    g.strokeStyle = '#141210';
    g.lineWidth = lw * 0.03;
    g.stroke();
    g.restore();
    medallion(g, x, lancTop + (bot - lancTop) * 0.52, lw * 0.38, i === 0 ? 'ask' : 'reply', 40 + i * 13);
  });
  roseWindow(g, cx, roseY, roseR);
  // the glow: the bright glass blooms in the photo (the sensor clips it)
  g.save();
  g.globalCompositeOperation = 'lighter';
  const bloom = g.createRadialGradient(cx, roseY, roseR * 0.2, cx, roseY, roseR * 2.6);
  bloom.addColorStop(0, 'rgba(255,200,230,0.1)');
  bloom.addColorStop(1, 'rgba(255,230,245,0)');
  g.fillStyle = bloom;
  g.fillRect(0, 0, W, H);
  for (const x of xs) {
    const b2 = g.createRadialGradient(x, (lancTop + bot) / 2, lw * 0.2, x, (lancTop + bot) / 2, lw * 1.6);
    b2.addColorStop(0, 'rgba(90,90,255,0.08)');
    b2.addColorStop(1, 'rgba(120,120,255,0)');
    g.fillStyle = b2;
    g.fillRect(0, 0, W, H);
  }
  g.restore();
  // the sill with candles
  const sillY = bot + W * 0.02;
  g.fillStyle = '#8E8576';
  g.fillRect(cx - lw * 1.5, sillY, lw * 3, W * 0.022);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(cx - lw * 1.5, sillY + W * 0.022, lw * 3, W * 0.012);
  for (let k = 0; k < 5; k++) {
    const x = cx - lw * 1.1 + k * lw * 0.55 + (hash(k) - 0.5) * 20;
    const ch = W * (0.035 + hash(k * 3.3) * 0.03);
    g.fillStyle = '#EDE3CF';
    g.fillRect(x - W * 0.008, sillY - ch, W * 0.016, ch);
    const fl = g.createRadialGradient(x, sillY - ch - W * 0.012, 1, x, sillY - ch - W * 0.012, W * 0.05);
    fl.addColorStop(0, 'rgba(255,214,140,0.9)');
    fl.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = fl;
    g.beginPath();
    g.arc(x, sillY - ch - W * 0.012, W * 0.05, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#FFF4D6';
    g.beginPath();
    g.ellipse(x, sillY - ch - W * 0.012, W * 0.004, W * 0.011, 0, 0, Math.PI * 2);
    g.fill();
  }
  // the floor and the pews (dark wood), the window's colours falling across their backs
  const floorY = H * 0.78;
  g.fillStyle = '#1A1514';
  g.fillRect(0, floorY, W, H - floorY);
  for (let r = 0; r < 3; r++) {
    const py = floorY + r * H * 0.075;
    const inset = (2 - r) * W * 0.04;
    // pew back: a rail with a highlight, two blocks either side of the aisle
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? inset - W * 0.05 : cx + W * 0.06;
      const x1 = side < 0 ? cx - W * 0.06 : W - inset + W * 0.05;
      g.fillStyle = '#2A1E18';
      g.fillRect(x0, py, x1 - x0, H * 0.05);
      g.fillStyle = '#5A4232';
      g.fillRect(x0, py, x1 - x0, H * 0.008);
    }
  }
  // the coloured light on the pews and floor (the window's colours, soft)
  g.save();
  g.globalCompositeOperation = 'screen';
  const pools: [number, number, string][] = [
    [0.34, 0.86, 'rgba(60,90,255,0.35)'],
    [0.46, 0.9, 'rgba(230,40,70,0.3)'],
    [0.6, 0.85, 'rgba(240,190,60,0.3)'],
    [0.7, 0.93, 'rgba(199,166,255,0.28)'],
    [0.28, 0.95, 'rgba(240,190,60,0.22)'],
  ];
  for (const [px, py, col] of pools) {
    const pg = g.createRadialGradient(px * W, py * H, 2, px * W, py * H, W * 0.14);
    pg.addColorStop(0, col);
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(px * W, py * H, W * 0.16, W * 0.06, -0.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // two people sitting quietly, seen from behind (silhouettes; no faces)
  for (const [px, s] of [
    [0.27, 1.0],
    [0.71, 0.92],
  ] as [number, number][]) {
    const hx = px * W;
    const hy = floorY - W * 0.005;
    g.fillStyle = '#0E0B0B';
    g.beginPath();
    g.ellipse(hx, hy - W * 0.07 * s, W * 0.03 * s, W * 0.036 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(hx - W * 0.075 * s, hy + W * 0.04);
    g.quadraticCurveTo(hx - W * 0.07 * s, hy - W * 0.03 * s, hx, hy - W * 0.035 * s);
    g.quadraticCurveTo(hx + W * 0.07 * s, hy - W * 0.03 * s, hx + W * 0.075 * s, hy + W * 0.04);
    g.closePath();
    g.fill();
    // rim light from the window on the hair
    g.strokeStyle = 'rgba(200,170,255,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(hx, hy - W * 0.07 * s, W * 0.03 * s, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
  // the phone camera: a soft vignette, the shadows' noise, a touch of flare streak from the rose
  const vg = g.createRadialGradient(W / 2, H * 0.42, W * 0.3, W / 2, H * 0.5, W * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const fs = g.createLinearGradient(0, roseY, W, roseY);
  fs.addColorStop(0, 'rgba(199,166,255,0)');
  fs.addColorStop(0.5, 'rgba(199,166,255,0.12)');
  fs.addColorStop(1, 'rgba(199,166,255,0)');
  g.fillStyle = fs;
  g.fillRect(0, roseY - 3, W, 6);
  g.restore();
  g.save();
  g.scale(PHOTO.ppt, PHOTO.ppt);
  grainRect(g, 0, 0, PHOTO.w, PHOTO.h, 0.22, 7, 0.6);
  g.restore();
  return cv;
}

/** the album's other photos: small painted thumbnails (candles, chairs, the window from the door) */
function thumb(c: C2, x: number, y: number, s: number, i: number) {
  c.save();
  rrect(c, x, y, s, s, 3);
  c.clip();
  const tones = ['#2A2230', '#33251E', '#1E2230', '#2E2A22', '#251E2A'];
  c.fillStyle = tones[i % tones.length];
  c.fillRect(x, y, s, s);
  if (i === 1) {
    // candles
    for (let k = 0; k < 4; k++) {
      const cx = x + s * (0.2 + k * 0.2);
      c.fillStyle = '#E8DCC4';
      c.fillRect(cx - 2, y + s * 0.55, 4, s * 0.3);
      c.fillStyle = 'rgba(255,200,120,0.85)';
      c.beginPath();
      c.arc(cx, y + s * 0.5, 4, 0, Math.PI * 2);
      c.fill();
    }
  } else if (i === 2) {
    // folding chairs in rows
    c.fillStyle = '#6A6470';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) c.fillRect(x + s * 0.1 + k * s * 0.17, y + s * (0.35 + r * 0.2), s * 0.1, s * 0.08);
  } else if (i === 3) {
    // a lectern with a tablet glowing lilac
    c.fillStyle = '#3E2E24';
    c.fillRect(x + s * 0.42, y + s * 0.45, s * 0.16, s * 0.45);
    c.fillStyle = MN.lilac;
    c.fillRect(x + s * 0.36, y + s * 0.36, s * 0.28, s * 0.12);
  } else {
    // the window from the door: small and bright
    c.fillStyle = 'rgba(120,110,255,0.8)';
    c.fillRect(x + s * 0.4, y + s * 0.2, s * 0.08, s * 0.35);
    c.fillRect(x + s * 0.52, y + s * 0.2, s * 0.08, s * 0.35);
    c.fillStyle = MN.lilac;
    c.beginPath();
    c.arc(x + s * 0.5, y + s * 0.15, s * 0.06, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** the tap target (pt) on the album's first photo, for the thumb */
/** the album grid's cell that holds the window photo (row-major, 0..8: the middle cell, within the thumb's reach) */
const WINDOW_CELL = 4;
/** the tap target (pt) on that cell, for the thumb */
export const CHAPEL_TAP = { x: 4 + 1 * 128 + 63, y: 110 + 1 * 128 + 63 };

export function drawChapel(c: C2, t: number, T: V2Times) {
  art ??= paintPhoto();
  const tTap = T.built - TAP_LEAD;
  const open = easeInOutCubic(clamp01((t - tTap) / OPEN));
  c.fillStyle = '#0B0A0E';
  c.fillRect(0, 0, PT_W, PT_H);
  statusBar(c);
  // the album header
  label(c, '‹', 18, 74, 20, { id: 'mini/v2/chapel/back', size: 26, weight: 500, color: MN.lilac });
  label(c, V2.chapel.album, PT_W / 2, 70, 300, { id: 'mini/v2/chapel/album', size: 16, weight: 700, color: MN.uiWhite, align: 'center' });
  label(c, V2.chapel.from, PT_W / 2, 90, 300, { id: 'mini/v2/chapel/from', size: 12, weight: 500, color: MN.uiGrey, align: 'center' });
  // the grid (fades back as the photo opens)
  const gx = 4;
  const gy = 110;
  const s = (PT_W - gx * 2 - 4) / 3;
  c.save();
  c.globalAlpha = 1 - open * 0.85;
  for (let i = 0; i < 9; i++) if (i !== WINDOW_CELL) thumb(c, gx + (i % 3) * (s + 2), gy + Math.floor(i / 3) * (s + 2), s, i + 1);
  c.restore();
  // the window photo: from its grid cell to full width, under the header
  const from = { x: gx + (WINDOW_CELL % 3) * (s + 2), y: gy + Math.floor(WINDOW_CELL / 3) * (s + 2), w: s, h: s };
  const to = { x: 0, y: 108, w: PHOTO.w, h: PHOTO.w };
  const r = { x: lerp(from.x, to.x, open), y: lerp(from.y, to.y, open), w: lerp(from.w, to.w, open), h: lerp(from.h, to.h, open) };
  c.save();
  rrect(c, r.x, r.y, r.w, r.h, lerp(3, 0, open));
  c.clip();
  // cover-fit the 4:5 photo into the (square → 4:5) rect, with a slow push (the Photos app's own drift)
  const push = 1 + 0.05 * smooth(clamp01((t - tTap) / 3.5));
  const sc = Math.max(r.w / PHOTO.w, r.h / PHOTO.h) * push;
  const dw = PHOTO.w * sc;
  const dh = PHOTO.h * sc;
  c.drawImage(art, r.x + (r.w - dw) / 2, r.y + (r.h - dh) * 0.35, dw, dh);
  // the candles flicker a touch (a live photo)
  c.restore();
  // the date under the photo, and the message on "didn't"
  if (open > 0.5) label(c, V2.chapel.date, 20, 512, 300, { id: 'mini/v2/chapel/date', size: 13, weight: 500, color: MN.uiGrey });
  const b: Banner = { app: V2.chapel.msgApp, title: V2.chapel.msgTitle, body: V2.chapel.msgBody, t0: T.didnt - 0.05, icon: 'messages' };
  const kb = clamp01((t - b.t0) / 0.5);
  if (kb > 0) {
    const e = easeOutBack(kb, 1.1);
    c.save();
    c.translate(0, (1 - e) * -140);
    // (solid from its first frames: at half opacity the album's header showed through its words)
    c.globalAlpha = smooth(kb * 8);
    // an opaque backing: the album header must not show through the banner's frosted glass
    rrect(c, 10, 50, 370, 96, 22);
    c.fillStyle = '#1D1B25';
    c.fill();
    // while it slides down from above the screen (as iOS banners do) its words are meant to be cut by the
    // screen's top edge: exempt from the text-fit audit only until it lands
    const draw = () => banner(c, { x: 10, y: 50, w: 370, h: 96 }, b, t, { id: 'mini/v2/chapel/msg' });
    if (kb < 1) withoutTextAudit(draw);
    else draw();
    c.restore();
  }
  const kc = clamp01((t - (T.church + 0.5)) / 0.45);
  captionCard(c, V2.chapel.caption, { x: 16, y: CAPTION_Y, w: 358, h: 74 }, kc, { id: 'mini/v2/chapel/caption' });
}
