import * as THREE from 'three';
import { Art, BOOK } from '../../../heroes/popup.ts';
import { hash, noise1 } from '../../../kit/anim.ts';
import { BRIDGE } from '../copy.ts';

/**
 * The illustrations of the pop-up book of deep time: every page print and
 * every cut-out piece, drawn once with Canvas2D as engraving data (tone,
 * hatch angle, solid strokes, silhouette) plus a watercolour wash and an
 * animation mask. Coordinates are physical units, origin bottom-left, y up.
 *
 * Page prints: a near page (the ground of the scene) has its art bottom at
 * the outer edge nearest the camera and its top at the spine; a far page
 * (the sky) has its bottom at the spine.
 *
 * The words drawn here (the cover, the page numbers, the storybook text and
 * its stamp) come from copy.ts (BRIDGE); they are drawn once, at setup.
 */

export type Tex2 = { ink: THREE.DataTexture; wash: THREE.DataTexture; phase: THREE.DataTexture };

const PPU_PAGE = 520;
const PPU_CARD = 600;

const poly = (pts: [number, number][]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};
const pline = (pts: [number, number][]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  return p;
};
const rect = (x: number, y: number, w: number, h: number) => {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
};
const ellipse = (x: number, y: number, rx: number, ry: number, a0 = 0, a1 = Math.PI * 2) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, a0, a1);
  return p;
};
/** silhouette under a crest line f(x) from x0 to x1 down to y = base */
const under = (f: (x: number) => number, x0: number, x1: number, base = 0, n = 400) => {
  const pts: [number, number][] = [[x0, base]];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push([x, f(x)]);
  }
  pts.push([x1, base]);
  return poly(pts);
};
const crest = (f: (x: number) => number, x0: number, x1: number, n = 400) => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push([x, f(x)]);
  }
  return pline(pts);
};
const fbm1 = (x: number, seed: number) => noise1(x, seed) * 0.6 + noise1(x * 2.3, seed + 3) * 0.28 + noise1(x * 5.1, seed + 7) * 0.12;

/**
 * text in unit coordinates (the art's transform is y-up, so draw in pixel space).
 * Big sizes are drawn at 96 px and scaled: Fraunces' optical-size axis grows odd
 * display alternates (a dotted capital I) at very large pixel sizes.
 */
function text(art: Art, c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, font: string, align: CanvasTextAlign = 'center', track = 0, fill = '#fff') {
  const kx = c.canvas.width / art.w;
  const ky = c.canvas.height / art.h;
  const px = size * ky;
  const base = Math.min(px, 96);
  const sc = px / base;
  c.save();
  c.setTransform(sc, 0, 0, sc, x * kx, c.canvas.height - y * ky);
  c.font = font.replace('{px}', `${base.toFixed(1)}px`);
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${(track * base).toFixed(2)}px`;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.fillStyle = fill;
  c.fillText(s, 0, 0);
  c.restore();
}

/**
 * per-pixel tone and hatch PHASE over a region (the engraving lines are the
 * phase's iso-lines, in units), only where the silhouette (or the page) has
 * paper: fn returns [tone, phase] or null to leave the pixel.
 */
function field(art: Art, x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => [number, number] | null, requireAlpha = true) {
  const kx = art.pw / art.w;
  const ky = art.ph / art.h;
  const px0 = Math.max(0, Math.floor(x0 * kx));
  const px1 = Math.min(art.pw, Math.ceil(x1 * kx));
  const py0 = Math.max(0, Math.floor(art.ph - y1 * ky));
  const py1 = Math.min(art.ph, Math.ceil(art.ph - y0 * ky));
  const W = px1 - px0;
  const H = py1 - py0;
  if (W <= 0 || H <= 0) return;
  const T = art.tone.getImageData(px0, py0, W, H);
  const Al = requireAlpha ? art.alpha.getImageData(px0, py0, W, H).data : null;
  for (let j = 0; j < H; j++) {
    const uy = (art.ph - (py0 + j + 0.5)) / ky;
    for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 4;
      if (Al && Al[k] < 8) continue;
      const ux = (px0 + i + 0.5) / kx;
      const r = fn(ux, uy);
      if (!r) continue;
      const t = Math.round(Math.max(0, Math.min(1, r[0])) * 255);
      T.data[k] = T.data[k + 1] = T.data[k + 2] = t;
      art.phase[(py0 + j) * art.pw + px0 + i] = r[1];
    }
  }
  art.tone.putImageData(T, px0, py0);
}
const linPhase = (a: number, x: number, y: number) => -Math.sin(a) * x + Math.cos(a) * y;

/** a storybook frame: double rule with corner dots */
function border(art: Art, inset: number, w: number, h: number) {
  art.line(rect(inset, inset, w - inset * 2, h - inset * 2), 0.007);
  art.line(rect(inset + 0.035, inset + 0.035, w - inset * 2 - 0.07, h - inset * 2 - 0.07), 0.0028);
  for (const [x, y] of [
    [inset, inset],
    [w - inset, inset],
    [inset, h - inset],
    [w - inset, h - inset],
  ])
    art.ink(ellipse(x, y, 0.018, 0.018));
}

// ============================================================== the cover
/** cover outside: R = deboss depth, G = foil (packed through the tone / angle channels) */
export function coverArt(): Tex2 {
  const w = BOOK.CW;
  const h = BOOK.CD;
  const art = new Art(w, h, 520, 0.1, true);
  // here the angle canvas carries the foil mask: start it empty
  art.ang.save();
  art.ang.setTransform(1, 0, 0, 1, 0, 0);
  art.ang.fillStyle = '#000';
  art.ang.fillRect(0, 0, art.pw, art.ph);
  art.ang.restore();
  const both = (fn: (c: CanvasRenderingContext2D) => void) => {
    fn(art.tone);
    fn(art.ang);
  };
  both((c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.02;
    c.strokeRect(0.17, 0.17, w - 0.34, h - 0.34);
    c.lineWidth = 0.007;
    c.strokeRect(0.25, 0.25, w - 0.5, h - 0.5);
    // corner fleurons
    for (const [x, y, sx, sy] of [
      [0.25, 0.25, 1, 1],
      [w - 0.25, 0.25, -1, 1],
      [0.25, h - 0.25, 1, -1],
      [w - 0.25, h - 0.25, -1, -1],
    ]) {
      c.beginPath();
      c.arc(x + sx * 0.1, y + sy * 0.1, 0.07, 0, Math.PI * 2);
      c.lineWidth = 0.01;
      c.stroke();
      c.beginPath();
      c.arc(x + sx * 0.1, y + sy * 0.1, 0.025, 0, Math.PI * 2);
      c.fillStyle = '#fff';
      c.fill();
    }
    // a rule with a diamond between the lines of the title
    c.lineWidth = 0.008;
    c.stroke(pline([[w / 2 - 0.95, 1.14], [w / 2 + 0.95, 1.14]]));
    c.lineWidth = 0.004;
    c.stroke(pline([[w / 2 - 0.7, 1.1], [w / 2 + 0.7, 1.1]]));
  });
  const spaced = (c: CanvasRenderingContext2D, str: string, y: number, size: number, track: number) => {
    const kx = c.canvas.width / art.w;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const px = size * kx;
    const base = Math.min(px, 96);
    c.font = `600 ${base.toFixed(1)}px "Fraunces"`;
    const ws = [...str].map((ch) => (c.measureText(ch).width * px) / base + (ch === ' ' ? 0 : track * px));
    const tw = ws.reduce((a, b) => a + b, 0) - track * px;
    c.restore();
    let x = w / 2 - tw / kx / 2;
    [...str].forEach((ch, i) => {
      if (ch !== ' ') text(art, c, ch, x, y, size, '600 {px} "Fraunces"', 'left', 0);
      x += ws[i] / kx;
    });
  };
  for (const c of [art.tone, art.ang]) {
    spaced(c, BRIDGE.cover.line1, 1.42, 0.44, 0.06);
    spaced(c, BRIDGE.cover.line2, 0.6, 0.44, 0.14);
    text(art, c, BRIDGE.cover.sub, w / 2, 0.36, 0.085, 'italic 400 {px} "Fraunces"', 'center', 0.02);
  }
  return art.build();
}

/**
 * an engraver's cloud: puffs drawn in order, each stroked then its inside
 * erased, so only the outline of the union (and the overlaps in front) remain
 */
function puffInk(art: Art, puffs: [number, number, number][], lw: number, ink = 0.9) {
  for (const [x, y, r] of puffs) art.line(ellipse(x, y, r, r * 0.86), lw, ink);
  art.str.fillStyle = '#000';
  for (const [x, y, r] of puffs) art.str.fill(ellipse(x, y, r - lw * 0.55, r * 0.86 - lw * 0.55));
}

// ============================================================== skies (far pages: bottom = spine)
function clouds(art: Art, list: { x: number; y: number; len: number; hgt: number; seed: number }[], tone = 0.05, anim = 0.55) {
  for (const cl of list) {
    const n = Math.max(5, Math.round(cl.len / (cl.hgt * 0.6)));
    const puffs: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const r = cl.hgt * (0.4 + 0.6 * Math.sin(Math.PI * u)) * (0.8 + 0.4 * hash(cl.seed + i * 3.1));
      puffs.push([cl.x - cl.len / 2 + cl.len * u, cl.y + r * 0.3, r]);
    }
    // a second, higher row of billows in the middle
    for (let i = 1; i < n - 1; i += 2) {
      const [x, y, r] = puffs[i];
      puffs.push([x + r * 0.3, y + r * 0.55, r * 0.7]);
    }
    const p = new Path2D();
    for (const [x, y, r] of puffs) p.ellipse(x, y, r, r * 0.86, 0, 0, Math.PI * 2);
    art.shape(p, { tone, angle: 0.02, anim });
    // flat base
    art.str.fillStyle = '#000';
    puffInk(art, puffs, 0.005);
    art.line(pline([[cl.x - cl.len / 2, cl.y - cl.hgt * 0.15], [cl.x + cl.len / 2, cl.y - cl.hgt * 0.15]]), 0.003, 0.6);
    // shading strokes under each puff
    for (const [x, y, r] of puffs.slice(0, n)) art.line(ellipse(x + r * 0.15, y - r * 0.1, r * 0.7, r * 0.45, Math.PI * 1.1, Math.PI * 1.7), 0.0025, 0.55);
  }
}

/** F1: the primordial sky (inside of the cover): every sky pixel is animated (rust -> blue) */
export function sky1Art(): Tex2 {
  const w = BOOK.CW;
  const h = BOOK.CD;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  art.shape(rect(0, 0, w, h), {
    tone: (c) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, Art.g(0.16));
      g.addColorStop(0.5, Art.g(0.32));
      g.addColorStop(1, Art.g(0.6));
      return g;
    },
    angle: 0,
    anim: 1,
  });
  // the young sun, low
  const sx = 1.05;
  const sy = 1.2;
  art.shape(ellipse(sx, sy, 0.24, 0.24), { tone: 0, anim: 0.15, wash: '#f3e3c2' });
  art.line(ellipse(sx, sy, 0.24, 0.24), 0.006);
  art.line(ellipse(sx, sy, 0.3, 0.3), 0.0025, 0.7);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = 0.34;
    const r1 = 0.34 + (i % 2 ? 0.08 : 0.16);
    art.line(pline([[sx + Math.cos(a) * r0, sy + Math.sin(a) * r0], [sx + Math.cos(a) * r1, sy + Math.sin(a) * r1]]), 0.004, 0.8);
  }
  clouds(art, [
    { x: 2.9, y: 1.72, len: 1.5, hgt: 0.16, seed: 1 },
    { x: 1.6, y: 2.2, len: 1.2, hgt: 0.12, seed: 2 },
    { x: 3.6, y: 2.35, len: 0.9, hgt: 0.1, seed: 3 },
    { x: 0.7, y: 1.72, len: 0.8, hgt: 0.1, seed: 4 },
    { x: 2.3, y: 0.95, len: 1.1, hgt: 0.09, seed: 5 },
  ]);
  // birdless, lifeless: a few streaks of volcanic haze
  for (let i = 0; i < 9; i++) {
    const y = 0.5 + i * 0.2 + hash(i) * 0.1;
    const x0 = hash(i + 10) * 3.2;
    art.line(crest((x) => y + 0.015 * Math.sin(x * 7 + i), x0, x0 + 0.5 + hash(i + 20) * 0.8, 60), 0.0025, 0.55);
  }
  return art.build();
}

export function sky2Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  art.shape(rect(0, 0, w, h), {
    tone: (c) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, Art.g(0.06));
      g.addColorStop(1, Art.g(0.38));
      return g;
    },
    angle: 0,
    wash: (c) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#d7e6ea');
      g.addColorStop(1, '#8fb4d6');
      return g;
    },
  });
  clouds(
    art,
    [
      { x: 1.0, y: 1.45, len: 1.3, hgt: 0.26, seed: 11 },
      { x: 3.1, y: 1.8, len: 1.6, hgt: 0.3, seed: 12 },
      { x: 2.1, y: 2.3, len: 0.9, hgt: 0.14, seed: 13 },
      { x: 3.7, y: 1.05, len: 0.8, hgt: 0.14, seed: 14 },
    ],
    0.02,
    0,
  );
  // a flight of nothing yet: no birds. A soft sun behind cloud
  art.line(ellipse(3.4, 2.15, 0.14, 0.14), 0.004, 0.7);
  return art.build();
}

export function sky3Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  const sx = 2.6;
  const sy = 0.55;
  art.shape(rect(0, 0, w, h), {
    tone: 0.2,
    wash: (c) => {
      const g = c.createRadialGradient(sx, sy, 0.2, sx, sy, 3.2);
      g.addColorStop(0, '#f7e9bf');
      g.addColorStop(0.4, '#ecd08c');
      g.addColorStop(1, '#cfa867');
      return g;
    },
  });
  // engraved sun rays: hatch lines radiate from the sun, thicker far from it
  field(
    art,
    0,
    0,
    w,
    h,
    (x, y) => {
      const dx = x - sx;
      const dy = y - sy;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const band = 0.5 + 0.5 * Math.cos(a * 18);
      const tone = r < 0.36 ? 0 : Math.min(0.5, 0.06 + r * 0.12) * (0.55 + 0.45 * band);
      return [tone, a * 0.35];
    },
    false,
  );
  art.shape(ellipse(sx, sy, 0.34, 0.34), { tone: 0, wash: '#fbf3dc' });
  art.line(ellipse(sx, sy, 0.34, 0.34), 0.006);
  art.line(ellipse(sx, sy, 0.4, 0.4), 0.0025, 0.6);
  clouds(
    art,
    [
      { x: 0.9, y: 1.7, len: 1.4, hgt: 0.14, seed: 21 },
      { x: 3.4, y: 2.1, len: 1.1, hgt: 0.12, seed: 22 },
    ],
    0.03,
    0,
  );
  // birds: a few engraved ticks
  for (let i = 0; i < 7; i++) {
    const bx = 1.2 + hash(i * 3.3) * 2.2;
    const by = 1.3 + hash(i * 7.1) * 0.9;
    const s = 0.04 + hash(i) * 0.03;
    art.line(pline([[bx - s, by + s * 0.35], [bx, by], [bx + s, by + s * 0.4]]), 0.004);
  }
  return art.build();
}

// ============================================================== grounds (near pages: bottom = outer edge)
const TEXT_TOP = 0.74; // art y above which the scene is printed (below: text and page number)

function pageNumber(art: Art, num: string, sub: string) {
  const w = art.w;
  text(art, art.str, num, w / 2, 0.24, 0.12, '500 {px} "Fraunces"', 'center', 0.02);
  text(art, art.str, sub, w / 2, 0.15, 0.052, 'italic 400 {px} "Fraunces"', 'center', 0.12);
  art.line(pline([[w / 2 - 0.62, 0.285], [w / 2 - 0.42, 0.285]]), 0.003);
  art.line(pline([[w / 2 + 0.42, 0.285], [w / 2 + 0.62, 0.285]]), 0.003);
}

export function ground1Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  // the shallow sea (toward the spine)
  art.shape(rect(0, 1.25, w, h - 1.25), { tone: 0.24, angle: 0.03, wash: '#a4bdb5' });
  for (let r = 0; r < 26; r++) {
    const y = 1.32 + r * 0.05;
    for (let k = 0; k < 14; k++) {
      const x = (k + hash(r * 17 + k) * 0.8) * 0.32;
      art.line(ellipse(x, y, 0.05, 0.012, Math.PI * 1.05, Math.PI * 1.95), 0.0035, 0.8);
    }
  }
  // the shore: wet sand and pebbles
  const shore = (x: number) => 1.25 + 0.06 * Math.sin(x * 2.2) + 0.03 * fbm1(x * 3, 2);
  art.shape(under(shore, 0, w, TEXT_TOP - 0.02), { tone: 0.12, angle: 0.55, wash: '#dcc9a6' });
  art.line(crest(shore, 0, w), 0.006);
  art.line(crest((x) => shore(x) - 0.035, 0, w), 0.0025, 0.6);
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 2.1) * w;
    const y = TEXT_TOP + 0.05 + hash(i * 5.7) * 0.4;
    const r = 0.012 + hash(i * 9.3) * 0.02;
    art.shape(ellipse(x, y, r * 1.4, r), { tone: 0.35, angle: 0.8 });
    art.line(ellipse(x, y, r * 1.4, r), 0.003);
  }
  // printed microbial mats in the shallows (blue-green)
  for (let i = 0; i < 16; i++) {
    const x = 0.2 + hash(i * 3.7 + 1) * (w - 0.4);
    const y = 1.3 + hash(i * 1.3 + 2) * 0.35;
    const p = ellipse(x, y, 0.08 + hash(i) * 0.1, 0.03 + hash(i + 4) * 0.03);
    art.shape(p, { tone: 0.3, angle: 1.2, wash: '#5f9c86' });
  }
  art.blurWash(2);
  border(art, 0.09, w, h);
  pageNumber(art, BRIDGE.pages[0].label, BRIDGE.yearsAgo);
  return art.build();
}

export function ground2Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  // bare rock plates: a Voronoi of cracks, each plate hatched at its own angle
  const seeds: [number, number, number][] = [];
  for (let i = 0; i < 70; i++) seeds.push([hash(i * 1.7) * w, TEXT_TOP + hash(i * 4.1) * (h - TEXT_TOP), hash(i * 9.9) * Math.PI]);
  field(
    art,
    0,
    TEXT_TOP,
    w,
    h,
    (x, y) => {
      let b = 0;
      let d0 = 1e9;
      let d1 = 1e9;
      for (let i = 0; i < seeds.length; i++) {
        const d = (x - seeds[i][0]) ** 2 + ((y - seeds[i][1]) * 1.4) ** 2;
        if (d < d0) {
          d1 = d0;
          d0 = d;
          b = i;
        } else if (d < d1) d1 = d;
      }
      const edge = Math.sqrt(d1) - Math.sqrt(d0);
      const crack = edge < 0.008 ? 0.95 : 0;
      return [Math.max(crack, 0.14 + 0.18 * hash(b * 3.3)), linPhase(seeds[b][2], x, y)];
    },
    false,
  );
  art.shape(rect(0, TEXT_TOP, w, h - TEXT_TOP), { wash: '#8f8c86', anim: 1 });
  art.blurWash(2);
  border(art, 0.09, w, h);
  pageNumber(art, BRIDGE.pages[1].label, BRIDGE.yearsAgo);
  return art.build();
}

export function ground3Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  // ploughed and sown: furrows across the page
  art.shape(rect(0, TEXT_TOP, w, h - TEXT_TOP), { tone: 0.18, angle: 0, wash: '#cdb57e' });
  for (let r = 0; r < 34; r++) {
    const y = TEXT_TOP + 0.04 + r * 0.054;
    art.line(crest((x) => y + 0.006 * Math.sin(x * 5 + r), 0.1, w - 0.1, 120), 0.006, 0.9);
    art.line(crest((x) => y - 0.014 + 0.006 * Math.sin(x * 5 + r), 0.1, w - 0.1, 120), 0.0022, 0.6);
  }
  border(art, 0.09, w, h);
  pageNumber(art, BRIDGE.pages[2].label, BRIDGE.yearsAgo);
  return art.build();
}

export function ground4Art(): Tex2 {
  const w = BOOK.W;
  const h = BOOK.D;
  const art = new Art(w, h, PPU_PAGE, 0.25, true);
  border(art, 0.09, w, h);
  pageNumber(art, BRIDGE.pages[3].label, '');
  return art.build();
}

export function blankArt(w = BOOK.W, h = BOOK.D): Tex2 {
  const art = new Art(w, h, 64, 0.25, true);
  return art.build();
}

// ============================================================== spread 1: the primordial shore
export function volcanoArt(w: number, h: number): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const cones = [
    { x: 0.55, hh: 0.5, s: 0.9 },
    { x: 1.25, hh: 0.34, s: 1.1 },
    { x: 2.05, hh: 0.74, s: 0.85 },
    { x: 2.75, hh: 0.4, s: 1.2 },
    { x: 3.4, hh: 0.6, s: 0.95 },
  ];
  const f = (x: number) => {
    let y = 0.1 + 0.03 * fbm1(x * 3, 1);
    for (const c of cones) {
      const d = Math.abs(x - c.x);
      let cy = c.hh - d * c.s * (1 + 0.3 * fbm1(x * 6 + c.x, 5));
      // crater notch
      if (d < 0.06) cy -= 0.03 * (1 - d / 0.06);
      y = Math.max(y, cy);
    }
    return y + 0.012 * fbm1(x * 14, 9);
  };
  art.shape(under(f, 0, w, 0), { alpha: 1, wash: '#8f7a6a' });
  // shade by slope: faces turned from the lamp (upper left) get dense hatching along the slope
  field(art, 0, 0, w, h, (x, y) => {
    const top = f(x);
    if (y > top + 0.002) return null;
    const sl = (f(x + 0.004) - f(x - 0.004)) / 0.008;
    const depth = top - y;
    const lit = Math.max(0, Math.min(1, 0.5 + sl * 0.35));
    const tone = 0.62 - 0.42 * lit + Math.min(0.2, depth * 0.35);
    // lines run parallel to the crest, relaxing to level toward the foot
    return [tone, depth * 0.85 + (top - 0.4) * 0.15];
  });
  // contour strokes following the crest
  for (let k = 1; k < 7; k++) {
    art.line(crest((x) => f(x) - k * 0.055 - 0.01 * fbm1(x * 5, k), 0, w), 0.0028, 0.8);
  }
  art.line(crest(f, 0, w), 0.006);
  // a thread of glowing lava? no: a cold, lifeless ridge. A few boulders at the foot
  art.blurWash(1);
  return art.build();
}

/** smoke from the two big craters: billowing columns, a separate card (smoke casts no shadow) */
export function plumeArt(w: number, h: number, craters: { x: number; y: number }[]): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  craters.forEach((cr, ci) => {
    const n = 22;
    const puffs: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const r = 0.03 * (1 + u * 3.0) * (0.75 + 0.5 * hash(i * 3.1 + ci * 9));
      const side = (i % 2 ? 1 : -1) * r * (0.35 + 0.3 * hash(i * 7.7 + ci));
      const cx = cr.x + 0.42 * u * u + side;
      const cy = cr.y + u * (h - cr.y - r * 1.05) + (hash(i * 5.3) - 0.5) * r * 0.5;
      puffs.push([cx, cy, r]);
      // cauliflower: satellite puffs around the column
      if (i > 3) puffs.push([cx - side * 1.6, cy + r * (0.2 + 0.4 * hash(i)), r * (0.45 + 0.25 * hash(i * 2.2 + ci))]);
    }
    const p = new Path2D();
    for (const [cx, cy, r] of puffs) p.ellipse(cx, cy, r, r * 0.86, 0, 0, Math.PI * 2);
    art.shape(p, { alpha: 1, tone: 0.18, angle: 0.35, wash: '#9d928a' });
    puffInk(art, puffs, 0.0045);
    // billow curls inside, and shade on the lee side
    for (let i = 3; i < puffs.length; i += 2) {
      const [cx, cy, r] = puffs[i];
      art.line(ellipse(cx - r * 0.2, cy + r * 0.05, r * 0.42, r * 0.32, Math.PI * 0.15, Math.PI * 1.2), 0.0028, 0.6);
    }
    art.tone.save();
    art.tone.clip(p);
    const sg = art.tone.createLinearGradient(cr.x - 0.2, 0, cr.x + 0.6, 0);
    sg.addColorStop(0, Art.g(0.1));
    sg.addColorStop(1, Art.g(0.5));
    art.tone.fillStyle = sg;
    art.tone.fill(p);
    art.tone.restore();
  });
  art.blurWash(1);
  return art.build();
}

export function wavesArt(w: number, h: number, seed = 0): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const n = Math.max(6, Math.round(w / 0.16));
  const step = w / n;
  // a row of curling crests (each a swell rising to a hooked lip), engraved like an old print
  const crestY = h * 0.7;
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i < n; i++) {
    const x0 = i * step;
    const amp = h * (0.18 + 0.08 * hash(i * 3.3 + seed));
    for (let q = 0; q <= 12; q++) {
      const u = q / 12;
      // swell: slow rise, steep front, then the lip
      const y = crestY - amp + amp * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15) * 0.5), 2.2) * (u < 0.87 ? 1 : 1 - (u - 0.87) * 6);
      pts.push([x0 + u * step, y]);
    }
  }
  pts.push([w, 0]);
  const body = poly(pts);
  art.shape(body, { alpha: 1, tone: 0.36, angle: 0.0, wash: '#4f8a8c' });
  for (let i = 0; i < n; i++) {
    const x0 = i * step;
    const amp = h * (0.18 + 0.08 * hash(i * 3.3 + seed));
    const lx = x0 + step * 0.87;
    const ly = crestY;
    // the hooked lip curling over, and foam beneath it
    const lip = new Path2D();
    lip.moveTo(lx - step * 0.25, ly - amp * 0.2);
    lip.quadraticCurveTo(lx, ly + amp * 0.25, lx + step * 0.1, ly - amp * 0.25);
    lip.quadraticCurveTo(lx + step * 0.12, ly - amp * 0.55, lx + step * 0.02, ly - amp * 0.5);
    art.line(lip, 0.0045);
    art.shape(ellipse(lx + step * 0.04, ly - amp * 0.62, step * 0.12, amp * 0.18), { tone: 0.0, wash: '#e8efe9' });
    // swell lines following each wave's back
    for (let k = 1; k < 4; k++) {
      const sw = new Path2D();
      sw.moveTo(x0 + step * 0.05, crestY - amp - k * h * 0.12);
      sw.quadraticCurveTo(x0 + step * 0.55, crestY - amp * 0.6 - k * h * 0.12, lx - step * 0.05 * k, ly - amp * 0.35 - k * h * 0.12);
      art.line(sw, 0.0026, 0.8);
    }
  }
  art.line(pline(pts.slice(1, -1)), 0.005);
  return art.build();
}

export interface Dome {
  x: number;
  w: number;
  h: number;
  kind: 0 | 1 | 2;
}
/** stromatolites: layered domes of rock built by microbial mats, living blue-green caps */
export function stromatoliteArt(w: number, h: number, domes: Dome[], seed: number): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  // profile of a dome: y(x) over its footprint (kind 0 low dome, 1 column with rounded head, 2 cabbage)
  const prof = (d: Dome, x: number) => {
    const u = (x - d.x) / (d.w / 2);
    if (Math.abs(u) >= 1) return -1;
    const wob = (0.022 * Math.sin(u * 5 + d.x * 7) + 0.008 * Math.sin(u * 13 + d.x)) * Math.sqrt(1 - u * u);
    if (d.kind === 0) return d.h * (Math.pow(1 - u * u, 0.42) + wob);
    if (d.kind === 1) return d.h * (Math.pow(1 - Math.pow(Math.abs(u), 3.2), 0.3) + wob);
    return d.h * (Math.pow(1 - Math.pow(Math.abs(u), 2.2), 0.36) * (1 + 0.06 * Math.cos(u * 6)) + wob);
  };
  const outline = (d: Dome) => {
    const pts: [number, number][] = [];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const x = d.x - d.w / 2 + (d.w * i) / n;
      pts.push([x, Math.max(0, prof(d, x))]);
    }
    return poly(pts);
  };
  for (const d of domes) art.shape(outline(d), { alpha: 1, tone: 0.3, angle: 0, wash: '#9c8062' });
  // shading: dark away from the lamp (right) and toward the waterline; hatch follows the laminae
  field(art, 0, 0, w, h, (x, y) => {
    let best: Dome | null = null;
    for (const d of domes) if (Math.abs(x - d.x) < d.w / 2 && y <= prof(d, x) + 0.003) best = d;
    if (!best) return null;
    const u = (x - best.x) / (best.w / 2);
    const top = prof(best, x);
    const sl = (prof(best, x + 0.004) - prof(best, x - 0.004)) / 0.008;
    const lit = Math.max(0, Math.min(1, 0.6 - u * 0.55 + (y / best.h) * 0.25));
    const stip = hash(Math.floor(x * 300) * 7.1 + Math.floor(y * 300) * 3.3) > 0.82 ? 0.25 : 0;
    const tone = Math.min(0.85, 0.7 - 0.55 * lit + stip * (1 - lit) + Math.max(0, 0.15 - y) * 1.5);
    void sl;
    // hatch parallel to the dome's own profile: the layers of the rock
    return [tone, top * (1 - 0.25 * (top - y) / best.h) - y];
  });
  for (const d of domes) {
    // laminae: the dome's own profile stacked downward, clipped to the silhouette (layered rock)
    art.str.save();
    art.str.clip(outline(d));
    for (let k = 1; k < 30; k++) {
      const dy = k * (0.022 + 0.006 * hash(k * 1.7 + d.x * 9 + seed));
      const pts: [number, number][] = [];
      for (let i = 0; i <= 60; i++) {
        const x = d.x - d.w / 2 + (d.w * i) / 60;
        pts.push([x, prof(d, x) * (1 - dy / d.h * 0.25) - dy]);
      }
      art.str.strokeStyle = Art.g(0.9);
      art.str.lineWidth = 0.0032;
      art.str.stroke(pline(pts));
    }
    art.str.restore();
    art.line(outline(d), 0.0065);
    // the living mat: a dark blue-green skin over the crown, stippled with cells
    const skin = new Path2D();
    const pts: [number, number][] = [];
    const n = 50;
    for (let i = 0; i <= n; i++) {
      const x = d.x - d.w / 2 + (d.w * i) / n;
      pts.push([x, prof(d, x) + 0.004]);
    }
    for (let i = n; i >= 0; i--) {
      const x = d.x - d.w / 2 + (d.w * i) / n;
      const th = (0.03 + 0.012 * Math.sin(i * 0.25 + d.x * 5)) * (0.35 + 0.65 * Math.pow(Math.max(0, prof(d, x)) / d.h, 3));
      pts.push([x, prof(d, x) - th]);
    }
    pts.forEach(([x, y], i) => (i ? skin.lineTo(x, y) : skin.moveTo(x, y)));
    skin.closePath();
    art.shape(skin, { tone: 0.12, angle: 0, wash: '#1f7a64' });
    for (let q = 0; q < 40; q++) {
      const xx = d.x - d.w * 0.45 + d.w * 0.9 * hash(q * 1.3 + d.x * 5 + seed);
      const yy = prof(d, xx) - 0.012 * hash(q * 2.7 + d.x);
      if (yy > 0) art.ink(ellipse(xx, yy, 0.0035, 0.0035), 0.85);
    }
    art.line(skin, 0.002, 0.7);
  }
  art.blurWash(1);
  return art.build();
}

/** a microbial mat lying on the page: irregular skin with cells */
export function matArt(w: number, h: number, seed: number, color: string): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const pts: [number, number][] = [];
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.42 + 0.08 * Math.sin(a * 3 + seed) + 0.06 * fbm1(i * 0.4, seed);
    pts.push([w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h]);
  }
  const blob = poly(pts);
  art.shape(blob, { alpha: 1, tone: 0.3, angle: seed, wash: color });
  for (let i = 0; i < 60; i++) {
    const a = hash(i * 1.3 + seed) * Math.PI * 2;
    const r = Math.sqrt(hash(i * 2.9 + seed)) * 0.36;
    art.line(ellipse(w / 2 + Math.cos(a) * r * w, h / 2 + Math.sin(a) * r * h, 0.008, 0.006), 0.003, 0.8);
  }
  art.line(blob, 0.004);
  return art.build();
}

// ============================================================== spread 2: stone to forest
export function mountainsArt(w: number, h: number, seed: number, peaks: { x: number; hh: number; s: number }[], treeLine: number): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const f = (x: number) => {
    let y = h * 0.18 + 0.03 * fbm1(x * 3, seed);
    for (const p of peaks) {
      const d = Math.abs(x - p.x);
      y = Math.max(y, p.hh - d * p.s * (1 + 0.45 * fbm1(x * 7 + p.x, seed + 2)));
    }
    return Math.min(h - 0.01, y + 0.018 * fbm1(x * 18, seed + 4));
  };
  art.shape(under(f, 0, w, 0), { alpha: 1, wash: '#8a8781', anim: 1 });
  // above the (noisy) tree line the rock stays bare
  art.anim.save();
  art.anim.clip(under(f, 0, w, 0));
  art.anim.fillStyle = Art.g(0.0);
  const bare = new Path2D();
  bare.moveTo(0, h);
  for (let i = 0; i <= 200; i++) {
    const x = (w * i) / 200;
    bare.lineTo(x, Math.min(f(x), h * treeLine + 0.08 * fbm1(x * 4, seed + 9)));
  }
  bare.lineTo(w, h);
  bare.closePath();
  art.anim.fill(bare);
  art.anim.restore();
  field(art, 0, 0, w, h, (x, y) => {
    const top = f(x);
    if (y > top + 0.002) return null;
    const sl = (f(x + 0.004) - f(x - 0.004)) / 0.008;
    const depth = top - y;
    const lit = Math.max(0, Math.min(1, 0.5 + sl * 0.3));
    const tone = 0.72 - 0.42 * lit + Math.min(0.15, depth * 0.25);
    return [tone, depth * 0.8 + (top - 0.5) * 0.2];
  });
  for (let k = 1; k < 9; k++) art.line(crest((x) => f(x) - k * 0.06 - 0.012 * fbm1(x * 6, k + seed), 0, w), 0.0026, 0.75);
  art.line(crest(f, 0, w), 0.006);
  art.blurWash(1);
  return art.build();
}

/** atlas of early trees (4 x 2 cells, each 1 x 2 units): archaeopteris, tree ferns, lycopsid poles */
export function treeAtlas(): Tex2 & { cols: number; rows: number } {
  const cols = 4;
  const rows = 2;
  const cw = 1;
  const ch = 2;
  const art = new Art(cols * cw, rows * ch, 300, 0.25);
  const greens = ['#5c8a4a', '#4f7d4f', '#6b9152', '#57864f'];
  for (let cell = 0; cell < cols * rows; cell++) {
    const ox = (cell % cols) * cw;
    const oy = (rows - 1 - Math.floor(cell / cols)) * ch;
    const cx = ox + cw / 2;
    const kind = cell < 3 ? 0 : cell < 5 ? 1 : cell < 7 ? 2 : 0;
    const g = greens[cell % greens.length];
    const trunk = poly([
      [cx - 0.04, oy],
      [cx - 0.02, oy + ch * 0.8],
      [cx + 0.02, oy + ch * 0.8],
      [cx + 0.04, oy],
    ]);
    art.shape(trunk, { alpha: 1, tone: 0.55, angle: Math.PI / 2, wash: '#7a634c' });
    art.line(trunk, 0.008);
    if (kind === 0) {
      // archaeopteris / conifer-like: tiers of drooping branches
      const tiers = 6 + (cell % 2);
      for (let t = 0; t < tiers; t++) {
        const u = t / (tiers - 1);
        const y = oy + ch * (0.28 + 0.62 * u);
        const r = 0.44 * (1 - u * 0.75) * (0.85 + 0.3 * hash(cell * 7 + t));
        const p = new Path2D();
        p.moveTo(cx - r, y - 0.1);
        p.quadraticCurveTo(cx - r * 0.5, y + 0.12, cx, y + 0.18);
        p.quadraticCurveTo(cx + r * 0.5, y + 0.12, cx + r, y - 0.1);
        p.quadraticCurveTo(cx, y - 0.02, cx - r, y - 0.1);
        p.closePath();
        art.shape(p, { alpha: 1, tone: 0.35 + 0.2 * (1 - u), angle: 0.4 * (t % 2 ? 1 : -1), wash: g });
        art.line(p, 0.007);
        for (let k = 0; k < 7; k++) {
          const xx = cx - r + (2 * r * (k + 0.5)) / 7;
          art.line(pline([[xx, y - 0.05], [xx + (xx - cx) * 0.08, y + 0.06]]), 0.004, 0.7);
        }
      }
    } else if (kind === 1) {
      // tree fern: a crown of arching fronds
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.08 + 0.84 * (k / 8));
        const L = 0.45 + 0.1 * hash(cell + k);
        const top: [number, number] = [cx, oy + ch * 0.8];
        const tip: [number, number] = [cx + Math.cos(a) * L, oy + ch * 0.8 + Math.sin(a) * L * 0.55 - 0.18 * Math.abs(Math.cos(a))];
        const mid: [number, number] = [(top[0] + tip[0]) / 2, Math.max(top[1], tip[1]) + 0.12];
        const fr = new Path2D();
        fr.moveTo(...top);
        fr.quadraticCurveTo(mid[0], mid[1] + 0.05, tip[0], tip[1]);
        fr.quadraticCurveTo(mid[0], mid[1] - 0.06, top[0], top[1]);
        art.shape(fr, { alpha: 1, tone: 0.4, angle: a, wash: g });
        art.line(fr, 0.006);
        for (let q = 1; q < 10; q++) {
          const u = q / 10;
          const bx = top[0] + (tip[0] - top[0]) * u;
          const by = top[1] + (mid[1] - top[1]) * 2 * u * (1 - u) + (tip[1] - top[1]) * u * u;
          art.line(pline([[bx, by], [bx + 0.03, by - 0.05]]), 0.004, 0.8);
        }
      }
    } else {
      // lycopsid pole: scaly trunk, a forked crown
      for (let k = 0; k < 16; k++) {
        const y = oy + 0.1 + k * 0.1;
        art.line(pline([[cx - 0.035, y], [cx, y + 0.03], [cx + 0.035, y]]), 0.004, 0.8);
      }
      const crown = new Path2D();
      crown.ellipse(cx, oy + ch * 0.86, 0.26, 0.16, 0, 0, Math.PI * 2);
      art.shape(crown, { alpha: 1, tone: 0.45, angle: 0.7, wash: g });
      art.line(crown, 0.007);
      for (let k = 0; k < 6; k++) {
        const a = -0.9 + k * 0.36;
        art.line(pline([[cx, oy + ch * 0.8], [cx + Math.sin(a) * 0.22, oy + ch * 0.8 + Math.cos(a) * 0.14]]), 0.006);
      }
    }
  }
  art.blurWash(1);
  return { ...art.build(), cols, rows };
}

/** ferns and moss tufts (4 x 1 cells, each 1 x 1) */
export function fernAtlas(): Tex2 & { cols: number; rows: number } {
  const cols = 4;
  const rows = 1;
  const art = new Art(cols, rows, 256, 0.25);
  for (let cell = 0; cell < cols; cell++) {
    const ox = cell;
    const cx = ox + 0.5;
    const g = cell % 2 ? '#6f9a52' : '#5f8f4a';
    if (cell < 3) {
      for (let k = 0; k < 5 + cell; k++) {
        const a = Math.PI * (0.18 + 0.64 * (k / (4 + cell)));
        const L = 0.5 + 0.35 * hash(cell * 5 + k);
        const tip: [number, number] = [cx + Math.cos(a) * L * 0.5, Math.sin(a) * L];
        const fr = new Path2D();
        fr.moveTo(cx, 0);
        fr.quadraticCurveTo(cx + (tip[0] - cx) * 0.2 - 0.06, tip[1] * 0.7, tip[0], tip[1]);
        fr.quadraticCurveTo(cx + (tip[0] - cx) * 0.2 + 0.06, tip[1] * 0.6, cx, 0);
        art.shape(fr, { alpha: 1, tone: 0.4, angle: a, wash: g });
        art.line(fr, 0.01);
        // fiddlehead curl at one tip
        if (k === 2) art.line(ellipse(tip[0], tip[1] - 0.04, 0.04, 0.04, 0, Math.PI * 1.6), 0.012);
      }
    } else {
      // moss cushion
      const p = new Path2D();
      for (let k = 0; k < 7; k++) p.ellipse(ox + 0.15 + k * 0.12, 0.12 + 0.1 * Math.sin(k * 1.3 + 1), 0.12, 0.14, 0, 0, Math.PI * 2);
      art.shape(p, { alpha: 1, tone: 0.3, angle: 0.3, wash: '#789e4f' });
      art.line(p, 0.01);
    }
  }
  return { ...art.build(), cols, rows };
}

// ============================================================== spread 3: barley, village, city
export function hillsArt(w: number, h: number, seed: number, wash: string): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const f = (x: number) => h * 0.55 + h * 0.3 * Math.sin(x * 1.6 + seed) * 0.5 + h * 0.2 * fbm1(x * 1.2, seed) + h * 0.1;
  art.shape(under(f, 0, w, 0), { alpha: 1, tone: 0.2, angle: 0.1, wash });
  field(art, 0, 0, w, h, (x, y) => {
    const top = f(x);
    if (y > top) return null;
    const sl = (f(x + 0.01) - f(x - 0.01)) / 0.02;
    return [0.2 + Math.max(0, -sl) * 0.4 + (top - y) * 0.2, (top - y) * 0.85 + top * 0.15];
  });
  // a few round trees on the hills
  for (let i = 0; i < 16; i++) {
    const x = 0.1 + hash(i * 4.3 + seed) * (w - 0.2);
    const y = f(x) - 0.01;
    const r = 0.035 + hash(i + seed) * 0.03;
    art.shape(ellipse(x, y + r, r, r * 1.2), { alpha: 1, tone: 0.5, angle: 0.8, wash: '#8a9a5a' });
    art.line(ellipse(x, y + r, r, r * 1.2), 0.004);
  }
  art.line(crest(f, 0, w), 0.005);
  for (let k = 1; k < 5; k++) art.line(crest((x) => f(x) - k * 0.06, 0, w), 0.0025, 0.6);
  art.blurWash(1.5);
  return art.build();
}

export interface Tower {
  x: number;
  w: number;
  h: number;
  roof: 'flat' | 'spire' | 'dome' | 'gable' | 'step' | 'mast';
}
/** a skyline layer: towers with window grids, domes, spires */
export function skylineArt(w: number, h: number, towers: Tower[], wash: string, windowDensity: number, seed: number): Tex2 {
  const art = new Art(w, h, PPU_CARD, 0.25);
  const shapes: Path2D[] = [];
  for (const t of towers) {
    const p = new Path2D();
    const x0 = t.x - t.w / 2;
    const x1 = t.x + t.w / 2;
    const top = Math.min(h - 0.02, t.h);
    p.moveTo(x0, 0);
    if (t.roof === 'gable') {
      p.lineTo(x0, top - t.w * 0.45);
      p.lineTo(t.x, top);
      p.lineTo(x1, top - t.w * 0.45);
    } else if (t.roof === 'spire') {
      p.lineTo(x0, top * 0.72);
      p.lineTo(x0 + t.w * 0.2, top * 0.72);
      p.lineTo(t.x, top);
      p.lineTo(x1 - t.w * 0.2, top * 0.72);
      p.lineTo(x1, top * 0.72);
    } else if (t.roof === 'dome') {
      p.lineTo(x0, top - t.w * 0.5);
      p.arc(t.x, top - t.w * 0.5, t.w / 2, Math.PI, 0, true);
    } else if (t.roof === 'step') {
      p.lineTo(x0, top * 0.8);
      p.lineTo(x0 + t.w * 0.15, top * 0.8);
      p.lineTo(x0 + t.w * 0.15, top * 0.92);
      p.lineTo(x0 + t.w * 0.3, top * 0.92);
      p.lineTo(x0 + t.w * 0.3, top);
      p.lineTo(x1 - t.w * 0.3, top);
      p.lineTo(x1 - t.w * 0.3, top * 0.92);
      p.lineTo(x1 - t.w * 0.15, top * 0.92);
      p.lineTo(x1 - t.w * 0.15, top * 0.8);
      p.lineTo(x1, top * 0.8);
    } else if (t.roof === 'mast') {
      p.lineTo(x0, top * 0.86);
      p.lineTo(t.x - 0.006, top * 0.86);
      p.lineTo(t.x - 0.004, top);
      p.lineTo(t.x + 0.004, top);
      p.lineTo(t.x + 0.006, top * 0.86);
      p.lineTo(x1, top * 0.86);
    } else {
      p.lineTo(x0, top);
      p.lineTo(x1, top);
    }
    p.lineTo(x1, 0);
    p.closePath();
    shapes.push(p);
    const shade = hash(t.x * 13 + seed);
    art.shape(p, { alpha: 1, tone: 0.1 + 0.25 * shade, angle: Math.PI / 2, wash });
  }
  // windows: engraved grids (and a dark doorway), outlines on top
  towers.forEach((t, i) => {
    const x0 = t.x - t.w / 2;
    const top = Math.min(h - 0.02, t.h) * (t.roof === 'flat' ? 0.95 : 0.7);
    const cols = Math.max(1, Math.floor(t.w / 0.035));
    const rowsN = Math.floor(top / 0.05);
    for (let r = 1; r < rowsN; r++)
      for (let c = 0; c < cols; c++) {
        if (hash(i * 97 + r * 13 + c * 7 + seed) > windowDensity) continue;
        const wx = x0 + (c + 0.5) * (t.w / cols);
        const wy = r * 0.05;
        art.ink(rect(wx - 0.007, wy, 0.014, 0.022), 0.9);
      }
    art.line(shapes[i], 0.005);
    // right-hand face in shade: hatch strip
    const sh = rect(t.x + t.w * 0.18, 0, t.w * 0.32, top);
    art.tone.save();
    art.tone.clip(shapes[i]);
    art.tone.fillStyle = Art.g(0.55);
    art.tone.fill(sh);
    art.tone.restore();
  });
  art.blurWash(1);
  return art.build();
}

/** barley stalks (4 x 1 cells, each 1 x 8): stem, two-row ear, long awns */
export function barleyAtlas(): Tex2 & { cols: number; rows: number } {
  const cols = 4;
  const rows = 1;
  const cw = 1;
  const ch = 8;
  const art = new Art(cols * cw, ch, 120, 0.25);
  for (let cell = 0; cell < cols; cell++) {
    const cx = cell + 0.5;
    const bend = (hash(cell * 3.1) - 0.5) * 0.25;
    const stem = new Path2D();
    stem.moveTo(cx - 0.035, 0);
    stem.quadraticCurveTo(cx - 0.03 + bend * 0.3, ch * 0.4, cx - 0.02 + bend, ch * 0.62);
    stem.lineTo(cx + 0.02 + bend, ch * 0.62);
    stem.quadraticCurveTo(cx + 0.03 + bend * 0.3, ch * 0.4, cx + 0.035, 0);
    stem.closePath();
    art.shape(stem, { alpha: 1, tone: 0.3, angle: Math.PI / 2, wash: '#c9ad62' });
    // a leaf blade
    const leaf = new Path2D();
    const ly = ch * (0.22 + 0.1 * hash(cell));
    leaf.moveTo(cx, ly);
    leaf.quadraticCurveTo(cx + 0.35, ly + 0.5, cx + 0.45, ly + 1.3);
    leaf.quadraticCurveTo(cx + 0.2, ly + 0.6, cx, ly + 0.1);
    art.shape(leaf, { alpha: 1, tone: 0.35, angle: 1.1, wash: '#b8a45c' });
    art.line(leaf, 0.02);
    // the ear: spikelets in two rows
    const ex = cx + bend;
    const e0 = ch * 0.62;
    const e1 = ch * 0.86;
    for (let k = 0; k < 10; k++) {
      const u = k / 9;
      const y = e0 + (e1 - e0) * u;
      const s = k % 2 ? 1 : -1;
      const g = ellipse(ex + s * 0.07, y, 0.09, 0.16);
      art.shape(g, { alpha: 1, tone: 0.28, angle: s * 0.5 + Math.PI / 2, wash: '#e0c46e' });
      art.line(g, 0.018);
      // awns: long bristles sweeping up
      art.line(pline([[ex + s * 0.08, y + 0.1], [ex + s * (0.14 + 0.05 * u), y + 1.3 + 0.2 * hash(cell * 11 + k)]]), 0.012);
      art.alpha.strokeStyle = '#fff';
      art.alpha.lineWidth = 0.03;
      art.alpha.stroke(pline([[ex + s * 0.08, y + 0.1], [ex + s * (0.14 + 0.05 * u), y + 1.3 + 0.2 * hash(cell * 11 + k)]]));
    }
  }
  return { ...art.build(), cols, rows };
}

// ============================================================== page text (sung words ink in)
export interface PageWord {
  text: string;
  /** rect in text-uv (x0, y0, x1, y1), y down */
  r: THREE.Vector4;
  line: number;
  word: number;
}
/**
 * The storybook text for a near page: lines of words (Fraunces), a drop cap
 * on the first word; returns a texture of glyph coverage (white on black)
 * and every word's rect so the page can ink each word as it is sung.
 * Size in page units (w x h).
 */
export function pageText(lines: string[], w: number, h: number, opts: { size: number; dropCap?: boolean; italicLines?: number[]; center?: boolean; stamp?: { num: string; x: number; y: number; r: number } } = { size: 0.1 }) {
  const ppu = 1100;
  const cw = Math.round(w * ppu);
  const chh = Math.round(h * ppu);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = chh;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cw, chh);
  c.fillStyle = '#f00';
  c.textBaseline = 'alphabetic';
  const px = opts.size * ppu;
  const words: PageWord[] = [];
  const lh = px * 1.42;
  let y = px * 1.05;
  const drop = opts.dropCap ?? false;
  const dropSize = px * 2.35;
  if (drop && lines.length) {
    // the drop cap rises above the first line: start low enough that its top (an O's overshoot too) stays on the canvas
    c.save();
    c.font = `600 ${dropSize.toFixed(1)}px "Fraunces"`;
    const asc = c.measureText(lines[0][0]).actualBoundingBoxAscent;
    c.restore();
    y = Math.max(y, asc - px * 0.28 + px * 0.06);
  }
  let dropIndent = 0;
  lines.forEach((ln, li) => {
    const italic = opts.italicLines?.includes(li);
    c.font = `${italic ? 'italic ' : ''}400 ${px.toFixed(1)}px "Fraunces"`;
    const toks = ln.split(' ');
    const space = c.measureText(' ').width;
    let x = 0;
    let lineWidth = 0;
    const meas = toks.map((t) => c.measureText(t).width);
    lineWidth = meas.reduce((a, b) => a + b, 0) + space * (toks.length - 1);
    let x0 = opts.center ? (cw - lineWidth) / 2 : 0;
    if (drop && li === 0) {
      // drop cap: the first letter big, the rest of the first word follows
      c.save();
      c.font = `600 ${dropSize.toFixed(1)}px "Fraunces"`;
      const L = toks[0][0];
      const lw = c.measureText(L).width;
      dropIndent = lw + px * 0.12;
      c.fillText(L, x0, y + px * 0.28);
      c.restore();
      const rest = toks[0].slice(1);
      const rw = c.measureText(rest).width;
      c.fillText(rest, x0 + lw + px * 0.06, y);
      words.push({ text: toks[0], r: new THREE.Vector4(x0 / cw, (y - dropSize * 0.78) / chh, (x0 + lw + px * 0.06 + rw) / cw, (y + px * 0.36) / chh), line: li, word: 0 });
      x = x0 + lw + px * 0.06 + rw + space;
      for (let k = 1; k < toks.length; k++) {
        c.fillText(toks[k], x, y);
        words.push({ text: toks[k], r: new THREE.Vector4(x / cw, (y - px * 0.95) / chh, (x + meas[k]) / cw, (y + px * 0.32) / chh), line: li, word: k });
        x += meas[k] + space;
      }
    } else {
      x = x0 + (drop && li === 1 ? dropIndent : 0);
      for (let k = 0; k < toks.length; k++) {
        c.fillText(toks[k], x, y);
        words.push({ text: toks[k], r: new THREE.Vector4(x / cw, (y - px * 0.95) / chh, (x + meas[k]) / cw, (y + px * 0.32) / chh), line: li, word: k });
        x += meas[k] + space;
      }
    }
    y += lh;
  });
  // the rubber stamp (green channel): a ring, NEVER THE SAME around it, the page's numeral inside
  if (opts.stamp) {
    const st = opts.stamp;
    const sx = st.x * cw;
    const sy = st.y * chh;
    const R = st.r * ppu;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(sx, sy);
    c.rotate(-0.16);
    c.strokeStyle = '#0f0';
    c.fillStyle = '#0f0';
    c.lineWidth = R * 0.06;
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = R * 0.025;
    c.beginPath();
    c.arc(0, 0, R * 0.62, 0, Math.PI * 2);
    c.stroke();
    c.font = `700 ${(R * 0.72).toFixed(1)}px "Fraunces"`;
    c.textAlign = 'center';
    c.fillText(st.num, 0, R * 0.25);
    c.font = `600 ${(R * 0.17).toFixed(1)}px "Martian Mono"`;
    const ring = BRIDGE.stamp.ring;
    for (let i = 0; i < ring.length; i++) {
      const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
      c.save();
      c.rotate(a + Math.PI / 2);
      c.fillText(ring[i], 0, -R * 0.74);
      c.restore();
    }
    // stamp texture: speckle where the rubber missed
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      const a = hash(i * 1.7) * Math.PI * 2;
      const rr = Math.sqrt(hash(i * 3.1)) * R * 1.05;
      c.fillStyle = 'rgba(0,0,0,0.9)';
      c.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 2 + hash(i) * 4, 2 + hash(i * 5) * 3);
    }
    c.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return { tex, words };
}
