import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { FT } from '../palette.ts';

/**
 * THE BRIDGE'S PRINTED ART (builder E): canvas pieces for the woodcut trailer,
 * drawn once in setup with a seeded random (frames render out of order).
 *
 *   rng(seed)                    a deterministic 0..1 stream
 *   roughen(cv, o)               chew the edges of the ink like a gouge and a hand-inked block (voids, nicks)
 *   banderole(text, o)           a woodcut ribbon scroll (paper, cut outline, hatched turn-unders, forked ends)
 *                                with the words cut in relief: { cv, aspect }
 *   dialFace(o)                  the reactor gauge's face: cut lettering on the black block, the red block's zone
 *   texOf(cv)                    a mipmapped sRGB CanvasTexture
 */

export const PAPER = '#EFE6D2';
export const INK = '#100E0C';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w);
  cv.height = Math.round(h);
  return { cv, c: cv.getContext('2d')! };
}

export function texOf(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** a smooth value noise in 2D (seeded table) */
function noise2(seed: number) {
  const r = rng(seed);
  const N = 256;
  const tab = new Float32Array(N * N);
  for (let i = 0; i < tab.length; i++) tab[i] = r();
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const g = (i: number, j: number) => tab[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
    return (g(ix, iy) * (1 - ux) + g(ix + 1, iy) * ux) * (1 - uy) + (g(ix, iy + 1) * (1 - ux) + g(ix + 1, iy + 1) * ux) * uy;
  };
}

/**
 * Chew the ink: where a pixel is ink (dark on light, or any opaque pixel when `alpha`), its edge is moved in
 * and out by a noise (the gouge's wobble), and small voids open in big solid areas (a hand-inked block).
 * `dark` = the ink colour test (luma below 0.5) for opaque art; `alpha` = work on the alpha channel.
 */
export function roughen(cv: HTMLCanvasElement, o: { seed?: number; edge?: number; voids?: number; alpha?: boolean; paper?: string } = {}) {
  const c = cv.getContext('2d')!;
  const W = cv.width, H = cv.height;
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  const n1 = noise2(o.seed ?? 1);
  const n2 = noise2((o.seed ?? 1) + 7);
  const edge = o.edge ?? 0.18;
  const voids = o.voids ?? 0.5;
  const pap = new THREE.Color(o.paper ?? PAPER);
  const pr = Math.round(pap.r * 255), pg = Math.round(pap.g * 255), pb = Math.round(pap.b * 255);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!o.alpha && d[i + 3] < 8) continue;
      const v = o.alpha ? d[i + 3] / 255 : 1 - (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      if (v <= 0.02) continue;
      // the edge: a soft value pushed through a noisy threshold
      const thr = 0.5 + edge * (n1(x * 0.09, y * 0.09) - 0.5) * 2 + 0.08 * (n2(x * 0.5, y * 0.5) - 0.5);
      let ink = v > thr ? 1 : v / Math.max(0.01, thr) * 0.35;
      // voids in solid ink: the paper's tooth showing through
      const vo = n2(x * 0.06 + 31, y * 0.06) * 0.7 + n1(x * 0.7, y * 0.7) * 0.3;
      if (ink > 0.9 && vo > 1 - 0.08 * voids) ink = 0.15;
      if (o.alpha) d[i + 3] = Math.round(ink * 255);
      else {
        // re-ink: blend the pixel toward paper where the ink lifted
        const k = 1 - Math.min(1, ink / Math.max(0.01, v));
        d[i] = d[i] + (pr - d[i]) * k;
        d[i + 1] = d[i + 1] + (pg - d[i + 1]) * k;
        d[i + 2] = d[i + 2] + (pb - d[i + 2]) * k;
      }
    }
  c.putImageData(img, 0, 0);
  return cv;
}

/**
 * A woodcut banderole: a paper ribbon with forked, turned-under ends, its outline and the shading of the
 * turn-unders cut as black lines, the words in relief (Fraunces caps). Transparent around the ribbon.
 */
export function banderole(text: string, o: { id: string; w?: number; h?: number; seed?: number; italic?: boolean; paper?: string; ink?: string; red?: boolean } = { id: 'try/br/banderole' }) {
  const W = o.w ?? 1400, H = o.h ?? 300;
  const { cv, c } = canvas(W, H);
  const r = rng(o.seed ?? 5);
  const ink = o.ink ?? INK;
  const paper = o.paper ?? PAPER;
  const midY = H / 2;
  const bandH = H * 0.5;
  const endW = W * 0.11;
  const wave = (x: number) => Math.sin((x / W) * Math.PI * 2 + 0.6) * H * 0.05;
  // the turn-unders: a darker hatched tab behind each end
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? endW * 0.15 : W - endW * 0.15;
    const x1 = side < 0 ? endW * 1.25 : W - endW * 1.25;
    c.save();
    c.beginPath();
    c.moveTo(x1, midY - bandH * 0.32 + wave(x1) + H * 0.1);
    c.lineTo(x0, midY - bandH * 0.5 + wave(x0) + H * 0.14);
    c.lineTo(x0 + side * -endW * 0.28, midY + wave(x0) + H * 0.14);
    c.lineTo(x0, midY + bandH * 0.5 + wave(x0) + H * 0.14);
    c.lineTo(x1, midY + bandH * 0.32 + wave(x1) + H * 0.1);
    c.closePath();
    c.fillStyle = paper;
    c.fill();
    c.clip();
    // hatching across the turn-under
    c.strokeStyle = ink;
    c.lineWidth = 3;
    for (let k = -H; k < W; k += 9) {
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k + H * 0.6, H);
      c.stroke();
    }
    c.restore();
    c.save();
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x1, midY - bandH * 0.32 + wave(x1) + H * 0.1);
    c.lineTo(x0, midY - bandH * 0.5 + wave(x0) + H * 0.14);
    c.lineTo(x0 + side * -endW * 0.28, midY + wave(x0) + H * 0.14);
    c.lineTo(x0, midY + bandH * 0.5 + wave(x0) + H * 0.14);
    c.lineTo(x1, midY + bandH * 0.32 + wave(x1) + H * 0.1);
    c.stroke();
    c.restore();
  }
  // the front band
  const top = (x: number) => midY - bandH / 2 + wave(x);
  const bot = (x: number) => midY + bandH / 2 + wave(x);
  const xa = endW, xb = W - endW;
  c.beginPath();
  c.moveTo(xa, top(xa));
  for (let x = xa; x <= xb; x += 8) c.lineTo(x, top(x));
  c.lineTo(xb, bot(xb));
  for (let x = xb; x >= xa; x -= 8) c.lineTo(x, bot(x));
  c.closePath();
  c.fillStyle = paper;
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = ink;
  c.stroke();
  // a few cut lines along the band's fold (shade under the top edge)
  c.lineWidth = 2.2;
  for (let k = 0; k < 3; k++) {
    c.beginPath();
    const off = 10 + k * 7;
    for (let x = xa + 20 + r() * 30; x <= xb - 40; x += 8) {
      const y = top(x) + off;
      if (x === xa + 20) c.moveTo(x, y);
      else c.lineTo(x, y + (r() - 0.5) * 0.6);
    }
    c.globalAlpha = 0.55 - k * 0.15;
    c.stroke();
  }
  c.globalAlpha = 1;
  // the words, in relief
  c.fillStyle = o.red ? FT.gapDeep : ink;
  const fr = fitText(c, text, { x: xa + 30, y: midY - bandH * 0.36, w: xb - xa - 60, h: bandH * 0.76 }, { id: o.id, family: 'Fraunces', weight: 800, italic: !!o.italic, maxSize: bandH * 0.7, minSize: 18, upper: true, tracking: 0.08, align: 'center', valign: 'middle', maxLines: 1 });
  c.save();
  c.translate(0, wave(W / 2));
  drawFitted(c, fr);
  c.restore();
  roughen(cv, { seed: o.seed ?? 5, alpha: false, edge: 0.12, voids: 0.2 });
  // clear what's outside the ribbon (roughen left it opaque only where drawn; the rest is transparent already)
  return { cv, aspect: W / H };
}

/**
 * The reactor gauge's face: the black key block with its scale, numerals and words cut out of it in paper,
 * and the red block printing the zone past 100 % (PROMPT CRITICAL). Angles: the scale sweeps from a0 to a1
 * (radians, 0 = 3 o'clock, counter-clockwise), mapping vMin → vMax.
 */
export function dialFace(o: { id: string; title: string; unit: string; zone: string; size?: number; vMin: number; vMax: number; vRed: number; a0: number; a1: number; seed?: number }) {
  const S = o.size ?? 1024;
  const { cv, c } = canvas(S, S);
  const cx = S / 2, cy = S / 2;
  const R = S * 0.48;
  c.fillStyle = INK;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();
  const ang = (v: number) => o.a0 + ((v - o.vMin) / (o.vMax - o.vMin)) * (o.a1 - o.a0);
  const P = (a: number, rr: number) => [cx + Math.cos(a) * rr, cy - Math.sin(a) * rr] as const;
  // the red block: the zone from vRed to vMax as a thick arc band
  c.strokeStyle = FT.gap;
  c.lineWidth = R * 0.16;
  c.beginPath();
  // canvas arcs run clockwise in screen space; our angles are counter-clockwise from 3 o'clock
  c.arc(cx, cy, R * 0.74, -ang(o.vRed), -ang(o.vMax), true);
  c.stroke();
  // ticks
  c.strokeStyle = PAPER;
  c.lineCap = 'butt';
  for (let v = o.vMin; v <= o.vMax + 1e-6; v += (o.vMax - o.vMin) / 50) {
    const k = Math.round((v - o.vMin) / ((o.vMax - o.vMin) / 50));
    const major = k % 10 === 0, mid = k % 5 === 0;
    const a = ang(v);
    const [x0, y0] = P(a, R * (major ? 0.62 : mid ? 0.66 : 0.69));
    const [x1, y1] = P(a, R * 0.8);
    c.lineWidth = major ? R * 0.022 : R * 0.01;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  // the outer cut ring and an inner one
  c.lineWidth = R * 0.018;
  c.beginPath();
  c.arc(cx, cy, R * 0.92, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = R * 0.008;
  c.beginPath();
  c.arc(cx, cy, R * 0.82, -o.a0, -o.a1, true);
  c.stroke();
  // numerals at the majors
  c.fillStyle = PAPER;
  for (let i = 0; i <= 5; i++) {
    const v = o.vMin + ((o.vMax - o.vMin) * i) / 5;
    const a = ang(v);
    const [x, y] = P(a, R * 0.5);
    const fr = fitText(c, String(Math.round(v)), { x: x - R * 0.12, y: y - R * 0.07, w: R * 0.24, h: R * 0.14 }, { id: `${o.id}/num`, family: 'Fraunces', weight: 800, maxSize: R * 0.13, minSize: 10, align: 'center', valign: 'middle', padding: 1 });
    drawFitted(c, fr);
  }
  // the title above the hub and the unit below
  const ft = fitText(c, o.title, { x: cx - R * 0.42, y: cy - R * 0.36, w: R * 0.84, h: R * 0.16 }, { id: `${o.id}/title`, family: 'Fraunces', weight: 800, maxSize: R * 0.13, minSize: 10, upper: true, tracking: 0.1, align: 'center', valign: 'middle', maxLines: 1 });
  drawFitted(c, ft);
  const fu = fitText(c, o.unit, { x: cx - R * 0.2, y: cy + R * 0.16, w: R * 0.4, h: R * 0.12 }, { id: `${o.id}/unit`, family: 'Fraunces', weight: 700, maxSize: R * 0.1, minSize: 8, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
  drawFitted(c, fu);
  // the zone's words, cut in paper along the arc, outside the red band (between it and the outer ring; sweep 8: red on
  // black inside the band, they ran across the numerals 100 and 125)
  const zoneMid = ang((o.vRed + o.vMax) / 2);
  const zr = R * 0.87;
  c.save();
  c.fillStyle = PAPER;
  const word = o.zone.toUpperCase();
  c.font = `800 ${Math.round(R * 0.075)}px Fraunces`;
  const totalW = c.measureText(word).width * 1.12;
  let a = zoneMid + totalW / 2 / zr;
  for (const ch of word) {
    const cw = c.measureText(ch).width * 1.12;
    const aa = a - cw / 2 / zr;
    const [x, y] = P(aa, zr);
    c.save();
    c.translate(x, y);
    c.rotate(-aa + Math.PI / 2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ch, 0, 0);
    c.restore();
    a -= cw / zr;
  }
  c.restore();
  // hatching round the hub (a woodcut's way to shade a recess)
  c.strokeStyle = PAPER;
  c.lineWidth = R * 0.006;
  for (let k = 0; k < 18; k++) {
    const a2 = (k / 18) * Math.PI * 2;
    const [x0, y0] = P(a2, R * 0.1);
    const [x1, y1] = P(a2, R * 0.16);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  roughen(cv, { seed: o.seed ?? 11, edge: 0.1, voids: 0.6 });
  return cv;
}

/**
 * The alchemists' signs, cut by hand (no font has them reliably): 'sun' ☉, 'moon' ☽, 'saturn' ♄ (lead),
 * 'mercury' ☿, and 'trefoil' (the radiation sign: the anachronism on the alchemist's reactor). Drawn in the
 * current fillStyle/strokeStyle, centred at (x, y), about s tall.
 */
export function drawSign(c: CanvasRenderingContext2D, kind: 'sun' | 'moon' | 'saturn' | 'mercury' | 'trefoil', x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.lineWidth = s * 0.09;
  c.lineCap = 'round';
  if (kind === 'sun') {
    c.beginPath();
    c.arc(0, 0, s * 0.4, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, s * 0.08, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'moon') {
    c.beginPath();
    c.arc(0, 0, s * 0.42, Math.PI * 0.5, Math.PI * 1.5, false);
    c.arc(s * 0.16, 0, s * 0.34, Math.PI * 1.42, Math.PI * 0.58, true);
    c.closePath();
    c.fill();
  } else if (kind === 'saturn') {
    c.beginPath();
    c.moveTo(-s * 0.12, -s * 0.48);
    c.lineTo(-s * 0.12, s * 0.2);
    c.moveTo(-s * 0.32, -s * 0.3);
    c.lineTo(s * 0.1, -s * 0.3);
    c.moveTo(-s * 0.12, s * 0.02);
    c.bezierCurveTo(-s * 0.02, -s * 0.18, s * 0.32, -s * 0.12, s * 0.22, s * 0.12);
    c.bezierCurveTo(s * 0.14, s * 0.3, s * 0.0, s * 0.36, s * 0.2, s * 0.5);
    c.stroke();
  } else if (kind === 'mercury') {
    c.beginPath();
    c.arc(0, -s * 0.06, s * 0.2, 0, Math.PI * 2);
    c.moveTo(-s * 0.22, -s * 0.48);
    c.quadraticCurveTo(0, -s * 0.22, s * 0.22, -s * 0.48);
    c.moveTo(0, s * 0.14);
    c.lineTo(0, s * 0.5);
    c.moveTo(-s * 0.16, s * 0.33);
    c.lineTo(s * 0.16, s * 0.33);
    c.stroke();
  } else {
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      const a0 = -Math.PI / 2 + (k * Math.PI * 2) / 3 - Math.PI / 6;
      c.arc(0, 0, s * 0.48, a0, a0 + Math.PI / 3);
      c.arc(0, 0, s * 0.14, a0 + Math.PI / 3, a0, true);
      c.closePath();
      c.fill();
    }
    c.beginPath();
    c.arc(0, 0, s * 0.09, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
