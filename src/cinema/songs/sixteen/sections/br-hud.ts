import { fitText, drawFitted } from '../../../kit/fit.ts';
import { drawCaption, drawTag } from '../../../heroes/sh-caption.ts';
import { CALLOUT_SAFE } from '../../../hud.ts';
import type { Cinema } from '../../../cinema.ts';
import { drawForm, typeLine, FORM } from './br-paper.ts';

/**
 * The bridge's and the final chorus's HUD (builder E): the plain captions (how
 * each picture maps to AI, directive 3), the night clock chip, a tag on a
 * tracked 3D point, and THE LOG SEES strip (a scrap of green-bar printout in
 * the corner: what Galvanic sees while the picture shows what happens). Every
 * text sits in a bounded box laid out with kit/fit.ts, at least CALLOUT_SAFE
 * of the short side from every edge. Design units (short side = 1080).
 */

export const INK = {
  bone: '#ECE6D8',
  chip: 'rgba(5,7,13,0.66)',
  rule: 'rgba(236,230,216,0.35)',
  seed: '#FFB547',
  green: '#3DFF7A',
};

export const ease = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

/** the caption's band: 'top' or 'bottom' of the frame (keep it opposite the read-along) */
export type Band = 'top' | 'bottom';

/**
 * A plain caption in the film's house look (heroes/sh-caption.ts: a strip of film base with sprocket holes and
 * edge-print words), centred in a band at the top or bottom. `a` 0..1 fades it. Returns the strip's box.
 */
export function caption(cin: Cinema, text: string, a: number, band: Band, id: string, o: { y?: number; w?: number; frame?: number; balance?: boolean } = {}) {
  const P = cin.portrait;
  const y = o.y ?? (band === 'top' ? (P ? 0.15 : 0.13) : P ? 0.7 : 0.84);
  return drawCaption(cin, text, { id, y, a, w: o.w, frame: o.frame ?? 22, balance: o.balance });
}

/** the night clock: a small chip at the top-left (RUN 08:00:00) */
export function clockChip(cin: Cinema, text: string, a: number, id: string) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const safe = CALLOUT_SAFE * Math.min(cin.W, cin.H);
  const w = cin.portrait ? 300 : 250;
  const h = cin.portrait ? 50 : 42;
  const x = safe;
  const y = safe;
  c.save();
  c.globalAlpha = ease(a) * 0.9;
  c.fillStyle = INK.chip;
  c.beginPath();
  c.roundRect(x, y, w, h, 4);
  c.fill();
  c.fillStyle = INK.bone;
  const r = fitText(c, text, { x: x + 12, y: y + 6, w: w - 24, h: h - 12 }, { id, family: 'Martian Mono', weight: 500, maxSize: cin.portrait ? 26 : 21, minSize: 10, upper: true, align: 'left', valign: 'middle', maxLines: 1, padding: 1 });
  drawFitted(c, r);
  c.restore();
}

/** a tag on a tracked 3D point (the house look's drawTag), its chip placed up and to one side with a leader */
export function tag(cin: Cinema, p: { x: number; y: number; visible: boolean }, text: string, a: number, id: string, color: string = INK.seed, side: 1 | -1 = 1) {
  if (a <= 0.01 || !p.visible) return;
  const dx = side * (cin.portrait ? 80 : 140);
  const dy = -(cin.portrait ? 150 : 120);
  drawTag(cin, text, p.x + dx, p.y + dy, { id, a, tx: p.x, ty: p.y, color, align: side > 0 ? 'left' : 'right' });
}

const stripCache = new Map<string, HTMLCanvasElement>();
/**
 * THE LOG SEES: a torn scrap of green-bar printout with one typed line, and a label over it, in a corner. `a` 0..1
 * slides it in. The scrap is drawn once per text (cached).
 */
export function logSees(cin: Cinema, label: string, line: string, a: number, id: string, corner: 'tl' | 'tr' | 'bl' | 'br' = 'tr', o: { y?: number; w?: number } = {}) {
  if (a <= 0.01) return;
  const c = cin.hud;
  const safe = CALLOUT_SAFE * Math.min(cin.W, cin.H);
  let cv = stripCache.get(line);
  if (!cv) {
    const ppm = 6;
    cv = document.createElement('canvas');
    const cols = Math.max(24, line.length + 4);
    const wmm = FORM.strip * 2 + 5 + cols * FORM.cw;
    cv.width = Math.round(wmm * ppm);
    cv.height = Math.round(FORM.lp * 5 * ppm);
    const k = cv.getContext('2d')!;
    k.save();
    k.translate(0, -FORM.lp * 1.5 * ppm);
    drawForm(k, { ppm, w: wmm, h: FORM.lp * 8, tornTop: false });
    typeLine(k, ppm, line, 3, 1, { bold: true });
    k.restore();
    stripCache.set(line, cv);
  }
  const w = o.w ?? (cin.portrait ? 640 : 560);
  const h = (w * cv.height) / cv.width;
  const e = ease(a);
  const right = corner.endsWith('r');
  const bottom = corner.startsWith('b');
  const x = right ? cin.W - safe - w + (1 - e) * 40 : safe - (1 - e) * 40;
  const y = o.y !== undefined ? o.y * cin.H : bottom ? cin.H - safe - h : safe + 58;
  c.save();
  c.globalAlpha = e;
  c.fillStyle = INK.bone;
  const r = fitText(c, label, { x, y: y - 46, w, h: 40 }, { id: `${id}-label`, family: 'Martian Mono', weight: 600, maxSize: cin.portrait ? 24 : 20, minSize: 10, upper: true, align: right ? 'right' : 'left', valign: 'bottom', maxLines: 1, padding: 1 });
  drawFitted(c, r);
  c.translate(x + w / 2, y + h / 2);
  c.rotate(right ? -0.02 : 0.02);
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = 18;
  c.drawImage(cv, -w / 2, -h / 2, w, h);
  c.restore();
}
