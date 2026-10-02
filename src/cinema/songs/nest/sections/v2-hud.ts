import { CN } from '../palette.ts';

/**
 * Verse 2's HUD chips (builder B): the alien mind's instant answer and the
 * KNOWS / CARES verdict. Film-UI chips (a dark glass plate, a hairline
 * border, Martian Mono), drawn in design units on cin.hud, ≥64 px from the
 * edges. ✓ and ✗ are drawn as pen marks (Martian Mono has no such glyphs).
 */

export { EDGE } from './v1-hud.ts';

function tickMark(c: CanvasRenderingContext2D, x: number, y: number, s: number, kind: 'yes' | 'no', p = 1) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, s * 0.13);
  c.beginPath();
  if (kind === 'yes') {
    const a = [x, y - s * 0.38];
    const b = [x + s * 0.32, y];
    const d = [x + s * 0.95, y - s * 0.9];
    c.moveTo(a[0], a[1]);
    const k1 = Math.min(1, p * 2);
    c.lineTo(a[0] + (b[0] - a[0]) * k1, a[1] + (b[1] - a[1]) * k1);
    if (p > 0.5) {
      const k2 = (p - 0.5) * 2;
      c.lineTo(b[0] + (d[0] - b[0]) * k2, b[1] + (d[1] - b[1]) * k2);
    }
  } else {
    const k1 = Math.min(1, p * 2);
    c.moveTo(x, y - s * 0.8);
    c.lineTo(x + s * 0.75 * k1, y - s * 0.8 + s * 0.8 * k1);
    if (p > 0.5) {
      const k2 = (p - 0.5) * 2;
      c.moveTo(x + s * 0.75, y - s * 0.8);
      c.lineTo(x + s * 0.75 - s * 0.75 * k2, y - s * 0.8 + s * 0.8 * k2);
    }
  }
  c.stroke();
  c.restore();
}

/**
 * A chip. (x, y) is the anchor of the title's baseline row: align 'left' grows
 * right from x, 'right' grows left, 'center' is centred. A trailing ✓ / ✗ in
 * the title or a sub line is drawn as a pen mark; `tick` adds one after the title.
 */
export function v2Chip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  title: string,
  subs: string[],
  a: number,
  o: { k?: number; align?: 'left' | 'right' | 'center'; kicker?: string; tick?: 'yes' | 'no'; gapLeft?: number; gapRight?: number; ink?: string } = {},
) {
  if (a <= 0.01) return { x0: x, y0: y, x1: x, y1: y };
  const k = o.k ?? 1;
  const ts = 30 * k;
  const ss = 20 * k;
  const ks = 15 * k;
  const pad = 16 * k;
  c.save();
  const strip = (s: string) => s.replace(/\s*[✓✗]\s*$/, '');
  const mark = (s: string): 'yes' | 'no' | null => (/✓\s*$/.test(s) ? 'yes' : /✗\s*$/.test(s) ? 'no' : null);
  c.font = `500 ${ts}px "Martian Mono", monospace`;
  const tTitle = strip(title);
  const tm = o.tick ?? mark(title);
  const tw = c.measureText(tTitle).width + (tm ? ts * 1.2 : 0);
  c.font = `400 ${ss}px "Martian Mono", monospace`;
  const sw = Math.max(0, ...subs.map((s) => c.measureText(strip(s)).width + (mark(s) ? ss * 1.3 : 0)));
  c.font = `500 ${ks}px "Martian Mono", monospace`;
  const kw = o.kicker ? c.measureText(o.kicker).width : 0;
  const w = Math.max(tw, sw, kw) + pad * 2;
  const h = pad * 2 + ts + (o.kicker ? ks + 10 * k : 0) + subs.length * (ss + 10 * k);
  let x0 = o.align === 'right' ? x - w - (o.gapRight ?? 0) : o.align === 'center' ? x - w / 2 : x + (o.gapLeft ?? 0);
  const y0 = y - h;
  x0 = Math.round(x0);
  // ease in: a short rise
  const rise = (1 - a) * 10 * k;
  c.globalAlpha = Math.min(1, a * 1.3);
  c.translate(0, rise);
  c.fillStyle = 'rgba(6,9,16,0.78)';
  c.strokeStyle = 'rgba(201,214,238,0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.roundRect(x0, y0, w, h, 6 * k);
  c.fill();
  c.stroke();
  let cy = y0 + pad;
  const ink = o.ink ?? CN.note;
  if (o.kicker) {
    c.font = `500 ${ks}px "Martian Mono", monospace`;
    c.fillStyle = 'rgba(201,214,238,0.75)';
    c.textBaseline = 'top';
    c.fillText(o.kicker, x0 + pad, cy);
    cy += ks + 10 * k;
  }
  c.font = `500 ${ts}px "Martian Mono", monospace`;
  c.textBaseline = 'top';
  c.fillStyle = ink;
  c.fillText(tTitle, x0 + pad, cy);
  if (tm) {
    c.strokeStyle = tm === 'yes' ? CN.moon : CN.ink;
    tickMark(c, x0 + pad + c.measureText(tTitle).width + ts * 0.35, cy + ts * 0.85, ts * 0.8, tm, Math.min(1, a * 1.5));
  }
  cy += ts + 10 * k;
  for (const s of subs) {
    c.font = `400 ${ss}px "Martian Mono", monospace`;
    c.fillStyle = 'rgba(233,226,210,0.85)';
    const st = strip(s);
    c.fillText(st, x0 + pad, cy);
    const m = mark(s);
    if (m) {
      c.strokeStyle = m === 'yes' ? CN.moon : CN.ink;
      tickMark(c, x0 + pad + c.measureText(st).width + ss * 0.4, cy + ss * 0.85, ss * 0.85, m, Math.min(1, a * 1.5));
    }
    cy += ss + 10 * k;
  }
  c.restore();
  return { x0, y0, x1: x0 + w, y1: y0 + h };
}
