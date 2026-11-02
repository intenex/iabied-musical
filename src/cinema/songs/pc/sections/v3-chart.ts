import * as THREE from 'three';
import { springStep } from '../../../kit/motion.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { ROOM as RM } from '../../../heroes/pc-room.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { V3 } from '../copy.ts';
import { PC } from '../palette.ts';
import { mkCanvas, mkTexture, h2, vnoise2, handCanvas, revealHand } from './e-art.ts';
import type { V3Times } from './v3-time.ts';

/**
 * THE CHART (builder E, v3 S4 MARGINS): the strip-chart recorder's paper in A's room (heroes/pc-room.ts
 * `room.chart`; E draws the paper, A owns the recorder). A two-pen recorder: the BLUE pen writes how smart, the
 * RED pen what they can do. The paper moves DOWN at CHART.speed, so the newest ink is at the pen row and the
 * past runs down the window (time reads upward, the value reads left → right).
 *
 *   "For millions of years, apes got by."   both lines flat down the whole window, pencilled 3 / 2 / 1 MILLION YEARS
 *                                           AGO beside them, APES GET BY on "apes"
 *   "Then a little smarter,"                the blue pen steps right a hair (A LITTLE SMARTER, a bracket)
 *   "…farms, then writing, then science,    the red pen jumps right on each word (FARMS · WRITING · SCIENCE · SKIES,
 *    then the skies."                       a rocket doodled at SKIES)
 *   "From handy helper to a mind that       grease pencil on the recorder's glass (chartMarks): two marks a hair
 *    takes off on its own / might be that   apart over the scale, HANDY HELPER and TAKES OFF ON ITS OWN, the bracket
 *    small a step. Nobody knows where it    THAT SMALL A STEP (the same width as the apes' step below); on "Nobody"
 *    lies."                                 the bracket is ghosted at other places with ?s: WHERE? NOBODY KNOWS
 *
 *   const chart = new Chart();                       setup: pre-renders the notes (fonts must be ready)
 *   room.chart.setCanvas(chart.canvas)               (the paper canvas is CHART.W × CHART.H, A's window 0.42 × 0.56 m)
 *   prepare: chart.draw(t, T); room.chart.refresh()  the paper at t
 *   update: state.chart = { pens: chart.pens(t, T), scroll: chart.feed(t), light }
 *   const marks = new ChartMarks(); marks.mesh in front of A's glass; marks.draw(t, T) in prepare
 */

/** tweakables (paper metres, seconds, pen fractions 0..1 of the value range) */
export const CHART = {
  /** canvas px for A's 0.42 × 0.56 m window (high enough for the macro) */
  W: 1536,
  H: 2048,
  /** paper speed, m/s (≈ 9 s of history in the window below the pen row) */
  speed: 0.045,
  /** the share of the paper width left as a margin each side (sprocket holes and the printed numbers live there) */
  margin: 0.075,
  /** the blue pen (how smart): apes, then a little smarter (the hair step) */
  blue: { x0: 0.36, step: 0.045 },
  /** the red pen (what they can do): flat near nothing, then its four jumps */
  red: { x0: 0.06, climb: [0.24, 0.44, 0.66, 0.95] },
  /** pen servo: natural frequency (Hz) and damping (a recorder pen slews fast with a little overshoot) */
  servo: { f: 3.2, z: 0.62 },
  /** the fast feed after the climb: starts this long after "skies" ends (T.l10End), adds `extra` m of paper over `dur` s
   *  (enough to roll FARMS … SKIES out of the frame before the read-along of "From handy helper" sits there) */
  fastFeed: { t0: (T: V3Times | null) => (T ? T.l10End : 211.73) + 0.15, dur: 0.7, extra: 0.26 },
  /** …in 9:16, where the pull-back stops closer (v3.ts CHART_FAR_P) and the read-along sits lower in a taller frame,
   *  the climb's labels would come to rest under "From handy helper…" (EDIT.md's old "Open for r2"): the feed runs a
   *  little longer and further, so SKIES rolls out of the bottom of the frame by about "helper" */
  fastFeedP: { dur: 0.8, extra: 0.4 },
  /** where the pencilled years sit on the paper: the paper time (s) each was written at */
  yearsAt: [198.6, 201.6, 204.6],
  /** where APES GET BY is written along the red line (paper time) and when (after "apes") */
  apesAt: 206.4,
  /** the AI marks on the glass (value fractions): the lower mark; the upper is `+ blue.step` (the same hair) */
  aiMark: 0.62,
  /** where WHERE? NOBODY KNOWS is written (value fraction of its centre: between the blue and red lines) */
  whereX: 0.66,
  /** where the ghost brackets go on "Nobody knows where it lies" (value fractions of the lower tick); each hangs a
   *  pencilled ? under it, as the real bracket hangs THAT SMALL A STEP (sweep 7: the ?s stood over the brackets and
   *  printed through TAKES OFF ON ITS OWN and HANDY HELPER. Each sits where nothing is written above or under it: one
   *  under AI:, one under HANDY HELPER, one under the end of TAKES OFF ON ITS OWN, clear of THAT SMALL A STEP) */
  ghosts: [0.26, 0.44, 0.84],
  /** the ink colours (felt-tip recorder pens) */
  inkBlue: '#2445B8',
  inkRed: '#C2332B',
};

/** the pens' legend's two rows on the recorder's header plate (canvas px from the top; the header runs to the pen
 *  row − 40). Sweep 7: 26 / 80 at the very top; 16:9's pull-back now sits higher on the window (v3.ts CHART_FAR_DY,
 *  so the read-along clears NOBODY KNOWS) and they came down into it */
const LEGEND_Y = [250, 304];
const PX_PER_M = CHART.H / RM.chart.h;
const PEN_ROW = RM.chart.penRows[0] * CHART.H;
/** pen 1 (red) writes a few mm higher than pen 0 (A offsets the pens so they can pass) */
const PEN_ROW1 = RM.chart.penRows[1] * CHART.H;
/** value fraction (0..1 inside the margins) → paper fraction across the window (what A's pens take) */
export const vx = (v: number) => CHART.margin + v * (1 - 2 * CHART.margin);

/** the four climb words' times (T keys) in order */
const CLIMB_KEYS = ['farms', 'writing', 'science', 'skies'] as const;

export function bluePen(t: number, T: V3Times) {
  return CHART.blue.x0 + CHART.blue.step * springStep(t, T.smarter9 + 0.05, CHART.servo.f, CHART.servo.z);
}
export function redPen(t: number, T: V3Times) {
  let x = CHART.red.x0;
  let prev = CHART.red.x0;
  CLIMB_KEYS.forEach((k, i) => {
    const target = CHART.red.climb[i];
    x += (target - prev) * springStep(t, T[k] + 0.03, CHART.servo.f, CHART.servo.z);
    prev = target;
  });
  // a hair of tremble while it runs (real pens chatter)
  return x + 0.0015 * Math.sin(t * 23.0) * Math.sin(t * 3.1);
}

// ---------------------------------------------------------------- paper fibre (a tile, drawn with the feed)
let fibre: HTMLCanvasElement | null = null;
function fibreTile() {
  if (fibre) return fibre;
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const n = 0.55 * vnoise2(x / 3.1, y / 3.1) + 0.3 * vnoise2(x / 11, y / 1.7) + 0.15 * h2(x, y);
      const i = (y * N + x) * 4;
      const v = n > 0.5 ? 255 : 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = Math.round(Math.abs(n - 0.5) * 2 * 22);
    }
  c.putImageData(img, 0, 0);
  // a few long fibres
  for (let k = 0; k < 140; k++) {
    const x = h2(k, 1) * N, y = h2(k, 2) * N, a = h2(k, 3) * Math.PI, l = 6 + 26 * h2(k, 4);
    c.strokeStyle = `rgba(${h2(k, 5) > 0.5 ? '255,255,255' : '90,80,60'},0.12)`;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  fibre = cv;
  return cv;
}

interface Note {
  img: ReturnType<typeof handCanvas>;
  /** which pen's row it rides with (0 blue, 1 red) */
  pen: number;
  /** canvas x of its left edge */
  x: number;
  /** the paper time it was written at (it rides the paper) */
  at: number;
  /** reveal starts, and how long the writing takes */
  t0: number;
  dur: number;
}

export class Chart {
  readonly canvas: HTMLCanvasElement;
  readonly c: CanvasRenderingContext2D;
  private notes: Note[] = [];
  private noteT: V3Times | null = null;
  /** the aspect this frame is drawn for (set it before draw/feed): 9:16 takes CHART.fastFeedP */
  portrait = false;

  constructor() {
    [this.canvas, this.c] = mkCanvas(CHART.W, CHART.H);
  }

  /** metres of paper fed at t: steady, plus the fast feed after the climb (the operator turns the chart speed up so
   *  the skies roll down out of the way of the AI marks) */
  feed(t: number) {
    const F = CHART.fastFeed;
    const { dur, extra } = this.portrait ? CHART.fastFeedP : F;
    const u = Math.min(1, Math.max(0, (t - F.t0(this.noteT)) / dur));
    return t * CHART.speed + extra * u * u * (3 - 2 * u);
  }
  /** the paper fractions A's pens take: [blue, red] */
  pens(t: number, T: V3Times): [number, number] {
    return [vx(bluePen(t, T)), vx(redPen(t, T))];
  }
  /** canvas y of the ink written at paper time tau by pen `pen` (0 blue, 1 red), seen at t */
  private yOf(tau: number, t: number, pen = 0) {
    return (pen ? PEN_ROW1 : PEN_ROW) + (this.feed(t) - this.feed(tau)) * PX_PER_M;
  }

  /** the pencil notes (built once, when T is known) */
  private buildNotes(T: V3Times) {
    if (this.noteT === T) return;
    this.noteT = T;
    const W = CHART.W;
    const C = V3.chart;
    const N: Note[] = [];
    const nh = 64;
    // the years, pencilled to the right of the blue line, already there (the operator wrote them as the paper passed)
    C.years.forEach((s, i) => {
      N.push({ img: handCanvas(s, { id: `pc/v3/chart-year-${i}`, w: W * 0.4, h: nh, kind: 'pencil', ink: '#3a3832', seed: 11 + i * 7, maxSize: 46 }), pen: 0, x: vx(CHART.blue.x0 + 0.05) * W, at: CHART.yearsAt[i], t0: CHART.yearsAt[i] + 0.25, dur: 0.6 });
    });
    // APES GET BY along the red line (to its right, under the blue line's notes), written on "apes"
    N.push({ img: handCanvas(C.apes, { id: 'pc/v3/chart-apes', w: W * 0.3, h: nh * 1.2, kind: 'pen', ink: CHART.inkRed, seed: 5, maxSize: 54 }), pen: 1, x: vx(CHART.red.x0 + 0.03) * W, at: CHART.apesAt, t0: T.apes - 0.05, dur: 0.55 });
    // A LITTLE SMARTER beside the blue step (to the right), on "little"
    N.push({ img: handCanvas(C.little, { id: 'pc/v3/chart-little', w: W * 0.36, h: nh * 1.15, kind: 'pen', ink: CHART.inkBlue, seed: 9, maxSize: 52 }), pen: 0, x: vx(CHART.blue.x0 + CHART.blue.step + 0.03) * W, at: T.smarter9 + 0.35, t0: T.little, dur: 0.55 });
    // the four climb words: each beside its jump, on its word
    CLIMB_KEYS.forEach((k, i) => {
      const xr = CHART.red.climb[i];
      const left = i === 3; // SKIES is pegged right: write it on the left of the line
      const w = W * 0.22;
      const x = left ? vx(xr) * W - w - 18 : vx(xr) * W + 14;
      N.push({ img: handCanvas(C.climb[i], { id: `pc/v3/chart-climb-${i}`, w, h: nh * 1.1, kind: 'pen', ink: CHART.inkRed, seed: 21 + i * 5, maxSize: 54, align: left ? 'right' : 'left' }), pen: 1, x, at: T[k] + 0.32, t0: T[k] + 0.08, dur: 0.4 });
    });
    this.notes = N;
  }

  draw(t: number, T: V3Times) {
    this.buildNotes(T);
    const c = this.c;
    const W = CHART.W, H = CHART.H;
    const feedPx = this.feed(t) * PX_PER_M;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    // paper
    c.fillStyle = '#EEE9D8';
    c.fillRect(0, 0, W, H);
    // fibre, riding the paper
    const tile = fibreTile();
    const off = ((feedPx % tile.height) + tile.height) % tile.height;
    for (let y = -tile.height + off; y < H; y += tile.height) for (let x = 0; x < W; x += tile.width) c.drawImage(tile, x, y);
    // the printed grid (red-orange ink): vertical lines fixed (the value), horizontal lines ride the paper (time)
    const x0 = vx(0) * W, x1 = vx(1) * W;
    c.strokeStyle = 'rgba(196,74,58,1)';
    for (let k = 0; k <= 50; k++) {
      const x = x0 + ((x1 - x0) * k) / 50;
      c.globalAlpha = k % 5 === 0 ? 0.55 : 0.22;
      c.lineWidth = k % 5 === 0 ? 2.2 : 1.1;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, H);
      c.stroke();
    }
    const cm = PX_PER_M / 100;
    const hoff = ((feedPx % cm) + cm) % cm;
    const kOff = Math.floor(feedPx / cm);
    for (let j = -1; j * cm < H + cm; j++) {
      const y = j * cm + hoff;
      const kk = j - kOff;
      const major = ((kk % 5) + 5) % 5 === 0;
      c.globalAlpha = major ? 0.5 : 0.18;
      c.lineWidth = major ? 2 : 1;
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1, y);
      c.stroke();
    }
    c.globalAlpha = 1;
    // the margins: sprocket holes and the paper's printed minute numbers (riding the paper)
    const hole = 2.5 * cm;
    const hoff2 = ((feedPx % hole) + hole) % hole;
    for (let y = -hole + hoff2; y < H + hole; y += hole) {
      for (const hx of [W * 0.028, W * 0.972]) {
        c.fillStyle = '#1a1714';
        c.beginPath();
        c.roundRect(hx - 9, y - 6, 18, 12, 3);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(hx - 10, y - 7, 20, 1.5);
      }
    }
    c.fillStyle = 'rgba(176,60,48,0.75)';
    c.font = '500 26px "Martian Mono"';
    c.textAlign = 'center';
    const five = 5 * cm;
    const hoff5 = ((feedPx % five) + five) % five;
    const k5 = Math.floor(feedPx / five);
    for (let j = -1; j * five < H + five; j++) {
      const y = j * five + hoff5;
      const n = ((((j - k5) % 60) + 60) % 60) * 5;
      // only whole numbers inside the window (the paper's print never runs off the canvas)
      if (y - 34 > 0 && y + 4 < H) c.fillText(String(n).padStart(3, '0'), W * 0.052, y - 6);
    }
    c.textAlign = 'left';

    // ---- the ink: both traces from the pen row down to the bottom of the window
    let tMin = t;
    while (tMin > t - 30 && this.yOf(tMin, t) < H + 20) tMin -= 0.25;
    const dt = 1 / 200;
    const trace = (fn: (tt: number) => number, ink: string, pen: number) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // the bleed (felt-tip ink wicks into the paper)
      for (const [lw, a] of [
        [11, 0.07],
        [6.5, 0.22],
        [3.6, 0.95],
      ] as const) {
        c.strokeStyle = ink;
        c.globalAlpha = a;
        c.lineWidth = lw;
        c.beginPath();
        let first = true;
        for (let tt = t; tt >= tMin; tt -= dt) {
          const x = vx(fn(tt)) * W;
          const y = this.yOf(tt, t, pen);
          if (first) {
            c.moveTo(x, y);
            first = false;
          } else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.globalAlpha = 1;
    };
    trace((tt) => bluePen(tt, T), CHART.inkBlue, 0);
    trace((tt) => redPen(tt, T), CHART.inkRed, 1);

    // ---- the notes (they ride the paper)
    for (const n of this.notes) {
      const y = this.yOf(n.at, t, n.pen) - n.img.canvas.height / 2;
      if (y > H || y + n.img.canvas.height < 0) continue;
      revealHand(c, n.img, n.x, y, seg(t, n.t0, n.t0 + n.dur));
    }
    // the bracket at the blue step (pen, on "little")
    {
      const u = seg(t, T.little, T.little + 0.3);
      if (u > 0) {
        const y = this.yOf(T.smarter9 + 0.35, t) + 34;
        const xa = vx(CHART.blue.x0) * W, xb = vx(CHART.blue.x0 + CHART.blue.step) * W;
        c.strokeStyle = CHART.inkBlue;
        c.globalAlpha = 0.9;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(xa, y - 14);
        c.lineTo(xa, y);
        c.lineTo(xa + (xb - xa) * u, y);
        if (u >= 1) c.lineTo(xb, y - 14);
        c.stroke();
        c.globalAlpha = 1;
      }
    }
    // the rocket doodle at SKIES (pen, a beat after the word)
    {
      const u = seg(t, T.skies + 0.2, T.skies + 0.75);
      if (u > 0) {
        const cx = vx(CHART.red.climb[3]) * W - 70, cy = this.yOf(T.skies + 0.32, t, 1) - 96;
        drawRocket(c, cx, cy, 44, u, CHART.inkRed);
      }
    }

    // ---- the printed legend band (fixed: the recorder's printed scale plate above the pen row)
    const band = PEN_ROW - 40;
    c.fillStyle = 'rgba(238,233,216,0.94)';
    c.fillRect(0, 0, W, band);
    c.strokeStyle = 'rgba(30,26,22,0.85)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x0, band - 4);
    c.lineTo(x1, band - 4);
    c.stroke();
    for (let k = 0; k <= 10; k++) {
      const x = x0 + ((x1 - x0) * k) / 10;
      c.lineWidth = k % 5 === 0 ? 3 : 2;
      c.beginPath();
      c.moveTo(x, band - 4);
      c.lineTo(x, band - (k % 5 === 0 ? 34 : 22));
      c.stroke();
    }
    c.fillStyle = '#1e1a16';
    const lo = fitText(c, V3.chart.scaleLow, { x: x0 - 10, y: band - 92, w: 200, h: 54 }, { id: 'pc/v3/chart-less', family: 'Big Shoulders Display', weight: 800, maxSize: 46, upper: true, align: 'left', tracking: 0.08, maxLines: 1, padding: 4 });
    drawFitted(c, lo);
    const hi = fitText(c, V3.chart.scaleHigh, { x: x1 - 190, y: band - 92, w: 200, h: 54 }, { id: 'pc/v3/chart-more', family: 'Big Shoulders Display', weight: 800, maxSize: 46, upper: true, align: 'right', tracking: 0.08, maxLines: 1, padding: 4 });
    drawFitted(c, hi);
    // the two pens' legend, each with its ink swatch (LEGEND_Y: canvas px of its two rows)
    const legend = (txt: string, ink: string, y: number, id: string) => {
      c.fillStyle = ink;
      c.fillRect(x0, y + 14, 70, 12);
      c.fillStyle = '#1e1a16';
      const r = fitText(c, txt, { x: x0 + 90, y, w: x1 - x0 - 90, h: 44 }, { id, family: 'Big Shoulders Display', weight: 800, maxSize: 40, upper: true, align: 'left', tracking: 0.06, maxLines: 1, padding: 2 });
      drawFitted(c, r);
    };
    legend(V3.chart.legend.blue, CHART.inkBlue, LEGEND_Y[0], 'pc/v3/chart-legend-blue');
    legend(V3.chart.legend.red, CHART.inkRed, LEGEND_Y[1], 'pc/v3/chart-legend-red');
    // a soft shade at the band's edge (the plate sits a hair above the paper)
    const g = c.createLinearGradient(0, band, 0, band + 24);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, band, W, 24);
  }
}

/** a little pen doodle of a rocket going up (stroke reveal u 0..1) */
function drawRocket(c: CanvasRenderingContext2D, x: number, y: number, s: number, u: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.25);
  c.strokeStyle = ink;
  c.lineWidth = 3.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const path: [number, number][] = [
    [0, -1.6], [0.42, -0.9], [0.42, 0.7], [0.8, 1.15], [0.42, 1.0], [0.3, 1.25], [-0.3, 1.25], [-0.42, 1.0], [-0.8, 1.15], [-0.42, 0.7], [-0.42, -0.9], [0, -1.6],
  ];
  const n = Math.max(2, Math.ceil(path.length * clamp01(u * 1.3)));
  c.beginPath();
  path.slice(0, n).forEach(([px, py], i) => (i ? c.lineTo(px * s, py * s) : c.moveTo(px * s, py * s)));
  c.stroke();
  if (u > 0.75) {
    // the window and the exhaust
    c.beginPath();
    c.arc(0, -0.35 * s, 0.17 * s, 0, Math.PI * 2);
    c.stroke();
    const e = seg(u, 0.75, 1);
    for (const dx of [-0.18, 0, 0.18]) {
      c.beginPath();
      c.moveTo(dx * s, 1.4 * s);
      c.lineTo(dx * 1.6 * s, (1.4 + 0.7 * e) * s);
      c.stroke();
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- the grease-pencil marks on the recorder's glass
/** where the marks sit (window fractions down from the top; A's pen rail is at ROOM.chart.penRow = 0.32) */
export const MARKS_LAYOUT = { labelTop: 0.345, tickTop: 0.352, tickBottom: 0.44, bracket: 0.452, where: 0.52 };
/** how far the first marks (AI: HANDY HELPER / TAKES OFF ON ITS OWN, THAT SMALL A STEP) dim when the ghost brackets
 *  come in on "Nobody" (share of their ink taken away). Sweep 7: at 0.55 they faded to faint grey ghosts nobody could
 *  read under WHERE?; now they stay at full strength but for a hair */
export const MARKS_DIM = 0.15;
export const MARKS = {
  /** canvas px (covers A's glass: 0.44 × 0.58 m) */
  W: 1408,
  H: 1856,
};

/**
 * Grease pencil on the recorder's glass, over the printed scale: the AI marks. A transparent plane the caller puts
 * a hair in front of A's glass (it covers the window plus A's 1 cm border; local +z toward the viewer).
 */
export class ChartMarks {
  readonly canvas: HTMLCanvasElement;
  readonly c: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;
  private notes: { helper: ReturnType<typeof handCanvas>; takes: ReturnType<typeof handCanvas>; step: ReturnType<typeof handCanvas>; where: ReturnType<typeof handCanvas>; nobody: ReturnType<typeof handCanvas>; ai: ReturnType<typeof handCanvas>; ghost: ReturnType<typeof handCanvas>[] } | null = null;

  constructor() {
    [this.canvas, this.c] = mkCanvas(MARKS.W, MARKS.H);
    this.texture = mkTexture(this.canvas);
    const mat = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(RM.chart.w + 0.02, RM.chart.h + 0.02), mat);
    this.mesh.renderOrder = 5;
  }

  /** window fraction (x across the paper 0..1, y down 0..1) → marks canvas px (the glass is 1 cm bigger each side) */
  private px(fx: number, fy: number): [number, number] {
    const gw = RM.chart.w + 0.02, gh = RM.chart.h + 0.02;
    return [((0.01 + fx * RM.chart.w) / gw) * MARKS.W, ((0.01 + fy * RM.chart.h) / gh) * MARKS.H];
  }

  draw(t: number, T: V3Times, light = 1) {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, MARKS.W, MARKS.H);
    const C = V3.chart;
    const wax = '#16130F';
    if (!this.notes) {
      const k = { kind: 'wax' as const, ink: wax };
      this.notes = {
        ai: handCanvas(`${C.ai}:`, { id: 'pc/v3/marks-ai', w: 120, h: 84, maxSize: 70, seed: 3, ...k }),
        helper: handCanvas(C.helper, { id: 'pc/v3/marks-helper', w: 220, h: 150, maxSize: 62, maxLines: 2, align: 'right', seed: 4, ...k }),
        takes: handCanvas(C.takesOff, { id: 'pc/v3/marks-takes', w: 230, h: 150, maxSize: 62, maxLines: 3, align: 'left', seed: 6, ...k }),
        step: handCanvas(C.step, { id: 'pc/v3/marks-step', w: 330, h: 120, maxSize: 54, maxLines: 2, align: 'center', seed: 8, ...k }),
        where: handCanvas(C.where, { id: 'pc/v3/marks-where', w: 330, h: 110, maxSize: 96, align: 'center', seed: 12, ...k }),
        // one line (sweep 7: two lines ran the block down into 16:9's read-along)
        nobody: handCanvas(C.nobody, { id: 'pc/v3/marks-nobody', w: 440, h: 90, maxSize: 64, maxLines: 1, align: 'center', seed: 14, ...k }),
        // one hand-drawn ? per ghost (each its own wobble)
        ghost: CHART.ghosts.map((_, i) => handCanvas(C.ghostMark, { id: `pc/v3/marks-ghost-${i}`, w: 80, h: 84, maxSize: 66, align: 'center', seed: 31 + i * 4, ...k })),
      };
    }
    const N = this.notes;
    c.globalAlpha = light;
    // everything sits on the glass just under the pen rail, over the paper's clear stretch between the blue line
    // and the pegged red one (window fractions: x across, y down)
    const L = MARKS_LAYOUT;
    const xa = vx(CHART.aiMark), xb = vx(CHART.aiMark + CHART.blue.step);
    const [ax, t0y] = this.px(xa, L.tickTop);
    const [bx] = this.px(xb, L.tickTop);
    const [, t1y] = this.px(xa, L.tickBottom);
    const [, ly] = this.px(xa, L.labelTop);
    const [, brY] = this.px(xa, L.bracket);
    const [, whereY] = this.px(xa, L.where);
    const stroke = (pts: [number, number][], u: number, w = 9) => {
      if (u <= 0) return;
      c.strokeStyle = wax;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const Ls: number[] = [0];
      for (let i = 1; i < pts.length; i++) Ls.push(Ls[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const target = Ls[Ls.length - 1] * clamp01(u);
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        if (Ls[i] <= target) c.lineTo(pts[i][0], pts[i][1]);
        else {
          const f = (target - Ls[i - 1]) / (Ls[i] - Ls[i - 1]);
          c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f);
          break;
        }
      }
      c.stroke();
    };
    const ghostIn = seg(t, T.nobody12, T.nobody12 + 0.5);
    c.globalAlpha = light * (1 - MARKS_DIM * ghostIn);
    // AI: the subject, left of the pair
    revealHand(c, N.ai, ax - 230 - 24 - N.ai.canvas.width, ly + 20, seg(t, T.l11 - 0.1, T.l11 + 0.15));
    // the lower mark: HANDY HELPER (on "handy … helper"), written to its left
    stroke([[ax, t0y], [ax, t1y]], seg(t, T.handy - 0.05, T.handy + 0.15));
    revealHand(c, N.helper, ax - N.helper.canvas.width - 14, ly, seg(t, T.handy, T.helper + 0.35));
    // the upper mark: TAKES OFF ON ITS OWN (on "takes off"), written to its right
    stroke([[bx, t0y], [bx, t1y]], seg(t, T.takes - 0.05, T.takes + 0.15));
    revealHand(c, N.takes, bx + 14, ly, seg(t, T.takes, T.own + 0.3));
    // the bracket under them and THAT SMALL A STEP (on "small … step")
    stroke([[ax, brY - 18], [ax, brY], [bx, brY], [bx, brY - 18]], seg(t, T.small - 0.1, T.small + 0.25), 7);
    revealHand(c, N.step, (ax + bx) / 2 - N.step.canvas.width / 2, brY + 6, seg(t, T.small, T.step + 0.3));
    // "Nobody knows where it lies": the bracket ghosted at other places, each with a pencilled ? hanging under it
    // (as THAT SMALL A STEP hangs under the real one), and WHERE? NOBODY KNOWS
    CHART.ghosts.forEach((g, i) => {
      const u = seg(t, T.nobody12 + i * 0.16, T.nobody12 + i * 0.16 + 0.3);
      if (u <= 0) return;
      const [gx] = this.px(vx(g), L.bracket);
      const [gx2] = this.px(vx(g + CHART.blue.step), L.bracket);
      c.globalAlpha = light * 0.8;
      stroke([[gx, brY - 18], [gx, brY], [gx2, brY], [gx2, brY - 18]], u, 6);
      const q = N.ghost[i];
      revealHand(c, q, (gx + gx2) / 2 - q.canvas.width / 2, brY + 8, seg(t, T.nobody12 + i * 0.16 + 0.12, T.nobody12 + i * 0.16 + 0.4));
    });
    c.globalAlpha = light;
    const mid = (ax + bx) / 2;
    revealHand(c, N.where, mid - N.where.canvas.width / 2, whereY, seg(t, T.knows - 0.1, T.knows + 0.3));
    revealHand(c, N.nobody, mid - N.nobody.canvas.width / 2, whereY + N.where.canvas.height, seg(t, T.knows + 0.15, T.lies + 0.35));
    c.globalAlpha = 1;
    this.texture.needsUpdate = true;
  }
}
