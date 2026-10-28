import type { Cinema } from '../../../cinema.ts';
import { HUD, mono } from '../../../hud.ts';

/**
 * Verse-1 HUD instruments (Canvas2D, design units). Words come from copy.ts
 * (V1) through the callers; nothing here holds visible text.
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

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
