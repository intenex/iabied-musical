import { fitText, drawFitted, type FitOptions, type FitBox } from '../../../kit/fit.ts';
import { hash } from '../../../kit/anim.ts';
import type { SlideKit } from '../../../heroes/al-press.ts';
import { AL } from '../palette.ts';
import { A_V1 } from '../copy.ts';

/**
 * V1's canvases (builder A): the lab door's gilt lettering on frosted glass, the blackboard, the 1921 wall
 * calendar, the bottle's and the fuel cup's labels, the can's stencil, the newspaper's photo, and the ETHYL
 * lantern slide's ink and dyes. Every word from copy.ts › A_V1; every text box laid out with kit/fit.ts.
 * All in greys (the film is silver) except the slide's dyes (a lantern slide is the lantern's own colour).
 */

export function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!];
}
const BIG = 'Big Shoulders Display';
const SERIF = 'Fraunces';
function put(c: CanvasRenderingContext2D, text: string, box: FitBox, o: Omit<FitOptions, 'id'> & { id: string }) {
  const r = fitText(c, text, box, { padding: 0, ...o });
  drawFitted(c, r);
  return r;
}
const grey = (v: number, a = 1) => `rgba(${Math.round(v * 255)},${Math.round(v * 251)},${Math.round(v * 244)},${a})`;

/** the lab door's upper glass: frosted, lit from inside, with gilt sign-writing (reads from the corridor) */
export function doorGlass(): HTMLCanvasElement {
  const [cv, c] = mk(900, 1000);
  const W = cv.width;
  const H = cv.height;
  // frosted glass: bright and milky, mottled
  const g = c.createRadialGradient(W * 0.5, H * 0.55, 20, W * 0.5, H * 0.5, W * 0.8);
  g.addColorStop(0, grey(0.92));
  g.addColorStop(1, grey(0.7));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = grey(hash(i * 1.3) < 0.5 ? 0.6 : 1, 0.06);
    c.fillRect(hash(i * 2.7) * W, hash(i * 3.1) * H, 2 + 4 * hash(i * 5.3), 2 + 4 * hash(i * 6.1));
  }
  // gilt lettering: dark edge (the outline a sign-writer laid round the gold) and a pale face
  const lines = A_V1.door;
  const boxes: FitBox[] = [
    { x: 70, y: 250, w: W - 140, h: 150 },
    { x: 150, y: 420, w: W - 300, h: 90 },
    { x: 90, y: 560, w: W - 180, h: 80 },
  ];
  lines.forEach((s, i) => {
    const o = i === 0
      ? { family: BIG, weight: 800, maxSize: 140, minSize: 30, upper: true, align: 'center' as const, valign: 'middle' as const, tracking: 0.06 }
      : i === 1
        ? { family: SERIF, weight: 600, italic: true, maxSize: 84, minSize: 24, align: 'center' as const, valign: 'middle' as const }
        : { family: BIG, weight: 700, maxSize: 64, minSize: 20, upper: true, align: 'center' as const, valign: 'middle' as const, tracking: 0.2 };
    const r = fitText(c, s, boxes[i], { id: `alarm/v1/door-${i}`, padding: 0, ...o });
    c.save();
    c.lineJoin = 'round';
    c.strokeStyle = grey(0.12, 0.9);
    c.lineWidth = i === 0 ? 10 : 6;
    drawFitted(c, r, true);
    c.restore();
    c.fillStyle = grey(0.22);
    drawFitted(c, r);
  });
  // rules either side of the middle line
  c.fillStyle = grey(0.2);
  c.fillRect(110, 525, W - 220, 4);
  c.fillRect(110, 410, W - 220, 4);
  return cv;
}

/** the blackboard: chalk formula, the knock question crossed out, a sketch of a cylinder */
export function blackboard(): HTMLCanvasElement {
  const [cv, c] = mk(1400, 800);
  const W = cv.width;
  const H = cv.height;
  c.fillStyle = grey(0.1);
  c.fillRect(0, 0, W, H);
  // erasure ghosts
  for (let i = 0; i < 26; i++) {
    c.fillStyle = grey(0.5, 0.03 + 0.03 * hash(i));
    c.beginPath();
    c.ellipse(hash(i * 1.7) * W, hash(i * 2.9) * H, 80 + 160 * hash(i * 3.3), 20 + 50 * hash(i * 4.1), (hash(i) - 0.5) * 0.6, 0, Math.PI * 2);
    c.fill();
  }
  const chalk = (text: string, box: FitBox, size: number, id: string) => {
    c.save();
    c.fillStyle = grey(0.9, 0.86);
    const r = fitText(c, text, box, { id, family: SERIF, weight: 500, italic: true, maxSize: size, minSize: 20, align: 'left', valign: 'middle', padding: 0 });
    drawFitted(c, r);
    c.restore();
    return r;
  };
  chalk(A_V1.board[0], { x: 80, y: 90, w: 760, h: 200 }, 170, 'alarm/v1/board-formula');
  const r = chalk(A_V1.board[1], { x: 120, y: 360, w: 420, h: 140 }, 120, 'alarm/v1/board-knock');
  // crossed out, twice, with gusto
  c.strokeStyle = grey(0.92, 0.85);
  c.lineWidth = 9;
  c.lineCap = 'round';
  const l = r.lines[0];
  if (l) {
    c.beginPath();
    c.moveTo(l.x - 20, l.y - r.size * 0.5);
    c.lineTo(l.x + l.w + 20, l.y - r.size * 0.2);
    c.moveTo(l.x - 10, l.y - r.size * 0.15);
    c.lineTo(l.x + l.w + 25, l.y - r.size * 0.55);
    c.stroke();
  }
  // a chalk sketch: a cylinder and piston, a little bang in it (the knock), and an arrow
  c.lineWidth = 6;
  c.strokeStyle = grey(0.88, 0.75);
  c.strokeRect(950, 160, 220, 360);
  c.strokeRect(970, 380, 180, 70);
  c.beginPath();
  c.moveTo(1060, 450);
  c.lineTo(1060, 600);
  c.stroke();
  c.beginPath();
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const rr = k % 2 ? 40 : 80;
    const x = 1060 + Math.cos(a) * rr;
    const y = 270 + Math.sin(a) * rr * 0.8;
    if (k) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
  c.stroke();
  // the chalk ledge's dust along the bottom
  for (let i = 0; i < 900; i++) {
    c.fillStyle = grey(0.9, 0.08);
    c.fillRect(hash(i * 3.7) * W, H - 30 + hash(i * 1.9) * 30, 2, 2);
  }
  return cv;
}

/** the wall calendar: a big 1921 over a month grid (a printer's calendar) */
export function wallCalendar(): HTMLCanvasElement {
  const [cv, c] = mk(600, 800);
  const W = cv.width;
  const H = cv.height;
  c.fillStyle = grey(0.86);
  c.fillRect(0, 0, W, H);
  c.fillStyle = grey(0.15);
  put(c, A_V1.wallYear, { x: 40, y: 30, w: W - 80, h: 300 }, { id: 'alarm/v1/wall-year', family: BIG, weight: 900, maxSize: 300, minSize: 60, align: 'center', valign: 'middle' });
  c.fillRect(40, 350, W - 80, 5);
  for (let r = 0; r < 5; r++)
    for (let k = 0; k < 7; k++) {
      c.fillStyle = grey(0.25, 0.8);
      c.fillRect(60 + k * 72, 390 + r * 76, 48, 36);
    }
  return cv;
}

/** a label: one or two lines in a ruled box (bottle, cup, can) */
export function label(lines: string[], o: { w?: number; h?: number; id: string; dark?: boolean }): HTMLCanvasElement {
  const [cv, c] = mk(o.w ?? 600, o.h ?? 300);
  const W = cv.width;
  const H = cv.height;
  c.fillStyle = grey(o.dark ? 0.2 : 0.88);
  c.fillRect(0, 0, W, H);
  c.strokeStyle = grey(o.dark ? 0.85 : 0.12);
  c.lineWidth = Math.max(3, W * 0.012);
  c.strokeRect(W * 0.04, H * 0.06, W * 0.92, H * 0.88);
  c.fillStyle = grey(o.dark ? 0.9 : 0.1);
  if (lines.length === 1) put(c, lines[0], { x: W * 0.1, y: H * 0.14, w: W * 0.8, h: H * 0.72 }, { id: o.id, family: BIG, weight: 800, maxSize: H * 0.6, minSize: 12, upper: true, align: 'center', valign: 'middle', tracking: 0.06 });
  else {
    put(c, lines[0], { x: W * 0.08, y: H * 0.12, w: W * 0.84, h: H * 0.48 }, { id: `${o.id}-0`, family: BIG, weight: 800, maxSize: H * 0.42, minSize: 12, upper: true, align: 'center', valign: 'middle', tracking: 0.04 });
    put(c, lines[1], { x: W * 0.2, y: H * 0.6, w: W * 0.6, h: H * 0.28 }, { id: `${o.id}-1`, family: BIG, weight: 900, maxSize: H * 0.26, minSize: 10, upper: true, align: 'center', valign: 'middle', tracking: 0.3 });
  }
  return cv;
}

/** the newspaper's lead photo (continuous tone, white = paper): the inventor at the basin, the flash pans' smoke */
export function stuntPhoto(c: CanvasRenderingContext2D, W: number, H: number) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5a5a5a');
  g.addColorStop(1, '#2c2c2c');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // the window's light on the back wall
  const wg = c.createRadialGradient(W * 0.25, H * 0.3, 10, W * 0.25, H * 0.3, W * 0.4);
  wg.addColorStop(0, 'rgba(255,255,255,0.55)');
  wg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = wg;
  c.fillRect(0, 0, W, H);
  // the inventor: shoulders, a pale face, a waistcoat, sleeves rolled; his hands in the basin
  const cx = W * 0.42;
  c.fillStyle = '#1e1e1e';
  c.beginPath();
  c.ellipse(cx, H * 0.78, W * 0.17, H * 0.36, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#d8d8d8';
  c.beginPath();
  c.ellipse(cx, H * 0.3, W * 0.055, H * 0.085, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#202020';
  c.beginPath();
  c.ellipse(cx, H * 0.235, W * 0.058, H * 0.04, 0, Math.PI, 2 * Math.PI);
  c.fill();
  // a grin
  c.strokeStyle = '#555';
  c.lineWidth = Math.max(2, W * 0.006);
  c.beginPath();
  c.arc(cx, H * 0.32, W * 0.022, 0.2, Math.PI - 0.2);
  c.stroke();
  // white shirt sleeves to the basin
  c.fillStyle = '#c8c8c8';
  c.beginPath();
  c.ellipse(cx - W * 0.09, H * 0.6, W * 0.03, H * 0.13, 0.5, 0, Math.PI * 2);
  c.ellipse(cx + W * 0.09, H * 0.6, W * 0.03, H * 0.13, -0.5, 0, Math.PI * 2);
  c.fill();
  // the basin
  c.fillStyle = '#e8e8e8';
  c.beginPath();
  c.ellipse(cx, H * 0.72, W * 0.16, H * 0.06, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#333';
  c.beginPath();
  c.ellipse(cx, H * 0.715, W * 0.13, H * 0.04, 0, 0, Math.PI * 2);
  c.fill();
  // a photographer at the right edge, the flash pan's smoke billowing
  c.fillStyle = '#121212';
  c.beginPath();
  c.ellipse(W * 0.88, H * 0.8, W * 0.12, H * 0.4, 0, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 12; i++) {
    c.fillStyle = `rgba(240,240,240,${0.12 + 0.1 * hash(i)})`;
    c.beginPath();
    c.arc(W * (0.78 + 0.12 * hash(i * 2.1)), H * (0.12 + 0.2 * hash(i * 3.3)), W * (0.04 + 0.05 * hash(i * 4.7)), 0, Math.PI * 2);
    c.fill();
  }
}

/** THE ETHYL SLIDE (D's LanternSlide): a period ad, and its honest small print */
export function ethylInk(k: SlideKit) {
  const { c, win } = k;
  const E = A_V1.ethyl;
  const x = win.x;
  const y = win.y;
  const w = win.w;
  const h = win.h;
  // the brand in a sunburst roundel at the top
  k.title(E.brand, { x: x + w * 0.2, y: y + h * 0.04, w: w * 0.6, h: h * 0.26 }, { shade: true });
  // a roadster purring along (silhouette with speed lines)
  c.save();
  c.fillStyle = '#111';
  c.strokeStyle = '#111';
  const cx = x + w * 0.5;
  const cy = y + h * 0.52;
  const s = w * 0.0021;
  c.beginPath();
  c.moveTo(cx - 140 * s, cy + 20 * s);
  c.lineTo(cx - 130 * s, cy - 10 * s);
  c.lineTo(cx - 60 * s, cy - 14 * s);
  c.lineTo(cx - 30 * s, cy - 50 * s);
  c.lineTo(cx + 30 * s, cy - 50 * s);
  c.lineTo(cx + 50 * s, cy - 16 * s);
  c.lineTo(cx + 135 * s, cy - 8 * s);
  c.lineTo(cx + 145 * s, cy + 20 * s);
  c.closePath();
  c.fill();
  for (const wx of [-90, 95]) {
    c.beginPath();
    c.arc(cx + wx * s, cy + 22 * s, 26 * s, 0, Math.PI * 2);
    c.fill();
  }
  c.lineWidth = 5 * s;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(cx - 170 * s - i * 8 * s, cy - 30 * s + i * 16 * s);
    c.lineTo(cx - 240 * s - i * 14 * s, cy - 30 * s + i * 16 * s);
    c.stroke();
  }
  c.restore();
  k.title(E.ad, { x: x + w * 0.06, y: y + h * 0.66, w: w * 0.88, h: h * 0.14 }, { shade: true });
  k.text(E.sub, { x: x + w * 0.18, y: y + h * 0.795, w: w * 0.64, h: h * 0.07 }, { upper: true, weight: 700, tracking: 0.12 });
  // the honest small print, tucked along the bottom of the slide (it's still readable on the screen)
  k.text(E.fine, { x: x + w * 0.06, y: y + h * 0.875, w: w * 0.88, h: h * 0.09 }, { italic: true, weight: 600 });
}
export function ethylDye(k: SlideKit) {
  const { c, win } = k;
  const x = win.x;
  const y = win.y;
  const w = win.w;
  const h = win.h;
  c.fillStyle = AL.slideLemon;
  c.fillRect(x, y, w, h * 0.32);
  c.fillStyle = AL.slideSky;
  c.fillRect(x, y + h * 0.32, w, h * 0.32);
  c.fillStyle = AL.slideRose;
  c.beginPath();
  c.ellipse(x + w * 0.5, y + h * 0.5, w * 0.33, h * 0.11, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = AL.slideMint;
  c.fillRect(x, y + h * 0.64, w, h * 0.36);
}
