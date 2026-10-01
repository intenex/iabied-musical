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
  c.font = '500 46px "Inter Tight"';
  c.fillStyle = '#2A2A2A';
  let y = 860;
  for (const line of R.lines) {
    // wrap at the margin
    const words = line.split(' ');
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (c.measureText(t).width > W - 2 * M && cur) {
        c.fillText(cur, M, y);
        y += 64;
        cur = w;
      } else cur = t;
    }
    if (cur) c.fillText(cur, M, y);
    y += 92;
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
export const SCREEN_PX = { w: 1600, h: 1000 };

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

function chrome(c: Ctx, title: string) {
  const W = SCREEN_PX.w;
  const H = SCREEN_PX.h;
  c.fillStyle = '#16181C';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#23262C';
  c.fillRect(0, 0, W, 64);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#5A5E66', '#5A5E66', '#5A5E66'][i];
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
  const W = SCREEN_PX.w;
  const H = SCREEN_PX.h;
  const T = ASIDE.tests;
  c.save();
  chrome(c, T.window);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF';
  c.font = '800 54px "Inter Tight"';
  ls(c, 1);
  c.fillText(T.title, 70, 150);
  const rows = T.rows;
  rows.forEach((r, i) => {
    const y = 250 + i * 92;
    const on = s.flip * (rows.length + 1) - i > 0.6;
    c.fillStyle = 'rgba(255,255,255,0.04)';
    c.fillRect(60, y - 56, W - 120, 78);
    mono(c, 36, 500);
    c.fillStyle = on ? '#3FD47A' : '#FF4A3D';
    c.fillText(on ? '✓' : '✗', 90, y);
    c.fillStyle = '#D8DCE2';
    c.fillText(r, 160, y);
    mono(c, 30, 700);
    c.fillStyle = on ? '#3FD47A' : '#FF4A3D';
    const tag = on ? T.pass : T.fail;
    c.fillText(tag, W - 110 - c.measureText(tag).width, y);
  });
  // the hack line
  const hy = 250 + rows.length * 92 + 40;
  const h = clamp01(s.hack);
  if (h > 0) {
    c.fillStyle = `rgba(255,214,64,${0.18 * h})`;
    c.fillRect(60, hy - 58, W - 120, 84);
    c.strokeStyle = `rgba(255,214,64,${0.9 * h})`;
    c.lineWidth = 4;
    c.strokeRect(60, hy - 58, W - 120, 84);
  }
  mono(c, 38, 700);
  c.fillStyle = h > 0 ? '#FFD640' : 'rgba(216,220,226,0.35)';
  c.fillText(T.hack, 90, hy);
  if (h > 0) {
    c.globalAlpha = h;
    c.font = '700 36px "Inter Tight"';
    c.fillStyle = '#FFE58A';
    c.fillText('←  ' + T.hackNote, 90 + 360, hy);
    c.globalAlpha = 1;
  }
  // the banner
  const b = clamp01(s.banner);
  if (b > 0) {
    c.save();
    c.globalAlpha = Math.min(1, b * 1.5);
    const by = H - 150;
    c.fillStyle = '#1F9E55';
    c.fillRect(60, by - 66, W - 120, 104);
    c.fillStyle = '#FFFFFF';
    c.font = '900 64px "Inter Tight"';
    ls(c, 4);
    const tw = c.measureText(T.all).width;
    c.fillText(T.all, W / 2 - tw / 2, by + 6);
    c.restore();
  }
  // the re-creation note (small, bottom right)
  mono(c, 20, 500);
  c.fillStyle = 'rgba(216,220,226,0.45)';
  const rc = T.recreation;
  c.fillText(rc, W - 70 - c.measureText(rc).width, H - 28);
  c.restore();
}

/** the editor, typing by itself (n = characters shown) */
export function drawEditor(c: Ctx, n: number, t: number) {
  const W = SCREEN_PX.w;
  c.save();
  chrome(c, ASIDE.editor.window);
  const lines = EDITOR_LINES;
  mono(c, 32, 400);
  c.textBaseline = 'alphabetic';
  let left = n;
  let lastX = 120;
  let lastY = 150;
  lines.forEach((ln, i) => {
    const y = 150 + i * 56;
    c.fillStyle = 'rgba(200,205,212,0.35)';
    c.fillText(String(i + 1).padStart(2, ' '), 30, y);
    if (left <= 0) return;
    const shown = ln.slice(0, Math.max(0, Math.min(ln.length, left)));
    left -= ln.length + 1;
    c.fillStyle = ln.trim().startsWith('#') ? '#7D8794' : '#D8DCE2';
    c.fillText(shown, 120, y);
    lastX = 120 + c.measureText(shown).width;
    lastY = y;
  });
  // the cursor (blinks)
  if (Math.floor(t * 3) % 2 === 0) {
    c.fillStyle = '#D8DCE2';
    c.fillRect(lastX + 4, lastY - 30, 18, 38);
  }
  void W;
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
  const W = SCREEN_PX.w;
  const H = SCREEN_PX.h;
  const D = ASIDE.detector;
  c.save();
  chrome(c, D.window);
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#FFFFFF';
  c.font = '800 60px "Inter Tight"';
  ls(c, 2);
  c.fillText(D.name, 70, 160);
  mono(c, 24, 500);
  c.fillStyle = 'rgba(216,220,226,0.7)';
  c.fillText(D.ask, 72, 205);
  // the gadget: body, lens, light, wire to a battery
  const cx = W * 0.42;
  const cy = H * 0.6;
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
  // body
  stroke(b / 0.3, () => {
    c.beginPath();
    c.roundRect(cx - 220, cy - 140, 440, 280, 34);
    c.stroke();
  });
  // lens (the eye)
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
  // status light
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
  // the wire to the battery (it gets snipped)
  const bx = W * 0.8;
  const by = cy + 40;
  stroke((b - 0.6) / 0.25, () => {
    c.strokeStyle = '#D8DCE2';
    c.beginPath();
    c.roundRect(bx - 70, by - 110, 140, 220, 16);
    c.stroke();
    c.fillStyle = '#D8DCE2';
    c.fillRect(bx - 26, by - 128, 52, 18);
    mono(c, 22, 600);
    c.fillText(D.power, bx - c.measureText(D.power).width / 2, by + 8);
    // the wire: from the body to the battery, split at the snip point
    const x0 = cx + 220;
    const x1 = bx - 70;
    const mid = (x0 + x1) / 2;
    const gap = 46 * clamp01(s.snip);
    const sag = 40;
    c.strokeStyle = '#E8B04A';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(x0, cy + 40);
    c.quadraticCurveTo((x0 + mid) / 2, cy + 40 + sag + gap * 0.8, mid - gap, cy + 40 + sag * 0.9 + gap * 1.6);
    c.stroke();
    c.beginPath();
    c.moveTo(mid + gap, cy + 40 + sag * 0.9 + gap * 1.4);
    c.quadraticCurveTo((mid + x1) / 2, cy + 40 + sag + gap * 0.7, x1, by);
    c.stroke();
  });
  // the cursor with scissors, travelling to the wire
  const cu = clamp01(s.cursor);
  if (cu > 0 && s.snip < 0.999) {
    const tx = (cx + 220 + bx - 70) / 2;
    const ty = cy + 40 + 36;
    const px = tx + (1 - cu) * 360;
    const py = ty - (1 - cu) * 320;
    c.save();
    c.translate(px, py);
    // arrow pointer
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
    // scissors badge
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
