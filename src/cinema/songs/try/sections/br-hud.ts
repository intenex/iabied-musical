import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { FT } from '../palette.ts';
import { drawSign } from './br-art.ts';

/**
 * THE BRIDGE'S HUD (builder E): the printed panels that carry the mapping in the woodcut trailer, drawn on
 * cin.hud in design px (short side 1080). Every panel is a letterpress card from the same broadside as the
 * woodcuts: cream stock, a cut double rule, book type (Fraunces), Roman numerals, the red block for the mark.
 *
 *   curseCard(cin, head, items, shown, o)   the four curses, one per sung line (shown = how many, fractional
 *                                           for the newest one's arrival), the newest one marked in red
 *   printCaption(cin, text, o)              a one-panel caption (the alchemist's comparison)
 *   slate(cin, kicker, title, o)            the trailer's coming-next slate (NEXT · No. 14 …)
 *   meter(cin, x, y, label, value, a)       No. 03's readout, tracking a point: UNDERSTOOD 0.000%
 */

const STOCK = '#EFE6D2';
const INK = '#16120E';
const ROMAN = ['I.', 'II.', 'III.', 'IV.', 'V.'];

function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number) {
  c.save();
  c.globalAlpha = a;
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 6;
  c.fillStyle = STOCK;
  c.fillRect(x, y, w, h);
  c.shadowColor = 'transparent';
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.strokeRect(x + 9, y + 9, w - 18, h - 18);
  c.lineWidth = 1.5;
  c.strokeRect(x + 16, y + 16, w - 32, h - 32);
  // a little paper tooth
  c.globalAlpha = a * 0.08;
  c.fillStyle = INK;
  for (let i = 0; i < 90; i++) {
    const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12543.123) % 1;
    c.fillRect(x + Math.abs(u) * w, y + Math.abs(v) * h, 1.5, 1.5);
  }
  c.restore();
}

/** the curses card: items appear one per line; returns its box */
/** the curses card's top in 16:9 (design px) */
const CURSE_Y_L = 196;

export function curseCard(cin: Cinema, head: string, items: string[], shown: number, o: { a?: number; id: string }) {
  const a = o.a ?? 1;
  if (a <= 0.001 || shown <= 0) return null;
  const c = cin.hud;
  const port = cin.portrait;
  const W = cin.W, H = cin.H;
  const x = port ? 64 : 64;
  // (16:9: low enough that BEFORE | AFTER at the top of the red line reads whole above it in the probe shot)
  const y = port ? 150 : CURSE_Y_L;
  const w = port ? W - 128 : W * 0.3;
  const pad = 30;
  const headSize = port ? 30 : 24;
  const itemSize = port ? 34 : 27;
  // measure every item at its final layout so the card never jumps as items arrive
  const rows = items.map((t, i) =>
    fitText(c, t, { x: x + pad + itemSize * 1.9, y: 0, w: w - pad * 2 - itemSize * 1.9, h: itemSize * 3.6 }, { id: `${o.id}/item${i}`, family: 'Fraunces', weight: 600, maxSize: itemSize, minSize: itemSize * 0.6, align: 'left', valign: 'top', lineHeight: 1.12, maxLines: 3, padding: 1 }),
  );
  const rowH = rows.map((r) => r.lines.length * r.size * 1.12 + itemSize * 0.55);
  const headR = fitText(c, head, { x: x + pad, y: y + pad, w: w - pad * 2, h: headSize * 2.4 }, { id: `${o.id}/head`, family: 'Fraunces', weight: 800, maxSize: headSize, minSize: headSize * 0.6, upper: true, tracking: 0.06, align: 'left', valign: 'top', lineHeight: 1.1, maxLines: 2, padding: 1 });
  const headH = headR.lines.length * headR.size * 1.1 + 18;
  const n = Math.min(items.length, Math.ceil(shown - 0.02));
  let h = pad * 2 + headH;
  for (let i = 0; i < n; i++) h += rowH[i];
  panel(c, x, y, w, h, a);
  c.save();
  c.globalAlpha = a;
  c.fillStyle = INK;
  drawFitted(c, headR);
  // a cut rule under the head
  c.fillRect(x + pad, y + pad + headH - 10, w - pad * 2, 2);
  let yy = y + pad + headH;
  for (let i = 0; i < n; i++) {
    const arrive = Math.min(1, Math.max(0, shown - i));
    const fresh = i === n - 1 && shown < items.length + 1;
    c.save();
    c.globalAlpha = a * (0.25 + 0.75 * arrive);
    c.translate((1 - arrive) * -18, 0);
    const r = rows[i];
    c.translate(0, yy);
    c.fillStyle = fresh ? FT.gapDeep : INK;
    c.font = `800 ${itemSize}px Fraunces`;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(ROMAN[i], x + pad, r.lines[0].y);
    c.fillStyle = INK;
    drawFitted(c, r);
    c.restore();
    yy += rowH[i];
  }
  c.restore();
  return { x, y, w, h };
}

/** a single printed caption panel (centred at x, y as fractions of the frame) */
export function printCaption(cin: Cinema, text: string, o: { id: string; x?: number; y?: number; w?: number; a?: number; size?: number; lines?: number }) {
  const a = o.a ?? 1;
  if (a <= 0.001) return null;
  const c = cin.hud;
  const port = cin.portrait;
  const W = cin.W, H = cin.H;
  const w = (o.w ?? (port ? 0.88 : 0.46)) * W;
  const size = o.size ?? (port ? 36 : 30);
  const pad = 30;
  const r0 = fitText(c, text, { x: 0, y: 0, w: w - pad * 2, h: size * 6 }, { id: o.id, family: 'Fraunces', weight: 600, maxSize: size, minSize: size * 0.6, align: 'center', valign: 'top', lineHeight: 1.15, maxLines: o.lines ?? (port ? 5 : 3), padding: 1 });
  const h = r0.lines.length * r0.size * 1.15 + pad * 2;
  const cx = (o.x ?? 0.5) * W, cy = (o.y ?? 0.15) * H;
  const x = cx - w / 2, y = cy - h / 2;
  panel(c, x, y, w, h, a);
  c.save();
  c.globalAlpha = a;
  c.fillStyle = INK;
  const r = fitText(c, text, { x: x + pad, y: y + pad - 2, w: w - pad * 2, h: h - pad * 2 + 4 }, { id: o.id, family: 'Fraunces', weight: 600, maxSize: r0.size, minSize: size * 0.55, align: 'center', valign: 'middle', lineHeight: 1.15, padding: 1 });
  drawFitted(c, r);
  c.restore();
  return { x, y, w, h };
}

/** the trailer's coming-next slate: a kicker over a title, a small cut sign beside it */
export function slate(cin: Cinema, kicker: string, title: string, o: { id: string; a?: number; x?: number; y?: number; sign?: 'trefoil' | 'mercury' }) {
  const a = o.a ?? 1;
  if (a <= 0.001) return;
  const c = cin.hud;
  const port = cin.portrait;
  const W = cin.W, H = cin.H;
  const w = port ? 560 : 520;
  const h = port ? 132 : 118;
  const x = (o.x ?? (port ? 0.5 : 0.82)) * W - w / 2;
  const y = (o.y ?? (port ? 0.1 : 0.1)) * H - h / 2;
  c.save();
  c.globalAlpha = a;
  c.fillStyle = INK;
  c.fillRect(x, y, w, h);
  c.strokeStyle = STOCK;
  c.lineWidth = 2;
  c.strokeRect(x + 8, y + 8, w - 16, h - 16);
  const sx = x + 64;
  c.fillStyle = FT.gap;
  c.strokeStyle = FT.gap;
  drawSign(c, o.sign ?? 'trefoil', sx, y + h / 2, h * 0.55);
  c.fillStyle = FT.gap;
  drawFitted(c, fitText(c, kicker, { x: x + 120, y: y + 16, w: w - 140, h: h * 0.3 }, { id: `${o.id}/k`, family: 'Martian Mono', weight: 600, maxSize: 22, minSize: 12, upper: true, tracking: 0.25, align: 'left', valign: 'middle', padding: 1 }));
  c.fillStyle = STOCK;
  drawFitted(c, fitText(c, title, { x: x + 120, y: y + 16 + h * 0.3, w: w - 140, h: h * 0.5 }, { id: `${o.id}/t`, family: 'Big Shoulders Display', weight: 900, maxSize: 56, minSize: 22, upper: true, tracking: 0.03, align: 'left', valign: 'middle', padding: 1, maxLines: 1 }));
  c.restore();
}

/** No. 03's readout tracking a point (design px) */
export function meter(cin: Cinema, px: number, py: number, label: string, value: string, a: number, o: { id: string }) {
  if (a <= 0.001) return;
  const c = cin.hud;
  const port = cin.portrait;
  const lx = port ? cin.W * 0.5 : Math.min(cin.W - 420, px + 260);
  const ly = port ? cin.H * 0.7 : Math.max(120, py - 230);
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = 'rgba(160,190,255,0.9)';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(px, py, 26, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(px + 18, py + (port ? 18 : -18));
  c.lineTo(lx - (port ? 0 : 20), port ? ly - 52 : ly + 40);
  c.stroke();
  const w = port ? 560 : 400;
  const bx = port ? lx - w / 2 : lx - 20;
  c.fillStyle = 'rgba(6,8,14,0.82)';
  c.fillRect(bx, ly - 52, w, 104);
  c.strokeStyle = 'rgba(160,190,255,0.6)';
  c.strokeRect(bx, ly - 52, w, 104);
  c.fillStyle = 'rgba(200,215,255,0.85)';
  drawFitted(c, fitText(c, label, { x: bx + 18, y: ly - 46, w: w - 36, h: 32 }, { id: `${o.id}/l`, family: 'Martian Mono', weight: 500, maxSize: 22, minSize: 12, upper: true, tracking: 0.2, align: 'left', valign: 'middle', padding: 1 }));
  c.fillStyle = '#EAF1FF';
  drawFitted(c, fitText(c, value, { x: bx + 18, y: ly - 14, w: w - 36, h: 60 }, { id: `${o.id}/v`, family: 'Martian Mono', weight: 600, maxSize: 52, minSize: 20, align: 'left', valign: 'middle', padding: 1 }));
  c.restore();
}

/**
 * The print's margin: the trailer is a woodblock print, so the frame is the sheet it's printed on: a narrow
 * margin of laid paper round the block, the block's edge printed as a slightly wavering black line (the
 * edge of the wood takes the ink unevenly). Drawn first in hud() so every panel sits on top. m = margin px.
 */
let marginCache: { key: string; cv: HTMLCanvasElement } | null = null;
export function printMargin(cin: Cinema, a = 1, m = 22) {
  if (a <= 0.001) return;
  const W = cin.W, H = cin.H;
  const key = `${W}x${H}x${m}`;
  if (!marginCache || marginCache.key !== key) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W);
    cv.height = Math.round(H);
    const c = cv.getContext('2d')!;
    // the paper, only in the margin
    c.fillStyle = '#E6DCC4';
    c.fillRect(0, 0, W, H);
    // laid lines and fibre
    c.globalAlpha = 0.06;
    c.fillStyle = '#5A4A2E';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.globalAlpha = 0.18;
    for (let i = 0; i < 1400; i++) {
      const x = r() * W, y = r() * H;
      c.fillRect(x, y, 1 + r() * 4, 0.8);
    }
    c.globalAlpha = 1;
    // cut the block's window out (transparent), its edge wavering
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    const pts: [number, number][] = [];
    const wob = (k: number) => Math.sin(k * 0.031) * 1.2 + Math.sin(k * 0.17 + 1.3) * 0.6;
    for (let x = m; x <= W - m; x += 12) pts.push([x, m + wob(x)]);
    for (let y = m; y <= H - m; y += 12) pts.push([W - m + wob(y + 99), y]);
    for (let x = W - m; x >= m; x -= 12) pts.push([x, H - m + wob(x + 51)]);
    for (let y = H - m; y >= m; y -= 12) pts.push([m + wob(y + 7), y]);
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';
    // the block's inked edge
    c.strokeStyle = '#0E0C0A';
    c.lineWidth = 3.2;
    c.stroke();
    marginCache = { key, cv };
  }
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.drawImage(marginCache.cv, 0, 0, W, H);
  c.restore();
}
