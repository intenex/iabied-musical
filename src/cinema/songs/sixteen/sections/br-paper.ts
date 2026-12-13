import * as THREE from 'three';
import { FONT_BYTES, glyphIndex } from '../../../heroes/sh-log-font.ts';
import { CJK_LOG, cjkPrints, cjkGlyph, cellSpans, offFace, halfWidth } from '../../../heroes/sh-log.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { SH } from '../palette.ts';

/**
 * Paper for the bridge's props (builder E): green-bar printout sheets typed in
 * THE LOG's own 9-pin dot-matrix font (B's sh-log-font.ts, drawn dot by dot
 * with ribbon ink that varies), rubber stamps, and grease pencil. Canvas 2D,
 * drawn once at setup. Words come from copy.ts (BR); nothing here is a string
 * a viewer reads.
 */

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** a green-bar form: pale green bands every three lines, tractor holes, a perforation along the top and bottom */
export interface FormOpts {
  /** canvas px per mm */
  ppm: number;
  /** form width and height (mm); 377.8 × 279.4 = 14 7/8 × 11 in */
  w?: number;
  h?: number;
  /** torn (ragged) top edge instead of a clean perforation */
  tornTop?: boolean;
}

export const FORM = { w: 377.825, h: 279.4, strip: 12.7, lp: 25.4 / 6, cw: 2.54, top: 6 };

export function drawForm(c: CanvasRenderingContext2D, o: FormOpts) {
  const W = (o.w ?? FORM.w) * o.ppm;
  const H = (o.h ?? FORM.h) * o.ppm;
  const p = o.ppm;
  // stock: off-white with fibre
  c.fillStyle = SH.paper;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(90,100,80,${0.02 + 0.03 * h1(i)})`;
    c.fillRect(h1(i * 3.1) * W, h1(i * 7.3) * H, 1 + h1(i * 1.7) * 6 * p * 0.2, 1);
  }
  // green bars: three lines green, three lines white, inside the tractor strips
  const lpx = FORM.lp * p;
  c.fillStyle = SH.bar;
  for (let k = 0; k * lpx < H; k += 6) c.fillRect(FORM.strip * p, (k + 3) * lpx, W - 2 * FORM.strip * p, 3 * lpx);
  // the tractor strips: a perforation line and round holes every 1/2 in
  c.strokeStyle = 'rgba(60,70,60,0.35)';
  c.setLineDash([2 * p, 1.2 * p]);
  c.lineWidth = Math.max(1, 0.2 * p);
  for (const x of [FORM.strip * p, W - FORM.strip * p]) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  c.setLineDash([]);
  for (let y = 6.35 * p; y < H; y += 12.7 * p)
    for (const x of [6.35 * p, W - 6.35 * p]) {
      c.fillStyle = 'rgba(12,14,12,1)';
      c.beginPath();
      c.arc(x, y, 2 * p, 0, Math.PI * 2);
      c.fill();
    }
  // tear line along the bottom (and a ragged tear on top if asked)
  c.strokeStyle = 'rgba(60,70,60,0.4)';
  c.setLineDash([1.5 * p, 1 * p]);
  c.beginPath();
  c.moveTo(0, H - 0.5);
  c.lineTo(W, H - 0.5);
  c.stroke();
  c.setLineDash([]);
  if (o.tornTop) {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.moveTo(0, 0);
    for (let x = 0; x <= W; x += 3 * p) c.lineTo(x, (0.4 + h1(x * 0.37) * 1.2) * p);
    c.lineTo(W, 0);
    c.closePath();
    c.fill();
    c.restore();
  }
}

/**
 * Types `text` in the 9-pin draft font at column `col`, tape line `line` (0 = the form's first line). Dots are
 * soft round ink marks; the ribbon's ink varies along the line (`ink` 0..1 overall).
 */
export function typeLine(c: CanvasRenderingContext2D, ppm: number, text: string, line: number, col = 0, o: { ink?: number; bold?: boolean; seed?: number; wide?: boolean; tall?: boolean } = {}) {
  const p = ppm;
  // the printer's expanded modes: double width (each column fired twice) and double height (two passes)
  const cw = FORM.cw * p * (o.wide ? 2 : 1);
  const dx = cw / 6;
  const dy = (25.4 / 72) * p * (o.tall ? 2 : 1);
  const x0 = (FORM.strip + 2.5) * p + col * cw;
  const y0 = (line + (o.tall ? 1 : 0.5)) * FORM.lp * p - 3.5 * dy;
  const r = Math.max(0.55, 0.19 * p) * (o.tall ? 1.35 : 1);
  const ink = o.ink ?? 0.9;
  const seed = o.seed ?? 0;
  const wob = (h1(line * 3.7 + seed) - 0.5) * 0.25 * p;
  // CJK_LOG (heroes/sh-log.ts; `&cjklog10=0` = as it was): in ja and zh-Hans a character the 9-pin face lacks prints as
  // the log prints it, a full-width cell of the same dot matrix (two columns; the solid script's marked spaces take none)
  const cs = [...text];
  const cjk = cjkPrints() && cs.some(offFace);
  let at: number[] | null = null;
  if (cjk) {
    let k = 0;
    at = cellSpans(cs).map((n) => ((k += n), k - n));
  }
  cs.forEach((ch, i0) => {
    const i = at ? at[i0] : i0;
    if (cjk && offFace(ch)) {
      const D = CJK_LOG.dots;
      const hw = halfWidth(ch);
      const px = CJK_LOG.pitch * p * (o.wide ? 2 : 1);
      const py = CJK_LOG.pitch * p * (o.tall ? 2 : 1);
      const rc = r * (CJK_LOG.dotR / 0.235);
      const cx = x0 + i * cw + 2 * dx + (hw ? 0 : cw / 2);
      const cy = y0 + 3.5 * dy + wob;
      const bits = cjkGlyph(ch);
      const ri = ink * (0.78 + 0.22 * Math.sin(i0 * 0.37 + line * 1.3 + seed));
      for (let j = 0; j < D; j++)
        for (let k = 0; k < (hw ? D / 2 : D); k++) {
          if (!bits[j * D + k]) continue;
          const x = cx + (k - ((hw ? D / 2 : D) - 1) / 2) * px + (h1(i * 13 + j * 7 + k) - 0.5) * 0.08 * p;
          const y = cy + (j - (D - 1) / 2) * py;
          const a = ri * (0.7 + 0.3 * h1(i * 31 + j * 5 + k * 3 + line));
          c.fillStyle = `rgba(26,29,26,${a.toFixed(3)})`;
          c.beginPath();
          c.arc(x, y, rc, 0, Math.PI * 2);
          c.fill();
          if (o.bold || o.wide) {
            c.beginPath();
            c.arc(x + px * 0.5, y, rc, 0, Math.PI * 2);
            c.fill();
          }
        }
      return;
    }
    const g = glyphIndex(ch);
    if (!g) return;
    const ri = ink * (0.78 + 0.22 * Math.sin(i * 0.37 + line * 1.3 + seed));
    for (let col2 = 0; col2 < 5; col2++) {
      const bits = FONT_BYTES[g * 5 + col2];
      for (let row = 0; row < 8; row++) {
        if (!((bits >> row) & 1)) continue;
        const x = x0 + i * cw + col2 * dx + (h1(i * 13 + row * 7 + col2) - 0.5) * 0.12 * p;
        const y = y0 + row * dy + wob;
        const a = ri * (0.7 + 0.3 * h1(i * 31 + row * 5 + col2 * 3 + line));
        c.fillStyle = `rgba(26,29,26,${a.toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        if (o.bold || o.wide) {
          c.beginPath();
          c.arc(x + dx * 0.5, y, r, 0, Math.PI * 2);
          c.fill();
        }
        if (o.tall) {
          c.beginPath();
          c.arc(x, y + dy * 0.5, r, 0, Math.PI * 2);
          c.fill();
          if (o.wide) {
            c.beginPath();
            c.arc(x + dx * 0.5, y + dy * 0.5, r, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    }
  });
}

/**
 * A rubber stamp: `text` in a rounded frame, green ink with the gaps and blots of a real stamp, rotated. Laid out
 * in its box with kit/fit.ts.
 */
export function stamp(c: CanvasRenderingContext2D, text: string, cx: number, cy: number, w: number, h: number, rot: number, id: string, color = '#1E9E4A', seed = 0) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  const ink = document.createElement('canvas');
  ink.width = Math.ceil(w + 20);
  ink.height = Math.ceil(h + 20);
  const k = ink.getContext('2d')!;
  k.translate(10, 10);
  k.strokeStyle = color;
  k.fillStyle = color;
  k.lineWidth = Math.max(3, h * 0.07);
  const rr = h * 0.18;
  k.beginPath();
  k.roundRect(k.lineWidth / 2, k.lineWidth / 2, w - k.lineWidth, h - k.lineWidth, rr);
  k.stroke();
  const r = fitText(k, text, { x: h * 0.12, y: h * 0.1, w: w - h * 0.24, h: h * 0.8 }, { id, family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.8, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1, padding: 2 });
  drawFitted(k, r);
  // the rubber's texture: knock out specks and a dry edge
  k.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) {
    const a = 0.25 + 0.6 * h1(i * 1.9 + seed);
    k.fillStyle = `rgba(0,0,0,${a})`;
    k.beginPath();
    k.arc(h1(i * 3.3 + seed) * w, h1(i * 5.7 + seed) * h, 0.5 + h1(i * 7.1) * 2.2, 0, Math.PI * 2);
    k.fill();
  }
  const dry = k.createLinearGradient(0, 0, w, 0);
  dry.addColorStop(0, 'rgba(0,0,0,0)');
  dry.addColorStop(0.8, 'rgba(0,0,0,0.05)');
  dry.addColorStop(1, 'rgba(0,0,0,0.45)');
  k.fillStyle = dry;
  k.fillRect(-10, -10, w + 20, h + 20);
  c.globalAlpha = 0.88;
  c.drawImage(ink, -w / 2 - 10, -h / 2 - 10);
  c.restore();
}

/** a grease-pencil tick (✓) drawn as a waxy stroke; `u` 0..1 how much of it is drawn (for write-on) */
export function greaseTick(c: CanvasRenderingContext2D, x: number, y: number, s: number, u = 1, color = '#2BD46A') {
  const pts: [number, number][] = [
    [-0.5, 0.0],
    [-0.15, 0.4],
    [0.55, -0.55],
  ];
  const L1 = Math.hypot(0.35, 0.4);
  const L2 = Math.hypot(0.7, 0.95);
  const total = L1 + L2;
  const d = u * total;
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let pass = 0; pass < 3; pass++) {
    c.globalAlpha = 0.55 + 0.15 * pass;
    c.lineWidth = s * (0.12 - pass * 0.025);
    c.beginPath();
    c.moveTo(pts[0][0] * s + pass, pts[0][1] * s);
    if (d <= L1) {
      const f = d / L1;
      c.lineTo((pts[0][0] + (pts[1][0] - pts[0][0]) * f) * s, (pts[0][1] + (pts[1][1] - pts[0][1]) * f) * s);
    } else {
      c.lineTo(pts[1][0] * s, pts[1][1] * s);
      const f = (d - L1) / L2;
      c.lineTo((pts[1][0] + (pts[2][0] - pts[1][0]) * f) * s, (pts[1][1] + (pts[2][1] - pts[1][1]) * f) * s + pass * 0.5);
    }
    c.stroke();
  }
  c.restore();
}

/** a canvas texture helper (sRGB, anisotropic) */
export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
