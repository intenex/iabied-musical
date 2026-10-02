import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { rrPath } from './v2-props.ts';

/**
 * THE X-RAY FILM (builder C, verse 2, shot F1): after the skeptic seals the
 * box, the only way to see in is an X-ray. The 3D case renders in density
 * materials (v2-computer.ts setXray); this file draws the FILM around it, in
 * the medium's own voice (docs/15-style-fidelity.md):
 *   - the film's edge: a slightly lighter film base inside a black surround,
 *     rounded corners, a notch code at the top edge;
 *   - the patient label block, top left, typed in the film printer's sans;
 *   - a lead marker (a boxed L) top right, bright because lead stops X-rays;
 *   - a radiographer's ruler down the left edge;
 *   - DO NOT OPEN at the bottom right (as films say DO NOT BEND);
 *   - grease-pencil marks: a wax ring round the memory chips with an arrow and
 *     a hand-lettered label, and a second note on the radio rings.
 * Words: copy.ts V2.film (label lines, marker, warning) and V2.wax.
 *
 *   xrayFilm(cin, o)   o = { a (0..1 the film's presence), label: string[], marker, warn }
 *   waxRing(cin, x, y, rx, ry, u, seed)        a grease-pencil ellipse drawn to u (0..1)
 *   waxArrow(cin, x0, y0, x1, y1, u, seed)     a wax arrow
 *   waxLabel(cin, text, x, y, o)               hand-lettered wax caps, fitted to a width
 */

const WAX = '#F4E6A6';
const FILM_INK = 'rgba(214,232,255,0.92)';

export interface FilmO {
  a: number;
  label: string[];
  marker: string;
  warn: string;
  id: string;
}

/** the film's inner rectangle (design units), inset from the frame */
export function filmRect(cin: Cinema) {
  const m = cin.portrait ? 40 : 34;
  return { x: m, y: m, w: cin.W - m * 2, h: cin.H - m * 2 };
}

export function xrayFilm(cin: Cinema, o: FilmO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const r = filmRect(cin);
  c.save();
  c.globalAlpha = clamp01(o.a);
  // the black surround outside the film (the light box's frame)
  c.fillStyle = '#020304';
  c.beginPath();
  c.rect(0, 0, W, H);
  rrPath(c, r.x, r.y, r.w, r.h, 18, false);
  c.fill('evenodd');
  // the film edge: a faint bright line and an edge notch code
  c.strokeStyle = 'rgba(190,215,255,0.22)';
  c.lineWidth = 2;
  rrPath(c, r.x, r.y, r.w, r.h, 18);
  c.stroke();
  c.fillStyle = '#020304';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(r.x + r.w * 0.5 - 30 + i * 26, r.y, 7, 0, Math.PI);
    c.fill();
  }
  // the ruler down the left edge (radiographer's scale): long ticks every 5
  const rx = r.x + 30;
  const y0 = r.y + r.h * 0.2;
  const y1 = r.y + r.h * 0.86;
  c.strokeStyle = FILM_INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(rx, y0);
  c.lineTo(rx, y1);
  for (let i = 0; i <= 30; i++) {
    const y = y0 + ((y1 - y0) * i) / 30;
    const L = i % 5 === 0 ? 22 : 11;
    c.moveTo(rx, y);
    c.lineTo(rx + L, y);
  }
  c.stroke();
  // the patient label block, top left (film printer's sans, caps)
  const lx = r.x + 74;
  const ly = r.y + (P ? 70 : 46);
  const lw = P ? r.w * 0.62 : r.w * 0.34;
  c.fillStyle = FILM_INK;
  let y = ly;
  o.label.forEach((line, i) => {
    const big = i === 0;
    const size = big ? (P ? 50 : 42) : P ? 26 : 22;
    const s = fitWidth(c, line, lw, { id: `${o.id}/label${i}`, family: big ? 'Inter Tight' : 'Martian Mono', weight: big ? 800 : 500, maxSize: size, minSize: 12, tracking: big ? 0.01 : 0.04 });
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    y += s * (big ? 1.0 : 1.55);
    c.fillText(big ? line : line.toUpperCase(), lx, y);
  });
  // the lead marker: a boxed letter, top right
  const ms = P ? 76 : 66;
  const mx = r.x + r.w - 70 - ms;
  const my = r.y + (P ? 64 : 44);
  c.strokeStyle = '#EAF3FF';
  c.lineWidth = 4;
  c.strokeRect(mx, my, ms, ms);
  c.fillStyle = '#EAF3FF';
  drawFitted(c, fitText(c, o.marker, { x: mx + 6, y: my + 6, w: ms - 12, h: ms - 12 }, { id: `${o.id}/marker`, family: 'Inter Tight', weight: 800, maxSize: ms * 0.8, padding: 2 }));
  // DO NOT OPEN, bottom right (like DO NOT BEND)
  const ww = P ? r.w * 0.44 : r.w * 0.2;
  const ws = fitWidth(c, o.warn.toUpperCase(), ww, { id: `${o.id}/warn`, family: 'Inter Tight', weight: 800, maxSize: P ? 30 : 26, minSize: 12, tracking: 0.08 });
  c.font = `800 ${ws}px "Inter Tight"`;
  c.fillStyle = FILM_INK;
  c.textAlign = 'right';
  c.fillText(o.warn.toUpperCase(), r.x + r.w - 70, r.y + r.h - 46);
  c.textAlign = 'left';
  // scratches on the film (a few fine light hairlines)
  c.strokeStyle = 'rgba(200,220,255,0.08)';
  c.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const sx = r.x + hash(i * 3.3) * r.w;
    const sy = r.y + hash(i * 7.1) * r.h;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + (hash(i * 9.9) - 0.5) * 40, sy + 80 + hash(i) * 200);
    c.stroke();
  }
  c.restore();
}

/** a wobbling wax stroke through points (two passes, broken by the wax's drag) */
function waxStroke(c: CanvasRenderingContext2D, pts: [number, number][], w: number, seed: number) {
  for (let pass = 0; pass < 2; pass++) {
    c.lineWidth = w * (pass ? 0.55 : 1);
    c.globalAlpha *= pass ? 1 : 0.75;
    c.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = (hash(seed + i * 1.7 + pass * 31) - 0.5) * w * 0.6;
      const jy = (hash(seed + i * 2.9 + pass * 17) - 0.5) * w * 0.6;
      if (i) c.lineTo(x + jx, y + jy);
      else c.moveTo(x + jx, y + jy);
    });
    c.stroke();
  }
}

export function waxRing(cin: Cinema, x: number, y: number, rx: number, ry: number, u: number, a: number, seed = 1) {
  if (u <= 0 || a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = WAX;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const pts: [number, number][] = [];
  const N = 64;
  const span = Math.PI * 2.15 * clamp01(u);
  for (let i = 0; i <= N; i++) {
    const th = -2.2 + (i / N) * span;
    const k = 1 + 0.06 * Math.sin(th * 3 + seed) + (i / N) * 0.07;
    pts.push([x + Math.cos(th) * rx * k, y + Math.sin(th) * ry * k]);
  }
  waxStroke(c, pts, cin.portrait ? 7 : 6, seed);
  c.restore();
}

export function waxArrow(cin: Cinema, x0: number, y0: number, x1: number, y1: number, u: number, a: number, seed = 2) {
  if (u <= 0 || a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = WAX;
  c.lineCap = 'round';
  const e = clamp01(u);
  const xe = x0 + (x1 - x0) * e;
  const ye = y0 + (y1 - y0) * e;
  const mx = (x0 + xe) / 2 + (ye - y0) * 0.12;
  const my = (y0 + ye) / 2 - (xe - x0) * 0.12;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    pts.push([(1 - s) * (1 - s) * x0 + 2 * (1 - s) * s * mx + s * s * xe, (1 - s) * (1 - s) * y0 + 2 * (1 - s) * s * my + s * s * ye]);
  }
  const w = cin.portrait ? 6 : 5;
  waxStroke(c, pts, w, seed);
  if (e > 0.85) {
    const ang = Math.atan2(ye - my, xe - mx);
    const L = 26;
    waxStroke(c, [[xe - Math.cos(ang - 0.5) * L, ye - Math.sin(ang - 0.5) * L], [xe, ye], [xe - Math.cos(ang + 0.5) * L, ye - Math.sin(ang + 0.5) * L]], w, seed + 5);
  }
  c.restore();
}

/** hand-lettered wax caps: each letter jittered and rotated a little, the wax's grain showing */
export function waxLabel(cin: Cinema, text: string, x: number, y: number, o: { id: string; a: number; maxW: number; size?: number; align?: 'left' | 'center' | 'right'; seed?: number }) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const s = text.toUpperCase();
  const size = fitWidth(c, s, o.maxW, { id: o.id, family: 'Big Shoulders Display', weight: 700, maxSize: o.size ?? (cin.portrait ? 54 : 46), minSize: 16, tracking: 0.06 });
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.font = `700 ${size}px "Big Shoulders Display"`;
  const tw = c.measureText(s).width + s.length * size * 0.06;
  let cx = o.align === 'right' ? x - tw : o.align === 'center' ? x - tw / 2 : x;
  const seed = o.seed ?? 3;
  c.fillStyle = WAX;
  c.strokeStyle = WAX;
  c.lineWidth = size * 0.05;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const w = c.measureText(ch).width;
    c.save();
    c.translate(cx + w / 2, y + (hash(seed + i * 4.1) - 0.5) * size * 0.12);
    c.rotate((hash(seed + i * 2.7) - 0.5) * 0.12);
    c.fillText(ch, -w / 2, 0);
    c.strokeText(ch, -w / 2, 0);
    c.restore();
    cx += w + size * 0.06;
  }
  c.restore();
}
