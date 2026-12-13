/**
 * CARDS ART: the canvas artwork behind heroes/cards.ts (No. 02 "And Yet").
 * Internal to the cards hero; import the public API from ./cards.ts.
 *
 * Every face is drawn once at setup into three grey layers, then packed into
 * one RGB texture that the card shader reads as masks:
 *   R = line ink   (front: bone engraving on obsidian; back: black ink on bone paper)
 *   G = gold foil  (frames, filigree, titles: shaded as polished gold, embossed)
 *   B = accent     (front: the god's heraldic enamel; back: the "answer" colour,
 *                   ember on ch1/ch2 cards, Cherenkov light on ch3 cards)
 * No words live here: every string comes from the caller (copy.ts).
 */

import { fitText as kitFit, fitPair, fitWidth } from '../kit/fit.ts';
import { T, hasCJK } from '../kit/i18n.ts';

export const ART = { w: 960, h: 1600 };

export type GodKey = 'tiger' | 'redwood' | 'scorpion' | 'whale' | 'bacteria' | 'smallpox' | 'ape' | 'human' | 'ai';
export type BackArt =
  | 'tools'
  | 'houses'
  | 'medicine'
  | 'moon'
  | 'cascade'
  | 'eradicated'
  | 'wiring'
  | 'stamp'
  | 'growth'
  | 'hand'
  | 'forecasts'
  | 'inventory'
  | 'blank';

export interface CardFront {
  /** whose card (picks the sigil, the enamel colour and the wax) */
  god: GodKey;
  /** small header in gold foil, e.g. "THE TIGER-GOD" */
  title?: string;
  /** the taunt, big, one entry per line (fitted to the width) */
  lines: string[];
  /** which lines are in the god's enamel colour (default: the last one) */
  accent?: number[];
  /** small gold footer, e.g. "OBJECTION · I" */
  foot?: string;
  /**
   * an inventory card instead of a taunt: rows "KEY|VALUE" (e.g. "CLAWS|0",
   * "BRAIN|✓") listed under a small medallion; the card reveals them row by
   * row (ObjectionCard.set({ rows })). `lines` is ignored when rows is set.
   */
  rows?: string[];
}

/**
 * THE FORECASTS back ('forecasts'): row layout (texture px). The card shader fills each row's bar
 * from x0 to x0 + (x1 - x0) * bars[i] and hides unrevealed rows (ObjectionCard.set({ rows, bars })).
 */
export const FORECAST_LAYOUT = { year: 78, says: 96, barH: 46, rowPad: 0.02 };
/** the bars' resting lengths (fractions of the track): hundreds of years → a few decades → 5–10 years */
export const FORECAST_LENS: [number, number, number] = [1, 0.46, 0.16];
const BACK_BOX = { x: 130, y: 240, w: 960 - 260, h: 940 };
export function forecastRow(i: number, box = BACK_BOX) {
  const rowH = box.h / 3;
  const top = box.y + rowH * i + rowH * FORECAST_LAYOUT.rowPad;
  const yearBase = top + FORECAST_LAYOUT.year * 0.86;
  const saysBase = yearBase + FORECAST_LAYOUT.says * 0.98;
  const barTop = saysBase + 22;
  return { x0: box.x + 8, x1: box.x + box.w - 8, top, bottom: box.y + rowH * (i + 1), yearBase, saysBase, barTop, barBottom: barTop + FORECAST_LAYOUT.barH };
}

/** inventory rows on a front face: the band they fill, in texture-down 0..1 (the card shader masks per row) */
export const ROW_BAND = { top: 0.3, bottom: 0.86 };

export interface CardBack {
  /** the engraved image */
  art: BackArt;
  /** small gold header, e.g. "AND YET" */
  title?: string;
  /** the big word(s) under the image, e.g. "TOOLS" */
  label: string;
  /** a small line under the label, e.g. "384,400 KM · 1969" */
  sub?: string;
  /**
   * words drawn inside the art for the images that carry text:
   *   cascade:   4 x "STEP|YEARS"   e.g. "FIRE|1,000,000 YRS AGO"
   *   forecasts: 3 x "YEAR|SAYS"    e.g. "2015|HUNDREDS OF YEARS"
   *   moon:      up to 2 lines under the Moon
   *   inventory: rows, e.g. "CLAWS|0"
   */
  rows?: string[];
}

type C2 = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ------------------------------------------------------------------ layers */
export interface Layers {
  ink: C2;
  foil: C2;
  acc: C2;
}

function mk(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  return c;
}

export function layers(w = ART.w, h = ART.h): Layers {
  return { ink: mk(w, h), foil: mk(w, h), acc: mk(w, h) };
}

/** pack three grey layers into one RGB canvas (R ink, G foil, B accent) */
export function pack(L: Layers): HTMLCanvasElement {
  const w = L.ink.canvas.width;
  const h = L.ink.canvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const o = out.getContext('2d')!;
  const A = L.ink.getImageData(0, 0, w, h).data;
  const B = L.foil.getImageData(0, 0, w, h).data;
  const C = L.acc.getImageData(0, 0, w, h).data;
  const img = o.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = A[i];
    d[i + 1] = B[i];
    d[i + 2] = C[i];
    d[i + 3] = 255;
  }
  o.putImageData(img, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ drawing helpers */
const all = (L: Layers) => [L.ink, L.foil, L.acc];

/** engraved fill: parallel lines clipped to `p`, thicker on the shadow side (light from upper left) */
export function hatch(c: C2, p: Path2D, o: { angle?: number; gap?: number; lw?: [number, number]; light?: [number, number]; alpha?: number } = {}) {
  const ang = o.angle ?? -0.6;
  const gap = o.gap ?? 9;
  const [lw0, lw1] = o.lw ?? [1.2, 4.2];
  const [lx, ly] = o.light ?? [-0.7, -0.7];
  c.save();
  c.clip(p);
  c.globalAlpha = o.alpha ?? 1;
  const W = c.canvas.width;
  const H = c.canvas.height;
  const R = Math.hypot(W, H);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let s = -R; s < R; s += gap) {
    // line through (cx + s*n) along direction (ca, sa); n = (-sa, ca)
    const px = W / 2 - sa * s;
    const py = H / 2 + ca * s;
    // shade: how far toward the shadow side this line is (projected on -light)
    const shade = 0.5 + 0.5 * Math.tanh(((px - W / 2) * -lx + (py - H / 2) * -ly) / (W * 0.25));
    c.lineWidth = lw0 + (lw1 - lw0) * shade;
    c.beginPath();
    c.moveTo(px - ca * R, py - sa * R);
    c.lineTo(px + ca * R, py + sa * R);
    c.stroke();
  }
  c.restore();
}

/** hatch whose weight follows a local light across the shape's own bbox */
export function hatchIn(c: C2, p: Path2D, box: [number, number, number, number], o: { angle?: number; gap?: number; lw?: [number, number]; alpha?: number; dark?: number } = {}) {
  const [x0, y0, x1, y1] = box;
  const ang = o.angle ?? -0.6;
  const gap = o.gap ?? 9;
  const [lw0, lw1] = o.lw ?? [1.4, 6];
  c.save();
  c.clip(p);
  c.globalAlpha = o.alpha ?? 1;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let s = -R; s < R; s += gap) {
    const px = cx - sa * s;
    const py = cy + ca * s;
    // light from the upper left of the shape: lines thicken toward lower right
    const u = ((px - x0) / (x1 - x0)) * 0.6 + ((py - y0) / (y1 - y0)) * 0.4;
    const shade = Math.min(1, Math.max(0, (u - 0.15) * 1.25 + (o.dark ?? 0)));
    c.lineWidth = lw0 + (lw1 - lw0) * shade * shade;
    c.beginPath();
    c.moveTo(px - ca * R, py - sa * R);
    c.lineTo(px + ca * R, py + sa * R);
    c.stroke();
  }
  c.restore();
}

function rrect(x: number, y: number, w: number, h: number, r: number) {
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
}

function circ(x: number, y: number, r: number) {
  const p = new Path2D();
  p.arc(x, y, r, 0, TAU);
  return p;
}

function ell(x: number, y: number, rx: number, ry: number, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  return p;
}

/**
 * Fit one line of card text to a width and draw it centred on (x, y): returns
 * the font size used. Sizing goes through the shared kit (kit/fit.ts), which
 * measures real glyph ink and keeps CARD_TEXT_PAD clear on each side, so card
 * text never reaches the gold frame. Lines that ran almost to the beaded border
 * read as touching the frame once the card was seen in perspective
 * (docs/progress/02-and-yet-r2.md, item 2). An overflow is reported to QA
 * (render/qa-fit.ts).
 */
const CARD_TEXT_PAD = 0.07;
function fitText(c: C2, s: string, x: number, y: number, maxW: number, size: number, weight = 900, family = 'Big Shoulders Display', track = 0.02) {
  const r = kitFit(c, s, { x: x - maxW / 2, y: y - size, w: maxW, h: size * 1.4 }, {
    id: `cards-art/${s}`,
    family,
    weight,
    maxSize: size,
    minSize: Math.max(10, size * 0.3),
    tracking: track,
    noWrap: true,
    maxLines: 1,
    padding: maxW * CARD_TEXT_PAD,
  });
  const sz = r.size;
  c.font = `${weight} ${sz}px "${family}"`;
  (c as C2 & { letterSpacing?: string }).letterSpacing = `${track * sz}px`;
  c.textAlign = 'center';
  // letterSpacing adds trailing space after the last glyph: nudge back so the ink is centred
  c.fillText(s, x + (track * sz) / 2, y);
  (c as C2 & { letterSpacing?: string }).letterSpacing = '0px';
  return sz;
}

function spaced(c: C2, s: string, x: number, y: number, size: number, track: number, weight = 700, family = 'Big Shoulders Display', maxW = 9999) {
  let sz = size;
  for (let k = 0; k < 30; k++) {
    c.font = `${weight} ${sz}px "${family}"`;
    (c as C2 & { letterSpacing?: string }).letterSpacing = `${track * sz}px`;
    if (c.measureText(s).width <= maxW) break;
    sz *= 0.94;
  }
  c.textAlign = 'center';
  // letterSpacing adds trailing space after the last glyph: nudge back
  c.fillText(s, x + (track * sz) / 2, y);
  (c as C2 & { letterSpacing?: string }).letterSpacing = '0px';
  return sz;
}

/** the gold frame shared by both faces */
function frame(L: Layers, light: boolean) {
  const { w: W, h: H } = ART;
  const f = L.foil;
  f.save();
  f.lineWidth = 12;
  f.stroke(rrect(30, 30, W - 60, H - 60, 38));
  f.lineWidth = 3;
  f.stroke(rrect(56, 56, W - 112, H - 112, 24));
  // corner ornaments: a diamond and two small arcs per corner
  for (const [x, y, sx, sy] of [
    [56, 56, 1, 1],
    [W - 56, 56, -1, 1],
    [56, H - 56, 1, -1],
    [W - 56, H - 56, -1, -1],
  ]) {
    f.save();
    f.translate(x + sx * 34, y + sy * 34);
    f.beginPath();
    f.moveTo(0, -16);
    f.lineTo(16, 0);
    f.lineTo(0, 16);
    f.lineTo(-16, 0);
    f.closePath();
    f.fill();
    f.lineWidth = 2.5;
    f.beginPath();
    f.arc(-sx * 34, -sy * 34, 60, sy > 0 ? (sx > 0 ? 0 : Math.PI / 2) : sx > 0 ? -Math.PI / 2 : Math.PI, sy > 0 ? (sx > 0 ? Math.PI / 2 : Math.PI) : sx > 0 ? 0 : -Math.PI / 2);
    f.stroke();
    f.restore();
  }
  // a fine dotted inner border (beads)
  for (let k = 0; k < 2; k++) {
    const n = k === 0 ? 46 : 28;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      if (k === 0) {
        f.beginPath();
        f.arc(56 + 26 + u * (W - 164), 84 - 6, 3, 0, TAU);
        f.arc(56 + 26 + u * (W - 164), H - 84 + 6, 3, 0, TAU);
        f.fill();
      } else {
        f.beginPath();
        f.arc(78, 84 + 30 + u * (H - 228), 3, 0, TAU);
        f.arc(W - 78, 84 + 30 + u * (H - 228), 3, 0, TAU);
        f.fill();
      }
    }
  }
  f.restore();
  if (!light) {
    // obsidian faces get a faint engraved field (bone lines at low weight)
    const p = rrect(96, 96, W - 192, H - 192, 14);
    L.ink.save();
    L.ink.globalAlpha = 0.18;
    L.ink.lineWidth = 1.4;
    L.ink.save();
    L.ink.clip(p);
    for (let y = 100; y < H - 96; y += 7) {
      L.ink.beginPath();
      L.ink.moveTo(96, y);
      L.ink.lineTo(W - 96, y);
      L.ink.stroke();
    }
    L.ink.restore();
    L.ink.restore();
  }
}

/** radiating engraved rays behind a medallion */
function rays(c: C2, x: number, y: number, r0: number, r1: number, n: number, alpha: number, clip?: Path2D) {
  c.save();
  if (clip) c.clip(clip);
  c.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const w = i % 2 ? 1.2 : 2.6;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    c.stroke();
  }
  c.restore();
}

/* ------------------------------------------------------------------ sigils (front medallions) */
// Each draws inside a box centred at (0,0), radius ~1 (scaled by the caller): accent fill + ink hatching + ink contour.
type Sigil = (L: Layers, s: number) => void;

function sigilShape(L: Layers, p: Path2D, s: number, o: { angle?: number; gap?: number } = {}) {
  // enamel in the accent layer, engraving lines over it in the ink layer
  L.acc.fill(p);
  hatchIn(L.ink, p, [-s, -s, s, s], { angle: o.angle ?? -0.75, gap: o.gap ?? s * 0.055, lw: [s * 0.004, s * 0.03], alpha: 0.85 });
  L.ink.save();
  L.ink.lineWidth = s * 0.03;
  L.ink.stroke(p);
  L.ink.restore();
}

const SIGILS: Record<GodKey, Sigil> = {
  tiger(L, s) {
    // a paw with claws out, over three slash marks
    const sl = new Path2D();
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * s * 0.34;
      sl.moveTo(x - s * 0.18, -s * 0.85);
      sl.quadraticCurveTo(x + s * 0.22, -s * 0.1, x - s * 0.08, s * 0.85);
      sl.quadraticCurveTo(x + s * 0.12, -s * 0.1, x - s * 0.18, -s * 0.85);
    }
    L.ink.save();
    L.ink.globalAlpha = 0.55;
    L.ink.fill(sl);
    L.ink.restore();
    const paw = new Path2D();
    paw.addPath(ell(0, s * 0.28, s * 0.36, s * 0.3));
    const toes: [number, number, number][] = [
      [-0.42, -0.16, 0.0],
      [-0.15, -0.42, 0],
      [0.15, -0.42, 0],
      [0.42, -0.16, 0],
    ];
    for (const [x, y] of toes) paw.addPath(ell(x * s, y * s, s * 0.14, s * 0.18));
    sigilShape(L, paw, s);
    // claws: hooked points above each toe
    for (const [x, y] of toes) {
      const cl = new Path2D();
      const cx = x * s * 1.18;
      const cy = y * s - s * 0.22;
      cl.moveTo(cx - s * 0.05, cy + s * 0.04);
      cl.quadraticCurveTo(cx, cy - s * 0.12, cx + s * 0.07, cy - s * 0.2);
      cl.quadraticCurveTo(cx + s * 0.03, cy - s * 0.06, cx + s * 0.05, cy + s * 0.04);
      cl.closePath();
      L.ink.fill(cl);
      L.foil.fill(cl);
    }
  },
  redwood(L, s) {
    // a tall narrow conifer, tiered, on a trunk
    const p = new Path2D();
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const y0 = -s * 0.95 + (i / tiers) * s * 1.45;
      const y1 = y0 + s * 0.36;
      const w = s * (0.1 + 0.07 * i);
      p.moveTo(0, y0);
      p.quadraticCurveTo(w * 0.4, y0 + (y1 - y0) * 0.6, w, y1);
      p.lineTo(-w, y1);
      p.quadraticCurveTo(-w * 0.4, y0 + (y1 - y0) * 0.6, 0, y0);
    }
    p.rect(-s * 0.06, s * 0.6, s * 0.12, s * 0.32);
    sigilShape(L, p, s, { angle: 0.1, gap: s * 0.05 });
    // ground line
    L.ink.lineWidth = s * 0.025;
    L.ink.beginPath();
    L.ink.moveTo(-s * 0.55, s * 0.93);
    L.ink.lineTo(s * 0.55, s * 0.93);
    L.ink.stroke();
  },
  scorpion(L, s) {
    const p = new Path2D();
    // body segments
    for (let i = 0; i < 5; i++) p.addPath(ell(0, s * (0.05 + i * 0.13), s * (0.2 - i * 0.012), s * 0.09));
    p.addPath(ell(0, -s * 0.12, s * 0.17, s * 0.13));
    // tail: segments arcing up and over
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.5 - (i / 5) * Math.PI * 1.05;
      const r = s * 0.42;
      p.addPath(ell(Math.cos(a) * r * 0.9 + s * 0.02, s * 0.32 + Math.sin(a) * -r * 1.05 + s * 0.3, s * (0.085 - i * 0.006), s * (0.085 - i * 0.006)));
    }
    // stinger
    const st = new Path2D();
    st.moveTo(-s * 0.36, -s * 0.42);
    st.quadraticCurveTo(-s * 0.52, -s * 0.5, -s * 0.44, -s * 0.66);
    st.quadraticCurveTo(-s * 0.4, -s * 0.5, -s * 0.28, -s * 0.46);
    st.closePath();
    p.addPath(st);
    // pincers
    for (const sx of [-1, 1]) {
      const a = new Path2D();
      a.moveTo(sx * s * 0.12, -s * 0.18);
      a.quadraticCurveTo(sx * s * 0.42, -s * 0.3, sx * s * 0.5, -s * 0.62);
      a.lineTo(sx * s * 0.42, -s * 0.6);
      a.quadraticCurveTo(sx * s * 0.34, -s * 0.36, sx * s * 0.1, -s * 0.1);
      a.closePath();
      p.addPath(a);
      p.addPath(ell(sx * s * 0.56, -s * 0.72, s * 0.11, s * 0.16, sx * 0.3));
      // legs
      for (let k = 0; k < 4; k++) {
        const y = s * (0.0 + k * 0.12);
        const lg = new Path2D();
        lg.moveTo(sx * s * 0.15, y);
        lg.lineTo(sx * s * 0.42, y - s * 0.06 + k * s * 0.03);
        lg.lineTo(sx * s * 0.52, y + s * 0.1 + k * s * 0.03);
        L.ink.lineWidth = s * 0.03;
        L.ink.stroke(lg);
        L.acc.lineWidth = s * 0.03;
        L.acc.stroke(lg);
      }
    }
    sigilShape(L, p, s, { angle: -0.3 });
  },
  whale(L, s) {
    // a sperm whale: blunt block head, tapering body, flukes
    const p = new Path2D();
    p.moveTo(-s * 0.95, -s * 0.2);
    p.bezierCurveTo(-s * 0.95, -s * 0.42, -s * 0.6, -s * 0.44, -s * 0.2, -s * 0.36);
    p.bezierCurveTo(s * 0.25, -s * 0.3, s * 0.55, -s * 0.12, s * 0.72, -s * 0.02);
    p.bezierCurveTo(s * 0.82, s * 0.02, s * 0.9, -s * 0.18, s * 0.98, -s * 0.3);
    p.bezierCurveTo(s * 0.96, -s * 0.05, s * 0.98, s * 0.12, s * 1.0, s * 0.3);
    p.bezierCurveTo(s * 0.9, s * 0.16, s * 0.82, s * 0.1, s * 0.7, s * 0.1);
    p.bezierCurveTo(s * 0.4, s * 0.2, s * 0.0, s * 0.26, -s * 0.4, s * 0.2);
    p.bezierCurveTo(-s * 0.7, s * 0.16, -s * 0.95, s * 0.1, -s * 0.95, -s * 0.2);
    p.closePath();
    sigilShape(L, p, s, { angle: 0.05, gap: s * 0.045 });
    // eye and the brain glowing inside the head (gold)
    L.ink.fillStyle = '#000';
    L.ink.beginPath();
    L.ink.arc(-s * 0.58, -s * 0.02, s * 0.03, 0, TAU);
    L.ink.fill();
    L.ink.fillStyle = '#fff';
    L.foil.beginPath();
    L.foil.ellipse(-s * 0.55, -s * 0.2, s * 0.12, s * 0.08, 0, 0, TAU);
    L.foil.fill();
    // waves
    L.ink.lineWidth = s * 0.02;
    for (let k = 0; k < 3; k++) {
      L.ink.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = -s * 0.95 + (i / 40) * s * 1.9;
        const y = s * (0.5 + k * 0.14) + Math.sin(i * 0.9 + k) * s * 0.03;
        i ? L.ink.lineTo(x, y) : L.ink.moveTo(x, y);
      }
      L.ink.stroke();
    }
  },
  bacteria(L, s) {
    // a colony of rod-shaped bacilli with flagella
    const rods: [number, number, number, number][] = [
      [0, 0, 0.5, 0.3],
      [-0.42, -0.42, 0.36, -0.6],
      [0.46, -0.38, 0.4, 0.9],
      [-0.5, 0.42, 0.34, 1.3],
      [0.42, 0.5, 0.38, -0.3],
      [0.0, -0.72, 0.28, 0.1],
      [0.05, 0.76, 0.3, 0.2],
    ];
    const p = new Path2D();
    for (const [x, y, l, a] of rods) {
      const cx = x * s;
      const cy = y * s;
      const len = l * s;
      const r = s * 0.11;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const q = new Path2D();
      q.arc(cx - ca * len * 0.5, cy - sa * len * 0.5, r, a + Math.PI / 2, a + Math.PI * 1.5);
      q.arc(cx + ca * len * 0.5, cy + sa * len * 0.5, r, a - Math.PI / 2, a + Math.PI / 2);
      q.closePath();
      p.addPath(q);
      // flagellum
      L.ink.lineWidth = s * 0.012;
      L.ink.beginPath();
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const bx = cx + ca * (len * 0.5 + r + u * s * 0.35);
        const by = cy + sa * (len * 0.5 + r + u * s * 0.35);
        const w = Math.sin(u * 12) * s * 0.03;
        const X = bx - sa * w;
        const Y = by + ca * w;
        i ? L.ink.lineTo(X, Y) : L.ink.moveTo(X, Y);
      }
      L.ink.stroke();
    }
    sigilShape(L, p, s, { angle: 0.9, gap: s * 0.04 });
  },
  smallpox(L, s) {
    // a pocked virion: a ball with knobbed spikes
    const p = new Path2D();
    p.addPath(circ(0, 0, s * 0.56));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.1;
      const r0 = s * 0.5;
      const r1 = s * 0.82;
      const sp = new Path2D();
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      sp.moveTo(ca * r0 - sa * s * 0.04, sa * r0 + ca * s * 0.04);
      sp.lineTo(ca * r1 - sa * s * 0.025, sa * r1 + ca * s * 0.025);
      sp.lineTo(ca * r1 + sa * s * 0.025, sa * r1 - ca * s * 0.025);
      sp.lineTo(ca * r0 + sa * s * 0.04, sa * r0 - ca * s * 0.04);
      sp.closePath();
      p.addPath(sp);
      p.addPath(circ(ca * r1, sa * r1, s * 0.075));
    }
    sigilShape(L, p, s, { angle: -0.9 });
    // pocks
    L.ink.fillStyle = '#000';
    for (let i = 0; i < 9; i++) {
      const a = h1(i * 3.1) * TAU;
      const r = Math.sqrt(h1(i * 7.7)) * s * 0.4;
      L.ink.beginPath();
      L.ink.arc(Math.cos(a) * r, Math.sin(a) * r, s * (0.04 + 0.03 * h1(i)), 0, TAU);
      L.ink.fill();
      L.acc.save();
      L.acc.fillStyle = '#000';
      L.acc.beginPath();
      L.acc.arc(Math.cos(a) * r, Math.sin(a) * r, s * (0.04 + 0.03 * h1(i)), 0, TAU);
      L.acc.fill();
      L.acc.restore();
    }
    L.ink.fillStyle = '#fff';
  },
  ape(L, s) {
    // the hominid's sigil: an open hand
    sigilShape(L, handPath(s * 0.95, 0, s * 0.05), s, { angle: -0.4 });
  },
  human(L, s) {
    // the skeptics: a figure in a circle and square (the measure of man)
    L.foil.lineWidth = s * 0.03;
    L.foil.stroke(circ(0, 0, s * 0.85));
    L.foil.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
    const p = new Path2D();
    p.addPath(circ(0, -s * 0.5, s * 0.15));
    const body = new Path2D();
    body.moveTo(-s * 0.12, -s * 0.33);
    body.lineTo(s * 0.12, -s * 0.33);
    body.lineTo(s * 0.1, s * 0.15);
    body.lineTo(s * 0.18, s * 0.78);
    body.lineTo(s * 0.06, s * 0.78);
    body.lineTo(0, s * 0.25);
    body.lineTo(-s * 0.06, s * 0.78);
    body.lineTo(-s * 0.18, s * 0.78);
    body.lineTo(-s * 0.1, s * 0.15);
    body.closePath();
    p.addPath(body);
    const arms = new Path2D();
    arms.moveTo(-s * 0.72, -s * 0.28);
    arms.lineTo(s * 0.72, -s * 0.28);
    arms.lineTo(s * 0.72, -s * 0.18);
    arms.lineTo(-s * 0.72, -s * 0.18);
    arms.closePath();
    p.addPath(arms);
    sigilShape(L, p, s, { angle: 0.6 });
  },
  ai(L, s) {
    // a lattice of glowing nodes
    const pts: [number, number][] = [];
    for (let i = 0; i < 19; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt(i / 19) * s * 0.82;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    L.acc.lineWidth = s * 0.018;
    L.ink.lineWidth = s * 0.01;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d < s * 0.42) {
          for (const c of [L.acc, L.ink]) {
            c.beginPath();
            c.moveTo(pts[i][0], pts[i][1]);
            c.lineTo(pts[j][0], pts[j][1]);
            c.stroke();
          }
        }
      }
    for (const [x, y] of pts) {
      L.acc.beginPath();
      L.acc.arc(x, y, s * 0.06, 0, TAU);
      L.acc.fill();
      L.ink.beginPath();
      L.ink.arc(x, y, s * 0.035, 0, TAU);
      L.ink.fill();
    }
  },
};

/** an open right hand, palm toward us, fingers up, centred near (0,0); s ~ half-height */
export function handPath(s: number, cx = 0, cy = 0, fingers = 5) {
  const p = new Path2D();
  // palm
  p.addPath(rrect(cx - s * 0.42, cy - s * 0.12, s * 0.84, s * 0.8, s * 0.22));
  // fingers: little to index (left to right on a right palm facing us: thumb on the left)
  const F: [number, number, number, number][] = [
    [-0.31, 0.62, 0.095, -0.12],
    [-0.1, 0.8, 0.105, -0.04],
    [0.11, 0.76, 0.1, 0.04],
    [0.3, 0.6, 0.09, 0.12],
  ];
  const n = Math.min(4, fingers - 1);
  for (let i = 0; i < n; i++) {
    const [x, len, r, ang] = F[i];
    const bx = cx + x * s;
    const by = cy - s * 0.05;
    const tx = bx + Math.sin(ang) * len * s;
    const ty = by - Math.cos(ang) * len * s;
    const q = new Path2D();
    const nx = Math.cos(ang) * r * s;
    const ny = Math.sin(ang) * r * s;
    q.moveTo(bx - nx, by - ny);
    q.lineTo(tx - nx, ty - ny);
    q.arc(tx, ty, r * s, ang + Math.PI, ang + TAU);
    q.lineTo(bx + nx, by + ny);
    q.closePath();
    p.addPath(q);
  }
  // thumb, out to the left
  const t = new Path2D();
  t.moveTo(cx - s * 0.36, cy + s * 0.5);
  t.quadraticCurveTo(cx - s * 0.62, cy + s * 0.32, cx - s * 0.72, cy + s * 0.02);
  t.arc(cx - s * 0.64, cy - s * 0.02, s * 0.095, Math.PI * 1.1, Math.PI * 1.95);
  t.quadraticCurveTo(cx - s * 0.5, cy + s * 0.2, cx - s * 0.3, cy + s * 0.2);
  t.closePath();
  p.addPath(t);
  return p;
}

/* ------------------------------------------------------------------ front face */
export function drawFront(f: CardFront): HTMLCanvasElement {
  const { w: W, h: H } = ART;
  const L = layers();
  frame(L, false);
  // title
  if (f.title) {
    L.foil.save();
    spaced(L.foil, f.title.toUpperCase(), W / 2, 168, 54, 0.16, 700, 'Big Shoulders Display', W - 260);
    L.foil.lineWidth = 2.5;
    L.foil.beginPath();
    L.foil.moveTo(170, 196);
    L.foil.lineTo(W - 170, 196);
    L.foil.stroke();
    L.foil.restore();
  }
  // medallion with the sigil (small on inventory cards)
  const inv = !!f.rows?.length;
  const my = inv ? 330 : 500;
  const mr = inv ? 118 : 232;
  const med = circ(W / 2, my, mr);
  rays(L.ink, W / 2, my, mr + 14, mr + (inv ? 60 : 110), 72, 0.5);
  L.foil.save();
  L.foil.lineWidth = 9;
  L.foil.stroke(circ(W / 2, my, mr));
  L.foil.lineWidth = 2.5;
  L.foil.stroke(circ(W / 2, my, mr - 18));
  L.foil.stroke(circ(W / 2, my, mr + 18));
  // pips on the ring
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    L.foil.beginPath();
    L.foil.arc(W / 2 + Math.cos(a) * (mr + 18), my + Math.sin(a) * (mr + 18), (i % 6 === 0 ? 7 : 3.5) * (inv ? 0.7 : 1), 0, TAU);
    L.foil.fill();
  }
  L.foil.restore();
  // dark inside the medallion: clear the field lines
  L.ink.save();
  L.ink.fillStyle = '#000';
  L.ink.fill(circ(W / 2, my, mr - 22));
  L.ink.restore();
  for (const c of all(L)) {
    c.save();
    c.clip(circ(W / 2, my, mr - 24));
    c.translate(W / 2, my);
  }
  SIGILS[f.god](L, mr * 0.7);
  for (const c of all(L)) c.restore();
  if (inv) {
    drawRows(L, f.rows!, f.accent ?? []);
  } else drawTaunt(L, f);
  if (f.foot) {
    L.foil.save();
    L.foil.fillStyle = '#fff';
    const fw = 460;
    L.foil.lineWidth = 3;
    L.foil.stroke(rrect(W / 2 - fw / 2, 1418, fw, 74, 37));
    spaced(L.foil, f.foot.toUpperCase(), W / 2, 1468, 34, 0.18, 700, 'Big Shoulders Display', fw - 60);
    L.foil.restore();
  }
  return pack(L);
}

/** inventory rows: KEY ........ VALUE, one per band row (enamel on the accented rows) */
function drawRows(L: Layers, rows: string[], accent: number[]) {
  const { w: W, h: H } = ART;
  const y0 = ROW_BAND.top * H;
  const y1 = ROW_BAND.bottom * H;
  const rh = (y1 - y0) / rows.length;
  rows.forEach((r, i) => {
    const [k, v] = r.split('|');
    const c = accent.includes(i) ? L.acc : L.ink;
    c.save();
    // key and value share the row: shrink both until they keep a clear gap (kit/fit.ts)
    const sz = fitPair(c, (k ?? '').toUpperCase(), v ?? '', 150, W - 150, { id: `cards-art/row/${k}`, family: 'Big Shoulders Display', weight: 900, maxSize: Math.min(rh * 0.62, 118), gap: 60 });
    const by = y0 + rh * (i + 0.5) + sz * 0.36;
    c.textAlign = 'left';
    c.fillText((k ?? '').toUpperCase(), 150, by);
    c.textAlign = 'right';
    c.fillText(v ?? '', W - 150, by);
    c.restore();
    // a dotted leader in foil between key and value
    L.foil.save();
    L.foil.fillStyle = '#fff';
    for (let x = 150; x < W - 150; x += 22) {
      L.foil.beginPath();
      L.foil.arc(x, by + 22, 2.6, 0, TAU);
      L.foil.fill();
    }
    L.foil.restore();
  });
}

/** the taunt: big lines in bone (accent lines in the god's enamel) */
function drawTaunt(L: Layers, f: CardFront) {
  const { w: W } = ART;
  const lines = f.lines.map((s) => s.toUpperCase());
  const acc = f.accent ?? [lines.length - 1];
  const top = 800;
  const bottom = 1380;
  const n = lines.length;
  const lh = Math.min(200, (bottom - top) / Math.max(1, n));
  lines.forEach((s, i) => {
    const y = top + lh * (i + 0.82);
    const isAcc = acc.includes(i);
    const c = isAcc ? L.acc : L.ink;
    const sz = fitText(c, s, W / 2, y, W - 230, lh * 1.02, 900);
    if (isAcc) {
      // enamel letters keep a thin bone outline so they read on obsidian
      L.ink.save();
      L.ink.font = `900 ${sz}px "Big Shoulders Display"`;
      (L.ink as C2 & { letterSpacing?: string }).letterSpacing = `${0.02 * sz}px`;
      L.ink.textAlign = 'center';
      L.ink.lineWidth = 3;
      L.ink.strokeText(s, W / 2 + (0.02 * sz) / 2, y); // matches fitText's centring nudge
      (L.ink as C2 & { letterSpacing?: string }).letterSpacing = '0px';
      L.ink.restore();
    }
  });
  // a rule between medallion and taunt
  L.foil.save();
  L.foil.lineWidth = 2.5;
  L.foil.beginPath();
  L.foil.moveTo(220, 790);
  L.foil.lineTo(W / 2 - 22, 790);
  L.foil.moveTo(W / 2 + 22, 790);
  L.foil.lineTo(W - 220, 790);
  L.foil.stroke();
  L.foil.beginPath();
  L.foil.moveTo(W / 2, 776);
  L.foil.lineTo(W / 2 + 14, 790);
  L.foil.lineTo(W / 2, 804);
  L.foil.lineTo(W / 2 - 14, 790);
  L.foil.closePath();
  L.foil.fill();
  L.foil.restore();
}

/* ------------------------------------------------------------------ back face */
type BackDraw = (L: Layers, b: CardBack, box: { x: number; y: number; w: number; h: number }) => void;

/** a flame: three tongues */
function flamePath(x: number, y: number, s: number) {
  const p = new Path2D();
  p.moveTo(x, y + s * 0.5);
  p.bezierCurveTo(x - s * 0.55, y + s * 0.45, x - s * 0.5, y - s * 0.05, x - s * 0.22, y - s * 0.32);
  p.bezierCurveTo(x - s * 0.24, y - s * 0.1, x - s * 0.12, y - s * 0.02, x - s * 0.06, y - s * 0.08);
  p.bezierCurveTo(x - s * 0.14, y - s * 0.4, x + s * 0.02, y - s * 0.62, x + s * 0.06, y - s * 0.78);
  p.bezierCurveTo(x + s * 0.14, y - s * 0.5, x + s * 0.4, y - s * 0.36, x + s * 0.34, y - s * 0.02);
  p.bezierCurveTo(x + s * 0.44, y - s * 0.12, x + s * 0.46, y - s * 0.26, x + s * 0.42, y - s * 0.36);
  p.bezierCurveTo(x + s * 0.64, y - s * 0.1, x + s * 0.6, y + s * 0.42, x, y + s * 0.5);
  p.closePath();
  return p;
}

function wheatPath(x: number, y: number, s: number) {
  const p = new Path2D();
  for (const k of [-1, 0, 1]) {
    const sx = x + k * s * 0.18;
    // stalk
    p.addPath(rrect(sx - s * 0.015 + k * s * 0.05, y - s * 0.1, s * 0.03, s * 0.62, s * 0.01));
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) p.addPath(ell(sx + side * s * 0.05, y - s * 0.12 - i * s * 0.11, s * 0.05, s * 0.08, side * 0.5));
    }
    p.addPath(ell(sx, y - s * 0.7, s * 0.04, s * 0.07));
  }
  return p;
}

function anvilPath(x: number, y: number, s: number) {
  const p = new Path2D();
  p.moveTo(x - s * 0.6, y - s * 0.2);
  p.lineTo(x + s * 0.4, y - s * 0.2);
  p.quadraticCurveTo(x + s * 0.62, y - s * 0.18, x + s * 0.7, y - s * 0.05);
  p.quadraticCurveTo(x + s * 0.4, y - s * 0.04, x + s * 0.28, y + s * 0.02);
  p.lineTo(x + s * 0.18, y + s * 0.08);
  p.lineTo(x + s * 0.18, y + s * 0.26);
  p.lineTo(x + s * 0.38, y + s * 0.42);
  p.lineTo(x - s * 0.42, y + s * 0.42);
  p.lineTo(x - s * 0.24, y + s * 0.26);
  p.lineTo(x - s * 0.24, y + s * 0.08);
  p.quadraticCurveTo(x - s * 0.5, y + s * 0.02, x - s * 0.6, y - s * 0.2);
  p.closePath();
  return p;
}

function moonPath(x: number, y: number, r: number) {
  return circ(x, y, r);
}

function moonDraw(L: Layers, x: number, y: number, r: number, gap: number) {
  const m = moonPath(x, y, r);
  // shadowed limb: hatching that thickens toward the lower right
  hatchIn(L.ink, m, [x - r, y - r, x + r, y + r], { angle: -0.5, gap, lw: [0.5, gap * 0.7], dark: -0.1 });
  L.ink.save();
  L.ink.lineWidth = Math.max(2, r * 0.02);
  L.ink.stroke(m);
  // craters
  for (let i = 0; i < 9; i++) {
    const a = h1(i * 4.1) * TAU;
    const rr = Math.sqrt(h1(i * 2.3)) * r * 0.72;
    const cr = r * (0.06 + 0.1 * h1(i * 9.7));
    const cx = x + Math.cos(a) * rr;
    const cy = y + Math.sin(a) * rr;
    L.ink.lineWidth = Math.max(1.5, cr * 0.12);
    L.ink.beginPath();
    L.ink.arc(cx, cy, cr, 0, TAU);
    L.ink.stroke();
    L.ink.beginPath();
    L.ink.arc(cx + cr * 0.15, cy + cr * 0.15, cr * 0.8, -0.3, 1.9);
    L.ink.lineWidth = Math.max(2, cr * 0.25);
    L.ink.stroke();
  }
  L.ink.restore();
}

/** an Apollo bootprint (sole with ribbed tread), centred, pointing up */
export function bootPath(x: number, y: number, s: number) {
  const p = new Path2D();
  p.moveTo(x - s * 0.22, y + s * 0.48);
  p.bezierCurveTo(x - s * 0.3, y + s * 0.2, x - s * 0.3, y - s * 0.1, x - s * 0.24, y - s * 0.3);
  p.bezierCurveTo(x - s * 0.18, y - s * 0.52, x + s * 0.18, y - s * 0.52, x + s * 0.24, y - s * 0.3);
  p.bezierCurveTo(x + s * 0.3, y - s * 0.1, x + s * 0.28, y + s * 0.22, x + s * 0.2, y + s * 0.48);
  p.bezierCurveTo(x + s * 0.12, y + s * 0.6, x - s * 0.14, y + s * 0.6, x - s * 0.22, y + s * 0.48);
  p.closePath();
  return p;
}

export function bootTread(c: C2, x: number, y: number, s: number) {
  c.save();
  c.clip(bootPath(x, y, s));
  c.fillStyle = '#fff';
  for (let i = 0; i < 15; i++) {
    const yy = y - s * 0.5 + i * s * 0.072;
    const ww = s * 0.6;
    c.fillRect(x - ww / 2, yy, ww, s * 0.036);
  }
  c.restore();
}

function stampDrawing(L: Layers, x: number, y: number, s: number, die: string) {
  // engraved side view of the AND YET stamp: knob, neck, block, die
  const knob = new Path2D();
  knob.addPath(ell(x, y - s * 0.62, s * 0.22, s * 0.2));
  knob.addPath(rrect(x - s * 0.07, y - s * 0.48, s * 0.14, s * 0.26, s * 0.04));
  knob.addPath(rrect(x - s * 0.2, y - s * 0.24, s * 0.4, s * 0.08, s * 0.03));
  const block = rrect(x - s * 0.5, y - s * 0.16, s * 1.0, s * 0.34, s * 0.04);
  for (const p of [knob, block]) {
    hatchIn(L.ink, p, [x - s * 0.5, y - s * 0.85, x + s * 0.5, y + s * 0.2], { angle: 0.0, gap: s * 0.03, lw: [0.8, s * 0.018] });
    L.ink.lineWidth = s * 0.012;
    L.ink.stroke(p);
    L.foil.save();
    L.foil.globalAlpha = 0.6;
    L.foil.fill(p);
    L.foil.restore();
  }
  // the die and its print below: the words land on the paper
  L.ink.fillRect(x - s * 0.46, y + s * 0.18, s * 0.92, s * 0.05);
  L.ink.save();
  fitText(L.ink, die.toUpperCase(), x, y + s * 0.62, s * 0.9, s * 0.34, 900);
  L.ink.lineWidth = s * 0.014;
  L.ink.stroke(rrect(x - s * 0.52, y + s * 0.3, s * 1.04, s * 0.42, s * 0.05));
  L.ink.restore();
  // impact lines
  L.acc.lineWidth = s * 0.016;
  for (const sx of [-1, 1])
    for (let k = 0; k < 3; k++) {
      L.acc.beginPath();
      L.acc.moveTo(x + sx * s * (0.62 + k * 0.08), y + s * (0.26 - k * 0.1));
      L.acc.lineTo(x + sx * s * (0.8 + k * 0.1), y + s * (0.16 - k * 0.14));
      L.acc.stroke();
    }
}

const BACKS: Record<BackArt, BackDraw> = {
  tools(L, _b, { x, y, w, h }) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const s = Math.min(w, h) * 0.5;
    // a spear: long shaft, leaf-shaped flint point
    const ang = -0.85;
    L.ink.save();
    L.ink.translate(cx, cy);
    L.ink.rotate(ang);
    const shaft = rrect(-s * 0.95, -s * 0.03, s * 1.55, s * 0.06, s * 0.02);
    hatchIn(L.ink, shaft, [-s, -s * 0.05, s, s * 0.05], { angle: 1.2, gap: s * 0.02 });
    L.ink.lineWidth = 3;
    L.ink.stroke(shaft);
    const pt = new Path2D();
    pt.moveTo(s * 0.55, 0);
    pt.quadraticCurveTo(s * 0.75, -s * 0.13, s * 1.0, 0);
    pt.quadraticCurveTo(s * 0.75, s * 0.13, s * 0.55, 0);
    pt.closePath();
    L.ink.fill(pt);
    L.acc.save();
    L.acc.translate(cx, cy);
    L.acc.rotate(ang);
    L.acc.fill(pt);
    L.acc.restore();
    // binding
    for (let i = 0; i < 6; i++) {
      L.ink.lineWidth = 3;
      L.ink.beginPath();
      L.ink.moveTo(s * (0.5 + i * 0.012), -s * 0.05);
      L.ink.lineTo(s * (0.52 + i * 0.012), s * 0.05);
      L.ink.stroke();
    }
    L.ink.restore();
    // a hand axe (biface), flaked
    const ax = new Path2D();
    const hx = cx - s * 0.28;
    const hy = cy + s * 0.28;
    ax.moveTo(hx, hy - s * 0.62);
    ax.bezierCurveTo(hx + s * 0.32, hy - s * 0.3, hx + s * 0.36, hy + s * 0.25, hx + s * 0.16, hy + s * 0.42);
    ax.bezierCurveTo(hx + s * 0.05, hy + s * 0.5, hx - s * 0.05, hy + s * 0.5, hx - s * 0.16, hy + s * 0.42);
    ax.bezierCurveTo(hx - s * 0.36, hy + s * 0.25, hx - s * 0.32, hy - s * 0.3, hx, hy - s * 0.62);
    ax.closePath();
    L.ink.save();
    L.ink.fillStyle = '#000';
    L.ink.fill(ax);
    L.ink.fillStyle = '#fff';
    L.ink.clip(ax);
    // flake scars: scallops, hatched
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const fx = hx + Math.cos(a) * s * 0.3;
      const fy = hy - s * 0.05 + Math.sin(a) * s * 0.48;
      const fp = ell(fx, fy, s * 0.17, s * 0.12, a);
      hatchIn(L.ink, fp, [fx - s * 0.2, fy - s * 0.2, fx + s * 0.2, fy + s * 0.2], { angle: a + 1.4, gap: s * 0.022, lw: [0.6, 3.2] });
      L.ink.lineWidth = 2;
      L.ink.stroke(fp);
    }
    L.ink.restore();
    L.ink.lineWidth = 4;
    L.ink.stroke(ax);
  },
  houses(L, _b, { x, y, w, h }) {
    const base = y + h * 0.8;
    const items: [number, number, number][] = [
      [x + w * 0.24, w * 0.3, h * 0.36],
      [x + w * 0.58, w * 0.36, h * 0.5],
      [x + w * 0.82, w * 0.22, h * 0.3],
    ];
    for (const [hx, hw, hh] of items) {
      const wall = new Path2D();
      wall.rect(hx - hw / 2, base - hh * 0.6, hw, hh * 0.6);
      const roof = new Path2D();
      roof.moveTo(hx - hw * 0.62, base - hh * 0.58);
      roof.lineTo(hx, base - hh);
      roof.lineTo(hx + hw * 0.62, base - hh * 0.58);
      roof.closePath();
      // bricks
      L.ink.save();
      L.ink.clip(wall);
      L.ink.lineWidth = 2;
      for (let r = 0; r < 14; r++) {
        const yy = base - r * 14;
        L.ink.beginPath();
        L.ink.moveTo(hx - hw, yy);
        L.ink.lineTo(hx + hw, yy);
        L.ink.stroke();
        for (let k = -6; k <= 6; k++) {
          const xx = hx + k * 28 + (r % 2) * 14;
          L.ink.beginPath();
          L.ink.moveTo(xx, yy);
          L.ink.lineTo(xx, yy - 14);
          L.ink.stroke();
        }
      }
      L.ink.restore();
      hatchIn(L.ink, wall, [hx - hw / 2, base - hh * 0.6, hx + hw / 2, base], { angle: 0.9, gap: 10, lw: [0, 3], alpha: 0.7 });
      hatchIn(L.ink, roof, [hx - hw * 0.62, base - hh, hx + hw * 0.62, base - hh * 0.58], { angle: -0.4, gap: 7, lw: [1, 4.5] });
      L.ink.lineWidth = 4;
      L.ink.stroke(wall);
      L.ink.stroke(roof);
      // door (lit from inside: accent)
      const door = rrect(hx - hw * 0.12, base - hh * 0.3, hw * 0.24, hh * 0.3, hw * 0.1);
      L.ink.save();
      L.ink.fillStyle = '#000';
      L.ink.fill(door);
      L.ink.restore();
      L.acc.fill(door);
      L.ink.lineWidth = 3;
      L.ink.stroke(door);
    }
    L.ink.lineWidth = 4;
    L.ink.beginPath();
    L.ink.moveTo(x, base);
    L.ink.lineTo(x + w, base);
    L.ink.stroke();
    for (let i = 0; i < 18; i++) {
      L.ink.lineWidth = 2;
      L.ink.beginPath();
      L.ink.moveTo(x + (i / 18) * w, base + 12);
      L.ink.lineTo(x + (i / 18) * w + 22, base + 12);
      L.ink.stroke();
    }
  },
  medicine(L, _b, { x, y, w, h }) {
    const cx = x + w * 0.42;
    const base = y + h * 0.82;
    // mortar
    const m = new Path2D();
    m.moveTo(cx - w * 0.3, base - h * 0.32);
    m.lineTo(cx + w * 0.3, base - h * 0.32);
    m.bezierCurveTo(cx + w * 0.3, base - h * 0.05, cx + w * 0.18, base, cx, base);
    m.bezierCurveTo(cx - w * 0.18, base, cx - w * 0.3, base - h * 0.05, cx - w * 0.3, base - h * 0.32);
    m.closePath();
    hatchIn(L.ink, m, [cx - w * 0.3, base - h * 0.32, cx + w * 0.3, base], { angle: 0.1, gap: 8, lw: [0.8, 5] });
    L.ink.lineWidth = 4;
    L.ink.stroke(m);
    L.ink.stroke(ell(cx, base - h * 0.32, w * 0.3, h * 0.04));
    // pestle
    const p = new Path2D();
    p.moveTo(cx + w * 0.02, base - h * 0.3);
    p.lineTo(cx + w * 0.32, base - h * 0.7);
    p.arc(cx + w * 0.34, base - h * 0.72, w * 0.04, Math.PI * 0.75, Math.PI * 1.75);
    p.lineTo(cx + w * 0.07, base - h * 0.3);
    p.closePath();
    hatchIn(L.ink, p, [cx, base - h * 0.75, cx + w * 0.4, base - h * 0.3], { angle: 0.7, gap: 6, lw: [1, 3] });
    L.ink.lineWidth = 3;
    L.ink.stroke(p);
    // flask with a glowing draught
    const fx = x + w * 0.82;
    const flask = new Path2D();
    flask.moveTo(fx - w * 0.04, base - h * 0.62);
    flask.lineTo(fx - w * 0.04, base - h * 0.45);
    flask.lineTo(fx - w * 0.14, base - h * 0.04);
    flask.quadraticCurveTo(fx, base + h * 0.02, fx + w * 0.14, base - h * 0.04);
    flask.lineTo(fx + w * 0.04, base - h * 0.45);
    flask.lineTo(fx + w * 0.04, base - h * 0.62);
    flask.closePath();
    const liquid = new Path2D();
    liquid.moveTo(fx - w * 0.115, base - h * 0.15);
    liquid.lineTo(fx + w * 0.115, base - h * 0.15);
    liquid.lineTo(fx + w * 0.14, base - h * 0.04);
    liquid.quadraticCurveTo(fx, base + h * 0.02, fx - w * 0.14, base - h * 0.04);
    liquid.closePath();
    L.acc.fill(liquid);
    hatchIn(L.ink, liquid, [fx - w * 0.14, base - h * 0.15, fx + w * 0.14, base], { angle: 0, gap: 7, lw: [0.5, 2.5], alpha: 0.6 });
    L.ink.lineWidth = 4;
    L.ink.stroke(flask);
    // herb sprig
    L.ink.lineWidth = 3;
    L.ink.beginPath();
    L.ink.moveTo(x + w * 0.1, base);
    L.ink.quadraticCurveTo(x + w * 0.06, base - h * 0.3, x + w * 0.14, base - h * 0.55);
    L.ink.stroke();
    for (let i = 0; i < 5; i++) {
      const yy = base - h * (0.12 + i * 0.09);
      for (const s of [-1, 1]) {
        const lf = ell(x + w * (0.1 + s * 0.05), yy, w * 0.05, h * 0.02, s * 0.6);
        hatchIn(L.ink, lf, [x, yy - 20, x + w * 0.2, yy + 20], { angle: s, gap: 5, lw: [1, 2.5] });
        L.ink.lineWidth = 2;
        L.ink.stroke(lf);
      }
    }
  },
  moon(L, b, { x, y, w, h }) {
    const r = Math.min(w, h) * 0.34;
    const cx = x + w / 2;
    const cy = y + r + h * 0.03;
    moonDraw(L, cx, cy, r, 9);
    // the bootprint pressed into the dust, in the foreground
    const bx = cx + w * 0.2;
    const by = y + h * 0.78;
    const bs = h * 0.28;
    L.ink.save();
    L.ink.translate(bx, by);
    L.ink.rotate(0.25);
    L.ink.lineWidth = 4;
    L.ink.stroke(bootPath(0, 0, bs));
    bootTread(L.ink, 0, 0, bs);
    L.ink.restore();
    L.acc.save();
    L.acc.translate(bx, by);
    L.acc.rotate(0.25);
    L.acc.globalAlpha = 0.6;
    L.acc.fill(bootPath(0, 0, bs));
    L.acc.restore();
    // ground stipple
    for (let i = 0; i < 260; i++) {
      const px = x + h1(i * 1.3) * w;
      const py = y + h * 0.66 + h1(i * 2.9) * h * 0.32;
      if (Math.hypot((px - bx) / (bs * 0.35), (py - by) / (bs * 0.6)) < 1) continue;
      L.ink.beginPath();
      L.ink.arc(px, py, 1 + 2 * h1(i * 5.1), 0, TAU);
      L.ink.fill();
    }
    // the rows (distance, year) under the Moon, left of the print
    if (b.rows) {
      b.rows.slice(0, 2).forEach((s, i) => {
        L.ink.save();
        L.ink.textAlign = 'left';
        fitWidth(L.ink, s, w * 0.96, { id: `cards-art/moon/${i}`, family: 'Martian Mono', weight: 500, maxSize: i ? 40 : 48 });
        L.ink.fillText(s, x + w * 0.02, y + h * (0.76 + i * 0.1));
        L.ink.restore();
      });
    }
  },
  cascade(L, b, { x, y, w, h }) {
    // top: four steps on a timeline whose gaps shrink (evolution's clock speeding up);
    // below: the same four as a legend in big type, one per row, so the dates read on a phone
    const rows = (b.rows ?? ['FIRE|', 'FARMS|', 'IRON|', 'MOON|']).slice(0, 4).map((r) => r.split('|'));
    const xs = [0.12, 0.6, 0.83, 0.95].map((u) => x + u * w);
    const cy = y + h * 0.17;
    const s = w * 0.2;
    const baseY = cy + s * 0.62;
    L.ink.lineWidth = 4;
    L.ink.beginPath();
    L.ink.moveTo(x, baseY);
    L.ink.lineTo(x + w, baseY);
    L.ink.stroke();
    for (let i = 0; i < 3; i++) {
      const a0 = xs[i] + s * 0.3;
      const a1 = xs[i + 1] - s * 0.26;
      if (a1 - a0 < 12) continue;
      L.foil.lineWidth = 5;
      L.foil.beginPath();
      L.foil.moveTo(a0, baseY);
      L.foil.lineTo(a1, baseY);
      L.foil.stroke();
      L.foil.beginPath();
      L.foil.moveTo(a1, baseY);
      L.foil.lineTo(a1 - 18, baseY - 11);
      L.foil.lineTo(a1 - 18, baseY + 11);
      L.foil.closePath();
      L.foil.fill();
    }
    const icons = [
      (px: number, sz: number) => flamePath(px, cy, sz),
      (px: number, sz: number) => wheatPath(px, cy + sz * 0.25, sz),
      (px: number, sz: number) => anvilPath(px, cy + sz * 0.1, sz * 0.7),
      (px: number, sz: number) => moonPath(px, cy, sz * 0.32),
    ];
    const sizes = [s * 1.0, s * 0.62, s * 0.5, s * 0.44];
    xs.forEach((px, i) => {
      const sz = sizes[i];
      const p = icons[i](px, sz);
      if (i === 0) L.acc.fill(p);
      hatchIn(L.ink, p, [px - sz * 0.6, cy - sz * 0.8, px + sz * 0.6, cy + sz * 0.6], { angle: -0.5, gap: 6, lw: [0.8, 3.5] });
      L.ink.lineWidth = 5;
      L.ink.stroke(p);
      // the step number under each icon
      L.foil.save();
      L.foil.textAlign = 'center';
      L.foil.font = '900 40px "Big Shoulders Display"';
      L.foil.fillText(String(i + 1), px, baseY + 46);
      L.foil.restore();
    });
    // the legend
    const top = y + h * 0.36;
    const rh = (h * 0.62) / 4;
    rows.forEach(([name, yrs], i) => {
      const ry = top + rh * (i + 0.72);
      L.foil.save();
      L.foil.textAlign = 'left';
      L.foil.font = '900 46px "Big Shoulders Display"';
      L.foil.fillText(String(i + 1), x, ry);
      L.foil.restore();
      L.ink.save();
      L.ink.textAlign = 'left';
      // the name and the years share the row: the years shrink first, then the name (kit/fit.ts)
      fitWidth(L.ink, yrs ?? '', w * 0.62, { id: `cards-art/cascade/yrs/${i}`, family: 'Big Shoulders Display', weight: 700, maxSize: 66, minSize: 30 });
      const yrsW = L.ink.measureText(yrs ?? '').width;
      const yrsFont = L.ink.font;
      fitWidth(L.ink, name ?? '', Math.max(60, w - 44 - yrsW - 36), { id: `cards-art/cascade/name/${i}`, family: 'Big Shoulders Display', weight: 900, maxSize: 84, minSize: 36 });
      L.ink.fillText(name ?? '', x + 44, ry);
      L.ink.textAlign = 'right';
      L.ink.font = yrsFont;
      L.ink.fillText(yrs ?? '', x + w, ry);
      L.ink.restore();
      if (i < 3) {
        L.ink.save();
        L.ink.globalAlpha = 0.35;
        L.ink.lineWidth = 2;
        L.ink.beginPath();
        L.ink.moveTo(x, ry + rh * 0.3);
        L.ink.lineTo(x + w, ry + rh * 0.3);
        L.ink.stroke();
        L.ink.restore();
      }
    });
  },
  eradicated(L, _b, { x, y, w, h }) {
    const cx = x + w / 2;
    const cy = y + h * 0.46;
    const s = Math.min(w, h) * 0.42;
    for (const c of [L.ink, L.acc]) {
      c.save();
      c.translate(cx, cy);
    }
    // virion engraved in ink only (no accent: it is dead)
    const vir = new Path2D();
    vir.addPath(circ(0, 0, s * 0.56));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.1;
      vir.addPath(circ(Math.cos(a) * s * 0.78, Math.sin(a) * s * 0.78, s * 0.07));
      const sp = new Path2D();
      sp.moveTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5);
      sp.lineTo(Math.cos(a) * s * 0.74, Math.sin(a) * s * 0.74);
      L.ink.lineWidth = s * 0.05;
      L.ink.stroke(sp);
    }
    hatchIn(L.ink, vir, [-s, -s, s, s], { angle: -0.6, gap: s * 0.05, lw: [1, s * 0.03] });
    L.ink.lineWidth = s * 0.025;
    L.ink.stroke(vir);
    // the strike: a bold X in the answer colour, with an ink outline
    const X = new Path2D();
    const k = s * 0.95;
    const t = s * 0.1;
    for (const sg of [1, -1]) {
      X.moveTo(-k, -k * sg - t);
      X.lineTo(k, k * sg - t);
      X.lineTo(k, k * sg + t);
      X.lineTo(-k, -k * sg + t);
      X.closePath();
    }
    L.acc.fill(X);
    L.ink.save();
    L.ink.fillStyle = '#000';
    L.ink.fill(X);
    L.ink.restore();
    L.ink.lineWidth = 3;
    L.ink.stroke(X);
    for (const c of [L.ink, L.acc]) c.restore();
  },
  wiring(L, _b, { x, y, w, h }) {
    // a brain in profile, packed with wiring
    const cx = x + w / 2;
    const cy = y + h * 0.46;
    const s = Math.min(w * 0.46, h * 0.44);
    const br = new Path2D();
    br.moveTo(cx - s * 0.95, cy + s * 0.1);
    br.bezierCurveTo(cx - s * 1.05, cy - s * 0.5, cx - s * 0.6, cy - s * 0.85, cx - s * 0.1, cy - s * 0.82);
    br.bezierCurveTo(cx + s * 0.4, cy - s * 0.9, cx + s * 0.95, cy - s * 0.6, cx + s * 0.98, cy - s * 0.1);
    br.bezierCurveTo(cx + s * 1.02, cy + s * 0.3, cx + s * 0.7, cy + s * 0.5, cx + s * 0.4, cy + s * 0.46);
    br.bezierCurveTo(cx + s * 0.3, cy + s * 0.62, cx + s * 0.05, cy + s * 0.66, cx - s * 0.05, cy + s * 0.52);
    br.bezierCurveTo(cx - s * 0.4, cy + s * 0.6, cx - s * 0.9, cy + s * 0.5, cx - s * 0.95, cy + s * 0.1);
    br.closePath();
    // brain stem
    const stem = rrect(cx + s * 0.02, cy + s * 0.48, s * 0.16, s * 0.42, s * 0.06);
    L.ink.lineWidth = 5;
    L.ink.stroke(br);
    L.ink.lineWidth = 3;
    L.ink.stroke(stem);
    // nodes (deterministic) and their wiring
    const pts: [number, number][] = [];
    for (let i = 0; pts.length < 110 && i < 2000; i++) {
      const px = cx + (h1(i * 1.71) * 2 - 1) * s;
      const py = cy + (h1(i * 3.13) * 2 - 1) * s * 0.85;
      L.ink.save();
      const inside = L.ink.isPointInPath(br, px, py);
      L.ink.restore();
      if (inside) pts.push([px, py]);
    }
    L.ink.save();
    L.ink.clip(br);
    for (let i = 0; i < pts.length; i++) {
      // each node wires to its 3 nearest
      const d = pts.map((p, j) => [Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), j]).sort((a, b) => a[0] - b[0]);
      for (let k = 1; k <= 3; k++) {
        const j = d[k][1];
        const lit = (i + j) % 7 === 0;
        const c = lit ? L.acc : L.ink;
        c.lineWidth = lit ? 4 : 2;
        c.beginPath();
        c.moveTo(pts[i][0], pts[i][1]);
        const mx = (pts[i][0] + pts[j][0]) / 2 + (h1(i + j) - 0.5) * 20;
        const my = (pts[i][1] + pts[j][1]) / 2 + (h1(i * j) - 0.5) * 20;
        c.quadraticCurveTo(mx, my, pts[j][0], pts[j][1]);
        c.stroke();
        if (lit) {
          L.ink.lineWidth = 1.5;
          L.ink.stroke();
        }
      }
    }
    L.ink.restore();
    for (const [px, py] of pts) {
      L.ink.beginPath();
      L.ink.arc(px, py, 5, 0, TAU);
      L.ink.fill();
    }
  },
  stamp(L, b, { x, y, w, h }) {
    stampDrawing(L, x + w / 2, y + h * 0.5, Math.min(w, h) * 0.55, b.rows?.[0] ?? 'AND YET');
  },
  growth(L, _b, { x, y, w, h }) {
    // the AI piece, three sizes on rising steps
    const base = y + h * 0.86;
    const sizes = [0.13, 0.2, 0.3];
    let px = x + w * 0.14;
    sizes.forEach((sz, i) => {
      const s = sz * w;
      const by = base - i * h * 0.12;
      // step
      L.ink.lineWidth = 3;
      L.ink.strokeRect(px - s * 0.7, by, s * 1.4 + (i < 2 ? w * 0.06 : 0), h * 0.12 * (i + 1));
      // an isometric block: top, left, right faces
      const top = new Path2D();
      top.moveTo(px, by - s * 1.15);
      top.lineTo(px + s * 0.6, by - s * 0.85);
      top.lineTo(px, by - s * 0.55);
      top.lineTo(px - s * 0.6, by - s * 0.85);
      top.closePath();
      const left = new Path2D();
      left.moveTo(px - s * 0.6, by - s * 0.85);
      left.lineTo(px, by - s * 0.55);
      left.lineTo(px, by);
      left.lineTo(px - s * 0.6, by - s * 0.3);
      left.closePath();
      const right = new Path2D();
      right.moveTo(px + s * 0.6, by - s * 0.85);
      right.lineTo(px, by - s * 0.55);
      right.lineTo(px, by);
      right.lineTo(px + s * 0.6, by - s * 0.3);
      right.closePath();
      L.acc.fill(top);
      hatchIn(L.ink, left, [px - s * 0.6, by - s, px, by], { angle: 1.57, gap: 6, lw: [1, 2.5] });
      hatchIn(L.ink, right, [px, by - s, px + s * 0.6, by], { angle: 0.4, gap: 5, lw: [2, 5] });
      L.ink.lineWidth = 3;
      for (const p of [top, left, right]) L.ink.stroke(p);
      // circuitry on the top face
      L.acc.lineWidth = 2;
      L.ink.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) {
        for (const c of [L.ink]) {
          c.beginPath();
          c.moveTo(px - s * 0.3 + k * s * 0.15, by - s * 0.7 - k * s * 0.07);
          c.lineTo(px + s * 0.05 + k * s * 0.15, by - s * 0.88 - k * s * 0.07);
          c.stroke();
        }
      }
      px += s * 1.4 + w * 0.06;
    });
  },
  hand(L, _b, { x, y, w, h }) {
    const s = Math.min(w, h) * 0.5;
    const cx = x + w / 2;
    const cy = y + h * 0.55;
    const p = handPath(s, cx, cy, 5);
    L.acc.save();
    L.acc.globalAlpha = 0.5;
    L.acc.fill(p);
    L.acc.restore();
    hatchIn(L.ink, p, [cx - s * 0.8, cy - s, cx + s * 0.6, cy + s * 0.7], { angle: -0.5, gap: 7, lw: [0.6, 4] });
    L.ink.lineWidth = 5;
    L.ink.stroke(p);
    // palm creases
    L.ink.lineWidth = 3;
    L.ink.beginPath();
    L.ink.moveTo(cx - s * 0.3, cy + s * 0.15);
    L.ink.quadraticCurveTo(cx, cy + s * 0.05, cx + s * 0.36, cy + s * 0.12);
    L.ink.moveTo(cx - s * 0.32, cy + s * 0.32);
    L.ink.quadraticCurveTo(cx - s * 0.1, cy + s * 0.2, cx + s * 0.3, cy + s * 0.3);
    L.ink.stroke();
    // counting ticks above each fingertip: 1-5
    const tips: [number, number][] = [
      [-0.64, -0.12],
      [-0.31 - 0.07, -0.68],
      [-0.1 - 0.03, -0.9],
      [0.11 + 0.03, -0.86],
      [0.3 + 0.07, -0.66],
    ];
    tips.forEach(([tx, ty], i) => {
      L.foil.save();
      L.foil.font = '900 46px "Big Shoulders Display"';
      L.foil.textAlign = 'center';
      L.foil.fillText(String(i + 1), cx + tx * s, cy + ty * s - 44);
      L.foil.restore();
    });
  },
  forecasts(L, b, { x, y, w, h }) {
    // three rows: the year, the forecast in big type, and a bar track; the BARS themselves are
    // filled by the card shader (ObjectionCard.set({ bars })) so a section can animate the shrink
    const rows = (b.rows ?? []).slice(0, 3).map((r) => r.split('|'));
    rows.forEach(([yr, says], i) => {
      const R = forecastRow(i, { x, y, w, h });
      L.ink.save();
      L.ink.textAlign = 'left';
      L.ink.font = `900 ${FORECAST_LAYOUT.year}px "Big Shoulders Display"`;
      L.ink.fillText(yr ?? '', R.x0, R.yearBase);
      fitWidth(L.ink, says ?? '', R.x1 - R.x0, { id: `cards-art/forecast/${i}`, family: 'Big Shoulders Display', weight: 900, maxSize: FORECAST_LAYOUT.says, minSize: 36 });
      L.ink.fillText(says ?? '', R.x0, R.saysBase);
      // the full-length track the bar shrinks along: a thin engraved outline with ticks
      L.ink.lineWidth = 3;
      L.ink.globalAlpha = 0.55;
      L.ink.stroke(rrect(R.x0, R.barTop, R.x1 - R.x0, R.barBottom - R.barTop, 8));
      for (let k = 1; k < 10; k++) {
        const tx = R.x0 + ((R.x1 - R.x0) * k) / 10;
        L.ink.beginPath();
        L.ink.moveTo(tx, R.barBottom);
        L.ink.lineTo(tx, R.barBottom + 12);
        L.ink.stroke();
      }
      L.ink.restore();
    });
  },
  inventory(L, b, { x, y, w, h }) {
    const rows = (b.rows ?? []).map((r) => r.split('|'));
    const rh = Math.min(120, h / Math.max(1, rows.length));
    rows.forEach(([k, v], i) => {
      const ry = y + rh * (i + 0.75);
      L.ink.save();
      fitPair(L.ink, k ?? '', v ?? '', x + 20, x + w - 20, { id: `cards-art/inventory/${k}`, family: 'Big Shoulders Display', weight: 900, maxSize: Math.min(76, rh * 0.7), gap: 40 });
      L.ink.textAlign = 'left';
      L.ink.fillText(k ?? '', x + 20, ry);
      L.ink.textAlign = 'right';
      L.ink.fillText(v ?? '', x + w - 20, ry);
      L.ink.lineWidth = 2;
      L.ink.setLineDash([4, 10]);
      L.ink.beginPath();
      L.ink.moveTo(x + 20, ry + 18);
      L.ink.lineTo(x + w - 20, ry + 18);
      L.ink.stroke();
      L.ink.restore();
    });
  },
  blank() {},
};

export function drawBack(b: CardBack): HTMLCanvasElement {
  const { w: W, h: H } = ART;
  const L = layers();
  frame(L, true);
  if (b.title) {
    spaced(L.foil, b.title.toUpperCase(), W / 2, 176, 64, 0.2, 900, 'Big Shoulders Display', W - 300);
    L.foil.lineWidth = 3;
    for (const sx of [-1, 1]) {
      L.foil.beginPath();
      L.foil.moveTo(W / 2 + sx * 170, 154);
      L.foil.lineTo(W / 2 + sx * 330, 154);
      L.foil.stroke();
      L.foil.beginPath();
      L.foil.arc(W / 2 + sx * 345, 154, 7, 0, TAU);
      L.foil.fill();
    }
  }
  const box = { ...BACK_BOX };
  BACKS[b.art](L, b, box);
  // label: big black ink, fitted
  L.foil.lineWidth = 2.5;
  L.foil.beginPath();
  L.foil.moveTo(170, 1218);
  L.foil.lineTo(W - 170, 1218);
  L.foil.stroke();
  const label = b.label.toUpperCase();
  const words = label.split('\n');
  const lh = words.length > 1 ? 110 : 150;
  words.forEach((s, i) => fitText(L.ink, s, W / 2, 1352 + (i - (words.length - 1)) * lh * 0.92 + (words.length > 1 ? 40 : 0), W - 230, lh, 900));
  if (b.sub) {
    L.ink.save();
    L.ink.textAlign = 'center';
    fitWidth(L.ink, b.sub, W - 300, { id: `cards-art/back-sub`, family: 'Martian Mono', weight: 500, maxSize: 34, minSize: 16 });
    L.ink.fillText(b.sub, W / 2, 1440);
    L.ink.restore();
  }
  return pack(L);
}

/* ------------------------------------------------------------------ marks: what the stamp leaves */
/** the narrowest a CJK AND YET mark is squeezed by drawMark's 640 px cap before its size comes down instead (English: 0.67, untouched) */
export const MARK_CJK_SQUEEZE = 0.8;
/** the AND YET impression (white = ink). mirror: true for the die itself */
export function drawMark(text: string, mirror = false): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 512);
  if (mirror) {
    c.translate(1024, 0);
    c.scale(-1, 1);
  }
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  c.lineWidth = 22;
  const p = rrect(30, 30, 964, 452, 70);
  c.stroke(p);
  c.lineWidth = 7;
  c.stroke(rrect(66, 66, 892, 380, 46));
  // stars either side
  for (const sx of [130, 894]) {
    c.save();
    c.translate(sx, 256);
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const r = i % 2 ? 18 : 44;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.restore();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 300px "Big Shoulders Display"';
  (c as C2 & { letterSpacing?: string }).letterSpacing = '6px';
  // ja / zh-Hans: square kana and kanji squeezed by the 640 px cap read as half-width (それでも at 0.52); below
  // MARK_CJK_SQUEEZE the size comes down instead, in the same stamp. English never takes this (no CJK): its 0.67 stays
  const word = text.toUpperCase();
  // (the die's word may be the English literal, swapped at draw time: T() gives the words as drawn)
  if (hasCJK(T(word))) {
    const w = c.measureText(word).width;
    if (w * MARK_CJK_SQUEEZE > 640) c.font = `900 ${300 * (640 / (w * MARK_CJK_SQUEEZE))}px "Big Shoulders Display"`;
  }
  c.fillText(word, 515, 268, 640);
  return cv;
}

/** an Apollo bootprint mark (white = pressed) */
export function drawBootMark(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 512, 512);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fill(bootPath(256, 256, 420));
  bootTread(c, 256, 256, 420);
  return cv;
}

/** the sigil alone (for the wax seal relief): white = raised */
export function drawSigilMask(god: GodKey, px = 512): HTMLCanvasElement {
  const L = layers(px, px);
  for (const c of all(L)) {
    c.save();
    c.translate(px / 2, px / 2);
  }
  SIGILS[god](L, px * 0.36);
  for (const c of all(L)) c.restore();
  // combine: accent (shape) + foil (details) as relief
  const out = document.createElement('canvas');
  out.width = px;
  out.height = px;
  const o = out.getContext('2d')!;
  o.drawImage(L.acc.canvas, 0, 0);
  o.globalCompositeOperation = 'lighter';
  o.drawImage(L.foil.canvas, 0, 0);
  // a raised ring near the rim
  o.globalCompositeOperation = 'source-over';
  o.strokeStyle = '#fff';
  o.lineWidth = px * 0.035;
  o.beginPath();
  o.arc(px / 2, px / 2, px * 0.44, 0, TAU);
  o.stroke();
  return out;
}
