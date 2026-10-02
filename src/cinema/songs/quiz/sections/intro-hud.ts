import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { QZ } from '../palette.ts';

/**
 * INTRO · the cast supers (builder A): a 1960s TV name caption, the kind a
 * studio keyed over the picture from a caption card: a cream name in a
 * condensed grotesque on a gold-ruled black plate, the role underneath in a
 * light italic, sliding in from the side. Laid out with kit/fit inside the
 * plate (no fixed font sizes). Kept 64 px+ from every edge in both aspects.
 */
export function castSuper(cin: Cinema, o: { name: string; sub: string; a: number; side: 'left' | 'right'; y: number; k?: number }) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const g = cin.glow;
  const P = cin.portrait;
  const k = o.k ?? 1;
  const w = (P ? 620 : 560) * k;
  const h = (P ? 150 : 136) * k;
  const m = 72;
  const slide = (1 - o.a) * 60 * (o.side === 'left' ? -1 : 1);
  const x = (o.side === 'left' ? m : cin.W - m - w) + slide;
  const y = o.y;
  c.save();
  c.globalAlpha = Math.min(1, o.a * 1.2);
  // the plate: black with a double gold rule and a tangerine tab
  c.fillStyle = 'rgba(8,7,6,0.86)';
  c.fillRect(x, y, w, h);
  c.strokeStyle = QZ.gold;
  c.lineWidth = 2.5;
  c.strokeRect(x + 6, y + 6, w - 12, h - 12);
  c.lineWidth = 1;
  c.strokeRect(x + 11, y + 11, w - 22, h - 22);
  c.fillStyle = QZ.tangerine;
  const tabX = o.side === 'left' ? x - 14 : x + w + 4;
  c.fillRect(tabX, y + 6, 10, h - 12);
  // the name, then the role
  c.fillStyle = QZ.cream;
  const nr = fitText(c, o.name, { x: x + 26, y: y + 16, w: w - 52, h: h * 0.52 }, { id: `quiz/intro/super/${o.name}`, family: 'Big Shoulders Display', weight: 800, maxSize: 74 * k, minSize: 26, upper: true, align: 'left', valign: 'bottom', maxLines: 1, tracking: 0.06 });
  drawFitted(c, nr);
  c.fillStyle = QZ.goldHot;
  const sr = fitText(c, o.sub, { x: x + 26, y: y + h * 0.6, w: w - 52, h: h * 0.3 }, { id: `quiz/intro/super/${o.sub}`, family: 'Fraunces', weight: 400, italic: true, maxSize: 34 * k, minSize: 16, align: 'left', valign: 'top', maxLines: 1 });
  drawFitted(c, sr);
  c.restore();
  // the name glows a little (keyed-in caption, bright on the tube)
  g.save();
  g.globalAlpha = 0.35 * o.a;
  g.fillStyle = QZ.cream;
  drawFitted(g, nr);
  g.restore();
}
