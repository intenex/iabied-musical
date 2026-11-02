import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { rrPath } from './v2-props.ts';

/**
 * THE X-RAY FILM (builder C, verse 2, shot F1): after the skeptic seals the
 * box, the only way to see in is an X-ray. The 3D case renders in density
 * materials (v2-computer.ts setXray); this file draws the FILM around it, in
 * the medium's own voice (docs/15-style-fidelity.md):
 *   - the light box it hangs on (LIGHTBOX): the opal panel lit by its tubes,
 *     glowing round the film (in the glow pass, so it blooms over the film's
 *     edge and takes grain), the steel bezel, two spring clips on the top rail;
 *   - the film's edge (FILM_EDGE): the unexposed clear base round the exposed
 *     field, the soft collimation edge into it, the edge print (SAFETY FILM)
 *     and the code notches at the top right corner;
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
  /** the edge print along the clear base (a generic film imprint) */
  edge: string;
  id: string;
}

/** the light box the film hangs on (docs/15-style-fidelity.md: a radiograph is read on a lit opal panel): `m` the
 *  film's inset from the frame (l = 16:9, p = 9:16; the panel shows round it), `bezel` the box's steel frame, `glow` the
 *  opal panel's light (0..1 per channel into the glow pass), `tubes` the fluorescent tubes behind it (vertical bands,
 *  `band` brighter at their centres), `clips` the spring clips on the top rail (0..1 along the film's width) */
export const LIGHTBOX = { m: { l: 78, p: 72 }, bezel: 22, glow: [0.56, 0.62, 0.68], tubes: { l: 5, p: 3 }, band: 0.16, clips: [0.3, 0.7] };
/** the film's own edge: the unexposed clear base round the exposed field (`border` wide, `base` the panel's light
 *  through the blue film base, 0..1 per channel into the glow pass), the soft collimation edge into the field (`soft`),
 *  the edge print's spacing (`printEvery`) and the code notches at the top right corner (count, radius) */
export const FILM_EDGE = { border: 24, soft: 30, base: [0.36, 0.43, 0.52], printEvery: 520, notches: 3, notchR: 8 };

/** the film's inner rectangle (design units), inset from the frame */
export function filmRect(cin: Cinema) {
  const m = cin.portrait ? LIGHTBOX.m.p : LIGHTBOX.m.l;
  return { x: m, y: m, w: cin.W - m * 2, h: cin.H - m * 2 };
}

const rgb = (k: number[], f = 1) => `rgb(${Math.round(k[0] * f * 255)},${Math.round(k[1] * f * 255)},${Math.round(k[2] * f * 255)})`;

/** the light box's panel and the film's clear base, into the glow pass (they are light) */
function lightBox(cin: Cinema, r: { x: number; y: number; w: number; h: number }, a: number, edge: string) {
  const g = cin.glow;
  const W = cin.W;
  const H = cin.H;
  const P = cin.portrait;
  const L = LIGHTBOX;
  const E = FILM_EDGE;
  g.save();
  g.globalAlpha = clamp01(a);
  // the opal panel round the film
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  rrPath(g, r.x, r.y, r.w, r.h, 6, false);
  g.clip('evenodd');
  g.fillStyle = rgb(L.glow);
  g.fillRect(0, 0, W, H);
  const n = P ? L.tubes.p : L.tubes.l;
  for (let i = 0; i < n; i++) {
    const cx = (W * (i + 0.5)) / n;
    const hw = W / n / 2;
    const gr = g.createLinearGradient(cx - hw, 0, cx + hw, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, `rgba(240,248,255,${L.band})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(cx - hw, 0, hw * 2, H);
  }
  // the panel falls off toward the bezel
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
  g.restore();
  // the film's clear base round the exposed field, and the soft collimation edge into it
  g.save();
  rrPath(g, r.x, r.y, r.w, r.h, 6);
  g.clip();
  const B = E.border;
  g.fillStyle = rgb(E.base);
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.rect(r.x + B, r.y + B, r.w - B * 2, r.h - B * 2);
  g.fill('evenodd');
  const side = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgb(E.base, 0.55).replace('rgb', 'rgba').replace(')', ',1)'));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);
  };
  const S = E.soft;
  side(r.x + B, 0, r.x + B + S, 0, r.x + B, r.y + B, S, r.h - B * 2);
  side(r.x + r.w - B, 0, r.x + r.w - B - S, 0, r.x + r.w - B - S, r.y + B, S, r.h - B * 2);
  side(0, r.y + B, 0, r.y + B + S, r.x + B, r.y + B, r.w - B * 2, S);
  side(0, r.y + r.h - B, 0, r.y + r.h - B - S, r.x + B, r.y + r.h - B - S, r.w - B * 2, S);
  // the edge print along the bottom border: latent letters, dark in the clear base
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.9)';
  g.font = `600 ${Math.round(B * 0.56)}px "Martian Mono"`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const yb = r.y + r.h - B / 2;
  for (let x = r.x + 90, k = 0; x < r.x + r.w - 260; x += E.printEvery, k++) {
    g.fillText(edge, x, yb);
    const tx = x + g.measureText(edge).width + 22;
    g.beginPath();
    g.moveTo(tx, yb - B * 0.22);
    g.lineTo(tx + B * 0.36, yb);
    g.lineTo(tx, yb + B * 0.22);
    g.closePath();
    g.fill();
  }
  g.restore();
  // the code notches cut into the film's top edge at its right corner: the panel shows through
  g.fillStyle = rgb(L.glow, 0.9);
  for (let i = 0; i < E.notches; i++) {
    g.beginPath();
    g.arc(r.x + r.w - 60 - i * (E.notchR * 3.2), r.y, E.notchR, 0, Math.PI);
    g.fill();
  }
  g.restore();
}

/** the light box's steel bezel and the clips on its top rail (crisp, over everything) */
function boxHardware(c: CanvasRenderingContext2D, cin: Cinema, r: { x: number; y: number; w: number; h: number }) {
  const W = cin.W;
  const H = cin.H;
  const F = LIGHTBOX.bezel;
  c.fillStyle = '#121519';
  c.beginPath();
  c.rect(0, 0, W, H);
  c.rect(F, F, W - F * 2, H - F * 2);
  c.fill('evenodd');
  c.strokeStyle = 'rgba(200,215,230,0.22)';
  c.lineWidth = 2;
  c.strokeRect(F + 1, F + 1, W - F * 2 - 2, H - F * 2 - 2);
  // the spring clips: dark against the lit panel, a little room light on their tops
  const cw = cin.portrait ? 62 : 68;
  const ch = 44;
  for (const u of LIGHTBOX.clips) {
    const x = r.x + r.w * u - cw / 2;
    const y = r.y - ch + 16;
    const gr = c.createLinearGradient(0, y, 0, y + ch);
    gr.addColorStop(0, '#4A5058');
    gr.addColorStop(0.18, '#2A2E34');
    gr.addColorStop(1, '#16191D');
    c.fillStyle = gr;
    rrPath(c, x, y, cw, ch, 7);
    c.fill();
    c.strokeStyle = 'rgba(220,230,240,0.28)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x + 7, y + 1.5);
    c.lineTo(x + cw - 7, y + 1.5);
    c.stroke();
    // the jaw's line on the film and the spring's rivet
    c.fillStyle = '#0B0D10';
    c.fillRect(x + 4, y + ch - 7, cw - 8, 3);
    c.fillStyle = '#5A616A';
    c.beginPath();
    c.arc(x + cw / 2, y + 14, 4, 0, Math.PI * 2);
    c.fill();
  }
}

export function xrayFilm(cin: Cinema, o: FilmO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const r = filmRect(cin);
  // the light box round the film and the film's clear base (light, into the glow pass)
  lightBox(cin, r, o.a, o.edge);
  c.save();
  c.globalAlpha = clamp01(o.a);
  boxHardware(c, cin, r);
  // the ruler down the left edge (radiographer's scale), inside the clear base: long ticks every 5
  const rx = r.x + FILM_EDGE.border + 18;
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
