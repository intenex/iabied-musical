import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { PcRoom } from '../../../heroes/pc-room.ts';
import { fitText, drawFitted, type FitResult } from '../../../kit/fit.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { PC } from '../palette.ts';
import { SHARED, MANUAL } from '../copy.ts';

/**
 * THE OPERATING MANUAL and THE SLIDE RULE (builder B; used by DEF and the HOOK's
 * math shot). A ring binder lies open on A's sloped desk under the gauges: an
 * offset-printed, two-colour spread (black key plate, red second colour,
 * slightly out of register; halftone tints; yellowed stock with fibres, foxing
 * and a thumb-worn corner; punched holes on chrome rings). Right page: § 4.2
 * PROMPT CRITICAL (the definitions). Left page: FIG. 4-3 / 4-4 and TABLE 4-1
 * (the arithmetic of where the line is). A slide rule lies across the foot of
 * the left page; its slide and cursor move.
 *
 *   const m = await PcManual.create(cin);  m.placeOnDesk(room, x, s);  ctx.group.add(m.group);
 *   m.mark({ page: 'R', box: m.boxes.promptTail, t0, t1, kind: 'underline' })   // red china-marker marks
 *   prepare(ctx, t) → m.prepare(t)   (redraws the marks layer only when it changes)
 *   update(ctx, sub) → m.update(sub.t)
 *   m.slide(t0, t1, from, to) / m.cursor(t0, t1, from, to)   the slide rule (0..1 along the rule)
 *   m.at('R', u, v) → world point (u 0..1 left→right, v 0..1 top→bottom of that page)
 *   m.boxes: named page boxes in page UV ({ u0, v0, u1, v1 }): heading, promptRow, promptTail, criticalRow,
 *            criticalTail, warn, footnote (right page); fig1, fig2, table, tableRow1, tableRow2, lineNum (the
 *            10,065 cell), redLine (left page). Marks go on either page.
 */

const PW = 0.21, PH = 0.297; // A4, metres
const PX = 1400, PY = Math.round((PX * PH) / PW); // page canvas
const INK = '#16130F';
const RED = PC.manualRed;
/** the red plate's misregistration (canvas px) */
const MISREG = { x: 3, y: -2 };

export type Page = 'L' | 'R';
export interface UVBox {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}
interface Mark {
  page: Page;
  box: UVBox;
  t0: number;
  t1: number;
  kind: 'underline' | 'circle' | 'tick';
}

const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
function mkTexture(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
const resetTrack = (c: CanvasRenderingContext2D) => ((c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px');

let fontsP: Promise<void> | null = null;
function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(['900 80px "Big Shoulders Display"', '700 80px "Big Shoulders Display"', '600 40px "Inter Tight"', '500 40px "Martian Mono"'].map((f) => document.fonts.load(f)));
  })();
  return fontsP;
}

// ---------------------------------------------------------------- the paper
function paper(c: CanvasRenderingContext2D, seed: number, gutterLeft: boolean) {
  const W = c.canvas.width, H = c.canvas.height;
  c.fillStyle = PC.manual;
  c.fillRect(0, 0, W, H);
  const img = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      // fibres (anisotropic noise), mottling, and yellowing toward the edges
      const f = vnoise2(x / 2.2, y / 9, seed) * 0.5 + vnoise2(x / 30, y / 30, seed + 1) * 0.5;
      const ex = Math.min(x, W - x) / W, ey = Math.min(y, H - y) / H;
      const edge = Math.max(0, 0.06 - Math.min(ex, ey)) / 0.06;
      const k = (f - 0.5) * 12 - edge * 26;
      img.data[i] += k;
      img.data[i + 1] += k * 0.95 - edge * 6;
      img.data[i + 2] += k * 0.8 - edge * 22;
    }
  c.putImageData(img, 0, 0);
  // foxing spots
  for (let k = 0; k < 26; k++) {
    const x = h2(k, 1, seed) * W, y = h2(k, 2, seed) * H, r = 2 + 10 * h2(k, 3, seed) ** 2;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(150,105,55,${0.12 + 0.18 * h2(k, 4, seed)})`);
    g.addColorStop(1, 'rgba(150,105,55,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // the thumb-worn outer corner (grey graphite smudge and soft wear)
  const cx = gutterLeft ? W * 0.94 : W * 0.06, cy = H * 0.95;
  for (let k = 0; k < 6; k++) {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 120 + k * 30);
    g.addColorStop(0, 'rgba(70,64,56,0.07)');
    g.addColorStop(1, 'rgba(70,64,56,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  // punched holes along the gutter (three, on the rings)
  const hx = gutterLeft ? 48 : W - 48;
  for (const v of [0.2, 0.5, 0.8]) {
    c.fillStyle = 'rgba(30,26,20,0.92)';
    c.beginPath();
    c.arc(hx, H * v, 20, 0, 6.283);
    c.fill();
    c.strokeStyle = 'rgba(120,100,70,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(hx, H * v, 22, 0, 6.283);
    c.stroke();
  }
}

/** print one plate: draw() in solid colour onto an offscreen layer, then lay it down with ink spread and a slight offset */
function plate(c: CanvasRenderingContext2D, colour: string, off: { x: number; y: number }, draw: (p: CanvasRenderingContext2D) => void) {
  const W = c.canvas.width, H = c.canvas.height;
  const [lv, l] = mkCanvas(W, H);
  l.fillStyle = colour;
  l.strokeStyle = colour;
  draw(l);
  resetTrack(l);
  // starved ink: knock tiny holes out of solids (the paper's tooth)
  l.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 9000; k++) {
    l.fillStyle = `rgba(0,0,0,${0.25 + 0.5 * h2(k, 7, colour.length)})`;
    l.fillRect(h2(k, 8, W) * W, h2(k, 9, H) * H, 1.4, 1.4);
  }
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.filter = 'blur(0.6px)';
  c.drawImage(lv, off.x, off.y);
  c.restore();
}

/** a halftone tint (dot screen at 45°) inside a rect, in the current plate colour */
function halftone(p: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cover: number, pitch = 9) {
  p.save();
  p.beginPath();
  p.rect(x, y, w, h);
  p.clip();
  const r = pitch * Math.sqrt(cover / Math.PI);
  for (let i = -h / pitch - 2; i < (w + h) / pitch + 2; i++)
    for (let j = -2; j < (w + h) / pitch + 2; j++) {
      const u = i * pitch, v = j * pitch;
      const px = x + (u - v) * 0.7071, py = y + (u + v) * 0.7071;
      if (px < x - pitch || px > x + w + pitch || py < y - pitch || py > y + h + pitch) continue;
      p.beginPath();
      p.arc(px, py, r, 0, 6.283);
      p.fill();
    }
  p.restore();
}

type Fit = Parameters<typeof fitText>[3];
const cond = (id: string, maxSize: number, extra: Partial<Fit> = {}): Fit => ({ id, family: 'Big Shoulders Display', weight: 800, maxSize, minSize: 12, upper: true, padding: 2, ...extra });
const body = (id: string, maxSize: number, extra: Partial<Fit> = {}): Fit => ({ id, family: 'Inter Tight', weight: 600, maxSize, minSize: 10, upper: true, padding: 2, lineHeight: 1.2, ...extra });

function rightPage(boxes: Record<string, UVBox>) {
  const [cv, c] = mkCanvas(PX, PY);
  paper(c, 41, true);
  const W = PX, H = PY;
  const B = (name: string, x: number, y: number, w: number, h: number) => (boxes[name] = { u0: x / W, v0: y / H, u1: (x + w) / W, v1: (y + h) / H });
  const ML = 130, MR = 90, CW = W - ML - MR;
  let rPrompt: FitResult | undefined, rCrit: FitResult | undefined;
  plate(c, INK, { x: 0, y: 0 }, (p) => {
    // running head
    drawFitted(p, fitText(p, MANUAL.book, { x: ML, y: 60, w: CW * 0.7, h: 40 }, cond('pc/manual/head-r', 34, { align: 'left', tracking: 0.08 })));
    drawFitted(p, fitText(p, MANUAL.folioR, { x: W - MR - 140, y: 60, w: 140, h: 40 }, cond('pc/manual/folio-r', 34, { align: 'right' })));
    p.fillRect(ML, 108, CW, 3);
    drawFitted(p, fitText(p, MANUAL.section, { x: ML, y: 150, w: 300, h: 60 }, cond('pc/manual/section', 48, { align: 'left' })));
    drawFitted(p, fitText(p, SHARED.define.term, { x: ML, y: 205, w: CW, h: 210 }, cond('pc/manual/heading', 230, { weight: 900, align: 'left', maxLines: 1, tracking: 0.01 })));
    B('heading', ML, 205, CW, 210);
    drawFitted(p, fitText(p, MANUAL.lead, { x: ML, y: 470, w: CW, h: 46 }, body('pc/manual/lead', 34, { align: 'left', tracking: 0.12 })));
    // the two definition rows
    const row = (y: number, def: string, note: string, id: string) => {
      p.lineWidth = 3;
      p.strokeRect(ML, y, CW, 270);
      const r = fitText(p, def, { x: ML + 30, y: y + 22, w: CW - 60, h: 130 }, cond(`pc/manual/${id}`, 120, { align: 'left', maxLines: 1 }));
      drawFitted(p, r);
      p.fillRect(ML + 30, y + 168, CW - 60, 2);
      drawFitted(p, fitText(p, note, { x: ML + 30, y: y + 178, w: CW - 60, h: 80 }, body(`pc/manual/${id}-note`, 30, { align: 'left' })));
      return r;
    };
    rPrompt = row(540, SHARED.define.prompt, MANUAL.promptNote, 'prompt');
    B('promptRow', ML, 540, CW, 270);
    rCrit = row(840, SHARED.define.critical, MANUAL.criticalNote, 'critical');
    B('criticalRow', ML, 840, CW, 270);
    // the footnote
    drawFitted(p, fitText(p, MANUAL.footnote, { x: ML, y: H - 230, w: CW, h: 110 }, body('pc/manual/footnote', 26, { align: 'left', weight: 500 })));
    p.fillRect(ML, H - 245, CW * 0.3, 2);
    B('footnote', ML, H - 245, CW, 130);
  });
  // where the words after "=" sit (for the china-marker underlines)
  const tail = (r: FitResult | undefined, name: string) => {
    if (!r) return;
    c.font = r.font;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
    const L = r.lines[0];
    // ASCII "=" (English, zh-Hans) or the full-width "＝" the ja table writes with no space after it
    const i = L.text.search(/[=＝]/);
    const x0 = L.x + c.measureText(L.text.slice(0, i + 1) + (L.text[i + 1] === ' ' ? ' ' : '')).width;
    B(name, x0, L.y - r.size * 0.8, L.x + L.w - x0, r.size * 0.95);
    resetTrack(c);
  };
  tail(rPrompt, 'promptTail');
  tail(rCrit, 'criticalTail');
  // the red plate: a bar under the heading, the warning box with a tint, slightly out of register
  plate(c, RED, MISREG, (p) => {
    p.fillRect(ML, 425, CW * 0.42, 14);
    const y = 1160, h = 330;
    halftone(p, ML, y, CW, h, 0.16);
    p.lineWidth = 6;
    p.strokeRect(ML, y, CW, h);
    drawFitted(p, fitText(p, MANUAL.warnTitle, { x: ML + 30, y: y + 20, w: CW - 60, h: 80 }, cond('pc/manual/warn-title', 72, { weight: 900, align: 'left', tracking: 0.1 })));
    drawFitted(p, fitText(p, MANUAL.warn, { x: ML + 30, y: y + 110, w: CW - 60, h: h - 130 }, body('pc/manual/warn', 38, { align: 'left', weight: 700 })));
  });
  B('warn', ML, 1160, CW, 330);
  return mkTexture(cv);
}

function leftPage(boxes: Record<string, UVBox>) {
  const [cv, c] = mkCanvas(PX, PY);
  paper(c, 43, false);
  const W = PX, H = PY;
  const B = (name: string, x: number, y: number, w: number, h: number) => (boxes[name] = { u0: x / W, v0: y / H, u1: (x + w) / W, v1: (y + h) / H });
  const ML = 90, MR = 130, CW = W - ML - MR;
  // FIG 4-3: one atom splits, its sparks split the next ones a millionth of a second later; one slow spark waits
  const atoms: [number, number, number][] = []; // x, y, gen
  const fy = 330;
  atoms.push([ML + 120, fy + 170, 0]);
  for (let g = 1; g <= 3; g++) {
    const n = 2 ** g;
    for (let k = 0; k < n; k++) atoms.push([ML + 120 + g * 300, fy + 170 + (k - (n - 1) / 2) * (300 / n) * 1.25, g]);
  }
  const parent = (i: number) => {
    const [, , g] = atoms[i];
    if (g === 0) return -1;
    const idxInGen = atoms.slice(0, i).filter((a) => a[2] === g).length;
    const start = atoms.findIndex((a) => a[2] === g - 1);
    return start + Math.floor(idxInGen / 2);
  };
  plate(c, INK, { x: 0, y: 0 }, (p) => {
    drawFitted(p, fitText(p, MANUAL.folioL, { x: ML, y: 60, w: 140, h: 40 }, cond('pc/manual/folio-l', 34, { align: 'left' })));
    drawFitted(p, fitText(p, MANUAL.chapter, { x: W - MR - CW * 0.7, y: 60, w: CW * 0.7, h: 40 }, cond('pc/manual/head-l', 34, { align: 'right', tracking: 0.08 })));
    p.fillRect(ML, 108, CW, 3);
    drawFitted(p, fitText(p, MANUAL.fig1, { x: ML, y: 160, w: CW, h: 60 }, cond('pc/manual/fig1', 50, { align: 'left', tracking: 0.04 })));
    // atoms and sparks
    p.lineWidth = 3;
    for (let i = 0; i < atoms.length; i++) {
      const [x, y] = atoms[i];
      const pi = parent(i);
      if (pi >= 0) {
        const [px, py] = atoms[pi];
        p.beginPath();
        p.moveTo(px + 24, py);
        p.lineTo(x - 30, y);
        p.stroke();
        const a = Math.atan2(y - py, x - px);
        p.beginPath();
        p.moveTo(x - 30, y);
        p.lineTo(x - 30 - 18 * Math.cos(a - 0.4), y - 18 * Math.sin(a - 0.4));
        p.lineTo(x - 30 - 18 * Math.cos(a + 0.4), y - 18 * Math.sin(a + 0.4));
        p.closePath();
        p.fill();
      }
      p.beginPath();
      p.arc(x, y, 22, 0, 6.283);
      p.stroke();
      // the split: a jagged crack across the atom
      p.beginPath();
      p.moveTo(x - 10, y - 18);
      p.lineTo(x + 4, y - 4);
      p.lineTo(x - 4, y + 5);
      p.lineTo(x + 9, y + 19);
      p.stroke();
    }
    // the time gaps between generations
    for (let g = 0; g < 3; g++) {
      const x0 = ML + 120 + g * 300 + 30, x1 = x0 + 240;
      p.fillRect(x0, fy + 430, x1 - x0, 2);
      p.fillRect(x0, fy + 420, 2, 22);
      p.fillRect(x1, fy + 420, 2, 22);
    }
    drawFitted(p, fitText(p, MANUAL.fig1Gap, { x: ML + 150, y: fy + 448, w: 720, h: 44 }, body('pc/manual/fig1-gap', 30, { align: 'left', tracking: 0.06 })));
    B('fig1', ML, 160, CW, 560);
    // FIG 4-4: the chain marching off the page
    const y2 = 860;
    drawFitted(p, fitText(p, MANUAL.fig2, { x: ML, y: y2, w: CW, h: 60 }, cond('pc/manual/fig2', 50, { align: 'left', tracking: 0.04 })));
    for (let g = 0; g < 7; g++) {
      const n = Math.min(2 ** g, 16);
      const x = ML + 60 + g * 165;
      for (let k = 0; k < n; k++) {
        const y = y2 + 200 + (k - (n - 1) / 2) * Math.min(26, 200 / n);
        p.beginPath();
        p.arc(x, y, Math.max(4, 11 - g), 0, 6.283);
        p.fill();
      }
      if (g < 6) {
        p.fillRect(x + 22, y2 + 199, 110, 3);
        p.beginPath();
        p.moveTo(x + 140, y2 + 200);
        p.lineTo(x + 122, y2 + 190);
        p.lineTo(x + 122, y2 + 210);
        p.fill();
      }
    }
    drawFitted(p, fitText(p, MANUAL.fig2More + ' →', { x: W - MR - 260, y: y2 + 320, w: 260, h: 44 }, body('pc/manual/fig2-more', 32, { align: 'right' })));
    B('fig2', ML, y2, CW, 380);
    // TABLE 4-1
    const ty = 1300;
    drawFitted(p, fitText(p, MANUAL.table, { x: ML, y: ty, w: CW, h: 60 }, cond('pc/manual/table', 52, { align: 'left', tracking: 0.04 })));
    const colX = [ML, ML + 300, ML + 640, W - MR];
    const rowY = [ty + 80, ty + 160, ty + 330, ty + 500];
    p.fillRect(ML, rowY[0], CW, 4);
    p.fillRect(ML, rowY[1], CW, 2);
    p.fillRect(ML, rowY[2], CW, 2);
    p.fillRect(ML, rowY[3], CW, 4);
    for (let k = 0; k < 3; k++)
      drawFitted(p, fitText(p, MANUAL.cols[k], { x: colX[k] + 8, y: rowY[0] + 8, w: colX[k + 1] - colX[k] - 16, h: 66 }, body(`pc/manual/col${k}`, 26, { align: 'left', tracking: 0.04 })));
    for (let r = 0; r < 2; r++) {
      const [a, b, what] = MANUAL.rows[r];
      const y = rowY[r + 1];
      const h = rowY[r + 2] - y;
      if (r === 0) drawFitted(p, fitText(p, a, { x: colX[0] + 8, y: y + 10, w: colX[1] - colX[0] - 16, h: h - 20 }, cond(`pc/manual/r${r}a`, 110, { align: 'left', valign: 'middle', maxLines: 1 })));
      drawFitted(p, fitText(p, b, { x: colX[1] + 8, y: y + 10, w: colX[2] - colX[1] - 16, h: h - 20 }, cond(`pc/manual/r${r}b`, 110, { align: 'left', valign: 'middle', maxLines: 1 })));
      drawFitted(p, fitText(p, what, { x: colX[2] + 8, y: y + 14, w: colX[3] - colX[2] - 16, h: h - 28 }, body(`pc/manual/r${r}c`, 30, { align: 'left', valign: 'middle' })));
    }
    B('table', ML, ty, CW, 520);
    B('tableRow1', ML, rowY[1], CW, rowY[2] - rowY[1]);
    B('tableRow2', ML, rowY[2], CW, rowY[3] - rowY[2]);
    B('lineNum', colX[0], rowY[2] + 20, colX[1] - colX[0] - 30, rowY[3] - rowY[2] - 40);
  });
  // the red plate: the slow spark in FIG 4-3, 10,065 and the red line under the table
  plate(c, RED, MISREG, (p) => {
    const sx = ML + 120 + 300 + 60, sy = fy + 170 - 120;
    p.beginPath();
    p.arc(sx, sy, 16, 0, 6.283);
    p.fill();
    p.lineWidth = 3;
    p.setLineDash([10, 8]);
    p.beginPath();
    p.arc(sx, sy, 34, 0, 6.283);
    p.stroke();
    p.setLineDash([]);
    drawFitted(p, fitText(p, MANUAL.fig1Slow, { x: sx + 48, y: sy - 26, w: 520, h: 50 }, body('pc/manual/fig1-slow', 30, { align: 'left' })));
    const ty = 1300;
    const y = ty + 330;
    drawFitted(p, fitText(p, MANUAL.rows[1][0], { x: ML + 8, y: y + 10, w: 284, h: 150 }, cond('pc/manual/r1a', 110, { align: 'left', valign: 'middle', maxLines: 1 })));
    halftone(p, ML, y, W - MR - ML, 170, 0.1);
    p.fillRect(ML, ty + 540, (W - MR - ML) * 0.55, 10);
    drawFitted(p, fitText(p, MANUAL.redLine, { x: ML + (W - MR - ML) * 0.57, y: ty + 520, w: (W - MR - ML) * 0.43, h: 50 }, cond('pc/manual/redline', 46, { align: 'left', weight: 900, maxLines: 1 })));
  });
  B('redLine', ML, 1300 + 510, W - MR - ML, 70);
  return mkTexture(cv);
}

/** a red china-marker stroke: waxy, broken by the paper's tooth, a little wobbly */
function markerStroke(c: CanvasRenderingContext2D, pts: [number, number][], u: number, w: number, seed: number) {
  if (u <= 0) return;
  const n = pts.length;
  const lens = [0];
  for (let i = 1; i < n; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = lens[n - 1] * u;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let pass = 0; pass < 3; pass++) {
    c.strokeStyle = `rgba(200,40,30,${[0.55, 0.45, 0.85][pass]})`;
    c.lineWidth = w * [1, 0.7, 0.35][pass];
    c.beginPath();
    let started = false;
    for (let i = 0; i < n; i++) {
      if (lens[i] > L) break;
      const j = (h2(i, pass, seed) - 0.5) * w * 0.25;
      const [x, y] = pts[i];
      if (!started) {
        c.moveTo(x, y + j);
        started = true;
      } else c.lineTo(x, y + j);
    }
    c.stroke();
  }
  // tooth: knock speckles out
  c.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 300; k++) {
    const t = h2(k, 3, seed) * u;
    const i = Math.min(n - 1, Math.floor(t * (n - 1)));
    const [x, y] = pts[i];
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.fillRect(x + (h2(k, 4, seed) - 0.5) * 12, y + (h2(k, 5, seed) - 0.5) * w, 2, 1.5);
  }
  c.restore();
}

// ---------------------------------------------------------------- the slide rule
const SR = { L: 0.3, W: 0.036, T: 0.007, slideW: 0.012 };
function ruleTexture(kind: 'stator' | 'slide') {
  const W = 2400, H = kind === 'stator' ? 288 : 96;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#EDE6D2';
  c.fillRect(0, 0, W, H);
  // yellowed celluloid grain
  for (let k = 0; k < 4000; k++) {
    c.fillStyle = `rgba(120,100,60,${0.04 * h2(k, 1, H)})`;
    c.fillRect(h2(k, 2, H) * W, h2(k, 3, H) * H, 3, 1);
  }
  const x0 = 140, x1 = W - 100, S = x1 - x0;
  c.fillStyle = INK;
  c.strokeStyle = INK;
  const scale = (yBase: number, dir: 1 | -1, decades: number, label: string) => {
    c.font = '700 30px "Big Shoulders Display"';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(label, 40, yBase + dir * 18);
    for (let d = 0; d < decades; d++)
      for (let m = 100; m < 1000; m += m < 200 ? 2 : m < 500 ? 5 : 10) {
        const v = m / 100;
        const x = x0 + ((Math.log10(v) + d) / decades) * S;
        const major = m % 100 === 0, half = m % 50 === 0;
        const len = major ? 30 : half ? 22 : 13;
        c.lineWidth = major ? 3 : 1.6;
        c.beginPath();
        c.moveTo(x, yBase);
        c.lineTo(x, yBase + dir * len);
        c.stroke();
        if (major) {
          c.font = '700 26px "Big Shoulders Display"';
          c.textAlign = 'center';
          c.fillText(String(m / 100), x, yBase + dir * 46);
        }
      }
    const xe = x0 + S;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(xe, yBase);
    c.lineTo(xe, yBase + dir * 30);
    c.stroke();
  };
  if (kind === 'stator') {
    scale(4, 1, 2, 'A');
    scale(H - 4, -1, 1, 'D');
    c.font = '500 18px "Martian Mono"';
    c.textAlign = 'right';
    c.fillText(MANUAL.rule, W - 30, H / 2 - 50);
  } else {
    scale(2, 1, 2, 'B');
    scale(H - 2, -1, 1, 'C');
  }
  return mkTexture(cv);
}

export class PcManual {
  readonly group = new THREE.Group();
  readonly boxes: Record<string, UVBox> = {};
  private marks: Mark[] = [];
  private markCanvas: Record<Page, [HTMLCanvasElement, CanvasRenderingContext2D]>;
  private markTex: Record<Page, THREE.CanvasTexture>;
  private lastKey = '';
  private pages: Record<Page, THREE.Mesh> = {} as never;
  private slideMesh!: THREE.Mesh;
  private cursorG = new THREE.Group();
  readonly rule = new THREE.Group();
  private slides: { t0: number; t1: number; from: number; to: number }[] = [];
  private cursors: { t0: number; t1: number; from: number; to: number }[] = [];

  static async create(cin: Cinema) {
    await fontsReady();
    return new PcManual(cin);
  }

  private constructor(cin: Cinema) {
    const env = cin.envMap;
    const texR = rightPage(this.boxes);
    const texL = leftPage(this.boxes);
    this.markCanvas = { L: mkCanvas(PX, PY), R: mkCanvas(PX, PY) };
    this.markTex = { L: mkTexture(this.markCanvas.L[0]), R: mkTexture(this.markCanvas.R[0]) };
    // the binder board under the pages
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(PW * 2 + 0.03, PH + 0.02, 0.008),
      new THREE.MeshStandardMaterial({ color: '#33403B', roughness: 0.9, envMap: env, envMapIntensity: 0.05 }),
    );
    board.position.z = -0.006;
    this.group.add(board);
    // the pages, lifting toward the gutter
    for (const pg of ['L', 'R'] as Page[]) {
      const geo = new THREE.PlaneGeometry(PW, PH, 48, 6);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + (pg === 'L' ? -PW / 2 : PW / 2);
        const d = Math.abs(x);
        const z = 0.011 * Math.exp(-d / 0.022) + 0.0025 * Math.sin((d / PW) * Math.PI) + 0.0006 * Math.sin(pos.getY(i) * 30 + d * 20);
        pos.setXYZ(i, x, pos.getY(i), z);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: pg === 'L' ? texL : texR, roughness: 0.88, envMap: env, envMapIntensity: 0.04 }));
      this.group.add(m);
      this.pages[pg] = m;
      {
        const mk = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.markTex[pg], transparent: true, roughness: 0.55, envMap: env, envMapIntensity: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        mk.renderOrder = 2;
        this.group.add(mk);
      }
    }
    // the rings in the gutter
    const chrome = new THREE.MeshStandardMaterial({ color: '#cfd2d4', metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 0.8 });
    for (const v of [0.2, 0.5, 0.8]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0016, 10, 40, Math.PI), chrome);
      ring.rotation.set(0, Math.PI / 2, 0);
      ring.rotation.order = 'YXZ';
      ring.position.set(0, PH / 2 - v * PH, 0.0);
      this.group.add(ring);
    }
    // the slide rule, across the foot of the left page
    const cell = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: ruleTexture('stator'), roughness: 0.35, clearcoat: 0.6, envMap: env, envMapIntensity: 0.3 });
    const wood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.6, envMap: env, envMapIntensity: 0.1 });
    const stator = new THREE.Mesh(new THREE.BoxGeometry(SR.L, SR.W, SR.T), [wood, wood, wood, wood, cell, wood]);
    this.rule.add(stator);
    // the groove (dark) where the slide runs
    const groove = new THREE.Mesh(new THREE.PlaneGeometry(SR.L, SR.slideW + 0.002), new THREE.MeshStandardMaterial({ color: '#2a1d14', roughness: 0.8 }));
    groove.position.z = SR.T / 2 + 0.0002;
    this.rule.add(groove);
    const slideMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: ruleTexture('slide'), roughness: 0.35, clearcoat: 0.6, envMap: env, envMapIntensity: 0.3 });
    this.slideMesh = new THREE.Mesh(new THREE.BoxGeometry(SR.L, SR.slideW, 0.002), [wood, wood, wood, wood, slideMat, wood]);
    this.slideMesh.position.z = SR.T / 2 + 0.0008;
    this.rule.add(this.slideMesh);
    // the cursor: a clear window with a red hairline, metal end clips
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, SR.W + 0.006, 0.0015),
      new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMap: env, envMapIntensity: 0.7, clearcoat: 1 }),
    );
    glass.position.z = SR.T / 2 + 0.003;
    this.cursorG.add(glass);
    const hair = new THREE.Mesh(new THREE.PlaneGeometry(0.0005, SR.W + 0.004), new THREE.MeshBasicMaterial({ color: PC.red }));
    hair.position.z = SR.T / 2 + 0.0038;
    this.cursorG.add(hair);
    for (const s of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.004, SR.T + 0.005), chrome);
      clip.position.set(0, s * (SR.W / 2 + 0.003), 0.001);
      this.cursorG.add(clip);
    }
    this.rule.add(this.cursorG);
    this.rule.position.set(-PW * 0.47, -PH * 0.5 + 0.004, 0.0075);
    this.rule.rotation.z = 0.035;
    this.group.add(this.rule);
    this.slideTo(0.12);
    this.cursorTo(0.3);
    // A's room shadows: the binder and the rule cast; everything opaque receives
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const opaque = mats.every((x) => !x.transparent && x.blending === THREE.NormalBlending);
      m.receiveShadow = opaque;
      m.castShadow = opaque;
    });
  }

  /** lie open on A's sloped desk at board x, s (0 = the top edge by the board, 1 = the front edge) */
  placeOnDesk(room: PcRoom, x: number, s: number) {
    const p = room.deskPoint(x, s, 0.004);
    const n = room.deskNormal().normalize();
    const ux = new THREE.Vector3(1, 0, 0);
    const uy = new THREE.Vector3().crossVectors(n, ux).normalize(); // up the page = toward the board
    this.group.matrixAutoUpdate = true;
    const m = new THREE.Matrix4().makeBasis(ux, uy, n);
    this.group.quaternion.setFromRotationMatrix(m);
    this.group.position.copy(p);
    this.group.updateMatrixWorld(true);
  }

  mark(m: Mark) {
    this.marks.push(m);
    return this;
  }
  slide(t0: number, t1: number, from: number, to: number) {
    this.slides.push({ t0, t1, from, to });
    return this;
  }
  cursor(t0: number, t1: number, from: number, to: number) {
    this.cursors.push({ t0, t1, from, to });
    return this;
  }
  private slideTo(u: number) {
    this.slideMesh.position.x = (u - 0.12) * SR.L * 0.5;
  }
  private cursorTo(u: number) {
    this.cursorG.position.x = (u - 0.5) * SR.L * 0.9;
  }

  /** a world point on a page (u 0..1 left→right, v 0..1 top→bottom) */
  at(page: Page, u: number, v: number) {
    const x = (page === 'L' ? -PW : 0) + u * PW;
    const y = PH / 2 - v * PH;
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(new THREE.Vector3(x, y, 0.004));
  }
  /** the centre of a named box */
  boxAt(page: Page, name: string) {
    const b = this.boxes[name];
    return this.at(page, (b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2);
  }
  /** the page's normal in world space */
  normal() {
    return new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
  }

  /** once per frame: redraw the marks layer if any mark changed */
  prepare(t: number) {
    const us = this.marks.map((m) => minJerk(seg(t, m.t0, m.t1)));
    const key = us.map((u) => u.toFixed(3)).join(',');
    if (key === this.lastKey) return;
    this.lastKey = key;
    for (const pg of ['L', 'R'] as Page[]) this.markCanvas[pg][1].clearRect(0, 0, PX, PY);
    this.marks.forEach((m, i) => {
      const c = this.markCanvas[m.page][1];
      const b = m.box;
      const x0 = b.u0 * PX, x1 = b.u1 * PX, y0 = b.v0 * PY, y1 = b.v1 * PY;
      const pts: [number, number][] = [];
      if (m.kind === 'underline') {
        for (let k = 0; k <= 40; k++) pts.push([x0 - 10 + (x1 - x0 + 20) * (k / 40), y1 + 14 + Math.sin(k * 0.4) * 2 - (k / 40) * 6]);
        markerStroke(c, pts, us[i], 16, i + 1);
      } else if (m.kind === 'circle') {
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 30, ry = (y1 - y0) / 2 + 24;
        for (let k = 0; k <= 60; k++) {
          const a = -2.2 + (k / 60) * Math.PI * 2.15;
          pts.push([cx + Math.cos(a) * rx * (1 + 0.03 * Math.sin(k)), cy + Math.sin(a) * ry]);
        }
        markerStroke(c, pts, us[i], 12, i + 1);
      } else {
        pts.push([x1 + 20, y0 + (y1 - y0) * 0.5], [x1 + 40, y1], [x1 + 90, y0 - 10]);
        markerStroke(c, pts, us[i], 12, i + 1);
      }
    });
    this.markTex.L.needsUpdate = true;
    this.markTex.R.needsUpdate = true;
  }

  update(t: number) {
    let su = 0.12;
    for (const s of this.slides) if (t >= s.t0) su = s.from + (s.to - s.from) * minJerk(seg(t, s.t0, s.t1));
    this.slideTo(su);
    let cu = 0.3;
    for (const s of this.cursors) if (t >= s.t0) cu = s.from + (s.to - s.from) * minJerk(seg(t, s.t0, s.t1));
    this.cursorTo(cu);
  }
}
