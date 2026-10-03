import { fitText, drawFitted } from '../../../kit/fit.ts';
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

const ease = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

/** the caption's band: 'top' or 'bottom' of the frame (keep it opposite the read-along) */
export type Band = 'top' | 'bottom';

/**
 * A plain caption: mono caps on a dark chip with a hairline rule, up to three lines, centred in a band at the top or
 * bottom. `a` 0..1 fades and lifts it in. Returns the chip's box (for keeping other HUD clear of it).
 */
export function caption(cin: Cinema, text: string, a: number, band: Band, id: string, o: { width?: number; maxSize?: number; y?: number } = {}) {
  if (a <= 0.01) return null;
  const c = cin.hud;
  const safe = CALLOUT_SAFE * Math.min(cin.W, cin.H);
  const W = Math.min(cin.W - 2 * safe, (o.width ?? (cin.portrait ? 0.9 : 0.62)) * cin.W);
  const H = cin.portrait ? 190 : 150;
  const x = (cin.W - W) / 2;
  const y = o.y ?? (band === 'top' ? safe + (cin.portrait ? 120 : 30) : cin.H - safe - H - (cin.portrait ? 300 : 0));
  const r = fitText(c, text, { x: x + 28, y: y + 18, w: W - 56, h: H - 36 }, { id, family: 'Martian Mono', weight: 500, maxSize: o.maxSize ?? (cin.portrait ? 40 : 30), minSize: 15, upper: true, align: 'center', valign: 'middle', maxLines: 3, lineHeight: 1.35, padding: 2 });
  // shrink the chip to the text
  const tw = Math.max(...r.lines.map((l) => l.w)) + 56;
  const th = r.lines.length * r.size * 1.35 + 36;
  const cx = cin.W / 2;
  const by = y + (H - th) / 2;
  const e = ease(a);
  c.save();
  c.globalAlpha = e;
  c.translate(0, (1 - e) * 10);
  c.fillStyle = INK.chip;
  c.beginPath();
  c.roundRect(cx - tw / 2, by, tw, th, 6);
  c.fill();
  c.strokeStyle = INK.rule;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(cx - tw / 2 + 14, by + 8);
  c.lineTo(cx + tw / 2 - 14, by + 8);
  c.stroke();
  c.fillStyle = INK.bone;
  // the chip shares the text box's centre, so the laid-out lines sit in it as they are
  drawFitted(c, r);
  c.restore();
  return { x: cx - tw / 2, y: by, w: tw, h: th };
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

/** a tag on a tracked 3D point: a ring, a leader and a chip; `side` picks where the chip goes */
export function tag(cin: Cinema, p: { x: number; y: number; visible: boolean }, text: string, a: number, id: string, color = INK.seed, side: 1 | -1 = 1) {
  if (a <= 0.01 || !p.visible) return;
  const c = cin.hud;
  const safe = CALLOUT_SAFE * Math.min(cin.W, cin.H);
  const e = ease(a);
  const w = cin.portrait ? 420 : 380;
  const h = cin.portrait ? 64 : 54;
  let lx = p.x + side * (cin.portrait ? 60 : 110);
  let ly = p.y - (cin.portrait ? 150 : 120);
  lx = Math.min(cin.W - safe - (side > 0 ? w : 0), Math.max(safe + (side < 0 ? w : 0), lx));
  ly = Math.min(cin.H - safe - h, Math.max(safe, ly));
  c.save();
  c.globalAlpha = e;
  c.strokeStyle = color;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(p.x, p.y, 16 + (1 - e) * 20, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(p.x + side * 12, p.y - 12);
  c.lineTo(lx, ly + h / 2);
  c.stroke();
  const bx = side > 0 ? lx : lx - w;
  c.fillStyle = INK.chip;
  c.beginPath();
  c.roundRect(bx, ly, w, h, 4);
  c.fill();
  c.fillStyle = color;
  const r = fitText(c, text, { x: bx + 12, y: ly + 6, w: w - 24, h: h - 12 }, { id, family: 'Martian Mono', weight: 600, maxSize: cin.portrait ? 24 : 21, minSize: 10, upper: true, align: 'left', valign: 'middle', maxLines: 2, padding: 1 });
  drawFitted(c, r);
  c.restore();
}

const stripCache = new Map<string, HTMLCanvasElement>();
/**
 * THE LOG SEES: a torn scrap of green-bar printout with one typed line, and a label over it, in a corner. `a` 0..1
 * slides it in. The scrap is drawn once per text (cached).
 */
export function logSees(cin: Cinema, label: string, line: string, a: number, id: string, corner: 'tl' | 'tr' | 'bl' | 'br' = 'tr') {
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
  const w = cin.portrait ? 640 : 560;
  const h = (w * cv.height) / cv.width;
  const e = ease(a);
  const right = corner.endsWith('r');
  const bottom = corner.startsWith('b');
  const x = right ? cin.W - safe - w + (1 - e) * 40 : safe - (1 - e) * 40;
  const y = bottom ? cin.H - safe - h : safe + 58;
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
