import type { Cinema } from '../../../cinema.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { WD } from '../palette.ts';
import { SHARED, E_OUTRO } from '../copy.ts';
import { sheetRect, paperCanvas, seal, frame } from '../../../heroes/wd-print.ts';

/**
 * THE END CARD (No. 12 outro, builder E): the series' colophon, the last sheet. A Japanese printed book ends
 * on an okuzuke, the colophon page: a ruled box giving the title, the publisher and the edition. Ours closes
 * the series as the intro opened it, with a sheet of washi on the printer's bench, now printed: the series
 * and END OF THE SERIES, the film's title, the musical, where the story goes next (SHARED.endCard.next), the
 * red seal, and in the sheet's margin the publisher's mark and `ONE OF ONE · NO REPRINTS`. No credits.
 *
 *   drawColophon(cin, t, t0)    in hud(): fades up from black from t0, holds to the film's end
 *
 * Every line is laid out with kit/fit.ts inside its box (ids world/outro/colophon-*).
 */

// ---------------------------------------------------------------- tweakables
/** the sheet's scale on the bench (1 = the whole frame) */
const SCALE = { l: 0.8, p: 0.84 };
/** fade up over this long from t0; the seal stamps this long after t0 */
const FADE = 1.1;
const SEAL_AT = 1.5;
/** the colophon box inside the sheet, as fractions of the sheet (l 16:9, p 9:16) */
const BOX = { l: { x: 0.2, y: 0.17, w: 0.6, h: 0.66 }, p: { x: 0.1, y: 0.18, w: 0.8, h: 0.64 } };

let PAPER: HTMLCanvasElement | null = null;

export function drawColophon(cin: Cinema, t: number, t0: number, end: number) {
  const a = smooth(seg(t, t0, t0 + FADE)) * (1 - 0.35 * smooth(seg(t, end - 0.6, end)));
  if (a <= 0) return;
  const c = cin.hud;
  const P = cin.portrait;
  const scale = P ? SCALE.p : SCALE.l;
  const sheet = { scale, kento: 1, alpha: 1 };
  const r = sheetRect(cin, sheet);
  c.save();
  c.globalAlpha = a;
  // the sheet: washi, with its fibre
  // tall enough that the sheet never shows the tile's seam (9:16 sheets are ~1750 px tall)
  PAPER ??= paperCanvas(1400, 2000, { base: WD.washi, seed: 412 });
  c.fillStyle = WD.washi;
  c.fillRect(r.x, r.y, r.w, r.h);
  c.fillStyle = c.createPattern(PAPER, 'repeat')!;
  c.fillRect(r.x, r.y, r.w, r.h);
  c.restore();
  // the bench around it (deckle, shadow, kento) is drawn once, by frame() below, with the card's fade: frame() draws the
  // bench from its sheet's own alpha, and a sheet at alpha 1 popped the wood in at full strength under a black card (r3)
  c.save();
  c.globalAlpha = a;
  const B = P ? BOX.p : BOX.l;
  const bx = r.x + B.x * r.w;
  const by = r.y + B.y * r.h;
  const bw = B.w * r.w;
  const bh = B.h * r.h;
  // the colophon's ruled box: one firm line and a hairline inside it
  c.strokeStyle = WD.sumi;
  c.lineWidth = 3;
  c.strokeRect(bx, by, bw, bh);
  c.lineWidth = 1;
  c.strokeRect(bx + 9, by + 9, bw - 18, bh - 18);
  const pad = Math.min(bw, bh) * 0.08;
  const ix = bx + pad;
  const iw = bw - pad * 2;
  let y = by + pad;
  const ih = bh - pad * 2;
  // in 9:16 the two-part lines break at their middle dot (never "No." | "13")
  const brk = (str: string) => (P ? str.replace(' · ', '\n') : str).replace(/No\. /g, 'No.\u00A0');
  const rows: [string, number, { family: string; weight: number; italic?: boolean; upper?: boolean; tracking?: number; maxLines?: number }, string][] = [
    [brk(`${SHARED.series} · ${E_OUTRO.colophon}`), 0.1, { family: 'Fraunces', weight: 600, tracking: 0.16, maxLines: P ? 2 : 1 }, 'series'],
    ['—', 0.05, { family: 'Fraunces', weight: 400 }, 'rule1'],
    [SHARED.endCard.title.replace(/No\. /g, 'No.\u00A0'), 0.34, { family: 'Fraunces', weight: 720, tracking: 0.04, maxLines: 2 }, 'title'],
    [SHARED.endCard.sub, 0.12, { family: 'Fraunces', weight: 560, tracking: 0.1, maxLines: P ? 2 : 1 }, 'sub'],
    ['—', 0.05, { family: 'Fraunces', weight: 400 }, 'rule2'],
    [brk(SHARED.endCard.next), 0.18, { family: 'Fraunces', weight: 480, italic: true, maxLines: P ? 2 : 1 }, 'next'],
  ];
  const total = rows.reduce((s, row) => s + row[1], 0);
  c.fillStyle = WD.sumi;
  for (const [text, hf, o, id] of rows) {
    const h = (hf / total) * ih;
    if (text === '—') {
      c.globalAlpha = a * 0.7;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(ix + iw * 0.36, y + h / 2);
      c.lineTo(ix + iw * 0.64, y + h / 2);
      c.stroke();
      c.globalAlpha = a;
    } else {
      const fr = fitText(c, text, { x: ix, y, w: iw, h }, { id: `world/outro/colophon-${id}`, family: o.family, weight: o.weight, italic: o.italic, upper: o.upper, tracking: o.tracking, maxLines: o.maxLines, maxSize: h * 0.8, minSize: 10, align: 'center', valign: 'middle', padding: 2 });
      drawFitted(c, fr);
      c.globalAlpha = a;
    }
    y += h;
  }
  // the red seal, stamped at the box's lower right, overlapping the line like a real stamp
  const sk = smooth(seg(t, t0 + SEAL_AT, t0 + SEAL_AT + 0.25));
  if (sk > 0) {
    const sz = Math.min(bw, bh) * (P ? 0.16 : 0.14);
    seal(c, bx + bw - sz * (P ? 0.1 : 0.3), by + bh + sz * (P ? 0.15 : -0.35), sz * (1 + 0.15 * (1 - sk)), { reveal: sk, seed: 12 });
  }
  c.restore();
  // the sheet's own margin: the publisher's mark and the edition note, as on every print in the series
  frame(cin, { sheet: { ...sheet, alpha: a }, alpha: a, parts: { margin: false, border: false, cartouche: false, seal: false, edition: true, publisher: true } });
  // a lamp's pool of light on the bench: dark corners
  c.save();
  const g = c.createRadialGradient(cin.cx, cin.cy, Math.min(cin.W, cin.H) * 0.35, cin.cx, cin.cy, Math.max(cin.W, cin.H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${0.55 * a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, cin.W, cin.H);
  c.restore();
}
