import { ASIDE } from '../copy.ts';
import { withoutI18n } from '../../../kit/i18n.ts';

/**
 * THE ASIDE'S PRINTED AND ON-SCREEN WORDS (builder D): the research summary
 * printed on the desk (with highlighter strokes that land on the spoken
 * words), and the plain office monitor's three screens: the test board, the
 * editor typing by itself, the cheat detector being built and snipped.
 * Documentary: black on white, Inter Tight and Martian Mono, no candy colours.
 * All words come from copy.ts ASIDE. Pure functions of their inputs.
 */

type Ctx = CanvasRenderingContext2D;
const ls = (c: Ctx, px: number) => ((c as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- the report (A4 paper)
export const PAPER_PX = { w: 1240, h: 1754 };

/** where each highlightable phrase sits on the page (canvas px), filled in by drawReport */
export type Mark = 'year' | 'lab' | 'labNote' | 'what';

export interface ReportInk {
  /** 0..1 progress of each highlighter stroke */
  year: number;
  lab: number;
  labNote: number;
  what: number;
}

/** draw the printed summary; returns the rectangles of the header phrases (canvas px) */
export function drawReport(c: Ctx, ink: ReportInk) {
  const W = PAPER_PX.w;
  const H = PAPER_PX.h;
  c.save();
  c.fillStyle = '#F7F6F2';
  c.fillRect(0, 0, W, H);
  // paper tooth
  for (let i = 0; i < 1800; i++) {
    c.fillStyle = `rgba(0,0,0,${0.012 + 0.02 * hash(i * 1.3)})`;
    c.fillRect(hash(i) * W, hash(i * 7.7) * H, 2, 2);
  }
  const M = 110;
  c.fillStyle = '#1A1A1A';
  c.textBaseline = 'alphabetic';
  c.font = '600 30px "Martian Mono"';
  ls(c, 3);
  c.fillText(ASIDE.report.kicker, M, 150);
  c.fillRect(M, 172, W - 2 * M, 4);
  const R = ASIDE.report;
  // the header block: four phrases, each with its own highlight
  const rects: Record<Mark, [number, number, number, number]> = { year: [0, 0, 0, 0], lab: [0, 0, 0, 0], labNote: [0, 0, 0, 0], what: [0, 0, 0, 0] };
  const put = (key: Mark, text: string, x: number, y: number, font: string, sp: number) => {
    c.font = font;
    ls(c, sp);
    const w = c.measureText(text).width;
    const size = parseInt(font.match(/(\d+)px/)![1], 10);
    rects[key] = [x, y - size * 0.82, w, size * 1.0];
    return w;
  };
  const yearW = put('year', R.year, M, 330, '800 150px "Inter Tight"', 0);
  put('lab', R.lab, M + yearW + 40, 330, '800 112px "Inter Tight"', 2);
  put('labNote', R.labNote, M, 440, '700 64px "Inter Tight"', 1);
  put('what', R.what, M, 560, '800 76px "Inter Tight"', 3);
  // highlighter strokes first (under the ink), each sweeping left to right
  const hl = (r: [number, number, number, number], p: number, seed: number) => {
    if (p <= 0) return;
    const [x, y, w, h] = r;
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = 'rgba(255,232,60,0.85)';
    const pad = 14;
    const len = (w + pad * 2) * clamp01(p);
    c.beginPath();
    const y0 = y - 6 + (hash(seed) - 0.5) * 6;
    const y1 = y + h + 8 + (hash(seed + 1) - 0.5) * 6;
    c.moveTo(x - pad, y0 + 4);
    c.lineTo(x - pad + len, y0);
    c.lineTo(x - pad + len - 6, y1);
    c.lineTo(x - pad + 4, y1 + 3);
    c.closePath();
    c.fill();
    c.restore();
  };
  hl(rects.year, ink.year, 1);
  hl(rects.lab, ink.lab, 2);
  hl(rects.labNote, ink.labNote, 3);
  hl(rects.what, ink.what, 4);
  // the header ink
  c.fillStyle = '#111111';
  c.font = '800 150px "Inter Tight"';
  ls(c, 0);
  c.fillText(R.year, rects.year[0], 330);
  c.font = '800 112px "Inter Tight"';
  ls(c, 2);
  c.fillText(R.lab, rects.lab[0], 330);
  c.font = '700 64px "Inter Tight"';
  ls(c, 1);
  c.fillStyle = '#333333';
  c.fillText(R.labNote, rects.labNote[0], 440);
  c.font = '800 76px "Inter Tight"';
  ls(c, 3);
  c.fillStyle = '#111111';
  c.fillText(R.what, rects.what[0], 560);
  c.fillRect(M, 620, W - 2 * M, 2);
  // the study's title and the summary lines
  c.font = 'italic 600 64px "Fraunces"';
  ls(c, 0);
  c.fillText(R.title, M, 740);
  c.font = '600 64px "Inter Tight"';
  c.fillStyle = '#1C1C1C';
  let y = 870;
  for (const line of R.lines) {
    // wrap at the margin
    const words = line.split(' ');
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (c.measureText(t).width > W - 2 * M && cur) {
        c.fillText(cur, M, y);
        y += 80;
        cur = w;
      } else cur = t;
    }
    if (cur) c.fillText(cur, M, y);
    y += 96;
  }
  // grey placeholder text lines (the rest of the page)
  c.fillStyle = 'rgba(40,40,40,0.16)';
  for (let i = 0; i < 9; i++) {
    const ww = (0.55 + 0.4 * hash(i * 3.1)) * (W - 2 * M);
    c.fillRect(M, y + i * 58, ww, 20);
  }
  c.restore();
  return rects;
}

// ---------------------------------------------------------------- the monitor
/** the monitor's canvas: landscape, or turned on its pivot for 9:16 (layouts adapt to the canvas) */
export const SCREEN_PX = { w: 1600, h: 1000 };
export const SCREEN_PX_TALL = { w: 1000, h: 1600 };

export interface TestsState {
  /** 0..1 the hack line lights up */
  hack: number;
  /** 0..1 the rows flip from FAILED to PASSED (in order) */
  flip: number;
  /** 0..1 the ALL TESTS PASSED banner */
  banner: number;
}

const mono = (c: Ctx, size: number, w = 500) => {
  c.font = `${w} ${size}px "Martian Mono"`;
  ls(c, 0);
};
const dims = (c: Ctx) => ({ W: c.canvas.width, H: c.canvas.height, tall: c.canvas.height > c.canvas.width });
/** fit a font size so text fits maxW */
function fit(c: Ctx, text: string, tpl: (s: number) => string, size: number, maxW: number) {
  let sz = size;
  c.font = tpl(sz);
  while (c.measureText(text).width > maxW && sz > 16) c.font = tpl((sz -= 2));
  return sz;
}

function chrome(c: Ctx, title: string) {
  const { W, H } = dims(c);
  c.fillStyle = '#16181C';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#23262C';
  c.fillRect(0, 0, W, 64);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = '#5A5E66';
    c.beginPath();
    c.arc(36 + i * 30, 32, 9, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#C9CDD4';
  mono(c, 24, 500);
  c.textBaseline = 'middle';
  c.fillText(title, 150, 33);
}

export function drawTests(c: Ctx, s: TestsState) {
  const { W, H, tall } = dims(c);
  const T = ASIDE.tests;
  c.save();
  chrome(c, T.window);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF';
  ls(c, 1);
  fit(c, T.title, (z) => `800 ${z}px "Inter Tight"`, tall ? 60 : 54, W - 140);
  c.fillText(T.title, 70, tall ? 170 : 150);
  const rows = T.rows;
  const y0 = tall ? 300 : 250;
  const dy = tall ? 112 : 92;
  const rowFont = tall ? 28 : 36;
  rows.forEach((r, i) => {
    const y = y0 + i * dy;
    const on = s.flip * (rows.length + 1) - i > 0.6;
    c.fillStyle = 'rgba(255,255,255,0.04)';
    c.fillRect(50, y - 58, W - 100, dy - 14);
    mono(c, rowFont + 2, 600);
    c.fillStyle = on ? '#3FD47A' : '#FF4A3D';
    c.fillText(on ? '✓' : '✗', 74, y);
    mono(c, rowFont, 500);
    c.fillStyle = '#D8DCE2';
    c.fillText(r, tall ? 128 : 160, y);
    mono(c, tall ? 25 : 30, 700);
    c.fillStyle = on ? '#3FD47A' : '#FF4A3D';
    const tag = on ? T.pass : T.fail;
    c.fillText(tag, W - 80 - c.measureText(tag).width, y);
  });
  // the hack line
  const hy = y0 + rows.length * dy + 40;
  const boxH = tall ? 150 : 84;
  const h = clamp01(s.hack);
  if (h > 0) {
    c.fillStyle = `rgba(255,214,64,${0.18 * h})`;
    c.fillRect(50, hy - 58, W - 100, boxH);
    c.strokeStyle = `rgba(255,214,64,${0.9 * h})`;
    c.lineWidth = 4;
    c.strokeRect(50, hy - 58, W - 100, boxH);
  }
  mono(c, tall ? 42 : 38, 700);
  c.fillStyle = h > 0 ? '#FFD640' : 'rgba(216,220,226,0.35)';
  c.fillText(T.hack, 80, hy);
  if (h > 0) {
    c.globalAlpha = h;
    c.fillStyle = '#FFE58A';
    const note = (tall ? '' : '←  ') + T.hackNote;
    fit(c, note, (z) => `700 ${z}px "Inter Tight"`, 36, tall ? W - 160 : W - 560);
    c.fillText(note, tall ? 80 : 450, tall ? hy + 62 : hy);
    c.globalAlpha = 1;
  }
  // the banner
  const b = clamp01(s.banner);
  if (b > 0) {
    c.save();
    c.globalAlpha = Math.min(1, b * 1.5);
    const by = tall ? hy + boxH + 110 : H - 150;
    c.fillStyle = '#1F9E55';
    c.fillRect(50, by - 70, W - 100, 112);
    c.fillStyle = '#FFFFFF';
    ls(c, 4);
    fit(c, T.all, (z) => `900 ${z}px "Inter Tight"`, 66, W - 160);
    const tw = c.measureText(T.all).width;
    c.fillText(T.all, W / 2 - tw / 2, by + 8);
    c.restore();
  }
  // the re-creation note (small, bottom right)
  mono(c, 20, 500);
  c.fillStyle = 'rgba(216,220,226,0.45)';
  const rc = T.recreation;
  c.fillText(rc, W - 60 - c.measureText(rc).width, H - 28);
  c.restore();
}

/** the editor, typing by itself (n = characters shown) */
export function drawEditor(c: Ctx, n: number, t: number) {
  const { tall } = dims(c);
  c.save();
  chrome(c, ASIDE.editor.window);
  const lines = EDITOR_LINES;
  const fs = tall ? 36 : 32;
  const lh = tall ? 66 : 56;
  const x0 = tall ? 100 : 120;
  mono(c, fs, 400);
  c.textBaseline = 'alphabetic';
  let left = n;
  let lastX = x0;
  let lastY = 150;
  lines.forEach((ln, i) => {
    const y = 150 + i * lh;
    c.fillStyle = 'rgba(200,205,212,0.35)';
    c.fillText(String(i + 1).padStart(2, ' '), 20, y);
    if (left <= 0) return;
    const shown = ln.slice(0, Math.max(0, Math.min(ln.length, left)));
    left -= ln.length + 1;
    c.fillStyle = ln.trim().startsWith('#') ? '#7D8794' : '#D8DCE2';
    // a half-typed line is the start of a line that is already in the film's language (copy.ts): it is drawn as
    // it stands, so its cut-off words ("        retu") are not looked up or counted as English left on screen
    // (tools/i18n/film-audit.mts); a whole line goes through the table as before
    const put = () => {
      c.fillText(shown, x0, y);
      return c.measureText(shown).width;
    };
    lastX = x0 + (shown.length === ln.length ? put() : withoutI18n(put));
    lastY = y;
  });
  // the cursor (blinks)
  if (Math.floor(t * 3) % 2 === 0) {
    c.fillStyle = '#D8DCE2';
    c.fillRect(lastX + 4, lastY - fs * 0.92, fs * 0.55, fs * 1.18);
  }
  c.restore();
}
export const EDITOR_LINES = ASIDE.editor.lines;
export const EDITOR_CHARS = EDITOR_LINES.reduce((s, l) => s + l.length + 1, 0);

export interface DetectorState {
  /** 0..1 the gadget assembling (the 3D render builds it; the words land with it) */
  build: number;
  /** 0..1 the cursor's travel to the wire */
  cursor: number;
  /** 0..1 the snip (0 = whole, 1 = cut and sprung apart) */
  snip: number;
  /** 0..1 the light dying */
  dark: number;
  t: number;
  /** the 3D render's viewport (canvas px: x, y, w, h): cleared here, so the render shows through (aside-detector.ts) */
  view: readonly [number, number, number, number];
  /** canvas px of the lamp (its WATCHING / OFF label) and of the cut in the lead (the cursor and the spark) */
  lamp: { x: number; y: number };
  cut: { x: number; y: number };
}

/** the cheat detector's window: the name and the ask over a cleared viewport where its 3D render shows (a real
 *  white watch-camera with a green lamp, its lead to a battery: aside-detector.ts); the lamp's label, the cursor
 *  with its scissors and the spark at the cut are drawn here, at the points the render projects */
export function drawDetector(c: Ctx, s: DetectorState) {
  const { W, tall } = dims(c);
  const D = ASIDE.detector;
  c.save();
  chrome(c, D.window);
  // the viewport: transparent, with a hairline frame and soft rounded corners (the render shows through)
  const [vx, vy, vw, vh] = s.view;
  c.save();
  c.beginPath();
  c.roundRect(vx, vy, vw, vh, 18);
  c.globalCompositeOperation = 'destination-out';
  c.fill();
  c.restore();
  c.strokeStyle = 'rgba(216,220,226,0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(vx, vy, vw, vh, 18);
  c.stroke();
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF';
  ls(c, 2);
  fit(c, D.name, (z) => `800 ${z}px "Inter Tight"`, tall ? 72 : 60, W - 140);
  c.fillText(D.name, 70, tall ? 180 : 140);
  mono(c, tall ? 26 : 24, 500);
  c.fillStyle = 'rgba(216,220,226,0.7)';
  ls(c, 0);
  c.fillText(D.ask, 72, tall ? 232 : 190);
  const b = clamp01(s.build);
  const dark = clamp01(s.dark);
  // the lamp's label: a small tag with a leader, beside the lamp (lands with the lamp)
  const la = clamp01((b - 0.55) / 0.2);
  if (la > 0) {
    c.save();
    c.globalAlpha = la;
    const on = dark < 0.5;
    const lab = on ? D.watching : D.blind;
    mono(c, tall ? 30 : 28, 700);
    const tw = c.measureText(lab).width;
    // 9:16 looks down on the gadget, so its tag sits above the shell (beside the lamp it covered the white face)
    const lx = s.lamp.x + (tall ? 40 : 90);
    const ly = s.lamp.y - (tall ? 230 : 80);
    c.strokeStyle = on ? 'rgba(63,212,122,0.8)' : 'rgba(216,220,226,0.45)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(s.lamp.x + 14, s.lamp.y - 12);
    c.lineTo(lx - 10, ly + 8);
    c.lineTo(lx - 10 + 0, ly + 8);
    c.stroke();
    c.fillStyle = 'rgba(14,16,20,0.78)';
    c.beginPath();
    c.roundRect(lx - 10, ly - 26, tw + 28, 44, 8);
    c.fill();
    c.fillStyle = on ? '#3FD47A' : 'rgba(216,220,226,0.6)';
    c.fillText(lab, lx + 4, ly + 6);
    c.restore();
  }
  const mid = s.cut;
  // the snip: a white spark at the cut, gone in a few frames
  const sp = clamp01(s.snip);
  if (sp > 0 && sp < 1) {
    const k = Math.sin(sp * Math.PI);
    c.save();
    c.translate(mid.x, mid.y);
    c.strokeStyle = `rgba(255,240,200,${k})`;
    c.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      c.beginPath();
      c.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      c.lineTo(Math.cos(a) * (22 + 40 * sp), Math.sin(a) * (22 + 40 * sp));
      c.stroke();
    }
    c.restore();
  }
  // the cursor with scissors, travelling to the cut
  const cu = clamp01(s.cursor);
  if (cu > 0 && s.snip < 0.999) {
    const px = mid.x + (1 - cu) * 360;
    const py = mid.y - 6 - (1 - cu) * 320;
    c.save();
    c.translate(px, py);
    c.scale(1.7, 1.7);
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = '#111111';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 46);
    c.lineTo(12, 34);
    c.lineTo(22, 56);
    c.lineTo(30, 52);
    c.lineTo(20, 31);
    c.lineTo(36, 31);
    c.closePath();
    c.fill();
    c.stroke();
    const open = 0.5 + 0.5 * Math.cos(clamp01(s.snip) * Math.PI);
    c.translate(46, 54);
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 5;
    for (const sgn of [-1, 1]) {
      c.save();
      c.rotate(sgn * 0.35 * open);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(46, 0);
      c.stroke();
      c.beginPath();
      c.arc(-14, sgn * 10, 10, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.restore();
  }
  c.restore();
}
