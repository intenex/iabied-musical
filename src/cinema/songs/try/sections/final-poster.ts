import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, fontString, type FitResult } from '../../../kit/fit.ts';
import { hasCJK } from '../../../kit/i18n.ts';
import { seg, smooth, clamp01 } from '../../../kit/anim.ts';
import { FT } from '../palette.ts';
import { SHARED, FINAL } from '../copy.ts';
import { rng, roughen, canvas, texOf } from './br-art.ts';

/**
 * THE POSTER (builder E; the final's a cappella line, "NOBODY SHOULD BE ALLOWED TO TRY!"): the notebook page
 * that the red flooded becomes a constructivist poster, printed white on red, one word per beat. Its matter is
 * a real print: the red laid on the squared paper (the grid still prints through it), the words knocked out to
 * the paper (with the black keyline a hair out of register), a black diagonal wedge and darker red rays from the
 * corner, a halftone loud-hailer (the book raising its voice), a black footer band with the colophon
 * (PRINT RUN: 1 OF 1), and a typed slip taped on: THE BOOK USUALLY AVOIDS SHOUTING. HERE IT SHOUTS.
 * Big, clean, certain; never a tantrum.
 *
 *   drawPoster(W, H, layout, o)   the poster as a canvas: 'land' (16:9), 'port' (9:16) or 'a4' (the copy the copier
 *                                 scans); o.words = how many words are printed (6 = all), o.note
 *   const P = await Poster.create(cin)       both aspects built; the words as separate knock-out planes
 *   P.pose(cin, t, words[], noteT)           the word planes slam on their onsets (song seconds)
 *   P.group                                  the sheet faces +z, centred at the origin, filling the frame from
 *                                            P.camDist with fov P.fov (cin.shot from (0, 0, P.camDist))
 */

const PAPER = FT.paper;
const RED = FT.gap;
const BLACK = '#121012';
/** the words' tilt: one shared diagonal, every row and the black band on it */
const TILT = -0.07;

type Rect = [number, number, number, number];
/** one row of the poster: every row's ink is centred on the sheet's axis (x = 0.5), on the shared tilt */
interface RowSpec {
  /** the words in this row, left to right (indices into SHARED.poster) and how each prints */
  words: { i: number; ink: 'paper' | 'black'; disc?: boolean }[];
  /** the row's cap band: its centre and cap height (fractions of the sheet's height) */
  cy: number;
  cap: number;
  /** the widest the row may run (fraction of the sheet's width); a longer word (or another language) shrinks the row */
  maxW: number;
  /** the space between its words (x the row's cap height) */
  gap?: number;
}
interface PosterLayout {
  rows: RowSpec[];
  /** the typed slip and the loud-hailer (x, y, w, h fractions of the sheet); the A4 copy has neither */
  note?: Rect;
  hailer?: Rect;
  /** the black footer band's top; the A4 copy has none */
  band?: number;
  /** the black band behind this row (index into rows), the row's height x this thick */
  wedge: { row: number; thick: number };
}
/** the disc round TO: its diameter as a share of its row's cap height, and TO's cap height as a share of the disc */
const DISC = { d: 0.72, cap: 0.42 };
/** where the poster's words sit, per sheet. Sweep 8 (the user: "The To in the Nobody should be allowed to try isn't
 *  centered"): each word was fitted left into its own free rect, so TO sat off its disc's centre, the disc floated out
 *  at the end of ALLOWED and BE's foot ran into the black wedge. Now four rows, each row's INK centred on the sheet's
 *  axis, TO centred in its disc on both axes, the black band centred behind ALLOWED and parallel to it. 'a4' is the copy
 *  the copier scans (the final's F1, F2, F6): red prints as black toner there, so every word is paper (black words
 *  vanished: the copy read NOBODY … ALLOWED … TRY); its top is kept clear for the hook and its foot for the NOBODY stamp */
export const LAYOUT: Record<'land' | 'port' | 'a4', PosterLayout> = {
  land: {
    rows: [
      { words: [{ i: 0, ink: 'paper' }], cy: 0.175, cap: 0.215, maxW: 0.7 },
      { words: [{ i: 1, ink: 'black' }, { i: 2, ink: 'black' }], cy: 0.331, cap: 0.066, maxW: 0.5, gap: 0.5 },
      { words: [{ i: 3, ink: 'paper' }], cy: 0.48, cap: 0.135, maxW: 0.7 },
      { words: [{ i: 4, ink: 'black', disc: true }, { i: 5, ink: 'paper' }], cy: 0.745, cap: 0.24, maxW: 0.5, gap: 0.14 },
    ],
    note: [0.755, 0.665, 0.195, 0.145],
    hailer: [0.05, 0.655, 0.215, 0.235],
    band: 0.905,
    wedge: { row: 2, thick: 1.4 },
  },
  port: {
    rows: [
      { words: [{ i: 0, ink: 'paper' }], cy: 0.135, cap: 0.16, maxW: 0.88 },
      { words: [{ i: 1, ink: 'black' }, { i: 2, ink: 'black' }], cy: 0.262, cap: 0.066, maxW: 0.8, gap: 0.5 },
      { words: [{ i: 3, ink: 'paper' }], cy: 0.385, cap: 0.128, maxW: 0.88 },
      { words: [{ i: 4, ink: 'black', disc: true }, { i: 5, ink: 'paper' }], cy: 0.585, cap: 0.185, maxW: 0.88, gap: 0.14 },
    ],
    note: [0.52, 0.775, 0.42, 0.09],
    hailer: [0.06, 0.75, 0.38, 0.135],
    band: 0.91,
    wedge: { row: 2, thick: 1.4 },
  },
  a4: {
    rows: [
      { words: [{ i: 0, ink: 'paper' }], cy: 0.28, cap: 0.125, maxW: 0.8 },
      { words: [{ i: 1, ink: 'paper' }, { i: 2, ink: 'paper' }], cy: 0.392, cap: 0.05, maxW: 0.8, gap: 0.5 },
      { words: [{ i: 3, ink: 'paper' }], cy: 0.487, cap: 0.095, maxW: 0.8 },
      { words: [{ i: 4, ink: 'black', disc: true }, { i: 5, ink: 'paper' }], cy: 0.625, cap: 0.135, maxW: 0.8, gap: 0.14 },
    ],
    wedge: { row: 2, thick: 1.4 },
  },
};
export type PosterSheet = keyof typeof LAYOUT;
const FACE = { family: 'Big Shoulders Display', weight: 900, tracking: -0.01 };

/** a word as placed: the font, its ink box, where its centre sits and its row's tilt */
interface Placed {
  i: number;
  ink: 'paper' | 'black';
  tilt: number;
  /** the word's centre on the sheet (px) */
  cx: number;
  cy: number;
  /** its box as laid in its row (px; the disc's diameter for TO) */
  w: number;
  h: number;
  size: number;
  disc?: number;
}

/** the ink box of a string in the poster's face (px, from the pen's start on the baseline) */
function inkOf(c: CanvasRenderingContext2D, text: string, size: number) {
  c.font = fontString(FACE, size);
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${FACE.tracking * size}px`;
  const m = c.measureText(text);
  return { l: m.actualBoundingBoxLeft ?? 0, r: m.actualBoundingBoxRight ?? m.width, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
}
const capOf = (c: CanvasRenderingContext2D, size: number) => inkOf(c, 'H', size).a;

/** lay the rows out on a W x H sheet: measured, so the ink of each row is centred on the axis in any language */
function placeWords(c: CanvasRenderingContext2D, W: number, H: number, layout: PosterSheet): Placed[] {
  const out: Placed[] = [];
  const unit = capOf(c, 100) / 100;
  for (const row of LAYOUT[layout].rows) {
    let cap = row.cap * H;
    const measure = (cp: number) => {
      const size = cp / unit;
      const items = row.words.map((w) => {
        const text = SHARED.poster[w.i].toUpperCase();
        if (w.disc) return { w, text, width: cp * DISC.d, size: (cp * DISC.d * DISC.cap) / unit };
        // a full-width script stands an em tall on the cap band: at the caps' size it outgrew the sheet's last row
        const sz = hasCJK(text) ? cp : size;
        const k = inkOf(c, text, sz);
        return { w, text, width: k.l + k.r, size: sz };
      });
      return { items, total: items.reduce((a, x) => a + x.width, 0) + (row.gap ?? 0) * cp * (items.length - 1) };
    };
    let lay = measure(cap);
    if (lay.total > row.maxW * W) {
      cap *= (row.maxW * W) / lay.total;
      lay = measure(cap);
    }
    let x = W / 2 - lay.total / 2;
    const rowY = row.cy * H;
    for (const it of lay.items) {
      const dx = x + it.width / 2 - W / 2;
      out[it.w.i] = {
        i: it.w.i,
        ink: it.w.ink,
        tilt: TILT,
        cx: W / 2 + Math.cos(TILT) * dx,
        cy: rowY + Math.sin(TILT) * dx,
        w: it.width,
        h: it.w.disc ? it.width : cap,
        size: it.size,
        disc: it.w.disc ? it.width / 2 : undefined,
      };
      x += it.width + (row.gap ?? 0) * cap;
    }
  }
  return out;
}

/** the red laid on squared paper: uneven ink, the grid printing through, paper grain */
function drawGround(c: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const r = rng(seed);
  c.fillStyle = RED;
  c.fillRect(0, 0, W, H);
  // ink density: soft mottling (a hand-fed press)
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * H, rad = (0.05 + r() * 0.2) * Math.max(W, H);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5;
    g.addColorStop(0, dark ? 'rgba(90,0,6,0.07)' : 'rgba(255,120,110,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // the engineer's grid under the red (5 mm squares, heavier every cm), printing through a little darker
  const step = Math.min(W, H) / 36;
  for (let i = 0; i * step < W + step; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(80,0,10,0.28)' : 'rgba(80,0,10,0.14)';
    c.fillRect(i * step, 0, i % 2 === 0 ? 2.2 : 1.2, H);
  }
  for (let j = 0; j * step < H + step; j++) {
    c.fillStyle = j % 2 === 0 ? 'rgba(80,0,10,0.28)' : 'rgba(80,0,10,0.14)';
    c.fillRect(0, j * step, W, j % 2 === 0 ? 2.2 : 1.2);
  }
}

/** rays from the lower-left corner in a deeper red */
function drawRays(c: CanvasRenderingContext2D, W: number, H: number) {
  c.save();
  c.fillStyle = 'rgba(120,8,14,0.55)';
  const ox = -W * 0.05, oy = H * 1.05;
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a0 = -Math.PI / 2 + (k / n) * (Math.PI / 2) + 0.03;
    const a1 = a0 + (Math.PI / 2 / n) * 0.45;
    const R = Math.hypot(W, H) * 1.2;
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(ox + Math.cos(a0) * R, oy + Math.sin(a0) * R);
    c.lineTo(ox + Math.cos(a1) * R, oy + Math.sin(a1) * R);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** the black band: straight across the sheet behind its row, on the rows' tilt, the row's word centred in it */
function drawWedge(c: CanvasRenderingContext2D, W: number, H: number, spec: PosterLayout['wedge'], layout: PosterSheet) {
  const row = LAYOUT[layout].rows[spec.row];
  const cap = (placeWords(c, W, H, layout)[row.words[0].i].h);
  c.save();
  c.fillStyle = BLACK;
  c.translate(W / 2, row.cy * H);
  c.rotate(TILT);
  c.fillRect(-W, (-cap * spec.thick) / 2, W * 2, cap * spec.thick);
  c.restore();
}

/** a loud-hailer in the corner, printed like the words: its cone knocked out to the paper, shaded with a black
 *  halftone, a black keyline, the bell's dark mouth toward the words and three shout lines out of it */
function drawHailer(c: CanvasRenderingContext2D, W: number, H: number, rect: Rect) {
  const [rx, ry, rw, rh] = rect;
  const x = rx * W, y = ry * H, w = rw * W, h = rh * H;
  const u = Math.min(W, H);
  // the cone, mouthpiece at lower-left, bell up-right, in the rect's own frame
  const ox = x + w * 0.1, oy = y + h * 0.88;
  const ang = -Math.atan2(h * 0.78, w * 0.8);
  const L = Math.hypot(w * 0.8, h * 0.78);
  const r0 = u * 0.022, r1 = Math.min(h, w) * 0.3;
  const cone = (g: CanvasRenderingContext2D) => {
    g.beginPath();
    g.moveTo(0, -r0);
    g.lineTo(L, -r1);
    g.lineTo(L, r1);
    g.lineTo(0, r0);
    g.closePath();
  };
  c.save();
  c.translate(ox, oy);
  c.rotate(ang);
  // the handle and the mouthpiece (behind the cone)
  c.fillStyle = BLACK;
  c.fillRect(L * 0.2, r0 * 0.6, L * 0.07, r1 * 0.95);
  c.fillRect(-u * 0.035, -r0 * 1.15, u * 0.04, r0 * 2.3);
  // the cone in paper, its lower side shaded by halftone dots (bigger toward the shadow edge)
  cone(c);
  c.fillStyle = PAPER;
  c.fill();
  c.save();
  cone(c);
  c.clip();
  c.fillStyle = BLACK;
  const cell = Math.max(5, Math.round(u / 120));
  for (let yy = -r1; yy <= r1; yy += cell)
    for (let xx = ((yy / cell) & 1) * cell * 0.5; xx <= L; xx += cell) {
      const half = r0 + (r1 - r0) * (xx / L);
      const v = yy / half; // -1 top … 1 bottom
      const k = clamp01((v - 0.05) / 0.95);
      if (k <= 0.02) continue;
      c.beginPath();
      c.arc(xx, yy, (cell / 2) * Math.min(1.15, 0.25 + k), 0, Math.PI * 2);
      c.fill();
    }
  c.restore();
  // the keyline, and the bell's mouth: a dark ellipse rimmed in paper
  cone(c);
  c.strokeStyle = BLACK;
  c.lineWidth = u * 0.007;
  c.lineJoin = 'round';
  c.stroke();
  c.beginPath();
  c.ellipse(L, 0, r1 * 0.32, r1, 0, 0, Math.PI * 2);
  c.fillStyle = BLACK;
  c.fill();
  c.lineWidth = u * 0.008;
  c.strokeStyle = PAPER;
  c.stroke();
  // shout lines out of the bell (paper, so they read on the red and on the wedge)
  c.strokeStyle = PAPER;
  c.lineCap = 'butt';
  c.lineWidth = u * 0.014;
  for (let k = -1; k <= 1; k++) {
    const a = k * 0.42;
    c.beginPath();
    c.moveTo(L + r1 * 0.45 + Math.cos(a) * r1 * 0.35, Math.sin(a) * r1 * 1.25);
    c.lineTo(L + r1 * 0.45 + Math.cos(a) * r1 * 1.05, Math.sin(a) * r1 * 1.9);
    c.stroke();
  }
  c.restore();
}

/** one poster word centred on the origin (the caller has moved to its centre and turned to its tilt): its ink centred
 *  on both axes (TO in the middle of its disc), knocked out to the paper with the black keyline a hair out of register */
function drawWord(c: CanvasRenderingContext2D, p: Placed, scale: number, id: string) {
  const text = SHARED.poster[p.i].toUpperCase();
  if (p.disc) {
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(0, 0, p.disc, 0, Math.PI * 2);
    c.fill();
  }
  const k = inkOf(c, text, p.size);
  const inkW = k.l + k.r;
  const cap = capOf(c, p.size);
  // drawFitted starts the ink at the line's x and sets the baseline at its y: the caps' band is centred, not the em box
  const r: FitResult = { id, size: p.size, font: fontString(FACE, p.size), tracking: FACE.tracking * p.size, overflow: false, box: { x: -p.w / 2, y: -p.h / 2, w: p.w, h: p.h }, lines: [{ text, x: -inkW / 2, y: cap / 2, w: inkW }] };
  const off = Math.max(2, 5 * scale);
  if (p.ink === 'paper') {
    c.fillStyle = BLACK;
    c.save();
    c.translate(off, off * 0.7);
    drawFitted(c, r);
    c.restore();
    c.fillStyle = PAPER;
    drawFitted(c, r);
  } else {
    c.fillStyle = BLACK;
    drawFitted(c, r);
  }
}

/** the typed slip, taped on */
export function drawNote(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, id: string) {
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate(0.035);
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = h * 0.08;
  c.shadowOffsetY = h * 0.03;
  c.fillStyle = '#F4F2EC';
  c.fillRect(-w / 2, -h / 2, w, h);
  c.shadowColor = 'transparent';
  c.fillStyle = BLACK;
  drawFitted(c, fitText(c, text, { x: -w / 2 + h * 0.12, y: -h / 2 + h * 0.08, w: w - h * 0.24, h: h * 0.84 }, { id, family: 'Martian Mono', weight: 500, maxSize: h * 0.3, minSize: 8, upper: true, align: 'left', valign: 'middle', lineHeight: 1.22, padding: 2 }));
  // masking tape at both top corners
  c.fillStyle = 'rgba(236,224,190,0.85)';
  for (const sx of [-1, 1]) {
    c.save();
    c.translate(sx * w * 0.47, -h / 2);
    c.rotate(sx * 0.6);
    c.fillRect(-h * 0.35, -h * 0.12, h * 0.7, h * 0.24);
    c.restore();
  }
  c.restore();
}

/** the poster as one canvas ('a4' is what the copier scans); words = how many are printed */
export function drawPoster(W: number, H: number, layout: PosterSheet, o: { words?: number; note?: boolean; seed?: number } = {}) {
  const { cv, c } = canvas(W, H);
  const L = LAYOUT[layout];
  const sc = Math.min(W, H) / 1350;
  drawGround(c, W, H, o.seed ?? 7);
  drawRays(c, W, H);
  drawWedge(c, W, H, L.wedge, layout);
  if (L.hailer) drawHailer(c, W, H, L.hailer);
  // the footer band: black, with the colophon at its right (the lyric sits in its middle)
  if (L.band !== undefined) {
    c.fillStyle = BLACK;
    c.fillRect(0, L.band * H, W, H - L.band * H);
    c.fillStyle = PAPER;
    drawFitted(c, fitText(c, FINAL.poster.colophon, { x: W * 0.72, y: L.band * H + (H - L.band * H) * 0.2, w: W * 0.25, h: (H - L.band * H) * 0.6 }, { id: 'try/final/poster-colophon', family: 'Martian Mono', weight: 500, maxSize: 30 * sc, minSize: 8, upper: true, tracking: 0.12, align: 'right', valign: 'middle', maxLines: 1, padding: 1 }));
    drawFitted(c, fitText(c, FINAL.poster.number, { x: W * 0.03, y: L.band * H + (H - L.band * H) * 0.2, w: W * 0.2, h: (H - L.band * H) * 0.6 }, { id: 'try/final/poster-number', family: 'Big Shoulders Display', weight: 800, maxSize: 44 * sc, minSize: 8, upper: true, tracking: 0.05, align: 'left', valign: 'middle', maxLines: 1, padding: 1 }));
  }
  const n = o.words ?? 0;
  for (const p of placeWords(c, W, H, layout)) {
    if (p.i >= n) continue;
    c.save();
    c.translate(p.cx, p.cy);
    c.rotate(p.tilt);
    drawWord(c, p, sc, `try/final/poster-${p.i}`);
    c.restore();
  }
  if (o.note && L.note) {
    const [x, y, w, h] = L.note;
    drawNote(c, x * W, y * H, w * W, h * H, FINAL.poster.note, 'try/final/poster-note');
  }
  roughen(cv, { seed: (o.seed ?? 7) + 3, edge: 0.08, voids: 0.35, paper: PAPER });
  return cv;
}

/** a single word as its own cropped canvas (for the slams), with its position on the sheet */
function wordPlate(W: number, H: number, layout: PosterSheet, i: number) {
  const m = canvas(4, 4);
  const p = placeWords(m.c, W, H, layout)[i];
  // the crop holds the tilted word's whole box, plus a margin for the keyline and the roughened edge
  const ca = Math.abs(Math.cos(p.tilt)), sa = Math.abs(Math.sin(p.tilt));
  const cw = p.w * ca + p.h * sa + 0.06 * Math.min(W, H), ch = p.w * sa + p.h * ca + 0.06 * Math.min(W, H);
  const { cv, c } = canvas(cw, ch);
  const sc = Math.min(W, H) / 1350;
  c.translate(cw / 2, ch / 2);
  c.rotate(p.tilt);
  drawWord(c, p, sc, `try/final/poster-${i}`);
  roughen(cv, { seed: 90 + i, alpha: true, edge: 0.1, voids: 0.3 });
  return { cv, cx: p.cx / W, cy: p.cy / H, w: cw / W, h: ch / H };
}

export class Poster {
  group = new THREE.Group();
  /** the sheet's size (world units) for each aspect, and the camera distance that frames it */
  sheetW = 1.6;
  sheetH = 0.9;
  fov = 30;
  camDist = 1;
  words: { mesh: THREE.Mesh; home: THREE.Vector3 }[] = [];
  note!: THREE.Mesh;
  layout: 'land' | 'port' = 'land';

  static async create(cin: Cinema) {
    const P = new Poster();
    const port = cin.portrait;
    P.layout = port ? 'port' : 'land';
    const W = port ? 1350 : 2400, H = port ? 2400 : 1350;
    P.sheetW = port ? 0.9 : 1.6;
    P.sheetH = port ? 1.6 : 0.9;
    P.fov = 30;
    // the frame sees the whole sheet; the push and the kicks only ever crop into its 5% margins
    P.camDist = (P.sheetH * 0.995) / 2 / Math.tan(THREE.MathUtils.degToRad(P.fov / 2));
    const base = drawPoster(W, H, P.layout, { words: 0, note: false });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(P.sheetW, P.sheetH), new THREE.MeshBasicMaterial({ map: texOf(base), color: new THREE.Color(1, 1, 1) }));
    P.group.add(sheet);
    for (let i = 0; i < SHARED.poster.length; i++) {
      const wp = wordPlate(W, H, P.layout, i);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wp.w * P.sheetW, wp.h * P.sheetH), new THREE.MeshBasicMaterial({ map: texOf(wp.cv), transparent: true, depthWrite: false }));
      const home = new THREE.Vector3((wp.cx - 0.5) * P.sheetW, (0.5 - wp.cy) * P.sheetH, 0.001 + i * 0.0002);
      m.position.copy(home);
      m.renderOrder = 4 + i;
      P.group.add(m);
      P.words.push({ mesh: m, home });
    }
    const [nx, ny, nw, nh] = LAYOUT[P.layout].note as Rect;
    const { cv, c } = canvas(nw * W * 1.15, nh * H * 1.6);
    drawNote(c, nw * W * 0.075, nh * H * 0.3, nw * W, nh * H, FINAL.poster.note, 'try/final/poster-note');
    P.note = new THREE.Mesh(new THREE.PlaneGeometry(nw * 1.15 * P.sheetW, nh * 1.6 * P.sheetH), new THREE.MeshBasicMaterial({ map: texOf(cv), transparent: true, depthWrite: false }));
    P.note.position.set((nx + nw / 2 - 0.5) * P.sheetW, (0.5 - ny - nh / 2) * P.sheetH, 0.004);
    P.note.renderOrder = 12;
    P.group.add(P.note);
    return P;
  }

  /** the slams: each word lands on its onset (a quick drop and settle); the note slaps on at noteT */
  pose(t: number, at: number[], noteT: number) {
    this.words.forEach((w, i) => {
      const t0 = at[i] ?? Infinity;
      const u = seg(t, t0 - 0.06, t0);
      w.mesh.visible = t >= t0 - 0.06;
      const settle = t > t0 ? Math.exp(-(t - t0) / 0.06) * Math.cos((t - t0) * 50) : 0;
      const k = 1 + (1 - u) * 0.35 + settle * 0.03;
      w.mesh.scale.setScalar(k);
      w.mesh.position.copy(w.home);
      w.mesh.position.z += (1 - u) * 0.05;
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = clamp01(u * 1.5);
    });
    const nu = smooth(seg(t, noteT - 0.12, noteT));
    this.note.visible = t >= noteT - 0.12;
    this.note.scale.setScalar(1 + (1 - nu) * 0.2);
    (this.note.material as THREE.MeshBasicMaterial).opacity = nu;
  }

  /** the latest slam's impulse (camera kick) */
  impact(t: number, at: number[]) {
    let k = 0;
    for (const t0 of at) if (t >= t0) k = Math.max(k, Math.exp(-(t - t0) / 0.09));
    return k;
  }
}
