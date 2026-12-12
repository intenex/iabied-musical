import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { PC } from '../palette.ts';
import { V2 } from '../copy.ts';
import { flag10 } from '../look.ts';

/**
 * THE OPERATING MANUAL (v2's medium switch, builder C; docs/storyboard-14.md › The look: "the operating manual's
 * diagram plates: offset-printed two-colour (black and red) technical drawings on yellowed paper, stencil labels,
 * registration slightly off, staple and thumb wear"). A ring binder lies open on the operators' desk; its right
 * page carries one of two plates:
 *   'fire'  FIG. 3 · IT FEEDS ITSELF: 3a the sprinklers ON, a small fire · 3b the fire grown, reaching up and
 *           turning the valve OFF (a two-panel strip, read top to bottom), the loop HOTTER → WATER BOILS → LESS
 *           BRAKE → HOTTER STILL, and the manual's footnote ("fire" = more chain reaction, not flames)
 *   'rod'   FIG. 7 · THE BRAKE ROD: PULLED OUT (the red speed-up tip in the core) beside ALL THE WAY DOWN (the
 *           brake fills the core: BRAKES EVEN HARDER, ticked), and the red rubber stamp APPROVED ON PAPER
 * Print, not animation: the panels are static; the camera reads them in order. Only the stamp lands (on its word).
 *
 *   const m = await Manual.create(cin);  group.add(m.group);  m.group.position/quaternion: place it (desk frame:
 *   +z the page normal, +y the page's top)
 *   prepare(ctx, t) → m.draw(fig, { stamp })   (redraws the page canvas; cheap: the paper is cached)
 *   m.at(u, v) → world point on the page (u 0..1 left→right, v 0..1 top→bottom)
 *   PAGE_REGION.fire.a / .b / .loop, PAGE_REGION.rod.out / .down / .stamp: page boxes (u, v, w, h) for cameras
 */

const PW = 1240, PH = 1754;
/** the page's size (m) */
export const PAGE = { w: 0.21, h: 0.297 };
const INK = PC.manualInk, RED = PC.manualRed;
/** the red plate's misregistration (px at 1240 wide) */
const MISREG = { x: 3, y: -2 };
/** FIG. 3's panels: the sprinkler riser and its valve stand this far (px) in from the panel's right edge, so the
 * valve's dial plate (DIAL: gap from the wheel's centre, size) sits inside the panel's frame with a margin */
const RISER_IN = 210;
/** the space between FIG. n and the figure's title (px; it used to be the box padding alone: FIG. 3IT FEEDS ITSELF) */
const FIG_GAP = 34;
const DIAL = { gap: 62, w: 124, h: 150 };

/** regions on the page (fractions of the page) for camera framing */
export const PAGE_REGION = {
  fire: {
    a: { u: 0.075, v: 0.17, w: 0.85, h: 0.29 },
    b: { u: 0.075, v: 0.475, w: 0.85, h: 0.29 },
    loop: { u: 0.075, v: 0.78, w: 0.85, h: 0.17 },
    all: { u: 0.04, v: 0.02, w: 0.92, h: 0.96 },
  },
  rod: {
    out: { u: 0.07, v: 0.13, w: 0.42, h: 0.57 },
    down: { u: 0.51, v: 0.13, w: 0.42, h: 0.57 },
    both: { u: 0.06, v: 0.12, w: 0.88, h: 0.66 },
    stamp: { u: 0.17, v: 0.8, w: 0.66, h: 0.16 },
    /** the panels and the stamp together */
    page: { u: 0.05, v: 0.11, w: 0.9, h: 0.86 },
    all: { u: 0.04, v: 0.02, w: 0.92, h: 0.96 },
  },
};

const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** the manual's pages are drawn on the CPU (sweep 10 round 8, the last GPU pages; `&manual13=0` = before, the old GPU
 *  canvases exactly): a GPU-drawn 2D canvas can come back empty on a loaded GPU (the curse panel's plates did once at
 *  28.0 s, pc-room's `CPU_CANVAS`), which would print a page with no words */
const MANUAL_CPU = flag10('manual13');
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, (MANUAL_CPU ? cv.getContext('2d', { willReadFrequently: true }) : cv.getContext('2d'))!];
}

/** yellowed manual paper: fibres, foxing, darker aged edges, thumb wear, three punched holes */
function paperBase() {
  const [cv, c] = mkCanvas(PW, PH);
  c.fillStyle = PC.manual;
  c.fillRect(0, 0, PW, PH);
  // mottled tone
  for (let k = 0; k < 2600; k++) {
    const x = h2(k, 1) * PW, y = h2(k, 2) * PH, r = 8 + 40 * h2(k, 3);
    c.fillStyle = `rgba(${h2(k, 4) > 0.5 ? '170,140,90' : '255,250,235'},${0.025 * h2(k, 5)})`;
    c.beginPath();
    c.arc(x, y, r, 0, 6.283);
    c.fill();
  }
  // fibres
  c.lineWidth = 1;
  for (let k = 0; k < 3200; k++) {
    const x = h2(k, 11) * PW, y = h2(k, 12) * PH, a = h2(k, 13) * 6.283, l = 3 + 12 * h2(k, 14);
    c.strokeStyle = `rgba(${h2(k, 15) > 0.6 ? '120,100,70' : '255,255,245'},${0.08 + 0.1 * h2(k, 16)})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  // foxing spots
  for (let k = 0; k < 34; k++) {
    const x = h2(k, 21) * PW, y = h2(k, 22) * PH, r = 2 + 7 * h2(k, 23);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(150,100,50,0.28)');
    g.addColorStop(1, 'rgba(150,100,50,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // aged edges
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(150,115,60,0.32)');
    g.addColorStop(1, 'rgba(150,115,60,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, PW, PH);
  };
  edge(0, 0, 0, 60);
  edge(0, PH, 0, PH - 70);
  edge(PW, 0, PW - 60, 0);
  edge(0, 0, 50, 0);
  // thumb wear: bottom-right corner, where pages are turned
  const tw = c.createRadialGradient(PW - 60, PH - 70, 0, PW - 60, PH - 70, 230);
  tw.addColorStop(0, 'rgba(110,85,50,0.22)');
  tw.addColorStop(1, 'rgba(110,85,50,0)');
  c.fillStyle = tw;
  c.fillRect(PW - 300, PH - 320, 300, 320);
  // three punched holes on the binding edge (the desk shows through: dark)
  for (const fy of [0.16, 0.5, 0.84]) {
    c.fillStyle = 'rgba(40,46,44,1)';
    c.beginPath();
    c.arc(52, PH * fy, 17, 0, 6.283);
    c.fill();
    c.strokeStyle = 'rgba(120,95,55,0.5)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(52, PH * fy, 19, 0, 6.283);
    c.stroke();
  }
  return cv;
}

/** ink speckle: tiny voids where the plate didn't print (destination-out over a layer) */
function speckle() {
  const [cv, c] = mkCanvas(PW, PH);
  for (let k = 0; k < 9000; k++) {
    c.fillStyle = `rgba(0,0,0,${0.25 + 0.6 * h2(k, 31)})`;
    c.fillRect(h2(k, 32) * PW, h2(k, 33) * PH, 1 + 2 * h2(k, 34), 1 + 2 * h2(k, 35));
  }
  return cv;
}

/** a halftone tint (dots at 45°) clipped by the current path */
function halftone(c: CanvasRenderingContext2D, color: string, density: number, cell = 9) {
  c.save();
  c.clip();
  c.fillStyle = color;
  c.rotate(Math.PI / 4);
  const r = cell * 0.5 * Math.sqrt(density);
  for (let y = -PH * 1.5; y < PH * 1.5; y += cell)
    for (let x = -PW * 1.5; x < PW * 1.5; x += cell) {
      c.beginPath();
      c.arc(x, y, r, 0, 6.283);
      c.fill();
    }
  c.restore();
}

const label = (c: CanvasRenderingContext2D, text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<FitOptions> & { id: string }) => {
  const r = fitText(c, text, box, { family: 'Big Shoulders Display', weight: 800, maxSize: 60, minSize: 14, upper: true, align: 'center', maxLines: 1, tracking: 0.05, ...o });
  drawFitted(c, r);
  return r;
};

/** a figure's title line: FIG. n in red, then the title in black a word-space (FIG_GAP) after its ink, both fitted (left M) */
function figTitle(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D, fig: string, title: string, y: number, id: string) {
  const M = 90;
  r.fillStyle = RED;
  const f = label(r, fig, { x: M + 30, y, w: 240, h: 110 }, { id: `${id}/fig`, align: 'left', maxSize: 96, weight: 900 });
  const x = Math.max(...f.lines.map((l) => l.x + l.w)) + FIG_GAP;
  k.fillStyle = INK;
  label(k, title, { x, y, w: PW - M - 30 - x, h: 110 }, { id: `${id}/title`, align: 'left', maxSize: 96, weight: 900 });
}

// ---------------------------------------------------------------- FIG. 3 · IT FEEDS ITSELF
function drawFire(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D) {
  const F = V2.fire;
  const M = 90;
  // running head
  k.fillStyle = INK;
  label(k, F.head, { x: M + 30, y: 52, w: 700, h: 44 }, { id: 'pc/v2/manual/fire/head', align: 'left', maxSize: 34, weight: 700, tracking: 0.12 });
  label(k, F.page, { x: PW - M - 200, y: 52, w: 200, h: 44 }, { id: 'pc/v2/manual/fire/page', align: 'right', maxSize: 34, weight: 700 });
  k.fillRect(M + 30, 104, PW - 2 * M - 30, 3);
  // title
  figTitle(k, r, F.fig, F.title, 140, 'pc/v2/manual/fire');
  const R = PAGE_REGION.fire;
  panel(k, r, R.a, 'a', false);
  panel(k, r, R.b, 'b', true);
  loop(k, r, R.loop);
  // footnote
  k.fillStyle = INK;
  const fr = fitText(k, '* ' + F.note, { x: M + 30, y: PH - 92, w: PW - 2 * M - 60, h: 44 }, { id: 'pc/v2/manual/fire/note', family: 'Inter Tight', weight: 600, maxSize: 30, minSize: 12, align: 'left', maxLines: 1, upper: true, tracking: 0.04 });
  drawFitted(k, fr);
}

/** one panel of the strip: the ceiling pipe, two sprinkler heads, the valve on its riser, the fire */
function panel(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D, R: { u: number; v: number; w: number; h: number }, tag: string, off: boolean) {
  const F = V2.fire;
  const x0 = R.u * PW, y0 = R.v * PH, w = R.w * PW, h = R.h * PH;
  // frame
  k.strokeStyle = INK;
  k.lineWidth = 5;
  k.strokeRect(x0, y0, w, h);
  // panel letter
  k.fillStyle = INK;
  label(k, '3' + tag, { x: x0 + 14, y: y0 + 10, w: 90, h: 52 }, { id: `pc/v2/manual/fire/p${tag}`, align: 'left', maxSize: 46, weight: 900 });
  // ceiling and the sprinkler pipe
  k.lineWidth = 4;
  k.beginPath();
  k.moveTo(x0, y0 + 70);
  k.lineTo(x0 + w, y0 + 70);
  k.stroke();
  const py = y0 + 100;
  k.lineWidth = 14;
  k.lineCap = 'round';
  k.beginPath();
  k.moveTo(x0 + 80, py);
  k.lineTo(x0 + w - RISER_IN, py);
  k.lineTo(x0 + w - RISER_IN, y0 + h - 40);
  k.stroke();
  k.lineCap = 'butt';
  // hangers
  k.lineWidth = 3;
  for (const fx of [0.2, 0.45, 0.7]) {
    k.beginPath();
    k.moveTo(x0 + w * fx, y0 + 70);
    k.lineTo(x0 + w * fx, py - 7);
    k.stroke();
  }
  // sprinkler heads, spraying when ON (black dashes in a fan)
  for (const fx of [0.28, 0.58]) {
    const sx = x0 + w * fx;
    k.fillStyle = INK;
    k.beginPath();
    k.moveTo(sx - 16, py + 6);
    k.lineTo(sx + 16, py + 6);
    k.lineTo(sx + 9, py + 28);
    k.lineTo(sx - 9, py + 28);
    k.closePath();
    k.fill();
    if (!off) {
      k.lineWidth = 4;
      for (let j = -4; j <= 4; j++) {
        const a = Math.PI / 2 + j * 0.16;
        for (let d = 0; d < 5; d++) {
          const r0 = 46 + d * 46 + (j % 2) * 18, r1 = r0 + 22;
          k.beginPath();
          k.moveTo(sx + Math.cos(a) * r0, py + 28 + Math.sin(a) * r0);
          k.lineTo(sx + Math.cos(a) * r1, py + 28 + Math.sin(a) * r1);
          k.stroke();
        }
      }
    } else {
      // a last drip, and nothing
      k.beginPath();
      k.arc(sx, py + 44, 5, 0, 6.283);
      k.fill();
    }
  }
  // the valve on the riser: a wheel and a dial plate ON / OFF
  const vx = x0 + w - RISER_IN, vy = y0 + h * 0.5;
  k.fillStyle = PC.manual;
  k.lineWidth = 6;
  k.beginPath();
  k.arc(vx, vy, 44, 0, 6.283);
  k.fill();
  k.stroke();
  const turn = off ? Math.PI * 0.5 : 0;
  for (let s = 0; s < 4; s++) {
    const a = turn + (s * Math.PI) / 2 + Math.PI / 4;
    k.beginPath();
    k.moveTo(vx, vy);
    k.lineTo(vx + Math.cos(a) * 44, vy + Math.sin(a) * 44);
    k.stroke();
  }
  k.beginPath();
  k.arc(vx, vy, 9, 0, 6.283);
  k.fillStyle = INK;
  k.fill();
  // the dial plate to the right of the wheel
  const dx = vx + DIAL.gap, dw = DIAL.w, dh = DIAL.h, dy = vy - dh / 2;
  k.lineWidth = 4;
  k.strokeRect(dx, dy, dw, dh);
  k.fillStyle = INK;
  label(k, F.valve, { x: dx + 6, y: dy + 6, w: dw - 12, h: 34 }, { id: `pc/v2/manual/fire/valve${tag}`, maxSize: 30, weight: 800 });
  label(k, F.on, { x: dx + 6, y: dy + 46, w: dw - 12, h: 44 }, { id: `pc/v2/manual/fire/on${tag}`, maxSize: 42, weight: 900 });
  r.fillStyle = RED;
  label(r, F.off, { x: dx + 6, y: dy + 98, w: dw - 12, h: 44 }, { id: `pc/v2/manual/fire/off${tag}`, maxSize: 42, weight: 900 });
  // the pointer: a box round the live word
  (off ? r : k).lineWidth = 5;
  (off ? r : k).strokeStyle = off ? RED : INK;
  (off ? r : k).strokeRect(dx + 14, off ? dy + 96 : dy + 44, dw - 28, 48);
  // the fire: red flames on the floor, a little face; in 3b grown, an arm of flame up to the wheel
  const fx = x0 + w * 0.36, fy = y0 + h - 14;
  const S = off ? 1.75 : 0.85;
  flame(r, k, fx, fy, S, off);
  if (off) {
    // the flame's arm: a tongue of fire rising to the wheel, its tip curled round the spoke
    r.fillStyle = RED;
    r.beginPath();
    r.moveTo(fx + 70, fy - 150);
    r.bezierCurveTo(fx + 210, fy - 230, vx - 150, vy + 150, vx - 52, vy + 18);
    r.bezierCurveTo(vx - 30, vy - 6, vx - 6, vy - 30, vx + 8, vy - 40);
    r.bezierCurveTo(vx - 20, vy - 10, vx - 40, vy + 28, vx - 70, vy + 60);
    r.bezierCurveTo(vx - 160, vy + 190, fx + 200, fy - 170, fx + 60, fy - 110);
    r.closePath();
    r.fill();
    k.strokeStyle = INK;
    k.lineWidth = 4;
    k.beginPath();
    k.moveTo(fx + 70, fy - 150);
    k.bezierCurveTo(fx + 210, fy - 230, vx - 150, vy + 150, vx - 52, vy + 18);
    k.bezierCurveTo(vx - 30, vy - 6, vx - 6, vy - 30, vx + 8, vy - 40);
    k.stroke();
    // turning arrows by the wheel
    k.lineWidth = 4;
    k.beginPath();
    k.arc(vx, vy, 66, -2.4, -1.1);
    k.stroke();
    k.beginPath();
    k.moveTo(vx + Math.cos(-1.1) * 66, vy + Math.sin(-1.1) * 66);
    k.lineTo(vx + Math.cos(-1.1) * 66 - 4, vy + Math.sin(-1.1) * 66 - 18);
    k.moveTo(vx + Math.cos(-1.1) * 66, vy + Math.sin(-1.1) * 66);
    k.lineTo(vx + Math.cos(-1.1) * 66 - 18, vy + Math.sin(-1.1) * 66 + 4);
    k.stroke();
  }
}

/** a printed cartoon flame (red fill, black keyline, a halftone core, a deadpan face) */
function flame(r: CanvasRenderingContext2D, k: CanvasRenderingContext2D, x: number, y: number, s: number, smug: boolean) {
  const path = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(x - 70 * s, y);
    c.bezierCurveTo(x - 95 * s, y - 60 * s, x - 60 * s, y - 95 * s, x - 48 * s, y - 120 * s);
    c.bezierCurveTo(x - 38 * s, y - 90 * s, x - 20 * s, y - 92 * s, x - 18 * s, y - 108 * s);
    c.bezierCurveTo(x - 20 * s, y - 150 * s, x + 6 * s, y - 175 * s, x + 4 * s, y - 210 * s);
    c.bezierCurveTo(x + 34 * s, y - 170 * s, x + 40 * s, y - 130 * s, x + 30 * s, y - 104 * s);
    c.bezierCurveTo(x + 46 * s, y - 112 * s, x + 56 * s, y - 128 * s, x + 54 * s, y - 146 * s);
    c.bezierCurveTo(x + 90 * s, y - 100 * s, x + 96 * s, y - 50 * s, x + 70 * s, y);
    c.closePath();
  };
  r.fillStyle = RED;
  path(r);
  r.fill();
  // the lighter core: a halftone in red over paper (a second, smaller flame knocked out)
  r.save();
  r.globalCompositeOperation = 'destination-out';
  r.beginPath();
  r.ellipse(x, y - 52 * s, 34 * s, 50 * s, 0, 0, 6.283);
  r.fill();
  r.restore();
  r.beginPath();
  r.ellipse(x, y - 52 * s, 34 * s, 50 * s, 0, 0, 6.283);
  halftone(r, RED, 0.35);
  k.strokeStyle = INK;
  k.lineWidth = 5;
  path(k);
  k.stroke();
  // face
  k.fillStyle = INK;
  const ey = y - 60 * s;
  if (smug) {
    // half-closed, pleased eyes and a flat smile
    k.lineWidth = 5;
    for (const ex of [x - 18 * s, x + 18 * s]) {
      k.beginPath();
      k.arc(ex, ey, 7 * s, Math.PI * 1.05, Math.PI * 1.95);
      k.stroke();
      k.beginPath();
      k.moveTo(ex - 8 * s, ey);
      k.lineTo(ex + 8 * s, ey);
      k.stroke();
    }
    k.beginPath();
    k.arc(x, ey + 14 * s, 14 * s, 0.25, Math.PI - 0.25);
    k.stroke();
  } else {
    for (const ex of [x - 16 * s, x + 16 * s]) {
      k.beginPath();
      k.arc(ex, ey, 5 * s, 0, 6.283);
      k.fill();
    }
    k.lineWidth = 4;
    k.beginPath();
    k.moveTo(x - 10 * s, ey + 18 * s);
    k.lineTo(x + 10 * s, ey + 18 * s);
    k.stroke();
  }
}

/** the loop: four words in a ring with red arrows between them */
function loop(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D, R: { u: number; v: number; w: number; h: number }) {
  const words = V2.fire.loop;
  const x0 = R.u * PW, y0 = R.v * PH, w = R.w * PW, h = R.h * PH;
  const n = words.length;
  const bw = (w - 3 * 70) / n, bh = Math.min(110, h * 0.6);
  const by = y0 + (h - bh) / 2;
  for (let i = 0; i < n; i++) {
    const bx = x0 + i * (bw + 70);
    k.strokeStyle = INK;
    k.lineWidth = 4;
    k.strokeRect(bx, by, bw, bh);
    k.fillStyle = INK;
    label(k, words[i], { x: bx + 8, y: by + 8, w: bw - 16, h: bh - 16 }, { id: `pc/v2/manual/fire/loop${i}`, maxSize: 44, maxLines: 2, weight: 800 });
    if (i < n - 1) {
      const ax = bx + bw + 10, ay = by + bh / 2;
      r.fillStyle = RED;
      r.beginPath();
      r.moveTo(ax, ay - 8);
      r.lineTo(ax + 34, ay - 8);
      r.lineTo(ax + 34, ay - 20);
      r.lineTo(ax + 52, ay);
      r.lineTo(ax + 34, ay + 20);
      r.lineTo(ax + 34, ay + 8);
      r.lineTo(ax, ay + 8);
      r.closePath();
      r.fill();
    }
  }
  // the return arrow: from the last box back round under the row to the first
  r.strokeStyle = RED;
  r.lineWidth = 8;
  const yb = by + bh + 26;
  r.beginPath();
  r.moveTo(x0 + w - bw / 2, by + bh + 4);
  r.lineTo(x0 + w - bw / 2, yb);
  r.lineTo(x0 + bw / 2, yb);
  r.lineTo(x0 + bw / 2, by + bh + 22);
  r.stroke();
  r.fillStyle = RED;
  r.beginPath();
  r.moveTo(x0 + bw / 2 - 16, by + bh + 26);
  r.lineTo(x0 + bw / 2 + 16, by + bh + 26);
  r.lineTo(x0 + bw / 2, by + bh + 4);
  r.closePath();
  r.fill();
}

// ---------------------------------------------------------------- FIG. 7 · THE BRAKE ROD
function drawRod(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D) {
  const P = V2.paper;
  const M = 90;
  k.fillStyle = INK;
  label(k, P.head, { x: M + 30, y: 52, w: 700, h: 44 }, { id: 'pc/v2/manual/rod/head', align: 'left', maxSize: 34, weight: 700, tracking: 0.12 });
  label(k, P.page, { x: PW - M - 200, y: 52, w: 200, h: 44 }, { id: 'pc/v2/manual/rod/page', align: 'right', maxSize: 34, weight: 700 });
  k.fillRect(M + 30, 104, PW - 2 * M - 30, 3);
  figTitle(k, r, P.fig, P.title, 130, 'pc/v2/manual/rod');
  const R = PAGE_REGION.rod;
  rodPanel(k, r, R.out, false);
  rodPanel(k, r, R.down, true);
}

/** a section through one channel of the core: graphite hatched, the rod (BRAKE solid black, SPEED-UP TIP red) */
function rodPanel(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D, R: { u: number; v: number; w: number; h: number }, down: boolean) {
  const P = V2.paper;
  const x0 = R.u * PW, y0 = R.v * PH, w = R.w * PW, h = R.h * PH;
  k.fillStyle = INK;
  label(k, down ? P.down : P.out, { x: x0, y: y0, w, h: 64 }, { id: `pc/v2/manual/rod/${down ? 'down' : 'out'}`, maxSize: 56, weight: 900 });
  // the core section: a tall block of graphite (hatched) with the channel up its middle
  const cx = x0 + w * 0.36, cw = w * 0.5, cTop = y0 + h * 0.3, cBot = y0 + h * 0.86;
  const chW = cw * 0.28;
  k.save();
  k.beginPath();
  k.rect(cx - cw / 2, cTop, cw, cBot - cTop);
  k.rect(cx + chW / 2, cTop, -chW, cBot - cTop);
  k.clip('evenodd');
  k.strokeStyle = INK;
  k.lineWidth = 2.5;
  for (let d = -h; d < w + h; d += 16) {
    k.beginPath();
    k.moveTo(cx - cw / 2 + d, cTop);
    k.lineTo(cx - cw / 2 + d - (cBot - cTop), cBot);
    k.stroke();
  }
  k.restore();
  k.lineWidth = 5;
  k.strokeRect(cx - cw / 2, cTop, cw, cBot - cTop);
  k.beginPath();
  k.moveTo(cx - chW / 2, cTop);
  k.lineTo(cx - chW / 2, cBot);
  k.moveTo(cx + chW / 2, cTop);
  k.lineTo(cx + chW / 2, cBot);
  k.stroke();
  // CORE label up the side
  // the rod: BRAKE (black) above, the SPEED-UP TIP (red) below it
  const coreH = cBot - cTop;
  const tipH = coreH * 0.3;
  const rw = chW * 0.62;
  const absBottom = down ? cBot : cTop;
  const tipTop = absBottom + 6, tipBot = tipTop + tipH;
  k.fillStyle = INK;
  k.fillRect(cx - rw / 2, Math.max(y0 + 70, absBottom - coreH * 1.0), rw, absBottom - Math.max(y0 + 70, absBottom - coreH * 1.0));
  r.fillStyle = RED;
  r.fillRect(cx - rw / 2, tipTop, rw, tipH);
  k.lineWidth = 4;
  k.strokeRect(cx - rw / 2, tipTop, rw, tipH);
  // leaders and labels on the right
  const lx = cx + cw / 2 + 18, lw = x0 + w - lx;
  const leader = (y: number, text: string, red: boolean, id: string) => {
    const c = red ? r : k;
    c.strokeStyle = red ? RED : INK;
    c.fillStyle = red ? RED : INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(cx + rw / 2 + 4, y);
    c.lineTo(lx + 6, y);
    c.stroke();
    c.beginPath();
    c.arc(cx + rw / 2 + 4, y, 6, 0, 6.283);
    c.fill();
    label(c, text, { x: lx + 10, y: y - 40, w: lw - 10, h: 80 }, { id, align: 'left', maxSize: 40, maxLines: 2, weight: 800 });
  };
  if (!down) {
    leader(tipTop + tipH / 2, P.tipLabel, true, 'pc/v2/manual/rod/tip');
    leader(cTop - coreH * 0.25, P.brakeLabel, false, 'pc/v2/manual/rod/brake');
    // little printed sparks round the tip (red asterisks)
    r.fillStyle = RED;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, rr = chW * 0.9 + 22 * h2(i, 91);
      const sx = cx + Math.cos(a) * rr * 0.9, sy = tipTop + tipH / 2 + Math.sin(a) * rr * 1.5;
      star(r, sx, sy, 9);
    }
  } else {
    leader(cTop + coreH * 0.45, P.brakeLabel, false, 'pc/v2/manual/rod/brake2');
    leader(tipTop + tipH / 2, P.tipLabel, true, 'pc/v2/manual/rod/tip2');
    // the claim, ticked in red
    r.fillStyle = RED;
    label(r, '✓ ' + P.harder, { x: x0, y: cBot + tipH + 24, w, h: 70 }, { id: 'pc/v2/manual/rod/harder', maxSize: 50, weight: 900 });
  }
}

function star(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rr = i % 2 ? s * 0.35 : s;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

/** the rubber stamp APPROVED ON PAPER: a red double-ruled box, uneven ink, at an angle */
function drawStamp(c: CanvasRenderingContext2D, p: number) {
  if (p <= 0) return;
  const R = PAGE_REGION.rod.stamp;
  const cx = (R.u + R.w / 2) * PW, cy = (R.v + R.h / 2) * PH;
  const w = R.w * PW * 0.92, h = R.h * PH * 0.66;
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.09);
  c.globalAlpha = Math.min(1, p * 1.6);
  c.strokeStyle = RED;
  c.lineWidth = 9;
  c.strokeRect(-w / 2, -h / 2, w, h);
  c.lineWidth = 3;
  c.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28);
  c.fillStyle = RED;
  const t = fitText(c, '✓ ' + V2.paper.stamp, { x: -w / 2 + 30, y: -h / 2 + 22, w: w - 60, h: h - 44 }, {
    id: 'pc/v2/manual/rod/stamp', family: 'Big Shoulders Display', weight: 900, maxSize: 120, minSize: 20, upper: true, align: 'center', maxLines: 1, tracking: 0.06,
  });
  drawFitted(c, t);
  // uneven inking: knock out a speckle and a lighter band
  c.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 900; k++) {
    c.fillStyle = `rgba(0,0,0,${0.3 + 0.6 * h2(k, 61)})`;
    c.fillRect(-w / 2 + h2(k, 62) * w, -h / 2 + h2(k, 63) * h, 2 + 5 * h2(k, 64), 1 + 3 * h2(k, 65));
  }
  const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.0)');
  g.addColorStop(0.92, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  c.fillStyle = g;
  c.fillRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20);
  c.restore();
}

// ---------------------------------------------------------------- the binder on the desk
export class Manual {
  readonly group = new THREE.Group();
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private paper: HTMLCanvasElement;
  private spk: HTMLCanvasElement;
  private kc: [HTMLCanvasElement, CanvasRenderingContext2D];
  private rc: [HTMLCanvasElement, CanvasRenderingContext2D];
  private cache = new Map<string, HTMLCanvasElement>();
  private drawn = '';
  private page: THREE.Mesh;

  static async create(cin: Cinema) {
    await loadFonts();
    await Promise.all(['900 60px "Big Shoulders Display"', '800 60px "Big Shoulders Display"', '700 60px "Big Shoulders Display"', '600 30px "Inter Tight"'].map((f) => document.fonts.load(f)));
    return new Manual(cin);
  }

  private constructor(cin: Cinema) {
    [this.cv, this.c] = mkCanvas(PW, PH);
    this.paper = paperBase();
    this.spk = speckle();
    this.kc = mkCanvas(PW, PH);
    this.rc = mkCanvas(PW, PH);
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 16;
    // the page: a little cockle, lifting toward the rings
    const g = new THREE.PlaneGeometry(PAGE.w, PAGE.h, 24, 32);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const u = x / PAGE.w + 0.5, v = y / PAGE.h + 0.5;
      const z = 0.0035 * Math.pow(1 - u, 3) + 0.0007 * Math.sin(u * 9 + v * 4) * Math.sin(v * 7) + 0.0012 * Math.pow(Math.max(0, u - 0.8) * 5 * Math.max(0, 0.2 - v) * 5, 1.5);
      pos.setZ(i, z);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.86, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.08 });
    this.page = new THREE.Mesh(g, mat);
    this.page.position.z = 0.012;
    this.group.add(this.page);
    // the pages under it (a stack edge) and the binder's boards (grey-green cloth) and the rings
    const stack = new THREE.Mesh(new THREE.BoxGeometry(PAGE.w, PAGE.h, 0.01), new THREE.MeshStandardMaterial({ color: '#d9cba6', roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.05 }));
    stack.position.z = 0.0065;
    this.group.add(stack);
    const cloth = new THREE.MeshStandardMaterial({ color: '#33403b', roughness: 0.92, envMap: cin.envMap, envMapIntensity: 0.06 });
    const board = new THREE.Mesh(new RoundedBoxGeometry(PAGE.w + 0.02, PAGE.h + 0.02, 0.004, 2, 0.0015), cloth);
    board.position.set(0.004, 0, 0);
    this.group.add(board);
    const board2 = board.clone();
    board2.position.x = -PAGE.w - 0.03;
    this.group.add(board2);
    const chrome = new THREE.MeshStandardMaterial({ color: PC.chrome, metalness: 1, roughness: 0.2, envMap: cin.envMap, envMapIntensity: 0.6 });
    for (const fy of [0.16, 0.5, 0.84]) {
      // a half ring rising out of the page through its punched hole, across the binding
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0018, 10, 28, Math.PI), chrome);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-PAGE.w / 2 + (52 / PW) * PAGE.w - 0.011, PAGE.h / 2 - PAGE.h * fy, 0.012);
      this.group.add(ring);
    }
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, PAGE.h * 0.92, 0.003), chrome);
    spine.position.set(-PAGE.w / 2 - 0.012, 0, 0.002);
    this.group.add(spine);
  }

  /** a point on the page (u left→right, v top→bottom) in world space */
  at(u: number, v: number) {
    this.group.updateMatrixWorld(true);
    return this.page.localToWorld(new THREE.Vector3((u - 0.5) * PAGE.w, (0.5 - v) * PAGE.h, 0.003));
  }
  /** the page's outward normal in world space */
  normal() {
    return new THREE.Vector3(0, 0, 1).transformDirection(this.page.matrixWorld);
  }

  /** compose the page for `fig` (the printed plate is cached; only the stamp changes) */
  draw(fig: 'fire' | 'rod', o: { stamp?: number } = {}) {
    const stamp = Math.round((o.stamp ?? 0) * 20) / 20;
    const key = `${fig}:${stamp}`;
    if (key === this.drawn) return;
    this.drawn = key;
    let base = this.cache.get(fig);
    if (!base) {
      base = this.print(fig);
      this.cache.set(fig, base);
    }
    const c = this.c;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.drawImage(base, 0, 0);
    if (fig === 'rod' && stamp > 0) {
      c.save();
      c.globalCompositeOperation = 'multiply';
      drawStamp(c, stamp);
      c.restore();
    }
    this.tex.needsUpdate = true;
  }

  /** print a plate: black and red layers onto the paper, multiplied, the red a hair out of register */
  private print(fig: 'fire' | 'rod') {
    const [kv, k] = this.kc;
    const [rv, r] = this.rc;
    for (const c of [k, r]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, PW, PH);
    }
    if (fig === 'fire') drawFire(k, r);
    else drawRod(k, r);
    for (const c of [k, r]) {
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = 0.5;
      c.drawImage(this.spk, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    const [ov, o] = mkCanvas(PW, PH);
    o.drawImage(this.paper, 0, 0);
    o.globalCompositeOperation = 'multiply';
    o.globalAlpha = 0.92;
    o.drawImage(rv, MISREG.x, MISREG.y);
    o.globalAlpha = 0.95;
    o.drawImage(kv, 0, 0);
    o.globalCompositeOperation = 'source-over';
    o.globalAlpha = 1;
    return ov;
  }
}
