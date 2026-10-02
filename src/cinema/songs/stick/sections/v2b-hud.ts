import type { Cinema } from '../../../cinema.ts';

/**
 * Film-UI readouts for builder C's sections (v2a, v2b): a phone-legible chip
 * (Martian Mono label on dark, a sub-line in serif italic) and the rung title
 * that names each board. Words come from copy.ts; this only draws.
 */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** a readout chip anchored at (x, y) (design units); align: which side of the chip sits on x */
export function readout(cin: Cinema, x: number, y: number, label: string, value: string, a: number, o: { color?: string; align?: 'left' | 'right' | 'center'; k?: number; from?: { x: number; y: number }; ring?: number } = {}) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const k = (o.k ?? 1) * (cin.portrait ? 1.15 : 1);
  const fs = Math.round(36 * k);
  const vs = Math.round(30 * k);
  c.save();
  c.globalAlpha = clamp01(a);
  c.font = `600 ${fs}px "Martian Mono"`;
  const lw = c.measureText(label).width;
  c.font = `italic 500 ${vs}px Fraunces`;
  const vw = value ? c.measureText(value).width : 0;
  const pad = 16 * k;
  const w = Math.max(lw, vw) + pad * 2 + 6 * k;
  const h = fs + (value ? vs * 1.45 : 0) + pad * 1.4;
  let bx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  // keep 64 px from the frame's edges
  bx = Math.max(64, Math.min(cin.W - 64 - w, bx));
  const by = Math.max(64, Math.min(cin.H - 64 - h, y - h / 2));
  if (o.from) {
    // a leader from the thing it names to the chip's nearest edge, with a ring on the thing
    const ex = Math.max(bx, Math.min(bx + w, o.from.x));
    const ey = o.from.y < by ? by : o.from.y > by + h ? by + h : by + h / 2;
    c.strokeStyle = o.color ?? '#FFD08A';
    c.lineWidth = 2 * k;
    const r = (o.ring ?? 16) * k;
    const d = Math.hypot(ex - o.from.x, ey - o.from.y) || 1;
    c.beginPath();
    c.arc(o.from.x, o.from.y, r, 0, Math.PI * 2);
    c.moveTo(o.from.x + ((ex - o.from.x) / d) * r, o.from.y + ((ey - o.from.y) / d) * r);
    c.lineTo(ex, ey);
    c.stroke();
  }
  c.fillStyle = 'rgba(8,6,4,0.8)';
  c.fillRect(bx, by, w, h);
  c.fillStyle = o.color ?? '#FFD08A';
  c.fillRect(bx, by, 6 * k, h);
  c.textBaseline = 'top';
  c.font = `600 ${fs}px "Martian Mono"`;
  c.fillStyle = o.color ?? '#FFD08A';
  c.fillText(label, bx + pad + 6 * k, by + pad * 0.7);
  if (value) {
    c.font = `italic 500 ${vs}px Fraunces`;
    c.fillStyle = 'rgba(236,230,216,0.92)';
    c.fillText(value, bx + pad + 6 * k, by + pad * 0.7 + fs * 1.3);
  }
  c.restore();
}

/** the rung's name, top-left (e.g. "RUNG 2 · CHESS") */
export function rungTitle(cin: Cinema, num: string, name: string, word: string, a: number) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const k = cin.portrait ? 1.3 : 1;
  c.save();
  c.globalAlpha = clamp01(a);
  c.textBaseline = 'alphabetic';
  c.font = `600 ${Math.round(20 * k)}px "Martian Mono"`;
  c.fillStyle = 'rgba(236,230,216,0.7)';
  const x = 64;
  const y = cin.portrait ? 150 : 108;
  c.fillText(`${word} ${num}`, x, y);
  c.font = `900 ${Math.round(54 * k)}px "Big Shoulders Display"`;
  c.fillStyle = '#F2E6CC';
  c.fillText(name, x, y + 56 * k);
  c.restore();
}
