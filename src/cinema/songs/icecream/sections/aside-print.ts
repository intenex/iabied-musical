import { ASIDE } from '../copy.ts';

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
    c.fillText(shown, x0, y);
    lastX = x0 + c.measureText(shown).width;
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
  /** 0..1 the gadget assembling (lines drawing in) */
  build: number;
  /** 0..1 the cursor's travel to the wire */
  cursor: number;
  /** 0..1 the snip (0 = whole, 1 = cut and sprung apart) */
  snip: number;
  /** 0..1 the light dying */
  dark: number;
  t: number;
}

/** the cheat detector: a little gadget with a lens and a status light, drawn as a clean diagram */
export function drawDetector(c: Ctx, s: DetectorState) {
  const { W, H, tall } = dims(c);
  const D = ASIDE.detector;
  c.save();
  chrome(c, D.window);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF';
  ls(c, 2);
  fit(c, D.name, (z) => `800 ${z}px "Inter Tight"`, tall ? 72 : 60, W - 140);
  c.fillText(D.name, 70, tall ? 180 : 160);
  mono(c, tall ? 26 : 24, 500);
  c.fillStyle = 'rgba(216,220,226,0.7)';
  ls(c, 0);
  c.fillText(D.ask, 72, tall ? 232 : 205);
  // the gadget: body, lens, light; a wire to the power (side by side, or stacked when tall)
  const cx = tall ? W * 0.5 : W * 0.42;
  const cy = tall ? H * 0.38 : H * 0.6;
  const b = clamp01(s.build);
  const stroke = (p: number, f: () => void) => {
    if (p <= 0) return;
    c.save();
    c.globalAlpha = Math.min(1, p * 1.4);
    f();
    c.restore();
  };
  c.lineWidth = 6;
  c.strokeStyle = '#D8DCE2';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  stroke(b / 0.3, () => {
    c.beginPath();
    c.roundRect(cx - 220, cy - 140, 440, 280, 34);
    c.stroke();
  });
  stroke((b - 0.25) / 0.25, () => {
    c.beginPath();
    c.arc(cx - 60, cy, 86, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(cx - 60, cy, 46, 0, Math.PI * 2);
    c.fillStyle = 'rgba(120,170,255,0.18)';
    c.fill();
    c.stroke();
  });
  const dark = clamp01(s.dark);
  stroke((b - 0.45) / 0.2, () => {
    c.beginPath();
    c.arc(cx + 130, cy - 60, 32, 0, Math.PI * 2);
    const on = 1 - dark;
    c.fillStyle = `rgba(63,212,122,${0.15 + 0.85 * on})`;
    c.shadowColor = '#3FD47A';
    c.shadowBlur = 40 * on;
    c.fill();
    c.shadowBlur = 0;
    c.stroke();
    mono(c, 26, 700);
    c.fillStyle = dark > 0.5 ? 'rgba(216,220,226,0.45)' : '#3FD47A';
    const lab = dark > 0.5 ? D.blind : D.watching;
    c.fillText(lab, cx + 130 - c.measureText(lab).width / 2, cy + 10);
  });
  // the power, and the wire from the body to it (split at the snip point)
  const bx = tall ? W * 0.5 : W * 0.8;
  const by = tall ? H * 0.66 : cy + 40;
  const p0 = tall ? { x: cx + 40, y: cy + 140 } : { x: cx + 220, y: cy + 40 };
  const p1 = tall ? { x: bx, y: by - 128 } : { x: bx - 70, y: by };
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // the sag is sideways to the wire (down when it runs across, right when it runs down)
  const nx = tall ? 1 : 0;
  const ny = tall ? 0 : 1;
  const mid = { x: (p0.x + p1.x) / 2 + nx * 40, y: (p0.y + p1.y) / 2 + ny * 40 };
  stroke((b - 0.6) / 0.25, () => {
    c.strokeStyle = '#D8DCE2';
    c.beginPath();
    c.roundRect(bx - 70, by - 110, 140, 220, 16);
    c.stroke();
    c.fillStyle = '#D8DCE2';
    c.fillRect(bx - 26, by - 128, 52, 18);
    mono(c, 22, 600);
    c.fillText(D.power, bx - c.measureText(D.power).width / 2, by + 8);
    const gap = 46 * clamp01(s.snip);
    c.strokeStyle = '#E8B04A';
    c.lineWidth = 8;
    // each half springs away from the cut, and droops
    c.beginPath();
    c.moveTo(p0.x, p0.y);
    c.quadraticCurveTo((p0.x + mid.x) / 2 + nx * 30, (p0.y + mid.y) / 2 + ny * 30, mid.x - ux * gap + nx * gap * 1.4, mid.y - uy * gap + ny * gap * 1.4);
    c.stroke();
    c.beginPath();
    c.moveTo(mid.x + ux * gap + nx * gap * 1.2, mid.y + uy * gap + ny * gap * 1.2);
    c.quadraticCurveTo((mid.x + p1.x) / 2 + nx * 30, (mid.y + p1.y) / 2 + ny * 30, p1.x, p1.y);
    c.stroke();
  });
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
