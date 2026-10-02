import * as THREE from 'three';
import { hash, clamp01, smooth } from '../kit/anim.ts';
import { HC } from '../songs/hopes/palette.ts';

/**
 * THE PAPER PEOPLE (No. 07 "Hopes and Copes", builder B). Victorian black-paper
 * profile silhouettes, the period's own way of drawing a person: a man (side-
 * whiskers, high collar and cravat, optional top hat), a woman (centre-parted
 * hair, chignon and a ringlet, lace collar; bustle dress when full length), a
 * child (big curly head, round collar) and a young man (tousled hair,
 * neckerchief, optional cap). Smooth procedural profiles (Catmull-Rom outlines
 * drawn once to a canvas), sympathetic, never mocked. They face +x (to the
 * right of their own card); `facing: -1` mirrors them.
 *
 * Units: metres. Every mode stands on / hangs from its group's origin, the
 * card in the local x/y plane facing +z (toward a camera on +z).
 *
 * ---------------------------------------------------------------- API
 *   import { Silhouette, drawSilhouette, SITTERS } from '../../../heroes/hc-silhouette.ts';
 *
 *   const s = new Silhouette({
 *     kind: 'man' | 'woman' | 'child' | 'youth',
 *     figure?: 'bust' | 'full',       // head & shoulders (default) or the whole standing figure
 *     mode?: 'cutout' | 'portrait' | 'standee' | 'card',
 *        //  'cutout'  : just the black paper shape (default)
 *        //  'portrait': the bust on cream card in an oval frame (frame: 'gilt' | 'ebony'), with a
 *        //              hanging ring; `height` = the frame's outer height
 *        //  'standee' : the cut-out on a little wooden foot block (stand-up, for the stage/desk)
 *        //  'card'    : printed on a flat cream card with a deckle edge and a ruled border
 *     height?: number,                // the black shape's height (m; 0.12). 'portrait': the frame's height
 *     facing?: 1 | -1,                // 1 = faces +x (default); -1 mirrors
 *     hat?: boolean,                  // man: a top hat; youth: a flat cap (default false)
 *     arm?: number,                   // full figure: 0 = arm hanging (default) .. 1 = reaching forward
 *     frame?: 'gilt' | 'ebony',       // portrait frame (gilt)
 *     env?: THREE.Texture,            // cin.envMap (always pass it: the r186 env gotcha, docs/07-cinema.md)
 *     pieces?: number,                // how many paper pieces it can come apart into (0 = never; ~120 is good)
 *     seed?: number,
 *     shadows?: boolean,              // cast/receive shadows (true)
 *   })
 *   group.add(s.root)                 // position/rotate s.root; feet (or the bust's base) on its origin
 *   s.update({                        // every sub-frame (pure function of its params)
 *     t,
 *     fade?: number,                  // 0 = solid .. 1 = gone (soft dissolve through the paper)
 *     apart?: number,                 // 0 = whole .. 1 = fully come apart: the paper tears into `pieces`
 *                                     //   small torn bits that lift and drift along `drift`, tumbling
 *     drift?: THREE.Vector3Like,      // world-space direction (and distance, m) the pieces drift (0, 0.15, -0.3)
 *     spread?: number,                // how much the pieces scatter sideways (0.35 of the drift length)
 *     sway?: number,                  // gentle rock about the foot (radians amplitude; 0)
 *     glow?: number,                  // 0..1 a warm rim of lamplight round the edge (0)
 *     tint?: THREE.ColorRepresentation, // tint the paper (default ink black)
 *   })
 *   s.pieceCount                      // number of pieces actually in use (only those with paper on them)
 *   s.pieceWorld(i, out?)             // world centre of piece i in the last update (to hand it to atoms etc.)
 *   s.headWorld(out?)                 // world point at the face (eye height, nose side): labels, sight-lines
 *   s.size                            // { w, h } of the black shape (m)
 *
 *   // 2D, for engravings, backdrops, cards and HUD (any Canvas2D):
 *   drawSilhouette(c, kind, x, y, h, { figure?, facing?, hat?, arm?, color? })
 *       // fills the silhouette with its feet (or bust base) at (x, y), h tall (canvas units, y down)
 *   SITTERS                           // ['man', 'woman', 'child', 'youth']
 *
 * Notes: the cut-out is an alpha-tested quad (crisp at any size; the Cinema's
 * sub-frame jitter anti-aliases the edge). Pieces are tiles of the same quad,
 * cut with torn edges as they separate, so `apart: 0` is pixel-identical to
 * the whole figure.
 */

export type Sitter = 'man' | 'woman' | 'child' | 'youth';
export const SITTERS: Sitter[] = ['man', 'woman', 'child', 'youth'];
export type Figure = 'bust' | 'full';

// ---------------------------------------------------------------- outlines
// Bust outlines in "bust units": base at y = 0, crown ~1, facing +x. A third
// value of 1 marks a sharp corner (zero tangent). Points run up the front,
// over the head and down the back; the closing base sweep is added after.
type P = [number, number, number?];

const MAN_BUST: P[] = [
  [0.2, 0.02],
  [0.255, 0.16],
  [0.27, 0.27],
  [0.245, 0.355],
  [0.268, 0.405],
  [0.238, 0.452],
  [0.258, 0.488, 1],
  [0.206, 0.5],
  [0.214, 0.524],
  [0.243, 0.543],
  [0.252, 0.563],
  [0.24, 0.584],
  [0.258, 0.597],
  [0.249, 0.609],
  [0.262, 0.621],
  [0.256, 0.637],
  [0.27, 0.648],
  [0.299, 0.661],
  [0.286, 0.69],
  [0.263, 0.733],
  [0.256, 0.751],
  [0.267, 0.775],
  [0.263, 0.81],
  [0.25, 0.85],
  [0.233, 0.882],
  [0.245, 0.903],
  [0.206, 0.94],
  [0.12, 0.974],
  [0.02, 0.988],
  [-0.09, 0.972],
  [-0.165, 0.92],
  [-0.188, 0.84],
  [-0.184, 0.76],
  [-0.165, 0.69],
  [-0.148, 0.62],
  [-0.142, 0.55],
  [-0.168, 0.492],
  [-0.25, 0.432],
  [-0.34, 0.362],
  [-0.39, 0.262],
  [-0.4, 0.14],
  [-0.37, 0.02],
];

const WOMAN_BUST: P[] = [
  [0.17, 0.02],
  [0.25, 0.14],
  [0.256, 0.235],
  [0.236, 0.29],
  [0.25, 0.305],
  [0.226, 0.322],
  [0.238, 0.338],
  [0.208, 0.352],
  [0.198, 0.4],
  [0.196, 0.452],
  [0.206, 0.5],
  [0.234, 0.524],
  [0.243, 0.544],
  [0.233, 0.564],
  [0.249, 0.577],
  [0.241, 0.588],
  [0.253, 0.6],
  [0.247, 0.616],
  [0.259, 0.627],
  [0.281, 0.642],
  [0.268, 0.667],
  [0.251, 0.705],
  [0.247, 0.724],
  [0.255, 0.745],
  [0.253, 0.79],
  [0.239, 0.83],
  [0.202, 0.875],
  [0.12, 0.91],
  [0.02, 0.922],
  [-0.08, 0.906],
  [-0.15, 0.872],
  [-0.205, 0.856],
  [-0.268, 0.826],
  [-0.292, 0.765],
  [-0.262, 0.712],
  [-0.2, 0.702],
  [-0.172, 0.662],
  [-0.192, 0.622],
  [-0.166, 0.59],
  [-0.188, 0.555],
  [-0.162, 0.528],
  [-0.132, 0.498],
  [-0.122, 0.44],
  [-0.162, 0.38],
  [-0.27, 0.322],
  [-0.35, 0.242],
  [-0.372, 0.122],
  [-0.34, 0.02],
];

const CHILD_BUST: P[] = [
  [0.15, 0.02],
  [0.21, 0.14],
  [0.216, 0.255],
  [0.244, 0.3],
  [0.2, 0.338],
  [0.176, 0.398],
  [0.19, 0.438],
  [0.219, 0.458],
  [0.216, 0.478],
  [0.229, 0.489],
  [0.222, 0.5],
  [0.233, 0.512],
  [0.237, 0.53],
  [0.253, 0.545],
  [0.237, 0.565],
  [0.226, 0.59],
  [0.236, 0.62],
  [0.241, 0.68],
  [0.222, 0.74],
  [0.196, 0.786],
  [0.152, 0.826],
  [0.1, 0.852],
  [0.04, 0.872],
  [-0.03, 0.866],
  [-0.092, 0.85],
  [-0.152, 0.812],
  [-0.2, 0.752],
  [-0.222, 0.682],
  [-0.212, 0.612],
  [-0.232, 0.572],
  [-0.202, 0.532],
  [-0.212, 0.492],
  [-0.152, 0.422],
  [-0.2, 0.342],
  [-0.28, 0.272],
  [-0.31, 0.152],
  [-0.29, 0.02],
];

const YOUTH_BUST: P[] = [
  [0.19, 0.02],
  [0.245, 0.16],
  [0.255, 0.27],
  [0.232, 0.34],
  [0.254, 0.378],
  [0.222, 0.418],
  [0.212, 0.468],
  [0.21, 0.505],
  [0.236, 0.535],
  [0.244, 0.557],
  [0.233, 0.578],
  [0.25, 0.591],
  [0.241, 0.602],
  [0.254, 0.614],
  [0.248, 0.63],
  [0.262, 0.641],
  [0.288, 0.655],
  [0.276, 0.684],
  [0.256, 0.726],
  [0.25, 0.744],
  [0.26, 0.768],
  [0.257, 0.805],
  [0.244, 0.846],
  [0.256, 0.866],
  [0.236, 0.884],
  [0.25, 0.902],
  [0.21, 0.93],
  [0.226, 0.952],
  [0.15, 0.965],
  [0.06, 0.985],
  [-0.04, 0.978],
  [-0.12, 0.952],
  [-0.172, 0.9],
  [-0.188, 0.83],
  [-0.18, 0.755],
  [-0.168, 0.69],
  [-0.152, 0.625],
  [-0.144, 0.56],
  [-0.162, 0.49],
  [-0.24, 0.43],
  [-0.33, 0.36],
  [-0.378, 0.26],
  [-0.388, 0.14],
  [-0.36, 0.02],
];

const BUSTS: Record<Sitter, P[]> = { man: MAN_BUST, woman: WOMAN_BUST, child: CHILD_BUST, youth: YOUTH_BUST };
/** where the eye sits on each bust (bust units), for headWorld() */
const EYE: Record<Sitter, [number, number]> = { man: [0.2, 0.76], woman: [0.19, 0.735], child: [0.18, 0.6], youth: [0.2, 0.75] };
/** chin and crown heights (bust units) */
const HEAD: Record<Sitter, { chin: number; crown: number; neck: number }> = {
  man: { chin: 0.543, crown: 0.988, neck: 0.45 },
  woman: { chin: 0.524, crown: 0.922, neck: 0.4 },
  child: { chin: 0.458, crown: 0.872, neck: 0.36 },
  youth: { chin: 0.535, crown: 0.985, neck: 0.42 },
};

/** Catmull-Rom through the points as cubic Béziers (closed), corners where p[2] = 1 */
function splinePath(pts: P[], X: (x: number, y: number) => [number, number]): Path2D {
  const path = new Path2D();
  const n = pts.length;
  const at = (i: number) => pts[((i % n) + n) % n];
  const [sx, sy] = X(at(0)[0], at(0)[1]);
  path.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const k1 = p1[2] ? 0 : 1 / 6;
    const k2 = p2[2] ? 0 : 1 / 6;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) * k1, p1[1] + (p2[1] - p0[1]) * k1];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) * k2, p2[1] - (p3[1] - p1[1]) * k2];
    const a = X(c1[0], c1[1]), b = X(c2[0], c2[1]), e = X(p2[0], p2[1]);
    path.bezierCurveTo(a[0], a[1], b[0], b[1], e[0], e[1]);
  }
  path.closePath();
  return path;
}

/** the bust's outline plus its closing base sweep (a shallow convex socle cut) */
function bustPoints(kind: Sitter): P[] {
  const pts = BUSTS[kind].slice();
  const first = pts[0], last = pts[pts.length - 1];
  const mid = (first[0] + last[0]) / 2;
  pts.push([last[0] * 0.55 + mid * 0.45, -0.012], [mid, -0.022], [first[0] * 0.55 + mid * 0.45, -0.012]);
  return pts;
}

// Full figures: figure units, heels at y = 0, crown at y = 1 (before any hat),
// facing +x. Each is the bust's head (clipped at the neck, scaled) plus a body.
interface FullDef {
  /** head height as a fraction of the figure (chin to crown) */
  head: number;
  /** body outline (coat / bodice / smock) */
  body: P[];
  /** legs: [hip, ankle] pairs and width (figure units); none for a long skirt */
  legs: { a: [number, number]; b: [number, number]; w: number }[];
  /** shoes: [heel x, toe x, y, height] */
  shoes: [number, number, number, number][];
  /** arm: shoulder, elbow, hand at rest; width */
  arm: { s: [number, number]; e: [number, number]; h: [number, number]; w: number };
  /** neck fill: a short column joining head and body (x0, x1, y0, y1) */
  neck: [number, number, number, number];
}

const FULL: Record<Sitter, FullDef> = {
  man: {
    head: 0.135,
    body: [
      [0.036, 0.846],
      [0.07, 0.79],
      [0.078, 0.7],
      [0.066, 0.62],
      [0.072, 0.53],
      [0.074, 0.468, 1],
      [-0.068, 0.462, 1],
      [-0.082, 0.54],
      [-0.064, 0.625],
      [-0.07, 0.72],
      [-0.064, 0.8],
      [-0.032, 0.85],
    ],
    legs: [
      { a: [0.018, 0.5], b: [0.042, 0.045], w: 0.05 },
      { a: [-0.02, 0.5], b: [-0.036, 0.045], w: 0.05 },
    ],
    shoes: [
      [0.012, 0.11, 0.0, 0.034],
      [-0.06, 0.03, 0.0, 0.034],
    ],
    arm: { s: [-0.004, 0.8], e: [0.004, 0.655], h: [0.04, 0.54], w: 0.044 },
    neck: [-0.028, 0.034, 0.82, 0.87],
  },
  woman: {
    head: 0.13,
    body: [
      [0.032, 0.846],
      [0.066, 0.79],
      [0.072, 0.745],
      [0.046, 0.664],
      [0.07, 0.5],
      [0.094, 0.24],
      [0.116, 0.02],
      [0.12, 0.0, 1],
      [-0.122, 0.0, 1],
      [-0.12, 0.12],
      [-0.13, 0.3],
      [-0.152, 0.45],
      [-0.168, 0.54],
      [-0.12, 0.618],
      [-0.044, 0.664],
      [-0.052, 0.75],
      [-0.044, 0.818],
      [-0.03, 0.85],
    ],
    legs: [],
    shoes: [[0.08, 0.142, 0.0, 0.022]],
    arm: { s: [-0.004, 0.8], e: [0.012, 0.69], h: [0.058, 0.63], w: 0.04 },
    neck: [-0.024, 0.03, 0.82, 0.87],
  },
  child: {
    head: 0.2,
    body: [
      [0.034, 0.79],
      [0.074, 0.71],
      [0.084, 0.6],
      [0.102, 0.42],
      [0.104, 0.37, 1],
      [-0.1, 0.366, 1],
      [-0.092, 0.5],
      [-0.074, 0.7],
      [-0.034, 0.792],
    ],
    legs: [
      { a: [0.024, 0.4], b: [0.038, 0.05], w: 0.052 },
      { a: [-0.022, 0.4], b: [-0.03, 0.05], w: 0.052 },
    ],
    shoes: [
      [0.012, 0.1, 0.0, 0.04],
      [-0.054, 0.03, 0.0, 0.04],
    ],
    arm: { s: [-0.002, 0.75], e: [0.012, 0.61], h: [0.05, 0.51], w: 0.05 },
    neck: [-0.03, 0.035, 0.76, 0.81],
  },
  youth: {
    head: 0.13,
    body: [
      [0.034, 0.846],
      [0.066, 0.79],
      [0.07, 0.7],
      [0.062, 0.6],
      [0.064, 0.552, 1],
      [-0.06, 0.548, 1],
      [-0.066, 0.62],
      [-0.064, 0.72],
      [-0.06, 0.8],
      [-0.03, 0.85],
    ],
    legs: [
      { a: [0.016, 0.56], b: [0.05, 0.045], w: 0.046 },
      { a: [-0.018, 0.56], b: [-0.044, 0.045], w: 0.046 },
    ],
    shoes: [
      [0.02, 0.112, 0.0, 0.032],
      [-0.07, 0.022, 0.0, 0.032],
    ],
    arm: { s: [-0.004, 0.8], e: [0.0, 0.66], h: [0.032, 0.55], w: 0.04 },
    neck: [-0.026, 0.032, 0.82, 0.87],
  },
};

/** hat outlines in bust units (drawn with the bust; full figures reuse them via the head transform) */
function drawHat(c: CanvasRenderingContext2D, kind: Sitter, X: (x: number, y: number) => [number, number]) {
  if (kind === 'man') {
    // a tall top hat, a touch flared, its brim curling up at the sides
    const crown: P[] = [
      [-0.16, 0.93, 1],
      [-0.175, 1.3],
      [-0.17, 1.37, 1],
      [0.19, 1.39, 1],
      [0.19, 1.32],
      [0.17, 0.95, 1],
    ];
    c.beginPath();
    for (let i = 0; i < crown.length; i++) {
      const [x, y] = X(crown[i][0], crown[i][1]);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
    const brim: P[] = [
      [-0.28, 0.975],
      [-0.2, 0.935],
      [0.0, 0.925],
      [0.22, 0.94],
      [0.31, 0.99],
      [0.3, 1.005],
      [0.2, 0.975],
      [0.0, 0.965],
      [-0.2, 0.972],
      [-0.27, 0.99],
    ];
    c.fill(splinePath(brim, X));
  } else if (kind === 'youth') {
    // a soft flat cap with a short peak
    const cap: P[] = [
      [-0.19, 0.88],
      [-0.2, 0.96],
      [-0.1, 1.04],
      [0.08, 1.06],
      [0.24, 1.0],
      [0.34, 0.95, 1],
      [0.22, 0.925],
      [0.05, 0.93],
      [-0.12, 0.91],
    ];
    c.fill(splinePath(cap, X));
  }
}

export interface DrawOpts {
  figure?: Figure;
  facing?: 1 | -1;
  hat?: boolean;
  arm?: number;
  color?: string;
}

/** the figure's extent in its own units: bust units or figure units (for sizing canvases) */
function extent(kind: Sitter, figure: Figure, hat: boolean) {
  if (figure === 'bust') {
    const top = hat && kind === 'man' ? 1.4 : hat && kind === 'youth' ? 1.07 : HEAD[kind].crown + 0.004;
    return { x0: kind === 'woman' ? -0.38 : -0.41, x1: hat && kind === 'man' ? 0.32 : hat && kind === 'youth' ? 0.35 : 0.31, y0: -0.025, y1: top };
  }
  const d = FULL[kind];
  const s = d.head / (HEAD[kind].crown - HEAD[kind].chin);
  const hatTop = hat && kind === 'man' ? 1 + (1.4 - HEAD.man.crown) * s : hat && kind === 'youth' ? 1 + (1.07 - HEAD.youth.crown) * s : 1.004;
  return { x0: kind === 'woman' ? -0.19 : -0.13, x1: 0.16, y0: -0.005, y1: hatTop };
}

/**
 * Fill a silhouette on any Canvas2D, its feet (or bust base) at (x, y), `h`
 * tall (the black shape's full height including any hat), facing right unless
 * facing = -1. Canvas y runs down.
 */
export function drawSilhouette(c: CanvasRenderingContext2D, kind: Sitter, x: number, y: number, h: number, o: DrawOpts = {}) {
  const figure = o.figure ?? 'bust';
  const facing = o.facing ?? 1;
  const hat = !!o.hat;
  const ex = extent(kind, figure, hat);
  const k = h / (ex.y1 - ex.y0);
  c.save();
  c.fillStyle = o.color ?? HC.ink;
  c.strokeStyle = o.color ?? HC.ink;
  // unit → canvas
  const U = (ux: number, uy: number): [number, number] => [x + facing * ux * k, y - (uy - ex.y0) * k];
  if (figure === 'bust') {
    c.fill(splinePath(bustPoints(kind), U));
    if (hat) drawHat(c, kind, U);
  } else {
    const d = FULL[kind];
    const hd = HEAD[kind];
    const s = d.head / (hd.crown - hd.chin);
    // the head: the bust outline above its neck, scaled so the crown is at 1
    const B = (bx: number, by: number): [number, number] => U(bx * s, 1 - (hd.crown - by) * s);
    c.save();
    const clipTop = U(0, 2), clipBot = B(0, hd.neck);
    c.beginPath();
    c.rect(-1e5, Math.min(clipTop[1], clipBot[1]), 2e5, Math.abs(clipBot[1] - clipTop[1]));
    c.clip();
    c.fill(splinePath(bustPoints(kind), B));
    c.restore();
    if (hat) drawHat(c, kind, B);
    // neck column
    const [nx0, nx1, ny0, ny1] = d.neck;
    c.beginPath();
    const n0 = U(nx0, ny0), n1 = U(nx1, ny0), n2 = U(nx1, ny1), n3 = U(nx0, ny1);
    c.moveTo(n0[0], n0[1]);
    c.lineTo(n1[0], n1[1]);
    c.lineTo(n2[0], n2[1]);
    c.lineTo(n3[0], n3[1]);
    c.closePath();
    c.fill();
    // legs, shoes
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const L of d.legs) {
      c.lineWidth = L.w * k;
      c.beginPath();
      const a = U(L.a[0], L.a[1]), b = U(L.b[0], L.b[1]);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    }
    for (const [hx, tx, sy, sh] of d.shoes) {
      const pts: P[] = [
        [hx, sy + 0.002, 1],
        [hx - 0.004, sy + sh * 0.9],
        [hx + (tx - hx) * 0.45, sy + sh * 1.05],
        [tx - 0.012, sy + sh * 0.55],
        [tx, sy + sh * 0.2],
        [tx - 0.006, sy + 0.001, 1],
      ];
      c.fill(splinePath(pts, U));
    }
    // body
    c.fill(splinePath(d.body, U));
    // the arm: shoulder → elbow → hand, raised forward by `arm`
    const A = d.arm;
    const r = clamp01(o.arm ?? 0);
    const rot = (p: [number, number], ang: number): [number, number] => {
      const dx = p[0] - A.s[0], dy = p[1] - A.s[1];
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [A.s[0] + dx * ca - dy * sa, A.s[1] + dx * sa + dy * ca];
    };
    const e = rot(A.e, r * 1.25);
    const hnd = rot(A.h, r * 1.25 + r * 0.25);
    c.lineWidth = A.w * k;
    c.beginPath();
    const s0 = U(A.s[0], A.s[1]), e0 = U(e[0], e[1]), h0 = U(hnd[0], hnd[1]);
    c.moveTo(s0[0], s0[1]);
    c.quadraticCurveTo(e0[0], e0[1], h0[0], h0[1]);
    c.stroke();
    c.beginPath();
    c.ellipse(h0[0], h0[1], A.w * 0.62 * k, A.w * 0.55 * k, 0, 0, Math.PI * 2);
    c.fill();
    // the man carries a cane
    if (kind === 'man' && r < 0.3) {
      c.lineWidth = 0.012 * k;
      const c0 = U(hnd[0] + 0.004, hnd[1] + 0.01), c1 = U(hnd[0] + 0.03, 0.002);
      c.beginPath();
      c.moveTo(c0[0], c0[1]);
      c.lineTo(c1[0], c1[1]);
      c.stroke();
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- the 3D cut-out
export interface SilhouetteOpts {
  kind: Sitter;
  figure?: Figure;
  mode?: 'cutout' | 'portrait' | 'standee' | 'card';
  height?: number;
  facing?: 1 | -1;
  hat?: boolean;
  arm?: number;
  frame?: 'gilt' | 'ebony';
  env?: THREE.Texture;
  pieces?: number;
  seed?: number;
  shadows?: boolean;
}

export interface SilhouetteParams {
  t: number;
  fade?: number;
  apart?: number;
  drift?: THREE.Vector3Like;
  spread?: number;
  sway?: number;
  glow?: number;
  tint?: THREE.ColorRepresentation;
}

const TEX_H = 2048;

/** a canvas holding the silhouette's alpha (white on black), with its unit box */
function silhouetteCanvas(kind: Sitter, figure: Figure, hat: boolean, arm: number) {
  const ex = extent(kind, figure, hat);
  const uw = ex.x1 - ex.x0, uh = ex.y1 - ex.y0;
  const pad = 0.03 * uh;
  const H = TEX_H;
  const k = H / (uh + pad * 2);
  const W = Math.ceil((uw + pad * 2) * k);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  drawSilhouette(c, kind, (-ex.x0 + pad) * k, H - pad * k, uh * k, { figure, hat, arm, color: '#fff' });
  return { cv, W, H, aspect: W / H, padFrac: pad / (uh + pad * 2), ex };
}

/** cream laid paper (for card and portrait grounds) */
function paperTexture(w: number, h: number, seed: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = HC.paper;
  c.fillRect(0, 0, w, h);
  // laid lines and soft mottling
  c.globalAlpha = 0.05;
  c.fillStyle = HC.paperShadow;
  for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 1);
  for (let i = 0; i < 260; i++) {
    const x = hash(seed + i * 3.1) * w, y = hash(seed + i * 7.7) * h, r = 8 + hash(seed + i * 1.3) * 60;
    c.globalAlpha = 0.025;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the shader patch that cuts each tile from the silhouette alpha with torn edges */
function patchTiles(m: THREE.Material, u: { uSil: { value: THREE.Texture }; uTear: { value: number }; uFade: { value: number } }) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSil = u.uSil;
    sh.uniforms.uTear = u.uTear;
    sh.uniforms.uFade = u.uFade;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTile; attribute float aSeed; varying vec2 vSilUv; varying vec2 vTileUv; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSilUv = aTile.xy + uv * aTile.zw; vTileUv = uv; vSeed = aSeed;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSil; uniform float uTear, uFade;
        varying vec2 vSilUv; varying vec2 vTileUv; varying float vSeed;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `{
          float a = texture2D(uSil, vSilUv).g;
          // torn edges: each tile's border eats inward with a ragged noise as the pieces separate
          vec2 e = min(vTileUv, 1.0 - vTileUv);
          float edge = min(e.x, e.y);
          float rag = 0.04 + 0.16 * vn(vTileUv * 9.0 + vSeed * 17.0) + 0.06 * vn(vTileUv * 31.0 + vSeed * 5.0);
          a *= 1.0 - step(edge, uTear * rag);
          // the fade dissolves through the paper's fibres
          float fib = vn(vSilUv * vec2(90.0, 30.0)) * 0.6 + vn(vSilUv * 260.0) * 0.4;
          a *= step(uFade * 1.02, fib * 0.98 + 0.01);
          diffuseColor.a = a;
          if (diffuseColor.a < 0.5) discard;
        }`,
      );
  };
  m.customProgramCacheKey = () => 'hc-sil-tiles';
}

function depthPatch(u: { uSil: { value: THREE.Texture }; uTear: { value: number }; uFade: { value: number } }, distance = false) {
  const m = distance ? new THREE.MeshDistanceMaterial() : new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSil = u.uSil;
    sh.uniforms.uTear = u.uTear;
    sh.uniforms.uFade = u.uFade;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTile; attribute float aSeed; varying vec2 vSilUv; varying vec2 vTileUv; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSilUv = aTile.xy + uv * aTile.zw; vTileUv = uv; vSeed = aSeed;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uSil; uniform float uTear, uFade;
        varying vec2 vSilUv; varying vec2 vTileUv; varying float vSeed;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        'void main() {',
        `void main() {
          {
            float a = texture2D(uSil, vSilUv).g;
            vec2 e = min(vTileUv, 1.0 - vTileUv);
            float rag = 0.04 + 0.16 * vn(vTileUv * 9.0 + vSeed * 17.0) + 0.06 * vn(vTileUv * 31.0 + vSeed * 5.0);
            a *= 1.0 - step(min(e.x, e.y), uTear * rag);
            float fib = vn(vSilUv * vec2(90.0, 30.0)) * 0.6 + vn(vSilUv * 260.0) * 0.4;
            a *= step(uFade * 1.02, fib * 0.98 + 0.01);
            if (a < 0.5) discard;
          }`,
      );
  };
  m.customProgramCacheKey = () => (distance ? 'hc-sil-dist' : 'hc-sil-depth');
  return m;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

export class Silhouette {
  readonly root = new THREE.Group();
  /** the paper shape's own pivot (sway, mirroring) */
  readonly paper = new THREE.Group();
  readonly size: { w: number; h: number };
  readonly kind: Sitter;
  pieceCount = 0;
  private mesh: THREE.InstancedMesh;
  private mat: THREE.MeshStandardMaterial;
  private u: { uSil: { value: THREE.Texture }; uTear: { value: number }; uFade: { value: number } };
  private tiles: { cx: number; cy: number; w: number; h: number; seed: number }[] = [];
  private opts: SilhouetteOpts;
  private eye: THREE.Vector3;
  private quadW: number;
  private quadH: number;
  private quadX0: number;
  private quadY0: number;
  private extra: THREE.Object3D[] = [];
  private frameMats: THREE.MeshStandardMaterial[] = [];

  constructor(o: SilhouetteOpts) {
    this.opts = o;
    this.kind = o.kind;
    const figure = o.figure ?? 'bust';
    const mode = o.mode ?? 'cutout';
    const facing = o.facing ?? 1;
    const seed = o.seed ?? 1;
    const shadows = o.shadows ?? true;
    const art = silhouetteCanvas(o.kind, figure, !!o.hat, o.arm ?? 0);
    const tex = new THREE.CanvasTexture(art.cv);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;

    // the black shape's height (m)
    let shapeH = o.height ?? 0.12;
    if (mode === 'portrait') shapeH = (o.height ?? 0.16) * 0.56;
    const uh = art.ex.y1 - art.ex.y0;
    const k = shapeH / uh; // metres per unit
    // the quad covers the canvas (with its padding)
    this.quadH = shapeH / (1 - art.padFrac * 2);
    this.quadW = this.quadH * art.aspect;
    const padM = art.padFrac * this.quadH;
    this.quadX0 = art.ex.x0 * k - padM; // left edge in local metres (x = 0 at the unit origin)
    this.quadY0 = -padM; // bottom edge: the shape's base at y = 0
    this.size = { w: (art.ex.x1 - art.ex.x0) * k, h: shapeH };
    const [ex, ey] = figure === 'bust' ? EYE[o.kind] : [0.055, 1 - FULL[o.kind].head * 0.42];
    this.eye = new THREE.Vector3(ex * k, (ey - art.ex.y0) * k, 0);

    this.u = { uSil: { value: tex }, uTear: { value: 0 }, uFade: { value: 0 } };
    this.mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(HC.ink),
      roughness: 0.92,
      metalness: 0,
      side: THREE.DoubleSide,
      envMap: o.env ?? null,
      envMapIntensity: 0.03,
      transparent: false,
    });
    patchTiles(this.mat, this.u);

    // tiles: one whole tile, or a grid of pieces (only those with paper on them)
    const nWanted = Math.max(0, Math.floor(o.pieces ?? 0));
    if (nWanted <= 1) {
      this.tiles.push({ cx: 0.5, cy: 0.5, w: 1, h: 1, seed: 0 });
    } else {
      // pick a grid with roughly square tiles, oversampled so ~nWanted land on paper
      const c = art.cv.getContext('2d', { willReadFrequently: true })!;
      const img = c.getImageData(0, 0, art.W, art.H).data;
      const fill = (u0: number, v0: number, u1: number, v1: number) => {
        let hit = 0, tot = 0;
        for (let j = 0; j < 6; j++)
          for (let i = 0; i < 6; i++) {
            const px = Math.floor((u0 + ((i + 0.5) / 6) * (u1 - u0)) * (art.W - 1));
            const py = Math.floor((1 - (v0 + ((j + 0.5) / 6) * (v1 - v0))) * (art.H - 1));
            tot++;
            if (img[(py * art.W + px) * 4 + 1] > 127) hit++;
          }
        return hit / tot;
      };
      const coverage = 0.35;
      const cells = nWanted / coverage;
      const rows = Math.max(2, Math.round(Math.sqrt(cells / art.aspect)));
      const cols = Math.max(2, Math.round(cells / rows));
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          const u0 = q / cols, u1 = (q + 1) / cols, v0 = r / rows, v1 = (r + 1) / rows;
          if (fill(u0, v0, u1, v1) <= 0) continue;
          this.tiles.push({ cx: (u0 + u1) / 2, cy: (v0 + v1) / 2, w: u1 - u0, h: v1 - v0, seed: hash(seed * 13.1 + r * 7.3 + q * 1.7) });
        }
    }
    this.pieceCount = this.tiles.length;
    const geo = new THREE.PlaneGeometry(1, 1);
    const n = this.tiles.length;
    const aTile = new Float32Array(n * 4);
    const aSeed = new Float32Array(n);
    this.tiles.forEach((tl, i) => {
      aTile.set([tl.cx - tl.w / 2, tl.cy - tl.h / 2, tl.w, tl.h], i * 4);
      aSeed[i] = tl.seed;
    });
    geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(aTile, 4));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = shadows;
    this.mesh.customDepthMaterial = depthPatch(this.u);
    this.mesh.customDistanceMaterial = depthPatch(this.u, true);
    this.paper.scale.x = facing;
    this.paper.add(this.mesh);
    this.root.add(this.paper);

    if (mode === 'portrait') this.buildPortrait(o, shapeH, seed);
    if (mode === 'standee') this.buildStandee(o, shadows);
    if (mode === 'card') this.buildCard(o, shapeH, seed);
    this.update({ t: 0 });
  }

  private buildPortrait(o: SilhouetteOpts, shapeH: number, seed: number) {
    const H = o.height ?? 0.16;
    const ry = H / 2, rx = ry * 0.8;
    const ring = H * 0.085;
    const env = o.env ?? null;
    // the cream ground (slightly recessed)
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(1, 96),
      new THREE.MeshStandardMaterial({ map: paperTexture(512, 640, seed), roughness: 0.9, envMap: env, envMapIntensity: 0.04 }),
    );
    ground.scale.set(rx - ring * 0.5, ry - ring * 0.5, 1);
    ground.position.set(0, 0, -0.0015);
    ground.receiveShadow = true;
    // the frame: an oval ring with a rounded bevel
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, rx - ring, ry - ring, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(shape, { depth: ring * 0.35, bevelEnabled: true, bevelThickness: ring * 0.3, bevelSize: ring * 0.28, bevelSegments: 5, curveSegments: 96 });
    const gilt = (o.frame ?? 'gilt') === 'gilt';
    const fm = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gilt ? HC.gilt : '#120d0a'),
      metalness: gilt ? 1 : 0.1,
      roughness: gilt ? 0.32 : 0.28,
      envMap: env,
      envMapIntensity: gilt ? 0.5 : 0.15,
    });
    this.frameMats.push(fm);
    const frame = new THREE.Mesh(fg, fm);
    frame.position.z = -ring * 0.35;
    frame.castShadow = frame.receiveShadow = true;
    // a gilt slip just inside an ebony frame
    if (!gilt) {
      const sl = new THREE.Shape();
      sl.absellipse(0, 0, rx - ring * 0.92, ry - ring * 0.92, 0, Math.PI * 2, false, 0);
      const sh = new THREE.Path();
      sh.absellipse(0, 0, rx - ring * 1.05, ry - ring * 1.05, 0, Math.PI * 2, true, 0);
      sl.holes.push(sh);
      const slip = new THREE.Mesh(
        new THREE.ExtrudeGeometry(sl, { depth: 0.001, bevelEnabled: false, curveSegments: 96 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(HC.gilt), metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.5 }),
      );
      slip.position.z = -0.001;
      this.root.add(slip);
    }
    // a little hanging ring and bow at the top
    const hang = new THREE.Mesh(new THREE.TorusGeometry(ring * 0.45, ring * 0.09, 10, 32), fm);
    hang.position.set(0, ry + ring * 0.35, -ring * 0.1);
    this.root.add(ground, frame, hang);
    // centre the bust: shape is base-at-0, its unit box offset; put its middle at the oval centre, a touch low
    this.paper.position.set(-this.shapeMidX() * (o.facing ?? 1), -shapeH * 0.56, 0);
  }

  private buildStandee(o: SilhouetteOpts, shadows: boolean) {
    const h = this.size.h;
    const w = Math.max(this.size.w * 0.9, h * 0.22);
    const env = o.env ?? null;
    const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5a3420'), roughness: 0.55, envMap: env, envMapIntensity: 0.12 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.045, h * 0.12), wood);
    block.position.set(this.size.w * 0.0, h * 0.0225, 0);
    block.castShadow = block.receiveShadow = shadows;
    // a bevelled top edge reads as a turned plinth
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.012, h * 0.1), wood);
    lip.position.set(block.position.x, h * 0.051, 0);
    lip.castShadow = lip.receiveShadow = shadows;
    this.root.add(block, lip);
    this.paper.position.y = h * 0.057;
    this.extra.push(block, lip);
  }

  private buildCard(o: SilhouetteOpts, shapeH: number, seed: number) {
    const ch = shapeH * 1.28, cw = Math.max(this.size.w * 1.5, ch * 0.72);
    const cv = document.createElement('canvas');
    cv.width = 768;
    cv.height = Math.round((768 * ch) / cw);
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const W = cv.width, H = cv.height;
    c.fillStyle = HC.paper;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.05;
    c.fillStyle = HC.paperShadow;
    for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 1);
    c.globalAlpha = 1;
    // a ruled double border
    c.strokeStyle = HC.ink;
    c.lineWidth = 3;
    c.strokeRect(W * 0.06, H * 0.05, W * 0.88, H * 0.9);
    c.lineWidth = 1.2;
    c.strokeRect(W * 0.075, H * 0.062, W * 0.85, H * 0.876);
    // deckle edge: ragged alpha
    const a = document.createElement('canvas');
    a.width = W;
    a.height = H;
    const ac = a.getContext('2d', { willReadFrequently: true })!;
    ac.fillStyle = '#000';
    ac.fillRect(0, 0, W, H);
    ac.fillStyle = '#fff';
    ac.beginPath();
    const n = 120;
    const edge = (i: number, s: number) => 4 + hash(seed * 3.3 + i * 1.7 + s * 91.1) * 7;
    for (let i = 0; i <= n; i++) ac.lineTo((i / n) * W, edge(i, 0));
    for (let i = 0; i <= n; i++) ac.lineTo(W - edge(i, 1), (i / n) * H);
    for (let i = n; i >= 0; i--) ac.lineTo((i / n) * W, H - edge(i, 2));
    for (let i = n; i >= 0; i--) ac.lineTo(edge(i, 3), (i / n) * H);
    ac.closePath();
    ac.fill();
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const alpha = new THREE.CanvasTexture(a);
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(cw, ch),
      new THREE.MeshStandardMaterial({ map, alphaMap: alpha, alphaTest: 0.5, roughness: 0.88, side: THREE.DoubleSide, envMap: o.env ?? null, envMapIntensity: 0.04 }),
    );
    card.position.set(0, ch / 2, -0.0008);
    card.castShadow = card.receiveShadow = o.shadows ?? true;
    this.root.add(card);
    // centre the printed figure on the card
    this.paper.position.set(-this.shapeMidX() * (o.facing ?? 1), (ch - shapeH) / 2, 0);
    this.mat.roughness = 0.6;
  }

  /** the black shape's horizontal middle in the paper's local (unmirrored) space */
  private shapeMidX() {
    const ex = extent(this.kind, this.opts.figure ?? 'bust', !!this.opts.hat);
    const k = this.size.h / (ex.y1 - ex.y0);
    return ((ex.x0 + ex.x1) / 2) * k;
  }

  update(p: SilhouetteParams) {
    const apart = clamp01(p.apart ?? 0);
    this.u.uFade.value = clamp01(p.fade ?? 0);
    this.u.uTear.value = smooth(apart * 3);
    this.mat.color.set(p.tint ?? '#070605');
    const g = clamp01(p.glow ?? 0);
    this.mat.emissive.set(HC.lamp).multiplyScalar(g * 0.15);
    this.paper.visible = (p.fade ?? 0) < 0.999;
    this.paper.rotation.z = (p.sway ?? 0) * Math.sin(p.t * 1.7);
    // drift is world-space: bring it into the paper's local space (ignoring the root's scale)
    const drift = new THREE.Vector3(p.drift?.x ?? 0, p.drift?.y ?? 0.15, p.drift?.z ?? -0.3);
    this.paper.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(this.paper.matrixWorld).invert();
    const dl = drift.clone().transformDirection(inv).multiplyScalar(drift.length() / Math.max(1e-6, new THREE.Vector3().setFromMatrixScale(this.paper.matrixWorld).x));
    const spread = (p.spread ?? 0.35) * drift.length();
    const QW = this.quadW, QH = this.quadH;
    for (let i = 0; i < this.tiles.length; i++) {
      const tl = this.tiles[i];
      const x = this.quadX0 + tl.cx * QW;
      const y = this.quadY0 + tl.cy * QH;
      // each piece lets go on its own schedule (top first, a little random), lifts, drifts and tumbles
      const order = 0.55 * (1 - tl.cy) + 0.45 * tl.seed;
      const a = smooth((apart * 1.6 - order * 0.6) / 1.0);
      const s1 = hash(tl.seed * 91.7 + 3.1) - 0.5, s2 = hash(tl.seed * 13.3 + 8.2) - 0.5, s3 = hash(tl.seed * 47.9 + 1.4) - 0.5;
      const wob = Math.sin(p.t * (1.3 + tl.seed) + tl.seed * 30) * 0.004 * a;
      _v.set(x + dl.x * a + s1 * spread * a + wob, y + dl.y * a + s2 * spread * 0.6 * a + a * a * 0.02, dl.z * a + s3 * spread * a);
      _e.set(s2 * 6 * a + Math.sin(p.t * 2.1 + tl.seed * 9) * 0.6 * a, s3 * 6 * a, s1 * 4 * a);
      _q.setFromEuler(_e);
      _s.set(tl.w * QW, tl.h * QH, 1);
      _m.compose(_v, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** world centre of piece i (after the last update) */
  pieceWorld(i: number, out = new THREE.Vector3()) {
    this.mesh.getMatrixAt(i % Math.max(1, this.tiles.length), _m);
    out.setFromMatrixPosition(_m);
    this.mesh.updateWorldMatrix(true, false);
    return out.applyMatrix4(this.mesh.matrixWorld);
  }

  /** world point at the eye (a little in front of the face) */
  headWorld(out = new THREE.Vector3()) {
    this.paper.updateWorldMatrix(true, false);
    return out.copy(this.eye).applyMatrix4(this.paper.matrixWorld);
  }
}
