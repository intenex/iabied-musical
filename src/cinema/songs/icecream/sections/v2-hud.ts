import { HUD, mono } from '../../../hud.ts';
import { IC } from '../palette.ts';

/**
 * Builder C's HUD helpers (v2 and pre): the slate, chips (a candy pill label
 * with mono lines under it on a soft scrim), and leader tags to 3D points.
 * Design units (short side = 1080). Every element keeps >= 64 px from the
 * frame edges (callers pass x/y inside that margin).
 */

export function slate(c: CanvasRenderingContext2D, P: boolean, film: string, chapter: string, a = 1) {
  c.save();
  c.globalAlpha = a;
  mono(c, 13, 500);
  c.fillStyle = 'rgba(255,243,226,0.7)';
  const y = P ? 96 : 66;
  c.fillText(film, 64, y);
  mono(c, 11, 400);
  c.fillStyle = 'rgba(255,243,226,0.4)';
  c.fillText(chapter, 64, y + 18);
  c.restore();
}

function pill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = h / 2;
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  c.lineTo(x + r, y + h);
  c.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
  c.closePath();
}

/** a candy pill chip with mono lines under it; returns the height drawn. x is the left edge, or the right edge with align 'right' */
export function chip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tag: string,
  lines: string[],
  a: number,
  o: { color?: string; k?: number; ink?: string; align?: 'left' | 'right'; scrim?: number } = {},
) {
  if (a <= 0.01) return 0;
  const k = o.k ?? 1;
  c.save();
  c.globalAlpha = a;
  mono(c, Math.round(15 * k), 600);
  const tw = c.measureText(tag).width;
  const pd = 12 * k;
  const ph = 26 * k;
  mono(c, Math.round(13.5 * k), 400);
  const lw = Math.max(0, ...lines.map((L) => c.measureText(L).width));
  const W = Math.max(tw + pd * 2, lw);
  const x0 = o.align === 'right' ? x - W : x;
  // a soft scrim behind the lines (legible on the bright set)
  if (lines.length && (o.scrim ?? 0.55) > 0) {
    const h = ph + 10 * k + lines.length * 20 * k;
    const g = c.createLinearGradient(x0, 0, x0 + W + 60 * k, 0);
    g.addColorStop(0, `rgba(26,8,20,${o.scrim ?? 0.55})`);
    g.addColorStop(1, 'rgba(26,8,20,0)');
    c.fillStyle = g;
    c.fillRect(x0 - 14 * k, y - ph * 0.75, W + 74 * k, h + 14 * k);
  }
  // the pill
  const tx = o.align === 'right' ? x0 + W - tw - pd * 2 : x0;
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = 10 * k;
  c.shadowOffsetY = 3 * k;
  c.fillStyle = o.color ?? IC.cream;
  pill(c, tx, y - ph * 0.72, tw + pd * 2, ph);
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  mono(c, Math.round(15 * k), 600);
  c.fillStyle = o.ink ?? IC.ink;
  c.fillText(tag, tx + pd, y + 3 * k);
  let yy = y + ph * 0.28 + 22 * k;
  mono(c, Math.round(13.5 * k), 400);
  for (const L of lines) {
    c.fillStyle = 'rgba(255,243,226,0.95)';
    const lx = o.align === 'right' ? x0 + W - c.measureText(L).width : x0;
    c.fillText(L, lx, yy);
    yy += 20 * k;
  }
  c.restore();
  return yy - y;
}

/** a leader from a screen point (x, y) to a label at (lx, ly): a ring on the point, a pill label, a sub line */
export function tagLine(c: CanvasRenderingContext2D, x: number, y: number, lx: number, ly: number, label: string, sub: string, a: number, k = 1, color: string = HUD.bone, W = 0) {
  if (a <= 0.01) return;
  c.save();
  // keep the label (and its sub line) >= 64 px inside the frame: if it doesn't fit on its side of the point it
  // goes to the other side (mirrored), else it's clamped on its own side; the side is kept for the drawing below
  // (mv-05: a clamp on the left could push the label past the point and draw it off the right edge, 9:16 at 61.0)
  let right = lx >= x;
  if (W > 0) {
    mono(c, Math.round(15 * k), 600);
    const lw = c.measureText(label).width + 22 * k;
    mono(c, Math.round(13 * k), 400);
    const sw = c.measureText(sub).width + 12 * k;
    const w = Math.max(lw, sw);
    const M = 64;
    if (right && lx + w > W - M) {
      const m = x - (lx - x);
      if (m - w >= M) {
        lx = m;
        right = false;
      } else lx = W - M - w;
    } else if (!right && lx - w < M) {
      const m = x + (x - lx);
      if (m + w <= W - M) {
        lx = m;
        right = true;
      } else lx = M + w;
    }
    ly = Math.max(ly, 140 * k);
  }
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.6 * k;
  const r = 10 * k;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(x, y, 2.5 * k, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  // the leader grows out with alpha
  const ex = x + (lx - x) * Math.min(1, a * 1.4);
  const ey = y + (ly - y) * Math.min(1, a * 1.4);
  const dx = lx - x;
  const dy = ly - y;
  const l = Math.hypot(dx, dy) || 1;
  c.beginPath();
  c.moveTo(x + (dx / l) * r, y + (dy / l) * r);
  c.lineTo(ex, ey);
  c.stroke();
  mono(c, Math.round(15 * k), 600);
  const tw = c.measureText(label).width;
  const pd = 11 * k;
  const ph = 25 * k;
  const bx = right ? lx : lx - tw - pd * 2;
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = 10 * k;
  c.fillStyle = color;
  pill(c, bx, ly - ph / 2, tw + pd * 2, ph);
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.fillStyle = IC.ink;
  c.fillText(label, bx + pd, ly + 5.5 * k);
  if (sub) {
    mono(c, Math.round(13 * k), 400);
    const sw = c.measureText(sub).width;
    const sx = right ? lx : lx - sw;
    c.fillStyle = 'rgba(26,8,20,0.5)';
    c.fillRect(sx - 6 * k, ly + ph / 2 + 4 * k, sw + 12 * k, 22 * k);
    c.fillStyle = 'rgba(255,243,226,0.96)';
    c.fillText(sub, sx, ly + ph / 2 + 20 * k);
  }
  c.restore();
}

/** a TRAINED FOR → GOT ledger: rows of [trained, got] in mono, an arrow between (portrait shot I) */
export function ledger(c: CanvasRenderingContext2D, x: number, y: number, L: { head: [string, string]; rows: [string, string][] }, a: number, k = 1.25) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  const rh = 30 * k;
  const w0 = 210 * k;
  const w1 = 360 * k;
  c.fillStyle = 'rgba(26,8,20,0.62)';
  c.fillRect(x - 14 * k, y - 26 * k, w0 + w1 + 70 * k, rh * (L.rows.length + 1) + 22 * k);
  mono(c, Math.round(12 * k), 500);
  c.fillStyle = 'rgba(255,243,226,0.6)';
  c.fillText(L.head[0], x, y);
  c.fillText(L.head[1], x + w0 + 34 * k, y);
  L.rows.forEach(([tr, got], i) => {
    const yy = y + rh * (i + 1);
    mono(c, Math.round(14 * k), 500);
    c.fillStyle = 'rgba(255,243,226,0.92)';
    c.fillText(tr, x, yy);
    c.fillStyle = IC.mint;
    c.fillText('→', x + w0 - 6 * k, yy);
    mono(c, Math.round(14 * k), 600);
    c.fillStyle = '#FFFFFF';
    c.fillText(got, x + w0 + 34 * k, yy);
  });
  c.restore();
}
