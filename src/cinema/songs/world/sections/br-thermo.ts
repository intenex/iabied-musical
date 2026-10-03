import { WD } from '../palette.ts';
import { D_BR } from '../copy.ts';
import { paperCanvas } from '../../../heroes/wd-print.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';

/**
 * THE THERMOMETER SLIP (builder D, br shots B–D): a tall printed slip in the print's own idiom (pale block,
 * double keyline) with a glass thermometer cut as a keyblock line, its column printed in vermilion, three
 * marks from the book (TODAY 15°, WATER BOILS 100°, ITS MACHINES RUN HOT 300°) and the reading at the top.
 * Words: copy.ts D_BR.thermo. Drawn in hud() on any 2D canvas.
 *
 *   drawThermo(c, box, tempC, { reveal, portrait, boilFlash })
 */

export interface ThermoBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** the scale's range (°C at the bulb's top and the tube's top) */
const T_MIN = 0;
const T_MAX = 320;

let PAT: CanvasPattern | null = null;
function paper(c: CanvasRenderingContext2D) {
  if (!PAT) PAT = c.createPattern(paperCanvas(512, 512, { base: '#F3E6BF', seed: 57 }), 'repeat');
  return PAT!;
}

export function drawThermo(c: CanvasRenderingContext2D, b: ThermoBox, temp: number, o: { reveal?: number; portrait?: boolean; boilFlash?: number } = {}) {
  const rv = o.reveal ?? 1;
  if (rv <= 0) return;
  const { x, y, w, h } = b;
  const ink = WD.sumi;
  c.save();
  c.globalAlpha *= Math.min(1, rv * 1.4);
  // the slip (printed on: it drops a hair into place)
  const drop = (1 - Math.min(1, rv)) * 10;
  c.translate(0, -drop);
  c.fillStyle = '#F3E6BF';
  c.fillRect(x, y, w, h);
  c.globalAlpha *= 0.8;
  c.fillStyle = paper(c);
  c.fillRect(x, y, w, h);
  c.globalAlpha /= 0.8;
  const k = Math.max(1.6, Math.min(w, h) * 0.018);
  c.strokeStyle = ink;
  c.lineWidth = k;
  c.strokeRect(x + k * 1.6, y + k * 1.6, w - k * 3.2, h - k * 3.2);
  c.lineWidth = k * 0.4;
  c.strokeRect(x + k * 3.4, y + k * 3.4, w - k * 6.8, h - k * 6.8);
  const pad = k * 6;
  // the title and the reading
  const titleH = h * 0.06;
  c.fillStyle = ink;
  drawFitted(c, fitText(c, D_BR.thermo.title, { x: x + pad, y: y + pad, w: w - pad * 2, h: titleH }, { id: 'world/br/thermo/title', family: 'Fraunces', weight: 700, maxSize: 30, minSize: 10, upper: true, tracking: 0.08, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
  const readH = h * 0.085;
  const hot = Math.min(1, Math.max(0, (temp - 100) / 200));
  c.fillStyle = mix(ink, WD.vermilion, Math.min(1, hot * 1.5 + (o.boilFlash ?? 0)));
  drawFitted(c, fitText(c, D_BR.thermo.deg(temp), { x: x + pad, y: y + pad + titleH, w: w - pad * 2, h: readH }, { id: 'world/br/thermo/reading', family: 'Fraunces', weight: 800, maxSize: 64, minSize: 14, align: 'center', valign: 'middle', maxLines: 1, padding: 1 }));
  // the tube: on the left third, from under the reading to the bulb
  const tx = x + pad + (w - pad * 2) * 0.22;
  const tw = Math.max(10, (w - pad * 2) * 0.13);
  const top = y + pad + titleH + readH + h * 0.03;
  const bulbR = tw * 1.05;
  const bulbY = y + h - pad - bulbR - h * 0.01;
  const bot = bulbY - bulbR * 0.6;
  const yOf = (tc: number) => bot - ((tc - T_MIN) / (T_MAX - T_MIN)) * (bot - top - tw * 0.5);
  // the column (vermilion block, a little grain)
  const level = yOf(Math.min(T_MAX, Math.max(T_MIN, temp)));
  c.fillStyle = WD.vermilion;
  c.fillRect(tx - tw * 0.3, level, tw * 0.6, bulbY - level);
  c.beginPath();
  c.arc(tx, bulbY, bulbR * 0.78, 0, Math.PI * 2);
  c.fill();
  // grain streaks in the column
  c.strokeStyle = 'rgba(120,30,16,0.25)';
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const yy = level + ((bulbY - level) * (i + 0.5)) / 6;
    c.beginPath();
    c.moveTo(tx - tw * 0.3, yy);
    c.lineTo(tx + tw * 0.3, yy + 2);
    c.stroke();
  }
  // the glass: the keyblock outline of the tube and bulb
  c.strokeStyle = ink;
  c.lineWidth = Math.max(2, tw * 0.16);
  c.beginPath();
  c.moveTo(tx - tw * 0.5, bot);
  c.lineTo(tx - tw * 0.5, top + tw * 0.5);
  c.arc(tx, top + tw * 0.5, tw * 0.5, Math.PI, 0);
  c.lineTo(tx + tw * 0.5, bot);
  const a0 = Math.asin(Math.min(1, (tw * 0.5) / bulbR));
  c.arc(tx, bulbY, bulbR, -Math.PI / 2 + a0, (3 * Math.PI) / 2 - a0);
  c.closePath();
  c.stroke();
  // a pale glint down the glass
  c.strokeStyle = 'rgba(255,250,235,0.7)';
  c.lineWidth = Math.max(1, tw * 0.12);
  c.beginPath();
  c.moveTo(tx - tw * 0.22, bot - 4);
  c.lineTo(tx - tw * 0.22, top + tw * 0.6);
  c.stroke();
  // the marks and their labels (to the right of the tube)
  const lx = tx + tw * 0.9;
  const lw = x + w - pad - lx;
  for (const m of D_BR.thermo.marks) {
    const yy = yOf(m.c);
    const passed = temp >= m.c;
    c.strokeStyle = ink;
    c.lineWidth = Math.max(1.5, tw * 0.1);
    c.beginPath();
    c.moveTo(tx + tw * 0.5, yy);
    c.lineTo(tx + tw * 0.95, yy);
    c.stroke();
    const flash = m.c === 100 ? (o.boilFlash ?? 0) : 0;
    c.fillStyle = passed && m.c > 15 ? mix(ink, WD.vermilion, 0.6 + 0.4 * flash) : ink;
    const lh = Math.min(h * 0.14, 110);
    const r1 = fitText(c, D_BR.thermo.deg(m.c), { x: lx, y: yy - lh * 0.5, w: lw, h: lh * 0.36 }, { id: `world/br/thermo/deg${m.c}`, family: 'Fraunces', weight: 800, maxSize: o.portrait ? 30 : 28, minSize: 9, align: 'left', valign: 'bottom', maxLines: 1, padding: 1 });
    drawFitted(c, r1);
    const r2 = fitText(c, m.label, { x: lx, y: yy - lh * 0.14, w: lw, h: lh * 0.6 }, { id: `world/br/thermo/mark${m.c}`, family: 'Inter Tight', weight: 700, maxSize: o.portrait ? 20 : 18, minSize: 8, upper: true, tracking: 0.03, align: 'left', valign: 'top', padding: 1 });
    drawFitted(c, r2);
  }
  c.restore();
}

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * Math.min(1, Math.max(0, k)));
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
