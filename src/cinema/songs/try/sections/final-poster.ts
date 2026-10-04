import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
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
 *   drawPoster(W, H, layout, o)   the poster as a canvas: 'land' (16:9) or 'port' (9:16, and the A4 copy the
 *                                 copier scans); o.words = how many words are printed (6 = all), o.note
 *   const P = await Poster.create(cin)       both aspects built; the words as separate knock-out planes
 *   P.pose(cin, t, words[], noteT)           the word planes slam on their onsets (song seconds)
 *   P.group                                  the sheet faces +z, centred at the origin, filling the frame from
 *                                            P.camDist with fov P.fov (cin.shot from (0, 0, P.camDist))
 */

const PAPER = FT.paper;
const RED = FT.gap;
const BLACK = '#121012';
/** the words' tilt: one shared diagonal */
const TILT = -0.07;

type Rect = [number, number, number, number];
interface WordSpec {
  rect: Rect;
  ink: 'paper' | 'black';
  /** its own tilt (rad); ALLOWED rides the black wedge's angle */
  tilt: number;
  /** printed in a cream disc (the constructivist dot) */
  disc?: boolean;
}
/** where each poster word sits (fractions of the sheet: x, y, w, h; y down), per layout; 5% safe margins */
export const LAYOUT: Record<'land' | 'port', { words: WordSpec[]; note: Rect; hailer: Rect; band: number; wedge: [number, number, number, number, number] }> = {
  land: {
    words: [
      { rect: [0.05, 0.06, 0.56, 0.31], ink: 'paper', tilt: TILT },
      { rect: [0.64, 0.08, 0.3, 0.13], ink: 'black', tilt: TILT },
      { rect: [0.66, 0.21, 0.13, 0.15], ink: 'black', tilt: TILT },
      { rect: [0.2, 0.37, 0.52, 0.19], ink: 'paper', tilt: -0.2 },
      { rect: [0.775, 0.27, 0.11, 0.17], ink: 'black', tilt: 0, disc: true },
      { rect: [0.46, 0.565, 0.5, 0.33], ink: 'paper', tilt: TILT },
    ],
    note: [0.05, 0.4, 0.17, 0.13],
    hailer: [0.05, 0.64, 0.33, 0.25],
    band: 0.905,
    // the wedge: a black band from (x0, y0) to (x1, y1) (its upper edge), thickness (fraction of the short side)
    wedge: [-0.05, 0.6, 1.05, 0.23, 0.2],
  },
  port: {
    words: [
      { rect: [0.06, 0.05, 0.88, 0.15], ink: 'paper', tilt: TILT },
      { rect: [0.06, 0.205, 0.5, 0.075], ink: 'black', tilt: TILT },
      { rect: [0.6, 0.2, 0.26, 0.085], ink: 'black', tilt: TILT },
      { rect: [0.06, 0.345, 0.86, 0.12], ink: 'paper', tilt: -0.17 },
      { rect: [0.74, 0.29, 0.2, 0.09], ink: 'black', tilt: 0, disc: true },
      { rect: [0.22, 0.5, 0.74, 0.235], ink: 'paper', tilt: TILT },
    ],
    note: [0.5, 0.775, 0.44, 0.085],
    hailer: [0.05, 0.75, 0.4, 0.13],
    band: 0.91,
    wedge: [-0.1, 0.49, 1.1, 0.31, 0.15],
  },
};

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

/** the black diagonal wedge: its upper edge from (x0, y0) to (x1, y1), widening to the right */
function drawWedge(c: CanvasRenderingContext2D, W: number, H: number, w: [number, number, number, number, number]) {
  const [x0, y0, x1, y1, th] = w;
  const t0 = th * Math.min(W, H) * 0.75, t1 = th * Math.min(W, H) * 1.15;
  c.save();
  c.fillStyle = BLACK;
  c.beginPath();
  c.moveTo(x0 * W, y0 * H);
  c.lineTo(x1 * W, y1 * H);
  c.lineTo(x1 * W, y1 * H + t1);
  c.lineTo(x0 * W, y0 * H + t0);
  c.closePath();
  c.fill();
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

/** one poster word into its rect, knocked out to the paper with the black keyline a hair out of register */
function drawWord(c: CanvasRenderingContext2D, word: string, x: number, y: number, w: number, h: number, ink: 'paper' | 'black', id: string, scale: number, disc = false) {
  if (disc) {
    const R = Math.min(w, h) / 2;
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(x + w / 2, y + h / 2, R, 0, Math.PI * 2);
    c.fill();
    const s2 = R * 1.25;
    x = x + w / 2 - s2 / 2;
    y = y + h / 2 - s2 * 0.42;
    w = s2;
    h = s2 * 0.84;
  }
  const r = fitText(c, word, { x, y, w, h }, { id, family: 'Big Shoulders Display', weight: 900, maxSize: h * 1.3, minSize: 12, upper: true, tracking: -0.01, align: 'left', valign: 'middle', maxLines: 1, padding: 2, lineHeight: 0.86 });
  const off = Math.max(2, 5 * scale);
  if (ink === 'paper') {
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

/** the poster as one canvas (the copier scans the 'port' one on A4); words = how many are printed */
export function drawPoster(W: number, H: number, layout: 'land' | 'port', o: { words?: number; note?: boolean; seed?: number } = {}) {
  const { cv, c } = canvas(W, H);
  const L = LAYOUT[layout];
  const sc = Math.min(W, H) / 1350;
  drawGround(c, W, H, o.seed ?? 7);
  drawRays(c, W, H);
  drawWedge(c, W, H, L.wedge);
  drawHailer(c, W, H, L.hailer);
  // the footer band: black, with the colophon at its right (the lyric sits in its middle)
  c.fillStyle = BLACK;
  c.fillRect(0, L.band * H, W, H - L.band * H);
  c.fillStyle = PAPER;
  drawFitted(c, fitText(c, FINAL.poster.colophon, { x: W * 0.72, y: L.band * H + (H - L.band * H) * 0.2, w: W * 0.25, h: (H - L.band * H) * 0.6 }, { id: 'try/final/poster-colophon', family: 'Martian Mono', weight: 500, maxSize: 30 * sc, minSize: 8, upper: true, tracking: 0.12, align: 'right', valign: 'middle', maxLines: 1, padding: 1 }));
  drawFitted(c, fitText(c, FINAL.poster.number, { x: W * 0.03, y: L.band * H + (H - L.band * H) * 0.2, w: W * 0.2, h: (H - L.band * H) * 0.6 }, { id: 'try/final/poster-number', family: 'Big Shoulders Display', weight: 800, maxSize: 44 * sc, minSize: 8, upper: true, tracking: 0.05, align: 'left', valign: 'middle', maxLines: 1, padding: 1 }));
  const n = o.words ?? 0;
  L.words.forEach((s, i) => {
    if (i >= n) return;
    const [x, y, w, h] = s.rect;
    c.save();
    c.translate((x + w / 2) * W, (y + h / 2) * H);
    c.rotate(s.tilt);
    drawWord(c, SHARED.poster[i], (-w / 2) * W, (-h / 2) * H, w * W, h * H, s.ink, `try/final/poster-${i}`, sc, s.disc);
    c.restore();
  });
  if (o.note) {
    const [x, y, w, h] = L.note;
    drawNote(c, x * W, y * H, w * W, h * H, FINAL.poster.note, 'try/final/poster-note');
  }
  roughen(cv, { seed: (o.seed ?? 7) + 3, edge: 0.08, voids: 0.35, paper: PAPER });
  return cv;
}

/** a single word as its own cropped canvas (for the slams), with its position on the sheet */
function wordPlate(W: number, H: number, layout: 'land' | 'port', i: number) {
  const L = LAYOUT[layout];
  const s = L.words[i];
  const [x, y, w, h] = s.rect;
  // the crop holds the tilted word's whole box, plus a margin for the keyline and the roughened edge
  const pw = w * W, ph = h * H;
  const ca = Math.abs(Math.cos(s.tilt)), sa = Math.abs(Math.sin(s.tilt));
  const cw = pw * ca + ph * sa + 0.06 * Math.min(W, H), ch = pw * sa + ph * ca + 0.06 * Math.min(W, H);
  const { cv, c } = canvas(cw, ch);
  const sc = Math.min(W, H) / 1350;
  c.translate(cw / 2, ch / 2);
  c.rotate(s.tilt);
  drawWord(c, SHARED.poster[i], -pw / 2, -ph / 2, pw, ph, s.ink, `try/final/poster-${i}`, sc, s.disc);
  roughen(cv, { seed: 90 + i, alpha: true, edge: 0.1, voids: 0.3 });
  return { cv, cx: x + w / 2, cy: y + h / 2, w: cw / W, h: ch / H };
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
    const [nx, ny, nw, nh] = LAYOUT[P.layout].note;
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
