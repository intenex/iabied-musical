import { canvas, deckleMask, font, hash2, hatch, inkText, laidPaper, noiseAt } from '../../../heroes/hc-art.ts';
import { drawSilhouette } from '../../../heroes/hc-silhouette.ts';
import { HC } from '../palette.ts';
import { CODA, FINAL } from '../copy.ts';

/**
 * CODA canvas art (builder E): everything printed, written or engraved on the
 * coda's paper, drawn once at setup (reload to see copy.ts edits). Uses builder
 * A's paper and letterpress helpers (heroes/hc-art.ts) and builder B's
 * silhouettes (drawSilhouette) so the coda is drawn in the film's own hand.
 *
 *   psCard()        the young man's handwritten P.S. (CODA.card)
 *   stampNo()       the NO die's impression (alpha mask; CODA.stamp)
 *   vignette(k)     the engraved cabinet cards held into the light: 'laugh' | 'stars' | 'hands'
 *   locketPortrait() / locketLid()   the two profiles inside the locket; 'yours' engraved in its lid
 *   specSheet()     the patent specification, its drawing blank (CODA.spec)
 *   pencilNote()    the pencil's "(so far)" (alpha mask, revealed left to right as it writes)
 *   bookCover() / bookPage(i)   THE STORY OF US and its engravings (CODA.book)
 *   letterFace(i)   a letter in the final swirl (FINAL.hopes)
 *
 * Every function returns a canvas; sizes are in pixels, aspect = the paper's.
 * Deterministic: hash/noise only, never Math.random.
 */

type Ctx = CanvasRenderingContext2D;
const INK: string = HC.ink;
const PEN = '#1C2333';
const PAPER: string = HC.paper;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- shared helpers

/** small deterministic rng */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** apply an alpha mask (white = keep) to a canvas */
function maskWith(cv: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const c = cv.getContext('2d')!;
  c.save();
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0, cv.width, cv.height);
  c.restore();
}

/** a mask's red channel into the canvas alpha (deckleMask draws white on opaque black-free canvas) */
function alphaFromRed(src: HTMLCanvasElement): HTMLCanvasElement {
  const [cv, c] = canvas(src.width, src.height);
  c.drawImage(src, 0, 0);
  const img = c.getImageData(0, 0, src.width, src.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = d[i];
    d[i] = d[i + 1] = d[i + 2] = 255;
  }
  c.putImageData(img, 0, 0);
  return cv;
}

/** Catmull-Rom through points (closed), corners where p[2] = 1 */
type P = [number, number, number?];
function spline(pts: P[], X: (x: number, y: number) => [number, number], closed = true): Path2D {
  const path = new Path2D();
  const n = pts.length;
  const at = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const [sx, sy] = X(at(0)[0], at(0)[1]);
  path.moveTo(sx, sy);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2);
    const k1 = p1[2] ? 0 : 1 / 6;
    const k2 = p2[2] ? 0 : 1 / 6;
    const a = X(p1[0] + (p2[0] - p0[0]) * k1, p1[1] + (p2[1] - p0[1]) * k1);
    const b = X(p2[0] - (p3[0] - p1[0]) * k2, p2[1] - (p3[1] - p1[1]) * k2);
    const e = X(p2[0], p2[1]);
    path.bezierCurveTo(a[0], a[1], b[0], b[1], e[0], e[1]);
  }
  if (closed) path.closePath();
  return path;
}

/** an engraved star: a fine four-point sparkle in paper colour (cut out of the hatching) */
function sparkle(c: Ctx, x: number, y: number, r: number, color: string = PAPER) {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y);
  c.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
  c.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y);
  c.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r);
  c.fill();
  c.restore();
}

/**
 * Handwriting in a dip pen: the italic serif set glyph by glyph with a wandering
 * baseline, small turns and size changes, uneven ink (pressure) and the odd pool
 * of ink where the nib rested. Returns the width written.
 */
export function handwrite(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  o: { px: number; color?: string; seed?: number; weight?: number; shake?: number; slant?: number; alpha?: number; grow?: number },
) {
  const r = rng(o.seed ?? 7);
  const px = o.px;
  const shake = o.shake ?? 1;
  c.save();
  c.fillStyle = o.color ?? PEN;
  c.textBaseline = 'alphabetic';
  let cx = x;
  const n = str.length;
  for (let i = 0; i < n; i++) {
    const ch = str[i];
    // the hand grows a little unsure toward the end (grow > 0 enlarges the last glyphs)
    const g = 1 + (o.grow ?? 0) * Math.pow(i / Math.max(1, n - 1), 3);
    const size = px * g * (1 + (r() - 0.5) * 0.08 * shake);
    c.font = `italic ${o.weight ?? 380} ${size.toFixed(1)}px "Fraunces"`;
    const w = c.measureText(ch).width;
    if (ch === ' ') {
      cx += w * (0.9 + r() * 0.3);
      continue;
    }
    const by = y + Math.sin(i * 0.55 + (o.seed ?? 7)) * px * 0.025 * shake + noiseAt(i, 0, 3.3, o.seed ?? 7) * px * 0.05 * shake - px * 0.025 * shake;
    const rot = (r() - 0.5) * 0.07 * shake + (o.slant ?? 0);
    c.save();
    c.translate(cx, by);
    c.rotate(rot);
    c.globalAlpha = (o.alpha ?? 1) * (0.8 + 0.2 * r());
    c.fillText(ch, 0, 0);
    // the nib's second pass: a hair offset (ink pools on the downstrokes)
    c.globalAlpha *= 0.35;
    c.fillText(ch, px * 0.006, px * 0.004);
    c.restore();
    // an ink pool now and then where the nib rested
    if (r() < 0.06) {
      c.save();
      c.globalAlpha = (o.alpha ?? 1) * 0.75;
      c.beginPath();
      c.ellipse(cx + w * 0.8, by - px * 0.05, px * 0.03, px * 0.022, r(), 0, TAU);
      c.fill();
      c.restore();
    }
    cx += w * (0.97 + r() * 0.05);
  }
  c.restore();
  return cx - x;
}

/** Fraunces caps with tracking (engraved captions), centred */
function caps(c: Ctx, str: string, x: number, y: number, px: number, weight = 600, track = 0.18, color: string = INK, seed = 3) {
  inkText(c, str, x, y, { font: font("serif", weight, Math.round(px)), color, align: "center", track: px * track, seed, uneven: 0.7 });
}

// ---------------------------------------------------------------- the young man's card

/** A · the handwritten postscript (0.105 × 0.068 m) */
export function psCard(W = 1600, H = 1036): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 71, base: '#F1E8D5', mottle: 0.8 });
  // a faint pencil rule he wrote along
  c.save();
  c.strokeStyle = 'rgba(70,70,80,0.10)';
  c.lineWidth = 2;
  for (const yy of [H * 0.47, H * 0.71]) {
    c.beginPath();
    c.moveTo(W * 0.1, yy);
    c.lineTo(W * 0.92, yy + 4);
    c.stroke();
  }
  c.restore();
  const px = H * 0.15;
  handwrite(c, CODA.card.ps, W * 0.09, H * 0.25, { px: px * 0.72, seed: 3, shake: 0.8 });
  handwrite(c, CODA.card.lines[0], W * 0.12, H * 0.47, { px, seed: 11, shake: 1.1 });
  handwrite(c, CODA.card.lines[1], W * 0.17, H * 0.71, { px, seed: 23, shake: 1.35, grow: 0.12 });
  // a small blot at the foot, where he hesitated
  c.save();
  c.fillStyle = PEN;
  c.globalAlpha = 0.55;
  c.beginPath();
  c.ellipse(W * 0.86, H * 0.8, px * 0.05, px * 0.035, 0.4, 0, TAU);
  c.fill();
  c.restore();
  // deckle along the top (torn from a pad), clean cut elsewhere
  maskWith(cv, alphaFromRed(deckleMask(W, H, W * 0.012, 9, { t: true, r: false, b: false, l: false })));
  return cv;
}

/** H · the NO die's impression: a rubber stamp's alpha (white = ink), distressed */
export function stampNo(W = 1024, H = 640): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  // double border
  c.lineWidth = H * 0.05;
  c.strokeRect(W * 0.06, H * 0.08, W * 0.88, H * 0.84);
  c.lineWidth = H * 0.016;
  c.strokeRect(W * 0.11, H * 0.16, W * 0.78, H * 0.68);
  c.font = `900 ${Math.round(H * 0.74)}px "Big Shoulders Display"`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  (c as Ctx & { letterSpacing?: string }).letterSpacing = `${H * 0.04}px`;
  c.fillText(CODA.stamp, W / 2, H * 0.535);
  // rubber: uneven inking, pin-holes, a lighter patch where the die didn't kiss
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i] < 8) continue;
      const n = noiseAt(x, y, 70, 5) * 0.6 + noiseAt(x, y, 14, 9) * 0.4;
      let k = 1 - 0.55 * Math.max(0, (n - 0.5) / 0.5);
      if (hash2(x, y, 4) > 0.985) k *= 0.2;
      if (noiseAt(x, y, 5, 13) > 0.83) k *= 0.45;
      const v = Math.round(d[i] * k);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  c.putImageData(img, 0, 0);
  return cv;
}

// ---------------------------------------------------------------- the engraved cabinet cards

export type VignetteKind = 'laugh' | 'stars' | 'hands';

/**
 * the laughing man: a gentleman's bust (the same profile builder B's man uses, bust units:
 * base y=0, crown ~1, facing +x) with the head thrown back and the jaw dropped open
 */
const MAN: P[] = [
  [0.2, 0.02], [0.255, 0.16], [0.27, 0.27], [0.245, 0.355], [0.268, 0.405], [0.238, 0.452], [0.258, 0.488, 1],
  [0.206, 0.5], [0.214, 0.524], [0.243, 0.543], [0.252, 0.563], [0.24, 0.584], [0.258, 0.597], [0.249, 0.609],
  [0.262, 0.621], [0.256, 0.637], [0.27, 0.648], [0.299, 0.661], [0.286, 0.69], [0.263, 0.733], [0.256, 0.751],
  [0.267, 0.775], [0.263, 0.81], [0.25, 0.85], [0.233, 0.882], [0.245, 0.903], [0.206, 0.94], [0.12, 0.974],
  [0.02, 0.988], [-0.09, 0.972], [-0.165, 0.92], [-0.188, 0.84], [-0.184, 0.76], [-0.165, 0.69], [-0.148, 0.62],
  [-0.142, 0.55], [-0.168, 0.492], [-0.25, 0.432], [-0.34, 0.362], [-0.39, 0.262], [-0.4, 0.14], [-0.37, 0.02],
];
const LAUGH_PIVOT: [number, number] = [0.02, 0.52];
const LAUGH_TILT = 0.34;
function tilt(p: [number, number], a: number): [number, number] {
  const dx = p[0] - LAUGH_PIVOT[0], dy = p[1] - LAUGH_PIVOT[1];
  const c = Math.cos(a), sn = Math.sin(a);
  return [LAUGH_PIVOT[0] + dx * c - dy * sn, LAUGH_PIVOT[1] + dx * sn + dy * c];
}
function laughPoints(): P[] {
  const out: P[] = [];
  MAN.forEach((p, i) => {
    if (i === 13) {
      // the open mouth: a deep notch between the dropped jaw and the lifted upper lip
      const lo = tilt([0.19, 0.6], 0.04);
      const hi = tilt([0.2, 0.615], LAUGH_TILT);
      out.push([lo[0], lo[1], 1], [hi[0], hi[1], 1]);
      return;
    }
    // jaw (chin to the lower lip) barely moves; the head above the mouth tilts back
    const a = i >= 8 && i <= 12 ? 0.04 : i >= 14 && i <= 35 ? LAUGH_TILT : i === 7 || i === 36 ? LAUGH_TILT * 0.25 : 0;
    const q = a ? tilt([p[0], p[1]], a) : [p[0], p[1]];
    out.push(i === 12 || i === 14 ? [q[0], q[1], 1] : [q[0], q[1]]);
  });
  return out;
}

/** the oval window of a cabinet card: [cx, cy, rx, ry] */
function cardFrame(c: Ctx, W: number, H: number, seed: number) {
  laidPaper(c, W, H, { seed, base: '#EEE4CF', mottle: 0.7, laid: false });
  // the card mount: a thin ink rule and a gilt-brown inner line
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = W * 0.006;
  c.strokeRect(W * 0.05, W * 0.05, W * 0.9, H - W * 0.1);
  c.strokeStyle = 'rgba(140,100,40,0.8)';
  c.lineWidth = W * 0.003;
  c.strokeRect(W * 0.07, W * 0.07, W * 0.86, H - W * 0.14);
  c.restore();
  return [W / 2, H * 0.42, W * 0.36, H * 0.31] as const;
}

/** clip to the oval window and run a vignette tone (darker toward the rim) */
function ovalClip(c: Ctx, o: readonly [number, number, number, number]) {
  c.beginPath();
  c.ellipse(o[0], o[1], o[2], o[3], 0, 0, TAU);
}
function ovalRim(c: Ctx, o: readonly [number, number, number, number], W: number) {
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = W * 0.008;
  c.beginPath();
  c.ellipse(o[0], o[1], o[2], o[3], 0, 0, TAU);
  c.stroke();
  c.lineWidth = W * 0.0025;
  c.beginPath();
  c.ellipse(o[0], o[1], o[2] + W * 0.018, o[3] + W * 0.018, 0, 0, TAU);
  c.stroke();
  c.restore();
}

/** C/D · an engraved cabinet card (0.07 × 0.105 m): an oval engraving and its caption */
export function vignette(kind: VignetteKind, W = 1100, H = 1650): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  const seed = kind === 'laugh' ? 31 : kind === 'stars' ? 37 : 41;
  const o = cardFrame(c, W, H, seed);
  const [ox, oy, rx, ry] = o;
  const box: [number, number, number, number] = [ox - rx, oy - ry, ox + rx, oy + ry];
  const rimTone = (base: number, edge: number) => (x: number, y: number) => {
    const e = Math.hypot((x - ox) / rx, (y - oy) / ry);
    return base + (edge - base) * Math.pow(Math.min(1, e), 2.2);
  };
  const g = W * 0.0105;
  if (kind === 'laugh') {
    // a light diagonal ground, darkening to the rim; the laughing man in black paper
    ovalClip(c, o);
    hatch(c, box, -0.75, g, rimTone(0.14, 0.62));
    c.save();
    ovalClip(c, o);
    c.clip();
    const k = H * 0.46;
    const X = (x: number, y: number): [number, number] => [ox - W * 0.06 + x * k, oy + ry * 1.0 - y * k];
    c.fillStyle = INK;
    c.fill(spline(laughPoints(), X));
    // the crinkled, shut eye and laugh lines: fine cuts in the black paper
    c.strokeStyle = '#EEE4CF';
    c.lineCap = 'round';
    c.lineWidth = W * 0.0045;
    // the eye squeezed shut (a smiling arc), crow's feet, the cheek pushed up by the laugh
    const T = (x: number, y: number) => X(...tilt([x, y], LAUGH_TILT));
    const e = T(0.205, 0.735);
    c.beginPath();
    c.arc(e[0], e[1], k * 0.028, 0.15 * Math.PI - LAUGH_TILT, 0.85 * Math.PI - LAUGH_TILT, false);
    c.stroke();
    c.lineWidth = W * 0.0026;
    for (const [a, b, dx, dy] of [
      [0.168, 0.742, -0.03, 0.006],
      [0.17, 0.728, -0.028, -0.008],
    ] as const) {
      const p0 = T(a, b);
      const p1 = T(a + dx, b + dy);
      c.beginPath();
      c.moveTo(p0[0], p0[1]);
      c.lineTo(p1[0], p1[1]);
      c.stroke();
    }
    const ch0 = T(0.236, 0.655);
    const ch1 = T(0.205, 0.69);
    const ch2 = T(0.18, 0.665);
    c.beginPath();
    c.moveTo(ch0[0], ch0[1]);
    c.quadraticCurveTo(ch1[0], ch1[1], ch2[0], ch2[1]);
    c.stroke();
    c.restore();
  } else if (kind === 'stars') {
    // night: horizontal engraving, densest at the top; the moon and stars cut out of it
    ovalClip(c, o);
    hatch(c, box, 0, g * 0.9, (x, y) => 0.95 - 0.55 * ((y - box[1]) / (box[3] - box[1])));
    const r = rng(5);
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * 0.92;
      const sx = ox + Math.cos(a) * rx * d;
      const sy = oy + Math.sin(a) * ry * d * 0.75 - ry * 0.25;
      if (sy > oy + ry * 0.25) continue;
      sparkle(c, sx, sy, W * (0.008 + 0.022 * r() * r()));
    }
    // the crescent moon
    c.save();
    ovalClip(c, o);
    c.clip();
    c.beginPath();
    c.arc(ox + rx * 0.45, oy - ry * 0.55, W * 0.06, 0, TAU);
    c.fillStyle = '#EEE4CF';
    c.fill();
    c.beginPath();
    c.arc(ox + rx * 0.45 + W * 0.028, oy - ry * 0.57, W * 0.052, 0, TAU);
    c.fillStyle = INK;
    c.fill();
    // the hill
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(box[0], oy + ry * 0.62);
    c.bezierCurveTo(ox - rx * 0.5, oy + ry * 0.48, ox + rx * 0.1, oy + ry * 0.5, box[2], oy + ry * 0.66);
    c.lineTo(box[2], box[3]);
    c.lineTo(box[0], box[3]);
    c.fill();
    // the stargazer at his telescope (a long brass tube on a tripod, aimed at the moon)
    const fx = ox - rx * 0.32;
    const fy = oy + ry * 0.53;
    const fh = ry * 0.82;
    drawSilhouette(c, 'man', fx, fy, fh, { figure: 'full', arm: 0.75 });
    const ex = fx + fh * 0.17;
    const ey = fy - fh * 0.86;
    const tx = ox + rx * 0.33;
    const ty = oy - ry * 0.18;
    c.strokeStyle = INK;
    c.lineCap = 'round';
    // tube, tapering
    c.lineWidth = W * 0.028;
    c.beginPath();
    c.moveTo(ex + W * 0.02, ey + W * 0.005);
    c.lineTo(tx, ty);
    c.stroke();
    c.lineWidth = W * 0.04;
    c.beginPath();
    c.moveTo(ex + (tx - ex) * 0.55, ey + (ty - ey) * 0.55);
    c.lineTo(tx, ty);
    c.stroke();
    // tripod
    const px = ex + (tx - ex) * 0.42;
    const py = ey + (ty - ey) * 0.42;
    c.lineWidth = W * 0.008;
    for (const [dx, dy] of [
      [-0.06, 1],
      [0.05, 1],
      [0.13, 0.96],
    ] as const) {
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + dx * W, fy + (dy - 1) * W * 0.2 - W * 0.005);
      c.stroke();
    }
    c.restore();
  } else {
    // dawn over a path: the sun low on the horizon, its rays engraved; parent and child, hand in hand
    ovalClip(c, o);
    hatch(c, box, 0, g, (x, y) => {
      const d = Math.hypot(x - ox, (y - (oy + ry * 0.35)) * 1.2) / rx;
      return Math.min(0.75, 0.05 + 0.6 * Math.max(0, d - 0.25));
    });
    c.save();
    ovalClip(c, o);
    c.clip();
    // the sun's rays: fine radiating lines
    c.strokeStyle = INK;
    c.lineWidth = W * 0.002;
    const sx = ox + rx * 0.05;
    const sy = oy + ry * 0.36;
    for (let i = 0; i < 44; i++) {
      const a = Math.PI + (i / 43) * Math.PI;
      c.beginPath();
      c.moveTo(sx + Math.cos(a) * W * 0.09, sy + Math.sin(a) * W * 0.09);
      c.lineTo(sx + Math.cos(a) * W * 0.5, sy + Math.sin(a) * W * 0.5);
      c.stroke();
    }
    c.beginPath();
    c.arc(sx, sy, W * 0.075, Math.PI, TAU);
    c.lineWidth = W * 0.004;
    c.stroke();
    // the ground and the path
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(box[0], sy);
    c.lineTo(box[2], sy);
    c.lineTo(box[2], box[3]);
    c.lineTo(box[0], box[3]);
    c.fill();
    c.fillStyle = '#EEE4CF';
    c.beginPath();
    c.moveTo(sx - W * 0.012, sy);
    c.lineTo(sx + W * 0.012, sy);
    c.lineTo(ox + rx * 0.45, box[3]);
    c.lineTo(ox - rx * 0.35, box[3]);
    c.fill();
    hatch(c, [box[0], sy, box[2], box[3]], 0, g * 0.8, 0.35, INK);
    // the two figures, silhouetted against the sunrise, walking toward it
    const gy = oy + ry * 0.6;
    const ah = ry * 0.9;
    const ax = ox - rx * 0.28;
    const cxk = ox + rx * 0.2;
    const chh = ah * 0.6;
    drawSilhouette(c, 'woman', ax, gy, ah, { figure: 'full', facing: -1 });
    drawSilhouette(c, 'child', cxk, gy, chh, { figure: 'full', facing: -1 });
    // their joined hands: her arm reaches down to his raised one
    const hand = [ax + (cxk - ax) * 0.5, gy - ah * 0.42] as const;
    c.strokeStyle = INK;
    c.lineCap = 'round';
    c.lineWidth = ah * 0.045;
    c.beginPath();
    c.moveTo(ax + ah * 0.02, gy - ah * 0.8);
    c.quadraticCurveTo(ax + ah * 0.12, gy - ah * 0.55, hand[0], hand[1]);
    c.stroke();
    c.lineWidth = ah * 0.036;
    c.beginPath();
    c.moveTo(cxk - chh * 0.02, gy - chh * 0.78);
    c.quadraticCurveTo(cxk - chh * 0.2, gy - chh * 0.62, hand[0] + ah * 0.01, hand[1] + ah * 0.01);
    c.stroke();
    c.beginPath();
    c.arc(hand[0], hand[1], ah * 0.032, 0, TAU);
    c.fillStyle = INK;
    c.fill();
    c.restore();
  }
  ovalRim(c, o, W);
  const word = kind === 'laugh' ? CODA.vignettes.laugh : kind === 'stars' ? CODA.vignettes.stars : CODA.vignettes.hands;
  caps(c, word, W / 2, H * 0.86, H * 0.062, 600, 0.22, INK, seed);
  // printer's rule under the caption
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = W * 0.003;
  c.beginPath();
  c.moveTo(W * 0.38, H * 0.895);
  c.lineTo(W * 0.62, H * 0.895);
  c.stroke();
  c.restore();
  return cv;
}

// ---------------------------------------------------------------- the locket

/** D · the portrait inside the locket: two profiles facing, on cream (oval, 800 × 1000) */
export function locketPortrait(W = 800, H = 1000): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 91, base: '#EFE4CC', mottle: 0.6, laid: false });
  drawSilhouette(c, 'man', W * 0.3, H * 0.86, H * 0.5);
  drawSilhouette(c, 'woman', W * 0.7, H * 0.86, H * 0.45, { facing: -1 });
  return cv;
}

/** D · the inside of the lid: brass with 'yours' engraved in a script, and a fine border (600 × 750) */
export function locketLid(W = 600, H = 750): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  const g = c.createRadialGradient(W * 0.4, H * 0.35, 10, W / 2, H / 2, W * 0.7);
  g.addColorStop(0, '#E8C982');
  g.addColorStop(1, '#9C7634');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(60,38,10,0.75)';
  c.lineWidth = W * 0.012;
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.42, H * 0.42, 0, 0, TAU);
  c.stroke();
  c.lineWidth = W * 0.004;
  c.beginPath();
  c.ellipse(W / 2, H / 2, W * 0.38, H * 0.38, 0, 0, TAU);
  c.stroke();
  handwrite(c, CODA.locket, W * 0.24, H * 0.56, { px: W * 0.22, color: 'rgba(55,34,8,0.9)', seed: 5, shake: 0.4, weight: 420 });
  return cv;
}

// ---------------------------------------------------------------- the specification

/** E · the patent specification, its drawing blank (A4: 0.21 × 0.297 m) */
export function specSheet(W = 1500, H = 2121): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 53, base: '#EFE6D2' });
  const S = CODA.spec;
  const cxp = W / 2;
  inkText(c, S.no, cxp, H * 0.07, { font: font('serif', 400, Math.round(H * 0.017)), align: 'center', track: H * 0.004, seed: 2 });
  // SPECIFICATION between double rules
  c.save();
  c.strokeStyle = INK;
  for (const [yy, lw] of [
    [H * 0.088, 4],
    [H * 0.094, 1.5],
    [H * 0.138, 1.5],
    [H * 0.144, 4],
  ] as const) {
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(W * 0.12, yy);
    c.lineTo(W * 0.88, yy);
    c.stroke();
  }
  c.restore();
  caps(c, S.head, cxp, H * 0.128, H * 0.03, 700, 0.35, INK, 4);
  inkText(c, S.title[0], cxp, H * 0.2, { font: font('serif', 600, Math.round(H * 0.028)), align: 'center', track: H * 0.006, seed: 5 });
  inkText(c, S.title[1], cxp, H * 0.25, { font: font('serif', 700, Math.round(H * 0.041)), align: 'center', track: H * 0.004, seed: 6, maxW: W * 0.8 });
  inkText(c, S.for, cxp, H * 0.287, { font: font('serifItalic', 400, Math.round(H * 0.02)), align: 'center', seed: 7 });
  // Fig. 1: the drawing area, ruled and dashed, and empty
  const fx0 = W * 0.16,
    fy0 = H * 0.33,
    fx1 = W * 0.84,
    fy1 = H * 0.68;
  c.save();
  c.strokeStyle = 'rgba(22,18,14,0.75)';
  c.lineWidth = 3;
  c.setLineDash([H * 0.012, H * 0.008]);
  c.strokeRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  c.setLineDash([]);
  // corner registration marks
  c.lineWidth = 2.5;
  for (const [x, y, sx, sy] of [
    [fx0, fy0, -1, -1],
    [fx1, fy0, 1, -1],
    [fx1, fy1, 1, 1],
    [fx0, fy1, -1, 1],
  ] as const) {
    c.beginPath();
    c.moveTo(x + sx * H * 0.01, y);
    c.lineTo(x + sx * H * 0.03, y);
    c.moveTo(x, y + sy * H * 0.01);
    c.lineTo(x, y + sy * H * 0.03);
    c.stroke();
  }
  c.restore();
  inkText(c, S.fig, cxp, fy1 + H * 0.035, { font: font('serifItalic', 500, Math.round(H * 0.022)), align: 'center', seed: 8 });
  // the particulars, with dotted leaders and nothing written on them
  let y = H * 0.77;
  for (const k of S.rows) {
    const kw = inkText(c, `${k}`, W * 0.16, y, { font: font('serif', 500, Math.round(H * 0.019)), seed: 9 + y });
    c.save();
    c.fillStyle = 'rgba(22,18,14,0.6)';
    for (let x = W * 0.16 + kw + W * 0.02; x < W * 0.84; x += H * 0.008) {
      c.beginPath();
      c.arc(x, y - 2, 2.2, 0, TAU);
      c.fill();
    }
    c.restore();
    y += H * 0.04;
  }
  inkText(c, S.spec, cxp, H * 0.895, { font: font('serifItalic', 500, Math.round(H * 0.03)), align: 'center', seed: 12 });
  return cv;
}

/** E · the pencil's "(so far)": graphite, as an alpha mask (white = graphite), 1200 × 360 */
export function pencilNote(W = 1200, H = 360): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  handwrite(c, CODA.spec.pencil, W * 0.05, H * 0.7, { px: H * 0.62, color: '#fff', seed: 17, shake: 0.9, weight: 330 });
  // graphite grain
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i] < 4) continue;
      const k = 0.62 + 0.38 * noiseAt(x, y, 2.2, 3);
      const v = Math.round(d[i] * k);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  c.putImageData(img, 0, 0);
  return cv;
}

// ---------------------------------------------------------------- THE STORY OF US

/** F · the leather cover: oxblood morocco, gold fillets and title (0.15 × 0.21 m) */
export function bookCover(W = 1024, H = 1434): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#3E1712';
  c.fillRect(0, 0, W, H);
  // morocco grain
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = noiseAt(x, y, 5, 1) * 0.6 + noiseAt(x, y, 1.7, 2) * 0.4 + noiseAt(x, y, 120, 3) * 0.4;
      const k = 0.72 + 0.5 * n;
      d[i] = Math.min(255, d[i] * k);
      d[i + 1] = Math.min(255, d[i + 1] * k);
      d[i + 2] = Math.min(255, d[i + 2] * k);
    }
  c.putImageData(img, 0, 0);
  const gold = c.createLinearGradient(0, 0, W, H);
  gold.addColorStop(0, '#F4D58C');
  gold.addColorStop(0.5, '#B98A3A');
  gold.addColorStop(1, '#E9C470');
  c.strokeStyle = gold;
  c.lineWidth = 7;
  c.strokeRect(W * 0.07, W * 0.07, W * 0.86, H - W * 0.14);
  c.lineWidth = 2.5;
  c.strokeRect(W * 0.1, W * 0.1, W * 0.8, H - W * 0.2);
  c.fillStyle = gold;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  (c as Ctx & { letterSpacing?: string }).letterSpacing = `${W * 0.012}px`;
  c.font = `700 ${Math.round(W * 0.115)}px "Fraunces"`;
  c.fillText(CODA.book.title[0], W / 2, H * 0.42);
  c.fillText(CODA.book.title[1], W / 2, H * 0.52);
  c.font = `400 ${Math.round(W * 0.05)}px "Fraunces"`;
  c.fillText('❦', W / 2, H * 0.62);
  return cv;
}

/** draw one engraving for page i into the box (canvas px) */
function pageArt(c: Ctx, i: number, x0: number, y0: number, w: number, h: number) {
  const cx = x0 + w / 2;
  const gy = y0 + h * 0.82;
  const g = w * 0.012;
  const box: [number, number, number, number] = [x0, y0, x0 + w, y0 + h];
  c.save();
  c.beginPath();
  c.rect(x0, y0, w, h);
  c.clip();
  // a sky of light engraving behind every picture, a ground line
  c.beginPath();
  c.rect(x0, y0, w, h);
  hatch(c, box, 0, g, (x, y) => 0.12 + 0.25 * ((y - y0) / h));
  c.fillStyle = INK;
  const ground = () => {
    c.beginPath();
    c.rect(x0, gy, w, h);
    c.fill();
  };
  switch (i) {
    case 0: {
      // a hundred letters: a heap of envelopes
      const r = rng(3);
      for (let k = 0; k < 34; k++) {
        const ex = cx + (r() - 0.5) * w * 0.8 * (1 - k / 50);
        const ey = gy - (k / 34) * h * 0.5 - r() * h * 0.06;
        c.save();
        c.translate(ex, ey);
        c.rotate((r() - 0.5) * 1.2);
        c.fillStyle = '#EEE4CF';
        c.strokeStyle = INK;
        c.lineWidth = w * 0.006;
        c.fillRect(-w * 0.09, -w * 0.055, w * 0.18, w * 0.11);
        c.strokeRect(-w * 0.09, -w * 0.055, w * 0.18, w * 0.11);
        c.beginPath();
        c.moveTo(-w * 0.09, -w * 0.055);
        c.lineTo(0, w * 0.01);
        c.lineTo(w * 0.09, -w * 0.055);
        c.stroke();
        c.fillStyle = HC.stamp;
        c.beginPath();
        c.arc(0, w * 0.01, w * 0.014, 0, TAU);
        c.fill();
        c.restore();
      }
      break;
    }
    case 1: {
      // the planets: sun, orbits, worlds
      c.strokeStyle = INK;
      c.lineWidth = w * 0.004;
      const sy = y0 + h * 0.5;
      for (let k = 1; k <= 5; k++) {
        c.beginPath();
        c.ellipse(cx, sy, w * 0.09 * k, w * 0.03 * k, 0, 0, TAU);
        c.stroke();
      }
      c.beginPath();
      c.arc(cx, sy, w * 0.06, 0, TAU);
      c.fill();
      for (let k = 1; k <= 5; k++) {
        const a = k * 1.9;
        c.beginPath();
        c.arc(cx + Math.cos(a) * w * 0.09 * k, sy + Math.sin(a) * w * 0.03 * k, w * (0.012 + 0.006 * (k % 3)), 0, TAU);
        c.fill();
      }
      break;
    }
    case 2: {
      // a cat curled on a tasselled cushion
      ground();
      c.beginPath();
      c.ellipse(cx, gy - h * 0.06, w * 0.3, h * 0.07, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(cx, gy - h * 0.18, w * 0.2, h * 0.11, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(cx + w * 0.17, gy - h * 0.25, w * 0.07, 0, TAU);
      c.fill();
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx + w * 0.17 + s * w * 0.05, gy - h * 0.29);
        c.lineTo(cx + w * 0.17 + s * w * 0.035, gy - h * 0.37);
        c.lineTo(cx + w * 0.17 + s * w * 0.005, gy - h * 0.31);
        c.fill();
      }
      c.strokeStyle = INK;
      c.lineWidth = w * 0.025;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx - w * 0.18, gy - h * 0.14);
      c.quadraticCurveTo(cx - w * 0.3, gy - h * 0.02, cx - w * 0.05, gy - h * 0.09);
      c.stroke();
      break;
    }
    case 3: {
      // two nations, trading: two flags on crossed poles
      ground();
      c.strokeStyle = INK;
      c.lineWidth = w * 0.014;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx + s * w * 0.25, gy);
        c.lineTo(cx - s * w * 0.05, y0 + h * 0.18);
        c.stroke();
        const tx = cx - s * w * 0.05;
        const ty = y0 + h * 0.18;
        c.beginPath();
        c.moveTo(tx, ty);
        c.bezierCurveTo(tx - s * w * 0.1, ty + h * 0.02, tx - s * w * 0.2, ty - h * 0.04, tx - s * w * 0.3, ty + h * 0.03);
        c.lineTo(tx - s * w * 0.28, ty + h * 0.2);
        c.bezierCurveTo(tx - s * w * 0.18, ty + h * 0.14, tx - s * w * 0.1, ty + h * 0.2, tx + s * w * 0.03, ty + h * 0.17);
        c.closePath();
        if (s > 0) c.fill();
        else {
          c.save();
          c.clip();
          hatch(c, box, 0.8, g * 0.7, 0.8);
          c.restore();
          c.lineWidth = w * 0.006;
          c.stroke();
        }
      }
      break;
    }
    case 4: {
      // the power station: a long hall, chimneys, smoke
      ground();
      c.fillRect(cx - w * 0.36, gy - h * 0.24, w * 0.72, h * 0.24);
      for (const k of [-0.22, -0.02, 0.18]) c.fillRect(cx + k * w, gy - h * 0.6, w * 0.06, h * 0.4);
      c.fillStyle = '#EEE4CF';
      for (let k = 0; k < 8; k++) c.fillRect(cx - w * 0.32 + k * w * 0.085, gy - h * 0.18, w * 0.035, h * 0.08);
      c.fillStyle = INK;
      for (const k of [-0.22, -0.02, 0.18]) {
        c.save();
        c.beginPath();
        for (let q = 0; q < 4; q++) c.ellipse(cx + (k + 0.03) * w + q * w * 0.05, gy - h * (0.66 + q * 0.06), w * (0.035 + q * 0.01), h * 0.035, 0, 0, TAU);
        c.clip();
        hatch(c, box, 0.4, g * 0.6, 0.7);
        c.restore();
      }
      break;
    }
    case 5: {
      // the motorcar: a tall early automobile
      ground();
      const by = gy - h * 0.08;
      c.beginPath();
      c.moveTo(cx - w * 0.32, by);
      c.lineTo(cx - w * 0.32, by - h * 0.12);
      c.lineTo(cx - w * 0.12, by - h * 0.14);
      c.lineTo(cx - w * 0.1, by - h * 0.32);
      c.lineTo(cx + w * 0.12, by - h * 0.32);
      c.lineTo(cx + w * 0.14, by - h * 0.14);
      c.lineTo(cx + w * 0.34, by - h * 0.1);
      c.lineTo(cx + w * 0.34, by);
      c.fill();
      for (const k of [-0.2, 0.22]) {
        c.beginPath();
        c.arc(cx + k * w, by, w * 0.085, 0, TAU);
        c.fill();
        c.strokeStyle = '#EEE4CF';
        c.lineWidth = w * 0.006;
        for (let q = 0; q < 8; q++) {
          const a = (q / 8) * TAU;
          c.beginPath();
          c.moveTo(cx + k * w, by);
          c.lineTo(cx + k * w + Math.cos(a) * w * 0.065, by + Math.sin(a) * w * 0.065);
          c.stroke();
        }
      }
      break;
    }
    case 6: {
      // the telescope: an astronomer at night
      c.beginPath();
      c.rect(x0, y0, w, h);
      hatch(c, box, 0, g, 0.8);
      const r = rng(9);
      for (let k = 0; k < 18; k++) sparkle(c, x0 + r() * w, y0 + r() * h * 0.6, w * (0.006 + 0.016 * r() * r()), '#EEE4CF');
      ground();
      drawSilhouette(c, 'man', cx - w * 0.2, gy, h * 0.55, { figure: 'full', arm: 0.75 });
      c.strokeStyle = INK;
      c.lineWidth = w * 0.03;
      c.beginPath();
      c.moveTo(cx - w * 0.08, gy - h * 0.47);
      c.lineTo(cx + w * 0.3, gy - h * 0.75);
      c.stroke();
      c.lineWidth = w * 0.008;
      for (const dx of [-0.05, 0.08, 0.16]) {
        c.beginPath();
        c.moveTo(cx + w * 0.06, gy - h * 0.58);
        c.lineTo(cx + w * dx, gy);
        c.stroke();
      }
      break;
    }
    case 7: {
      // the printing press: frame, platen, the bar
      ground();
      c.fillRect(cx - w * 0.22, gy - h * 0.62, w * 0.06, h * 0.62);
      c.fillRect(cx + w * 0.16, gy - h * 0.62, w * 0.06, h * 0.62);
      c.fillRect(cx - w * 0.24, gy - h * 0.66, w * 0.48, h * 0.07);
      c.fillRect(cx - w * 0.16, gy - h * 0.36, w * 0.32, h * 0.05);
      c.fillRect(cx - w * 0.03, gy - h * 0.6, w * 0.06, h * 0.24);
      c.fillRect(cx - w * 0.3, gy - h * 0.22, w * 0.6, h * 0.05);
      c.strokeStyle = INK;
      c.lineWidth = w * 0.02;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx, gy - h * 0.5);
      c.lineTo(cx + w * 0.34, gy - h * 0.42);
      c.stroke();
      break;
    }
    case 8: {
      // the first ships: a sailing ship on engraved waves
      c.beginPath();
      c.rect(x0, gy - h * 0.12, w, h);
      hatch(c, box, 0, g * 0.8, 0.7);
      c.beginPath();
      c.moveTo(cx - w * 0.3, gy - h * 0.16);
      c.lineTo(cx + w * 0.32, gy - h * 0.16);
      c.lineTo(cx + w * 0.22, gy - h * 0.05);
      c.lineTo(cx - w * 0.22, gy - h * 0.05);
      c.fill();
      c.fillRect(cx - w * 0.01, gy - h * 0.75, w * 0.02, h * 0.6);
      for (const [dx, top, bot, wd] of [
        [-0.01, 0.72, 0.45, 0.24],
        [-0.01, 0.43, 0.2, 0.3],
      ] as const) {
        c.beginPath();
        c.moveTo(cx + dx * w, gy - h * top);
        c.quadraticCurveTo(cx + (dx + wd * 0.75) * w, gy - h * ((top + bot) / 2), cx + dx * w, gy - h * bot);
        c.closePath();
        c.save();
        c.clip();
        hatch(c, box, 1.2, g * 0.6, 0.5);
        c.restore();
        c.strokeStyle = INK;
        c.lineWidth = w * 0.005;
        c.stroke();
      }
      break;
    }
    case 9: {
      // the first song: a figure with a lyre, seated
      ground();
      drawSilhouette(c, 'woman', cx - w * 0.06, gy, h * 0.6, { figure: 'full' });
      c.strokeStyle = INK;
      c.lineWidth = w * 0.012;
      const lx = cx + w * 0.12;
      const ly = gy - h * 0.34;
      c.beginPath();
      c.moveTo(lx - w * 0.06, ly - h * 0.2);
      c.quadraticCurveTo(lx - w * 0.08, ly, lx, ly + h * 0.04);
      c.quadraticCurveTo(lx + w * 0.08, ly, lx + w * 0.06, ly - h * 0.2);
      c.moveTo(lx - w * 0.065, ly - h * 0.16);
      c.lineTo(lx + w * 0.065, ly - h * 0.16);
      c.stroke();
      c.lineWidth = w * 0.003;
      for (let q = -2; q <= 2; q++) {
        c.beginPath();
        c.moveTo(lx + q * w * 0.018, ly - h * 0.16);
        c.lineTo(lx + q * w * 0.006, ly + h * 0.02);
        c.stroke();
      }
      // notes rising
      c.font = `${Math.round(w * 0.08)}px "Fraunces"`;
      c.fillText('♪', lx + w * 0.14, ly - h * 0.22);
      c.fillText('♫', lx + w * 0.22, ly - h * 0.36);
      break;
    }
    case 10: {
      // the first fire: two figures and a child by a fire, its light engraved around it
      c.beginPath();
      c.rect(x0, y0, w, h);
      hatch(c, box, 0, g, (x, y) => Math.min(0.9, 0.2 + Math.hypot(x - cx, y - gy) / (w * 0.6)));
      ground();
      c.fillStyle = '#EEE4CF';
      for (const [dx, ht, wd] of [
        [-0.035, 0.17, 0.05],
        [0.0, 0.26, 0.06],
        [0.04, 0.2, 0.05],
        [-0.012, 0.12, 0.08],
      ] as const) {
        const bx = cx + dx * w;
        c.beginPath();
        c.moveTo(bx - wd * w, gy);
        c.bezierCurveTo(bx - wd * w * 0.9, gy - h * ht * 0.45, bx + wd * w * 0.35, gy - h * ht * 0.55, bx - wd * w * 0.15, gy - h * ht);
        c.bezierCurveTo(bx + wd * w * 0.9, gy - h * ht * 0.6, bx + wd * w * 0.95, gy - h * ht * 0.3, bx + wd * w, gy);
        c.fill();
      }
      // the logs
      c.fillStyle = INK;
      c.save();
      c.translate(cx, gy - h * 0.01);
      for (const r of [0.35, -0.35]) {
        c.save();
        c.rotate(r);
        c.fillRect(-w * 0.09, -h * 0.012, w * 0.18, h * 0.024);
        c.restore();
      }
      c.restore();
      c.fillStyle = INK;
      drawSilhouette(c, 'man', cx - w * 0.3, gy, h * 0.5, { figure: 'full' });
      drawSilhouette(c, 'woman', cx + w * 0.3, gy, h * 0.47, { figure: 'full', facing: -1 });
      drawSilhouette(c, 'child', cx + w * 0.15, gy, h * 0.28, { figure: 'full', facing: -1 });
      break;
    }
    default: {
      // Chapter One: a hand stencilled on a cave wall
      c.fillStyle = '#E7D9BC';
      c.fillRect(x0, y0, w, h);
      const r = rng(13);
      for (let k = 0; k < 9000; k++) {
        const a = r() * TAU;
        const d = Math.pow(r(), 1.5) * w * 0.4;
        c.fillStyle = `rgba(122,44,22,${0.18 + 0.45 * r()})`;
        c.beginPath();
        c.arc(cx + Math.cos(a) * d, y0 + h * 0.56 + Math.sin(a) * d * 1.08, w * (0.0015 + 0.0045 * r()), 0, TAU);
        c.fill();
      }
      // the hand, left in bare rock where it was held: palm, four fingers, the thumb out to the side
      c.fillStyle = '#E7D9BC';
      const hx = cx;
      const hy = y0 + h * 0.6;
      const s = w * 0.0042;
      c.beginPath();
      c.ellipse(hx, hy, 19 * s, 23 * s, 0, 0, TAU);
      c.fill();
      for (const [ox2, ang, len, wd] of [
        [-13, -1.86, 40, 5.0],
        [-4.5, -1.66, 50, 5.4],
        [4.5, -1.5, 52, 5.4],
        [12.5, -1.32, 44, 5.0],
      ] as const) {
        c.save();
        c.translate(hx + ox2 * s, hy - 16 * s);
        c.rotate(ang + Math.PI / 2);
        c.beginPath();
        c.roundRect(-wd * s, -len * s, wd * 2 * s, len * s + 6 * s, wd * s);
        c.fill();
        c.restore();
      }
      c.save();
      c.translate(hx + 15 * s, hy + 6 * s);
      c.rotate(-0.75 + Math.PI / 2);
      c.beginPath();
      c.roundRect(-6 * s, -36 * s, 12 * s, 40 * s, 6 * s);
      c.fill();
      c.restore();
      c.fillRect(hx - 15 * s, hy + 12 * s, 30 * s, 40 * s);
      break;
    }
  }
  c.restore();
  // the plate's rule
  c.save();
  c.strokeStyle = INK;
  c.lineWidth = w * 0.006;
  c.strokeRect(x0, y0, w, h);
  c.restore();
}

/** F · page i of THE STORY OF US (0.15 × 0.21 m): running head, engraving, caption, folio */
export function bookPage(i: number, W = 768, H = 1075): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 200 + i, base: '#EFE6D0', mottle: 0.9, laid: false });
  const pages = CODA.book.pages;
  const last = i >= pages.length - 1;
  caps(c, `${CODA.book.title[0]} ${CODA.book.title[1]}`, W / 2, H * 0.075, H * 0.018, 500, 0.3, 'rgba(22,18,14,0.75)', 300 + i);
  const pw = W * 0.74;
  const ph = H * 0.56;
  pageArt(c, last ? 99 : i, (W - pw) / 2, H * 0.13, pw, ph);
  inkText(c, pages[Math.min(i, pages.length - 1)], W / 2, H * 0.8, {
    font: last ? font('serif', 600, Math.round(H * 0.048)) : font('serifItalic', 400, Math.round(H * 0.04)),
    align: 'center',
    seed: 400 + i,
  });
  // the folio: pages run back toward 1
  const folio = last ? '1' : String(Math.round(1 + (pages.length - 1 - i) * 23));
  inkText(c, folio, W / 2, H * 0.93, { font: font('serif', 400, Math.round(H * 0.022)), align: 'center', seed: 500 + i });
  return cv;
}

/** F · the back of a leaf: a page of set type, greeked (no words: every word on screen lives in copy.ts) */
export function versoPage(W = 768, H = 1075): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 777, base: '#EDE3CC', mottle: 0.9, laid: false });
  const r = rng(77);
  c.fillStyle = 'rgba(22,18,14,0.62)';
  let y = H * 0.12;
  const lh = H * 0.028;
  for (let row = 0; y < H * 0.88; row++) {
    const paraEnd = r() < 0.12;
    let x = W * 0.12 + (row > 0 && r() < 0.1 ? W * 0.04 : 0);
    const x1 = paraEnd ? W * (0.3 + 0.4 * r()) : W * 0.88;
    while (x < x1) {
      const ww = W * (0.02 + 0.07 * r());
      c.fillRect(x, y - lh * 0.32, Math.min(ww, x1 - x), lh * 0.34);
      x += ww + W * 0.014;
    }
    y += paraEnd ? lh * 1.7 : lh;
  }
  return cv;
}

/**
 * C/D · the young man's paper hand (black card, alpha in the canvas): 'grip' holds a card's
 * foot from below (thumb up over the card's face, the sleeve running down out of frame);
 * 'pinch' holds a chain from above (the sleeve coming down, finger and thumb meeting).
 * The point it holds is at (0.5 W, 0.18 H) for 'grip' and (0.5 W, 0.86 H) for 'pinch'.
 */
export function paperHand(kind: 'grip' | 'pinch', W = 600, H = 1100): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  c.fillStyle = HC.ink;
  const X = (x: number, y: number): [number, number] => (kind === 'grip' ? [x * W, y * H] : [W - x * W, H - y * H]);
  const pts: P[] =
    // thumb tip at the top, over the card; palm; the cuff; the sleeve down to the bottom edge
    [
      [0.47, 0.13],
      [0.53, 0.12],
      [0.57, 0.16],
      [0.58, 0.24],
      [0.62, 0.27],
      [0.7, 0.29],
      [0.76, 0.33],
      [0.78, 0.4],
      [0.76, 0.47],
      [0.72, 0.52, 1],
      [0.76, 0.53, 1],
      [0.78, 0.6],
      [0.8, 1.02, 1],
      [0.22, 1.02, 1],
      [0.24, 0.6],
      [0.26, 0.53, 1],
      [0.3, 0.52, 1],
      [0.27, 0.45],
      [0.28, 0.36],
      [0.34, 0.3],
      [0.42, 0.27],
      [0.45, 0.2],
    ];
  c.fill(spline(pts, X));
  // the cuff's edge and a knuckle crease: fine cuts in the black card
  c.strokeStyle = 'rgba(80,72,64,0.9)';
  c.lineWidth = W * 0.006;
  c.beginPath();
  const a = X(0.25, 0.555), b = X(0.77, 0.555);
  c.moveTo(a[0], a[1]);
  c.lineTo(b[0], b[1]);
  c.stroke();
  c.beginPath();
  const k0 = X(0.47, 0.3), k1 = X(0.56, 0.31), k2 = X(0.62, 0.36);
  c.moveTo(k0[0], k0[1]);
  c.quadraticCurveTo(k1[0], k1[1], k2[0], k2[1]);
  c.stroke();
  return cv;
}

// ---------------------------------------------------------------- FINAL: the letters

/** A · a letter's face in the swirl: the address, the proposition number and the hope (envelope, 640 × 400) */
export function letterFace(i: number, W = 640, H = 400): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 600 + i, base: i % 3 === 0 ? '#F0E7D3' : i % 3 === 1 ? '#EBE0C8' : '#F2EBDA', mottle: 0.8, laid: false });
  c.save();
  c.strokeStyle = 'rgba(22,18,14,0.5)';
  c.lineWidth = 3;
  c.strokeRect(W * 0.04, H * 0.06, W * 0.92, H * 0.88);
  c.restore();
  const hopes = FINAL.hopes;
  inkText(c, FINAL.number((i % 99) + 1), W / 2, H * 0.3, { font: font('serif', 500, Math.round(H * 0.075)), align: 'center', track: H * 0.012, seed: i });
  inkText(c, hopes[i % hopes.length], W / 2, H * 0.55, { font: font('display', 800, Math.round(H * 0.17)), align: 'center', track: H * 0.008, seed: i + 1, maxW: W * 0.86 });
  // a penny stamp and a wax seal
  c.save();
  c.fillStyle = '#8E2A1E';
  c.fillRect(W * 0.8, H * 0.68, W * 0.11, H * 0.2);
  c.fillStyle = HC.stamp;
  c.beginPath();
  c.arc(W * 0.14, H * 0.78, H * 0.07, 0, TAU);
  c.fill();
  c.restore();
  return cv;
}
