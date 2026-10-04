import * as THREE from 'three';
import { INKC, type GdBook, type Scale, mkCanvas, mkTexture } from './gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, type P } from './gd-print.ts';
import { GD } from '../songs/gold/palette.ts';

/**
 * THE DANCE OF DEATH, CUT IN WOOD (No. 15, builder B): the drawings behind heroes/gd-death.ts. A woodcut is cut
 * the other way round from an engraving: what prints black is what the cutter LEFT standing, so its lines are
 * bold, blunt and few, its shadows are a handful of heavy parallel cuts, and its whites are wide. Everything here
 * draws in figure cm through a Scale (gd-book's ink convention: INKC.black ink on black; painting '#000' cuts
 * the ink back out to paper).
 *
 *   woodPiece(book, box, draw, o?) → { group, w, h }   a printed, cut-out paper piece: the drawing on the book's
 *                          paper, cut out round its ink with a scissor's margin (holes filled), front + back
 *   shiftS(S, cx, cy)      a Scale whose (cx, cy) is the piece's centre (draw in figure cm)
 *   bone(c, S, a, b, w)    a woodcut long bone: black edges, white core, a cut of shadow down its far side
 *   skull / torso / arm / leg / hourglass drawers for Death (figure cm: feet at 0, 7.6 tall, facing +x)
 *   person(c, S, spec)     a walker for the procession (alchemists, the brother, the town), facing +x
 *   personPaint(c, S, spec)  its hand-colour (the brother's vermilion, the sister's verdigris, the laurel)
 *
 * Owner: builder B (gd-b).
 */

const LW = 0.075;
const K = INKC.black;
const CUT = '#000';

export function shiftS(S: Scale, cx: number, cy: number): Scale {
  return { x: (x) => S.x(x - cx), y: (y) => S.y(y - cy), s: S.s, px: S.px, w: S.w, h: S.h };
}

// ---------------------------------------------------------------- the cut piece
function redAlpha(src: HTMLCanvasElement) {
  const c = src.getContext('2d', { willReadFrequently: true })!;
  const d = c.getImageData(0, 0, src.width, src.height);
  const [cv, cc] = mkCanvas(src.width, src.height);
  const o = cc.createImageData(src.width, src.height);
  for (let i = 0; i < d.data.length; i += 4) {
    o.data[i] = o.data[i + 1] = o.data[i + 2] = 255;
    o.data[i + 3] = Math.max(d.data[i], d.data[i + 1], d.data[i + 2]);
  }
  cc.putImageData(o, 0, 0);
  return cv;
}

/** the scissor's cut round a drawing: the ink dilated by `margin` px, holes filled, edges smoothed */
function cutMask(ink: HTMLCanvasElement, margin: number) {
  const a = redAlpha(ink);
  const W = ink.width, H = ink.height;
  const [dv, d] = mkCanvas(W, H);
  for (let k = 0; k < 20; k++) {
    const ang = (k / 20) * Math.PI * 2;
    d.drawImage(a, Math.cos(ang) * margin, Math.sin(ang) * margin);
  }
  d.drawImage(a, 0, 0);
  // fill the holes: flood the outside from the border; whatever the flood can't reach is inside
  const img = d.getImageData(0, 0, W, H);
  const on = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) on[i] = img.data[i * 4 + 3] > 90 ? 1 : 0;
  const out = new Uint8Array(W * H);
  const stack: number[] = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (out[i] || on[i]) continue;
    out[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  const [mv, m] = mkCanvas(W, H);
  const mi = m.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = 255;
    mi.data[i * 4 + 3] = out[i] ? 0 : 255;
  }
  m.putImageData(mi, 0, 0);
  // a scissor doesn't follow every nick: soften, the material's alpha test re-sharpens it
  const [sv, s] = mkCanvas(W, H);
  s.filter = `blur(${Math.max(1, margin * 0.45)}px)`;
  s.drawImage(mv, 0, 0);
  return sv;
}

export interface WoodPiece {
  group: THREE.Group;
  front: THREE.Mesh;
  back: THREE.Mesh;
  w: number;
  h: number;
}

/**
 * A printed, cut-out piece: box = [x0, y0, x1, y1] in figure cm; draw(c, S) in figure cm; o.paint for hand-colour;
 * o.margin (cm) the scissor's margin (default 0.09); o.px the canvas resolution (default 110 px/cm). The group's
 * origin is figure (0, 0): place the group at a pin and offset nothing.
 */
export function woodPiece(book: GdBook, box: [number, number, number, number], draw: (c: CanvasRenderingContext2D, S: Scale) => void, o: { paint?: (c: CanvasRenderingContext2D, S: Scale) => void; margin?: number; px?: number; back?: boolean } = {}): WoodPiece {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const px = o.px ?? 110;
  const margin = o.margin ?? 0.09;
  const p = book.piece(w, h, {
    px,
    draw: (c, S) => {
      c.lineCap = c.lineJoin = 'round';
      draw(c, shiftS(S, cx, cy));
    },
    paint: o.paint ? (c, S) => o.paint!(c, shiftS(S, cx, cy)) : undefined,
    back: o.back
      ? (c, S) => {
          // the back of a printed figure: the ink struck through faintly (mirrored), as on thin laid paper
          c.save();
          c.globalAlpha = 0.0;
          c.restore();
          void S;
        }
      : undefined,
    cut: (c, S) => {
      // the cut, from the drawing itself at the cut canvas' resolution
      const [tv, t] = mkCanvas(c.canvas.width, c.canvas.height);
      t.fillStyle = '#000';
      t.fillRect(0, 0, tv.width, tv.height);
      t.globalCompositeOperation = 'lighter';
      t.fillStyle = t.strokeStyle = K;
      t.lineCap = t.lineJoin = 'round';
      draw(t, shiftS(S, cx, cy));
      const m = cutMask(tv, margin * S.px);
      c.drawImage(m, 0, 0);
    },
  });
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(cx, cy, 0);
  const front = new THREE.Mesh(geo, p.front);
  const back = new THREE.Mesh(geo, p.back);
  back.position.z = -0.018;
  const group = new THREE.Group();
  for (const m of [front, back]) {
    m.castShadow = m.receiveShadow = true;
    if (p.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: p.cutT, alphaTest: 0.5 });
    group.add(m);
  }
  // the alpha cut must be a hard scissor edge
  for (const mat of [p.front, p.back]) {
    mat.alphaTest = 0.5;
  }
  return { group, front, back, w, h };
}

// ---------------------------------------------------------------- strokes
/** resample a polyline to at least n points (gd-print's burin tapers each end over a fraction of the points) */
function dense(pts: P[], n = 16): P[] {
  if (pts.length >= n) return pts;
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1] || 1;
  const out: P[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * tot;
    while (j < pts.length - 2 && L[j + 1] < d) j++;
    const u = (d - L[j]) / (L[j + 1] - L[j] || 1);
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
  }
  return out;
}
/** cut back to paper: paint no-ink over what's there (source-over black in the book's ink canvas) */
function cutting<T>(c: CanvasRenderingContext2D, fn: () => T) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  const r = fn();
  c.restore();
  return r;
}
const cutStroke = (c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number) => cutting(c, () => burin(c, S, dense(pts), w, { taper: 0.05, ink: CUT }));
const inkStroke = (c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number, seed = 0) => burin(c, S, dense(pts), w, { taper: 0.06, jitter: w * 0.25, seed });
function dot(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, ink = K) {
  c.save();
  if (ink === CUT) c.globalCompositeOperation = 'source-over';
  c.fillStyle = ink;
  c.beginPath();
  c.arc(S.x(x), S.y(y), S.s(r), 0, Math.PI * 2);
  c.fill();
  c.restore();
}
function fillPts(c: CanvasRenderingContext2D, S: Scale, pts: P[], ink = K) {
  c.save();
  if (ink === CUT) c.globalCompositeOperation = 'source-over';
  c.fillStyle = ink;
  c.fill(pathCm(S, pts));
  c.restore();
}
const bboxOf = (pts: P[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};
/** woodcut hatching inside a shape: heavy parallel cuts whose width follows tone */
function cutHatch(c: CanvasRenderingContext2D, S: Scale, pts: P[], tone: (x: number, y: number) => number, o: { angle?: number; gap?: number; cross?: number; seed?: number } = {}) {
  hatch(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: o.gap ?? 0.13, angle: o.angle ?? 1.2, tone, cross: o.cross ?? 2, woodcut: true, seed: o.seed });
}

/** a woodcut long bone from a to b: black edges, a white core, a cut of shadow down its far side, knobbed ends */
export function bone(c: CanvasRenderingContext2D, S: Scale, a: P, b: P, w: number, seed = 0) {
  inkStroke(c, S, [a, b], w * 2.9, seed);
  dot(c, S, a[0], a[1], w * 1.55);
  dot(c, S, b[0], b[1], w * 1.55);
  cutStroke(c, S, [a, b], w * 1.0);
  dot(c, S, a[0], a[1], w * 0.75, CUT);
  dot(c, S, b[0], b[1], w * 0.75, CUT);
  // the shadow side (light from the upper left): a black line inside the right/lower edge
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  let nx = dy / l, ny = -dx / l;
  if (nx * -0.7 + ny * 0.7 > 0) {
    nx = -nx;
    ny = -ny;
  }
  const o = w * 0.32;
  burin(c, S, dense([[a[0] + dx * 0.18 + nx * o, a[1] + dy * 0.18 + ny * o], [a[0] + dx * 0.82 + nx * o, a[1] + dy * 0.82 + ny * o]]), w * 0.32, { taper: 0.3 });
}

// ---------------------------------------------------------------- Death (figure cm: feet at 0, ≈ 7.6 tall, facing +x)
export const DEATH_PINS = {
  neck: [0.08, 6.22] as P,
  shoulderN: [0.66, 5.86] as P,
  shoulderF: [-0.5, 5.86] as P,
  hipN: [0.32, 3.56] as P,
  hipF: [-0.18, 3.56] as P,
};

/** the skull with the victor's laurel (the head piece; pivot at the neck) */
export function deathHead(c: CanvasRenderingContext2D, S: Scale) {
  const cx = 0.1, cy = 6.95;
  // the cranium: a white dome with a heavy edge, shadowed down its right side
  const dome = ellipsePts(cx, cy, 0.6, 0.64, 64);
  cutHatch(c, S, dome, (x) => Math.max(0, (x - (cx + 0.12)) / 0.5) * 0.9, { angle: 1.35, gap: 0.11 });
  outline(c, S, dome, LW * 1.3, { woodcut: true, light: [-0.7, 0.7], seed: 3 });
  // the cheekbones and the hollow temples
  inkStroke(c, S, smooth([[cx - 0.5, 6.78], [cx - 0.38, 6.62], [cx - 0.22, 6.58]], false, 6), LW * 0.9, 4);
  inkStroke(c, S, smooth([[cx + 0.5, 6.78], [cx + 0.4, 6.6], [cx + 0.24, 6.58]], false, 6), LW * 0.9, 5);
  // the eye sockets: cut deep (left black), a little brow over each
  for (const ex of [cx - 0.23, cx + 0.25]) {
    fillPts(c, S, ellipsePts(ex, 6.88, 0.17, 0.19, 24, ex < cx ? 0.25 : -0.25));
    inkStroke(c, S, smooth([[ex - 0.2, 7.1], [ex, 7.15], [ex + 0.2, 7.08]], false, 6), LW * 0.7, 6);
  }
  // the nose
  fillPts(c, S, [[cx, 6.74], [cx - 0.09, 6.52], [cx, 6.56], [cx + 0.09, 6.52]]);
  // the jaw: a U under the upper teeth; the teeth as white blocks between black cuts
  const jaw = smooth([[cx - 0.4, 6.46], [cx - 0.36, 6.22], [cx - 0.12, 6.08], [cx + 0.14, 6.08], [cx + 0.38, 6.22], [cx + 0.42, 6.46]], false, 8);
  inkStroke(c, S, jaw, LW * 1.2, 7);
  fillPts(c, S, [[cx - 0.33, 6.46], [cx + 0.35, 6.46], [cx + 0.33, 6.3], [cx - 0.31, 6.3]]);
  for (let i = 0; i < 7; i++) {
    const x = cx - 0.28 + i * 0.094;
    fillPts(c, S, [[x - 0.035, 6.44], [x + 0.035, 6.44], [x + 0.03, 6.39], [x - 0.03, 6.39]], CUT);
    fillPts(c, S, [[x - 0.03, 6.36], [x + 0.03, 6.36], [x + 0.03, 6.32], [x - 0.03, 6.32]], CUT);
  }
  // the laurel: two branches across the brow, leaves standing up and back, ribbons flying behind
  for (const side of [-1, 1]) {
    const stem: P[] = smooth([[cx + side * 0.04, 7.3], [cx + side * 0.32, 7.27], [cx + side * 0.56, 7.12], [cx + side * 0.66, 6.94]], false, 8);
    inkStroke(c, S, stem, 0.045, 9 + side);
    for (let k = 0; k < 5; k++) {
      const p = stem[Math.min(stem.length - 1, 2 + k * 5)];
      for (const up of [1, -1]) {
        const ang = Math.PI / 2 + side * (0.45 + 0.18 * k) * up * (up > 0 ? 1 : -1.6);
        const L = 0.22;
        const tip: P = [p[0] + Math.cos(ang) * L * side * (up > 0 ? 0.6 : 0.9), p[1] + Math.sin(ang) * L * up];
        const mid: P = [(p[0] + tip[0]) / 2, (p[1] + tip[1]) / 2];
        const nx = -(tip[1] - p[1]), ny = tip[0] - p[0];
        const nl = Math.hypot(nx, ny) || 1;
        const leaf: P[] = smooth([p, [mid[0] + (nx / nl) * 0.06, mid[1] + (ny / nl) * 0.06], tip, [mid[0] - (nx / nl) * 0.06, mid[1] - (ny / nl) * 0.06]], true, 5);
        fillPts(c, S, leaf);
        cutStroke(c, S, [p, mid], 0.018);
      }
    }
  }
  // the ribbons of the wreath, knotted at the back and flying
  inkStroke(c, S, smooth([[cx - 0.62, 6.96], [cx - 0.9, 6.86], [cx - 1.15, 6.95], [cx - 1.4, 6.82]], false, 8), 0.08, 12);
  inkStroke(c, S, smooth([[cx - 0.62, 6.92], [cx - 0.86, 6.7], [cx - 1.08, 6.62], [cx - 1.3, 6.45]], false, 8), 0.07, 13);
}

/** the ribcage, spine, collarbones and pelvis (the body piece) */
export function deathTorso(c: CanvasRenderingContext2D, S: Scale) {
  const sx = 0.08;
  // the cage: a black barrel, the ribs cut white out of it
  const cage = smooth([[sx, 6.04], [sx + 0.62, 5.92], [sx + 0.8, 5.5], [sx + 0.72, 4.96], [sx + 0.44, 4.6], [sx, 4.5], [sx - 0.44, 4.6], [sx - 0.72, 4.96], [sx - 0.8, 5.5], [sx - 0.62, 5.92]], true, 8);
  fillPts(c, S, cage);
  for (let i = 0; i < 6; i++) {
    const y = 5.9 - i * 0.235;
    const out = 0.74 - i * 0.05;
    for (const sd of [-1, 1]) {
      const rib = smooth([[sx + sd * 0.1, y], [sx + sd * (out * 0.75), y + 0.03], [sx + sd * out, y - 0.16], [sx + sd * (out - 0.12), y - 0.38]], false, 8);
      cutStroke(c, S, rib, 0.11);
    }
  }
  // the sternum (white, edged)
  inkStroke(c, S, [[sx, 6.0], [sx, 5.08]], 0.24, 2);
  cutStroke(c, S, [[sx, 5.96], [sx, 5.12]], 0.13);
  // the collarbones
  bone(c, S, [sx + 0.04, 6.04], [DEATH_PINS.shoulderN[0], 5.98], 0.05, 21);
  bone(c, S, [sx - 0.04, 6.04], [DEATH_PINS.shoulderF[0], 5.98], 0.05, 22);
  // the spine: vertebrae, white blocks cut out of a black column
  inkStroke(c, S, [[sx, 4.55], [sx, 3.78]], 0.3, 3);
  for (let y = 4.48; y > 3.8; y -= 0.17) fillPts(c, S, [[sx - 0.09, y], [sx + 0.09, y], [sx + 0.08, y - 0.11], [sx - 0.08, y - 0.11]], CUT);
  // the pelvis: two wings with their dark hollows
  for (const sd of [-1, 1]) {
    const wing = smooth([[sx + sd * 0.06, 3.95], [sx + sd * 0.42, 4.04], [sx + sd * 0.68, 3.86], [sx + sd * 0.56, 3.52], [sx + sd * 0.3, 3.36], [sx + sd * 0.06, 3.4]], true, 6);
    cutHatch(c, S, wing, (x) => (sd > 0 ? 0.55 : 0.15) * (x > sx ? 1 : 0.5), { angle: 1.1, gap: 0.1 });
    outline(c, S, wing, LW, { woodcut: true, seed: 8 + sd });
    fillPts(c, S, ellipsePts(sx + sd * 0.3, 3.56, 0.1, 0.075, 16));
  }
}

/** an arm from its shoulder pin at (0, 0), hanging: humerus, the two forearm bones, a bony hand (side ±1 mirrors the bend) */
export function deathArm(c: CanvasRenderingContext2D, S: Scale, side: 1 | -1) {
  const E: P = [side * 0.1, -1.24];
  const W: P = [side * 0.28, -2.34];
  bone(c, S, [0, 0], E, 0.1, 31 + side);
  bone(c, S, [E[0] - 0.07, E[1]], [W[0] - 0.06, W[1]], 0.06, 33 + side);
  bone(c, S, [E[0] + 0.08, E[1] - 0.02], [W[0] + 0.09, W[1]], 0.052, 35 + side);
  // the hand: a knuckled palm and four long finger bones, a thumb
  fillPts(c, S, ellipsePts(W[0] + side * 0.03, W[1] - 0.14, 0.13, 0.12, 16));
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.2 + side * 0.18;
    const p0: P = [W[0] + side * 0.03 + Math.cos(a) * 0.08, W[1] - 0.18];
    const p1: P = [p0[0] + Math.cos(a) * 0.22, p0[1] + Math.sin(a) * 0.22];
    const p2: P = [p1[0] + Math.cos(a - side * 0.25) * 0.2, p1[1] + Math.sin(a - side * 0.25) * 0.2];
    bone(c, S, p0, p1, 0.026, 40 + i);
    bone(c, S, p1, p2, 0.022, 44 + i);
  }
  bone(c, S, [W[0] + side * 0.1, W[1] - 0.08], [W[0] + side * 0.32, W[1] - 0.24], 0.026, 49);
}
export const DEATH_HAND: P = [0.3, -2.6];

/** a leg from its hip pin at (0, 0): femur, shin bones, a foot pointing toward +x */
export function deathLeg(c: CanvasRenderingContext2D, S: Scale) {
  const Kn: P = [0.12, -1.66];
  const A: P = [0.02, -3.3];
  bone(c, S, [0, 0], Kn, 0.12, 51);
  bone(c, S, [Kn[0] - 0.07, Kn[1]], [A[0] - 0.06, A[1]], 0.085, 52);
  bone(c, S, [Kn[0] + 0.12, Kn[1] - 0.06], [A[0] + 0.12, A[1] + 0.02], 0.05, 53);
  dot(c, S, Kn[0] + 0.12, Kn[1], 0.12);
  dot(c, S, Kn[0] + 0.12, Kn[1], 0.065, CUT);
  bone(c, S, [A[0] - 0.1, A[1] - 0.14], [A[0] + 0.5, A[1] - 0.24], 0.05, 54);
  for (let i = 0; i < 3; i++) bone(c, S, [A[0] + 0.42, A[1] - 0.22 + i * 0.03], [A[0] + 0.7, A[1] - 0.26 + i * 0.05], 0.022, 55 + i);
}

/** the hourglass he holds up (pivot at its top: where the bony hand grips it) */
export function hourglass(c: CanvasRenderingContext2D, S: Scale) {
  const w = 0.42, h = 0.95;
  // the frame: two plates and two turned posts
  for (const y of [0, -h]) {
    fillPts(c, S, [[-w / 2 - 0.06, y + 0.06], [w / 2 + 0.06, y + 0.06], [w / 2 + 0.06, y - 0.06], [-w / 2 - 0.06, y - 0.06]]);
  }
  inkStroke(c, S, [[-w / 2, 0], [-w / 2, -h]], 0.06, 61);
  inkStroke(c, S, [[w / 2, 0], [w / 2, -h]], 0.06, 62);
  // the glass: two bulbs
  const g: P[] = smooth([[-w / 2 + 0.06, -0.06], [-0.04, -h / 2 + 0.02], [-w / 2 + 0.06, -h + 0.06], [w / 2 - 0.06, -h + 0.06], [0.04, -h / 2 + 0.02], [w / 2 - 0.06, -0.06]], true, 6);
  outline(c, S, g, 0.04, { woodcut: true, seed: 63 });
  // the sand: nearly all of it run down
  fillPts(c, S, smooth([[-0.14, -h + 0.07], [0.15, -h + 0.07], [0.09, -h + 0.22], [0, -h + 0.27], [-0.09, -h + 0.22]], true, 5));
  inkStroke(c, S, [[0, -h / 2 + 0.02], [0, -h + 0.25]], 0.018, 64);
}

// ---------------------------------------------------------------- the walkers (figure cm: feet at 0, facing +x)
export type WalkerKind = 'alchemist' | 'brother' | 'washer' | 'sister' | 'woman' | 'man' | 'child' | 'elder';
export interface WalkerSpec {
  kind: WalkerKind;
  /** shabbier with each variant (alchemists 0–3) */
  variant?: number;
  /** 'run' (carrying his crucible) or 'chain' (hands out to the next in the dance) */
  pose?: 'run' | 'chain';
  seed?: number;
}
const isWoman = (k: WalkerKind) => k === 'washer' || k === 'sister' || k === 'woman';
export const walkerHeight = (s: WalkerSpec) => (s.kind === 'child' ? 3.8 : isWoman(s.kind) ? 5.0 : 5.3);

/** the box (figure cm) a walker's drawing fits in */
export function walkerBox(s: WalkerSpec): [number, number, number, number] {
  const k = walkerHeight(s) / 6;
  return [-1.85 * k, -0.2, 2.15 * k, walkerHeight(s) + 0.75 * k];
}

/** a walker's shapes (figure cm), shared by the drawing and its hand-colour */
function walkerGeom(s: WalkerSpec) {
  const H = walkerHeight(s);
  const k = H / 6;
  const v = s.variant ?? 0;
  const kind = s.kind;
  const woman = isWoman(kind);
  const longGown = kind === 'alchemist' || kind === 'elder' || woman;
  const lean = kind === 'alchemist' ? 0.06 + 0.035 * v : 0.05;
  const L = (x: number, y: number): P => [x * k + y * k * lean, y * k];
  const Ls = (pts: P[]) => pts.map(([x, y]) => L(x, y));
  const hem = longGown ? (woman ? 0.3 : kind === 'alchemist' && v >= 3 ? 1.6 : 1.1) : 2.7;
  const sh = 4.95;
  const waist = longGown ? 3.35 : 3.55;
  const bodyCtl: P[] = longGown
    ? [[-0.42, sh + 0.05], [-0.62, 4.3], [-0.86, 2.8], [-1.14, hem + 0.32], [-1.24, hem], [-0.2, hem - 0.06], [0.92, hem + 0.1], [0.84, hem + 0.6], [0.66, 2.9], [0.6, 4.2], [0.5, sh + 0.02], [0.2, sh + 0.12]]
    : [[-0.42, sh + 0.05], [-0.56, 4.2], [-0.64, 3.2], [-0.76, hem], [0.0, hem - 0.1], [0.72, hem + 0.02], [0.62, 3.3], [0.56, 4.3], [0.48, sh], [0.2, sh + 0.1]];
  let body = smooth(Ls(bodyCtl), true, 6);
  if (kind === 'alchemist' && v >= 2) body = body.map(([x, y], i) => (y < (hem + 0.45) * k ? ([x, y - (i % 3 === 0 ? 0.18 : 0) * k] as P) : [x, y]));
  const chain = s.pose === 'chain';
  const carry = kind === 'washer';
  const shN: P = [0.4, sh - 0.14], shF: P = [-0.32, sh - 0.14];
  const handN: P = chain ? [1.6, 4.2] : carry ? [0.62, 3.95] : [1.22, 4.5];
  const handF: P = chain ? [-1.55, 3.95] : carry ? [0.2, 3.95] : [-1.08, 3.5];
  const sleeve = (a: P, b: P, wide: number): P[] => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    return smooth(Ls([[a[0] + nx * 0.22, a[1] + ny * 0.22], [b[0] + nx * wide * 0.5 - dx * 0.1, b[1] + ny * wide * 0.5 - dy * 0.1], [b[0] - nx * wide * 0.5 - dx * 0.1, b[1] - ny * wide * 0.5 - dy * 0.1], [a[0] - nx * 0.26, a[1] - ny * 0.26]]), true, 5);
  };
  const sw = longGown ? 0.56 : 0.38;
  const sleeveF = carry ? null : sleeve(shF, handF, sw);
  const sleeveN = sleeve(shN, handN, carry ? 0.42 : sw);
  return { H, k, v, kind, woman, longGown, lean, L, Ls, hem, sh, waist, body, chain, carry, shN, shF, handN, handF, sleeveF, sleeveN };
}

/** a woodcut walker: a figure striding toward +x */
export function person(c: CanvasRenderingContext2D, S: Scale, s: WalkerSpec) {
  const G = walkerGeom(s);
  const { k, v, kind, woman, longGown, L, Ls, hem, waist, body } = G;
  const seed = s.seed ?? 1;
  const OL = 0.085 * k;
  const bare = kind === 'alchemist' && v >= 3;
  // ---- legs (hose, cut black) and feet: the front leg forward, the back leg pushing off
  const front: P[] = smooth(Ls([[0.1, hem + 0.12], [0.42, 0.78], [0.62, 0.1]]), false, 6);
  const back: P[] = smooth(Ls([[-0.14, hem + 0.12], [-0.46, 0.82], [-0.82, 0.32]]), false, 6);
  if (hem > 0.6) {
    inkStroke(c, S, back, 0.2 * k, seed + 1);
    inkStroke(c, S, front, 0.2 * k, seed);
    if (bare) {
      cutStroke(c, S, front.slice(1, -1), 0.09 * k);
      cutStroke(c, S, back.slice(1, -1), 0.09 * k);
    } else cutStroke(c, S, front.slice(2, -2), 0.035 * k);
  }
  const shoe = (p: P, a: number) => {
    const pts: P[] = smooth([[p[0] - 0.14 * k, p[1] + 0.05 * k], [p[0] + 0.1 * k, p[1] + 0.06 * k], [p[0] + 0.36 * k * Math.cos(a), p[1] + 0.36 * k * Math.sin(a) - 0.02 * k], [p[0] + 0.04 * k, p[1] - 0.07 * k]], true, 4);
    if (bare) {
      fillPts(c, S, pts, CUT);
      outline(c, S, pts, 0.045 * k, { woodcut: true });
    } else fillPts(c, S, pts);
  };
  shoe(front[front.length - 1], -0.06);
  shoe(back[back.length - 1], -0.5);
  // ---- the far sleeve (behind the body)
  const sleeveDraw = (sl: P[], sd: number) => {
    fillPts(c, S, sl, CUT);
    const bb = bboxOf(sl);
    hatch(c, S, pathCm(S, sl), { box: bb, gap: 0.12 * k, angle: 0.25, tone: (x, y) => 0.3 + 0.65 * (1 - (y - bb.y0) / (bb.y1 - bb.y0 + 1e-3)), cross: 2, woodcut: true, seed: seed + sd });
    outline(c, S, sl, OL * 0.85, { woodcut: true, seed: seed + sd });
    // the cuff
    const end = sl[Math.floor(sl.length * 0.45)];
    void end;
  };
  if (G.sleeveF) sleeveDraw(G.sleeveF, 40);
  const hand = (p: P) => {
    const q = L(p[0], p[1]);
    const pts = ellipsePts(q[0], q[1], 0.15 * k, 0.12 * k, 14);
    fillPts(c, S, pts, CUT);
    outline(c, S, pts, 0.045 * k, { woodcut: true });
    inkStroke(c, S, [[q[0] + 0.02 * k, q[1] + 0.02 * k], [q[0] + 0.12 * k, q[1] - 0.02 * k]], 0.025 * k);
  };
  if (!G.carry) hand(G.handF);
  // ---- the body: cut white, then the cutter's shading: heavy lines down the back, thinning toward the light
  fillPts(c, S, body, CUT);
  const bb = bboxOf(body);
  hatch(c, S, pathCm(S, body), {
    box: bb,
    gap: 0.13 * k,
    angle: 1.5,
    tone: (x, y) => {
      const u = (x - (bb.x0 + (y - bb.y0) * G.lean)) / (bb.x1 - bb.x0);
      return Math.max(0, 0.95 - u * 1.25) + (y < (hem + 0.5) * k ? 0.12 : 0);
    },
    cross: 2,
    woodcut: true,
    seed,
  });
  // folds: long tapering cuts fanning from the waist to the hem
  for (let i = 0; i < (longGown ? 4 : 2); i++) {
    const x0 = -0.32 + i * 0.25, x1 = -0.85 + i * 0.52;
    inkStroke(c, S, smooth(Ls([[x0, waist - 0.12], [x0 * 0.6 + x1 * 0.4 + 0.06, (waist + hem) / 2], [x1, hem + 0.14]]), false, 8), 0.06 * k, seed + 10 + i);
  }
  outline(c, S, body, OL * 1.2, { woodcut: true, seed });
  // the belt (and a purse at the belt on the better-off alchemists)
  inkStroke(c, S, Ls([[-0.64, waist + 0.04], [0.68, waist - 0.04]]), 0.15 * k, seed + 20);
  if (kind === 'alchemist' && v < 2) fillPts(c, S, smooth(Ls([[0.3, waist - 0.05], [0.52, waist - 0.36], [0.38, waist - 0.64], [0.14, waist - 0.42]]), true, 5));
  // patches (the shabbier, the more)
  if (kind === 'alchemist' && v >= 1) {
    for (let p = 0; p < v; p++) {
      const px = -0.55 + p * 0.5, py = 1.9 + p * 0.6;
      const sq: P[] = Ls([[px, py], [px + 0.42, py + 0.05], [px + 0.4, py + 0.44], [px - 0.02, py + 0.4]]);
      fillPts(c, S, sq, CUT);
      outline(c, S, sq, 0.04 * k, { woodcut: true });
      for (let q = 0; q < 5; q++) {
        const u = (q + 0.5) / 5;
        dot(c, S, sq[0][0] + (sq[1][0] - sq[0][0]) * u, sq[0][1] + (sq[1][1] - sq[0][1]) * u - 0.06 * k, 0.02 * k);
      }
    }
  }
  if (kind === 'brother') {
    // the satchel's strap across his chest and the bag at his hip
    inkStroke(c, S, Ls([[0.46, 4.85], [-0.48, 3.0]]), 0.1 * k, seed + 30);
    const bag: P[] = smooth(Ls([[-1.0, 3.25], [-0.42, 3.2], [-0.36, 2.5], [-1.0, 2.46]]), true, 4);
    fillPts(c, S, bag, CUT);
    hatch(c, S, pathCm(S, bag), { box: bboxOf(bag), gap: 0.1 * k, angle: 0.15, tone: () => 0.6, cross: 2, woodcut: true });
    outline(c, S, bag, 0.07 * k, { woodcut: true });
    inkStroke(c, S, Ls([[-1.0, 3.0], [-0.4, 2.95]]), 0.06 * k);
  }
  if (woman) {
    const ap: P[] = smooth(Ls([[-0.08, waist - 0.05], [0.6, waist - 0.05], [0.84, 0.55], [0.02, 0.45]]), true, 4);
    fillPts(c, S, ap, CUT);
    outline(c, S, ap, 0.055 * k, { woodcut: true });
    inkStroke(c, S, Ls([[0.3, waist - 0.2], [0.42, 0.7]]), 0.035 * k);
  }
  // ---- the head: a profile facing +x
  const hx = 0.2, hy = 5.42;
  const head: P[] = smooth(Ls([[hx - 0.05, hy + 0.37], [hx + 0.24, hy + 0.32], [hx + 0.36, hy + 0.12], [hx + 0.47, hy - 0.02], [hx + 0.35, hy - 0.08], [hx + 0.38, hy - 0.16], [hx + 0.3, hy - 0.3], [hx + 0.05, hy - 0.4], [hx - 0.2, hy - 0.3], [hx - 0.36, hy - 0.02], [hx - 0.3, hy + 0.24]]), true, 6);
  fillPts(c, S, head, CUT);
  hatch(c, S, pathCm(S, head), { box: bboxOf(head), gap: 0.08 * k, angle: 1.3, tone: (x) => Math.max(0, 0.75 - (x / k - (hx - 0.42)) / 0.55), cross: 2, woodcut: true, seed: seed + 50 });
  outline(c, S, head, 0.07 * k, { woodcut: true, seed: seed + 50 });
  const e = L(hx + 0.21, hy + 0.06);
  fillPts(c, S, ellipsePts(e[0], e[1], 0.06 * k, 0.032 * k, 10));
  inkStroke(c, S, Ls([[hx + 0.12, hy + 0.17], [hx + 0.3, hy + 0.15]]), 0.035 * k);
  inkStroke(c, S, Ls([[hx + 0.27, hy - 0.18], [hx + 0.37, hy - 0.17]]), 0.035 * k);
  // hair at the nape (all but the coifed women)
  if (!woman) fillPts(c, S, smooth(Ls([[hx - 0.36, hy + 0.15], [hx - 0.4, hy - 0.15], [hx - 0.18, hy - 0.22], [hx - 0.12, hy + 0.1]]), true, 4));
  if (kind === 'alchemist' || kind === 'elder') {
    const bd: P[] = smooth(Ls([[hx + 0.33, hy - 0.2], [hx + 0.32, hy - 0.56 - 0.1 * v], [hx + 0.06, hy - 0.64 - 0.1 * v], [hx - 0.12, hy - 0.3]]), true, 5);
    fillPts(c, S, bd);
    for (let i = 0; i < 4; i++) cutStroke(c, S, Ls([[hx + 0.02 + i * 0.07, hy - 0.3], [hx + 0.02 + i * 0.07, hy - 0.52 - 0.06 * v]]), 0.022 * k);
  }
  // ---- headgear, cut black
  if (kind === 'alchemist' || kind === 'elder') {
    const tall = kind === 'elder' || v >= 2;
    const cap: P[] = tall
      ? smooth(Ls([[hx - 0.44, hy + 0.12], [hx - 0.34, hy + 0.85 + 0.12 * v], [hx + 0.02, hy + 1.08 + 0.1 * v], [hx + 0.38, hy + 0.3], [hx + 0.1, hy + 0.32]]), true, 6)
      : smooth(Ls([[hx - 0.47, hy + 0.14], [hx - 0.42, hy + 0.54], [hx + 0.06, hy + 0.64], [hx + 0.44, hy + 0.42], [hx + 0.4, hy + 0.22], [hx, hy + 0.3]]), true, 6);
    fillPts(c, S, cap);
    cutStroke(c, S, Ls([[hx - 0.36, hy + 0.3], [hx + 0.3, hy + 0.38]]), 0.04 * k);
    if (tall) for (let i = 0; i < 3; i++) cutStroke(c, S, Ls([[hx - 0.25 + i * 0.12, hy + 0.45], [hx - 0.18 + i * 0.1, hy + 0.8 + 0.08 * v]]), 0.025 * k);
  } else if (kind === 'brother' || kind === 'man') {
    const cap: P[] = smooth(Ls([[hx - 0.5, hy + 0.2], [hx - 0.32, hy + 0.5], [hx + 0.22, hy + 0.54], [hx + 0.6, hy + 0.34], [hx + 0.2, hy + 0.3]]), true, 6);
    fillPts(c, S, cap);
    cutStroke(c, S, Ls([[hx - 0.36, hy + 0.34], [hx + 0.36, hy + 0.4]]), 0.035 * k);
  } else if (woman) {
    const coif: P[] = smooth(Ls([[hx - 0.42, hy - 0.24], [hx - 0.48, hy + 0.2], [hx - 0.12, hy + 0.5], [hx + 0.25, hy + 0.42], [hx + 0.21, hy + 0.12], [hx - 0.02, hy + 0.2], [hx - 0.13, hy - 0.2]]), true, 6);
    fillPts(c, S, coif, CUT);
    hatch(c, S, pathCm(S, coif), { box: bboxOf(coif), gap: 0.07 * k, angle: 0.9, tone: (x) => Math.max(0, 0.5 - (x / k - (hx - 0.5)) * 0.6), cross: 2, woodcut: true });
    outline(c, S, coif, 0.06 * k, { woodcut: true, seed: seed + 70 });
  } else if (kind === 'child') {
    fillPts(c, S, smooth(Ls([[hx - 0.4, hy - 0.05], [hx - 0.32, hy + 0.34], [hx + 0.1, hy + 0.44], [hx + 0.32, hy + 0.28], [hx, hy + 0.22]]), true, 5));
  }
  // ---- the near arm and its burden
  if (G.carry) {
    const bundle: P[] = smooth(Ls([[0.04, 4.55], [0.62, 4.64], [0.88, 4.3], [0.72, 3.84], [0.14, 3.8], [-0.06, 4.12]]), true, 6);
    fillPts(c, S, bundle, CUT);
    hatch(c, S, pathCm(S, bundle), { box: bboxOf(bundle), gap: 0.09 * k, angle: 0.35, tone: (x, y) => (y < 4.1 * k ? 0.75 : 0.25), cross: 2, woodcut: true, seed: seed + 80 });
    outline(c, S, bundle, 0.06 * k, { woodcut: true, seed: seed + 80 });
    const fc = L(0.66, 4.42);
    const face = ellipsePts(fc[0], fc[1], 0.14 * k, 0.13 * k, 12);
    fillPts(c, S, face, CUT);
    outline(c, S, face, 0.04 * k, { woodcut: true });
    dot(c, S, fc[0] + 0.04 * k, fc[1] + 0.02 * k, 0.022 * k);
  }
  sleeveDraw(G.sleeveN, 46);
  hand(G.handN);
  // ---- the crucible each racer carries (the alchemists and the brother)
  if (!G.chain && (kind === 'alchemist' || kind === 'brother')) {
    const cx = G.handN[0] + 0.14, cy = G.handN[1] + 0.12;
    const cup: P[] = Ls([[cx - 0.28, cy + 0.44], [cx + 0.32, cy + 0.44], [cx + 0.17, cy - 0.05], [cx - 0.13, cy - 0.05]]);
    fillPts(c, S, cup, CUT);
    hatch(c, S, pathCm(S, cup), { box: bboxOf(cup), gap: 0.08 * k, angle: 0, tone: (x) => (x > L(cx, cy)[0] ? 0.85 : 0.25), cross: 2, woodcut: true, seed: seed + 90 });
    outline(c, S, cup, 0.06 * k, { woodcut: true, seed: seed + 90 });
    if (kind === 'alchemist' && v >= 3) {
      for (let f = 0; f < 3; f++) {
        const fx = cx - 0.16 + f * 0.16;
        const fl: P[] = smooth(Ls([[fx - 0.09, cy + 0.44], [fx - 0.07, cy + 0.78 + 0.15 * (f % 2)], [fx + 0.02, cy + 1.08 + 0.2 * (f % 2)], [fx + 0.09, cy + 0.44]]), true, 5);
        fillPts(c, S, fl, CUT);
        outline(c, S, fl, 0.045 * k, { woodcut: true });
      }
    } else for (let f = 0; f < 2; f++) inkStroke(c, S, smooth(Ls([[cx - 0.05 + f * 0.13, cy + 0.52], [cx + 0.06 + f * 0.13, cy + 0.78], [cx - 0.08 + f * 0.13, cy + 1.02], [cx + 0.03 + f * 0.13, cy + 1.24]]), false, 6), 0.032 * k);
    if (kind === 'alchemist' && v === 2) inkStroke(c, S, Ls([[cx + 0.06, cy + 0.44], [cx - 0.02, cy + 0.16], [cx + 0.07, cy - 0.02]]), 0.035 * k);
  }
  if (kind === 'elder') inkStroke(c, S, Ls([[G.handF[0] - 0.05, G.handF[1] + 0.6], [G.handF[0] - 0.22, 0.0]]), 0.09 * k);
}

/** the walker's hand-colour: the brother's vermilion, the sister's verdigris, the town's quieter washes */
export function personPaint(c: CanvasRenderingContext2D, S: Scale, s: WalkerSpec) {
  const G = walkerGeom(s);
  const col = s.kind === 'brother' ? GD.vermilion : s.kind === 'sister' ? GD.verdigris : s.kind === 'washer' ? '#7d95b3' : s.kind === 'woman' ? GD.ochre : s.kind === 'elder' ? '#6b4a8a' : s.kind === 'man' ? '#8f6a3a' : s.kind === 'child' ? GD.ochre : ['#7c6a4a', '#8a7b5c', '#9a8e74', '#a39c8a'][s.variant ?? 0];
  const strong = s.kind === 'brother' || s.kind === 'sister';
  const a = strong ? 0.78 : 0.42;
  const sd = (s.seed ?? 1) * 3;
  washPathW(c, S, G.body, col, a, sd);
  if (G.sleeveF) washPathW(c, S, G.sleeveF, col, a, sd + 1);
  washPathW(c, S, G.sleeveN, col, a, sd + 2);
}
function washPathW(c: CanvasRenderingContext2D, S: Scale, pts: P[], color: string, alpha: number, seed: number) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  const dx = (Math.sin(seed * 12.9) * 0.5) * 0.08, dy = (Math.cos(seed * 7.3) * 0.5) * 0.08;
  c.fill(pathCm(S, pts.map(([x, y]) => [x + dx, y + dy] as P)));
  c.restore();
}
