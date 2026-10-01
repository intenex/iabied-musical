import type { Cinema } from '../../../cinema.ts';
import { HUD, mono } from '../../../hud.ts';
import { HERALDRY } from '../../../heroes/pieces.ts';

/**
 * Verse-1 HUD instruments (Canvas2D, design units). Words come from copy.ts
 * (V1) through the callers; nothing here holds visible text.
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const FLAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.·';
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** text that riffles like a split-flap for `dur` after t0, then holds */
export function riffle(str: string, t: number, t0: number, dur = 0.28) {
  if (t >= t0 + dur) return str;
  return str
    .split('')
    .map((ch, i) => {
      if (ch === ' ') return ' ';
      const land = t0 + (i / Math.max(1, str.length)) * dur;
      return t >= land ? ch : FLAP[Math.floor(h1(i * 7 + Math.floor(t * 30)) * FLAP.length)];
    })
    .join('');
}

export interface TallyRow {
  key: string;
  name: string;
  weapon: string;
  /** when the row lands */
  at: number;
  /** the row is "speaking" (lit) */
  hot: number;
  /** the ape's row: drawn as a strike (nothing) */
  none?: boolean;
}

/** THE PLAYERS: rows land one by one, the current god's row is lit in its colour */
export function tally(cin: Cinema, t: number, title: string, sub: string, rows: TallyRow[], alpha: number, x = 64, y = 86) {
  if (alpha <= 0.01) return;
  const c = cin.hud;
  const k = cin.portrait ? 1.35 : 1.3;
  c.save();
  c.globalAlpha = alpha;
  mono(c, Math.round(12 * k), 600);
  c.fillStyle = HUD.bone;
  c.fillText(title, x, y);
  mono(c, Math.round(10 * k), 400);
  c.fillStyle = HUD.dim;
  c.fillText(sub, x + c.measureText(title).width * 1.15 + 14, y);
  c.fillStyle = HUD.faint;
  c.fillRect(x, y + 9 * k, 250 * k, 1);
  // the second column starts after the longest name
  mono(c, Math.round(13 * k), 500);
  const col2 = Math.max(120 * k, Math.max(...rows.map((r) => c.measureText(r.name).width)) + 30 * k);
  rows.forEach((r, i) => {
    const a = easeOut(seg(t, r.at - 0.05, r.at + 0.2));
    if (a <= 0) return;
    const yy = y + (30 + i * 21) * k;
    const col = r.key in HERALDRY ? hex(HERALDRY[r.key as keyof typeof HERALDRY].color) : HUD.bone;
    c.globalAlpha = alpha * a;
    // a dot in the god's colour
    c.fillStyle = col;
    c.beginPath();
    c.arc(x + 4, yy - 4 * k, 3.2 * k * (1 + r.hot * 0.5), 0, Math.PI * 2);
    c.fill();
    mono(c, Math.round(13 * k), 500);
    c.fillStyle = r.hot > 0.05 ? HUD.bone : 'rgba(236,230,216,0.72)';
    c.fillText(riffle(r.name, t, r.at), x + 16 * k, yy);
    mono(c, Math.round(13 * k), r.none ? 700 : 500);
    c.fillStyle = r.none ? HUD.red : r.hot > 0.05 ? col : 'rgba(236,230,216,0.5)';
    const wx = x + col2;
    const ws = riffle(r.weapon, t, r.at + 0.06);
    c.fillText(ws, wx, yy);
    if (r.none) {
      const w = c.measureText(ws).width;
      c.fillRect(wx - 3, yy - 5 * k, (w + 6) * easeOut(seg(t, r.at + 0.2, r.at + 0.4)), 1.6);
    }
    if (r.hot > 0.05) {
      c.globalAlpha = alpha * a * r.hot;
      c.fillStyle = col;
      c.fillRect(x - 10, yy - 12 * k, 2, 15 * k);
    }
  });
  c.restore();
}

/** a chip: filled label with a smaller line under it (callout style, no leader) */
export function chip(cin: Cinema, x: number, y: number, label: string, sub: string | null, a: number, color = HUD.blue, k = 1.3, align: 'left' | 'center' | 'right' = 'left') {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  mono(c, Math.round(13 * k), 600);
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  // keep the chip (and its sub line) at least 64 units inside the frame
  let bx = align === 'left' ? x : align === 'center' ? x - (tw + pd * 2) / 2 : x - tw - pd * 2;
  mono(c, Math.round(11.5 * k), 400);
  const subW = sub ? c.measureText(sub).width : 0;
  mono(c, Math.round(13 * k), 600);
  const boxW = Math.max(tw + pd * 2, subW + pd * 2);
  bx = Math.max(64, Math.min(cin.W - 64 - boxW, bx));
  c.fillStyle = color;
  c.fillRect(bx, y - 11 * k, tw + pd * 2, 19 * k);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, y + 3.5 * k);
  if (sub) {
    mono(c, Math.round(11.5 * k), 400);
    c.fillStyle = 'rgba(236,230,216,0.86)';
    const sw = c.measureText(sub).width;
    const sx = align === 'right' ? bx + tw + pd - sw : bx + pd;
    c.fillText(sub, sx, y + 24 * k);
  }
  c.restore();
}

/** a ring with ticks on a tracked point, and a leader to a chip */
export function ringCallout(cin: Cinema, px: number, py: number, r: number, lx: number, ly: number, label: string, sub: string | null, a: number, color = HUD.blue, k = 1.3) {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  const rr = r * (0.8 + 0.2 * a);
  c.beginPath();
  c.arc(px, py, rr, 0, Math.PI * 2);
  c.stroke();
  for (let q = 0; q < 4; q++) {
    const th = (q * Math.PI) / 2 + Math.PI / 4;
    c.beginPath();
    c.moveTo(px + Math.cos(th) * rr, py + Math.sin(th) * rr);
    c.lineTo(px + Math.cos(th) * (rr + 8), py + Math.sin(th) * (rr + 8));
    c.stroke();
  }
  const ex = px + Math.sign(lx - px) * rr * 0.72;
  const ey = py + Math.sign(ly - py) * rr * 0.72;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.lineTo(lx + (lx > px ? 22 : -22), ly);
  c.stroke();
  c.restore();
  chip(cin, lx > px ? lx + 26 : lx - 26, ly, label, sub, a, color, k, lx > px ? 'left' : 'right');
}

/** the gods' checklist: rows type in, each ✗ stamps on its word */
export function checklist(cin: Cinema, t: number, x: number, y: number, title: string, rows: string[], mark: string, at: number[], tIn: number, alpha: number, k = 1.4) {
  if (alpha <= 0.01) return;
  const c = cin.hud;
  const g = cin.glow;
  const a0 = easeOut(seg(t, tIn, tIn + 0.25)) * alpha;
  if (a0 <= 0) return;
  c.save();
  c.globalAlpha = a0;
  const W = 230 * k;
  const H = (44 + rows.length * 34) * k;
  c.fillStyle = 'rgba(4,6,10,0.62)';
  c.fillRect(x - 14 * k, y - 26 * k, W, H);
  c.strokeStyle = 'rgba(236,230,216,0.35)';
  c.lineWidth = 1;
  c.strokeRect(x - 14 * k, y - 26 * k, W, H);
  mono(c, Math.round(11 * k), 600);
  c.fillStyle = HUD.dim;
  c.fillText(title, x, y);
  rows.forEach((r, i) => {
    const yy = y + (34 + i * 34) * k;
    const typed = Math.floor(clamp01((t - tIn - 0.1 - i * 0.06) / 0.25) * r.length);
    mono(c, Math.round(17 * k), 600);
    c.fillStyle = HUD.bone;
    c.fillText(r.slice(0, typed), x + 30 * k, yy);
    // the box
    c.strokeStyle = 'rgba(236,230,216,0.7)';
    c.strokeRect(x, yy - 15 * k, 18 * k, 18 * k);
    const s = t - at[i];
    if (s > 0) {
      const pop = 1 + 0.9 * Math.exp(-s / 0.06);
      c.save();
      c.translate(x + 9 * k, yy - 6 * k);
      c.scale(pop, pop);
      mono(c, Math.round(24 * k), 800);
      c.textAlign = 'center';
      c.fillStyle = HUD.red;
      c.fillText(mark, 0, 9 * k);
      c.restore();
      // strike the word
      const w = c.measureText(r).width;
      c.fillStyle = HUD.red;
      c.fillRect(x + 28 * k, yy - 6 * k, (w * 1.12 + 4) * easeOut(s / 0.18), 2);
      const fl = Math.exp(-s / 0.1);
      if (fl > 0.02) {
        g.save();
        g.globalAlpha = fl * 0.8;
        g.fillStyle = HUD.red;
        g.fillRect(x - 3, yy - 18 * k, 24 * k, 24 * k);
        g.restore();
      }
    }
  });
  c.restore();
}

/** a small footnote, typed on; wraps to stay inside the 64-unit margins */
export function footnote(cin: Cinema, t: number, x: number, y: number, text: string, t0: number, alpha: number, k = 1.25, align: 'left' | 'right' = 'left') {
  if (alpha <= 0.01 || t < t0) return;
  const c = cin.hud;
  const n = Math.floor(clamp01((t - t0) / Math.max(0.3, text.length * 0.012)) * text.length);
  c.save();
  c.globalAlpha = alpha;
  mono(c, Math.round(11.5 * k), 400);
  c.fillStyle = 'rgba(236,230,216,0.86)';
  c.textAlign = align;
  const maxW = align === 'left' ? cin.W - 64 - x : x - 64;
  // break into lines that fit (on spaces), then type through them in order
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? cur + ' ' + w : w;
    if (cur && c.measureText(tryL).width > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = tryL;
  }
  if (cur) lines.push(cur);
  let left = n;
  const lh = 11.5 * k * 1.45;
  lines.forEach((l, i) => {
    const show = l.slice(0, Math.max(0, left));
    left -= l.length + 1;
    if (show) c.fillText(show, x, y + i * lh);
  });
  c.restore();
}
