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
// Everything is drawn in HEAD UNITS: the chin's underside at y = 0, the crown
// at y = 1, +x forward (the face looks toward +x). A bust adds shoulders below
// the neck (down to y ≈ -1.15); a full figure adds a body down to its feet.
// Shapes are filled together (their union is the silhouette). A third value
// of 1 on a point marks a sharp corner.
type P = [number, number, number?];

/** head + neck outlines (the neck runs down to y ≈ -0.6, under the torso) */
const HEADS: Record<Sitter, P[]> = {
  man: [
    [-0.07, -0.62],
    [-0.06, -0.24],
    [-0.08, -0.13],
    [-0.1, -0.05],
    [-0.02, -0.012],
    [0.05, 0.02],
    [0.088, 0.07],
    [0.07, 0.122],
    [0.096, 0.17],
    [0.081, 0.205],
    [0.106, 0.24],
    [0.09, 0.288],
    [0.122, 0.306],
    [0.2, 0.348],
    [0.15, 0.432],
    [0.096, 0.522],
    [0.122, 0.578],
    [0.116, 0.68],
    [0.092, 0.775],
    [0.064, 0.842],
    [0.09, 0.892],
    [0.02, 0.962],
    [-0.18, 1.012],
    [-0.42, 0.982],
    [-0.6, 0.83],
    [-0.655, 0.63],
    [-0.61, 0.43],
    [-0.52, 0.3],
    [-0.47, 0.14],
    [-0.49, -0.2],
    [-0.52, -0.62],
  ],
  woman: [
    [-0.08, -0.62],
    [-0.072, -0.22],
    [-0.1, -0.06],
    [-0.02, -0.01],
    [0.045, 0.024],
    [0.077, 0.074],
    [0.062, 0.124],
    [0.092, 0.17],
    [0.077, 0.206],
    [0.102, 0.242],
    [0.086, 0.29],
    [0.112, 0.306],
    [0.168, 0.343],
    [0.132, 0.422],
    [0.09, 0.512],
    [0.112, 0.572],
    [0.108, 0.69],
    [0.072, 0.8],
    [0.0, 0.902],
    [-0.15, 0.982],
    [-0.38, 0.992],
    [-0.56, 0.882],
    [-0.64, 0.7],
    [-0.62, 0.5],
    [-0.52, 0.36],
    [-0.46, 0.15],
    [-0.47, -0.2],
    [-0.5, -0.62],
  ],
  child: [
    [-0.09, -0.5],
    [-0.085, -0.16],
    [-0.11, -0.04],
    [-0.02, 0.0],
    [0.05, 0.03],
    [0.082, 0.08],
    [0.066, 0.122],
    [0.088, 0.162],
    [0.076, 0.192],
    [0.096, 0.222],
    [0.09, 0.262],
    [0.134, 0.304],
    [0.104, 0.362],
    [0.086, 0.42],
    [0.122, 0.5],
    [0.142, 0.64],
    [0.11, 0.78],
    [0.04, 0.9],
    [-0.12, 0.99],
    [-0.36, 1.0],
    [-0.56, 0.9],
    [-0.66, 0.7],
    [-0.62, 0.46],
    [-0.5, 0.28],
    [-0.44, 0.1],
    [-0.42, -0.16],
    [-0.44, -0.5],
  ],
  youth: [
    [-0.07, -0.62],
    [-0.062, -0.24],
    [-0.09, -0.1],
    [-0.02, -0.012],
    [0.05, 0.02],
    [0.084, 0.07],
    [0.068, 0.122],
    [0.094, 0.17],
    [0.08, 0.205],
    [0.104, 0.24],
    [0.088, 0.288],
    [0.118, 0.306],
    [0.188, 0.346],
    [0.142, 0.43],
    [0.094, 0.52],
    [0.12, 0.576],
    [0.114, 0.68],
    [0.09, 0.772],
    [0.11, 0.81, 1],
    [0.07, 0.85],
    [0.14, 0.9, 1],
    [0.04, 0.93],
    [0.06, 0.99, 1],
    [-0.08, 1.0],
    [-0.3, 1.03],
    [-0.5, 0.95],
    [-0.62, 0.8],
    [-0.66, 0.62],
    [-0.6, 0.44],
    [-0.5, 0.3],
    [-0.46, 0.14],
    [-0.48, -0.2],
    [-0.5, -0.62],
  ],
};

/** the curly crown of the child's head: bumps laid along the hair line */
function childCurls(): P[] {
  const pts: P[] = [];
  const cx = -0.26, cy = 0.56, rx = 0.43, ry = 0.47;
  for (let i = 0; i <= 40; i++) {
    const a = 0.25 * Math.PI + (i / 40) * 1.05 * Math.PI;
    const bump = 1 + 0.07 * Math.abs(Math.sin(i * 0.95));
    pts.push([cx + Math.cos(a) * rx * bump, cy + Math.sin(a) * ry * bump]);
  }
  pts.push([cx - rx * 0.9, cy - 0.2], [cx - rx * 0.5, cy - 0.32], [cx + 0.1, cy - 0.1]);
  return pts;
}

/** bust torsos (shoulders and chest, below the neck) */
const BUSTS: Record<Sitter, P[]> = {
  man: [
    [-0.06, -0.36],
    [0.06, -0.47],
    [0.12, -0.6],
    [0.1, -0.68],
    [0.2, -0.82],
    [0.24, -0.98],
    [0.21, -1.13, 1],
    [-0.28, -1.17],
    [-0.8, -1.13, 1],
    [-0.88, -0.92],
    [-0.84, -0.62],
    [-0.72, -0.34],
    [-0.56, -0.14],
    [-0.5, 0.06],
  ],
  woman: [
    [-0.07, -0.4],
    [0.04, -0.43],
    [0.0, -0.47],
    [0.09, -0.5],
    [0.05, -0.55],
    [0.14, -0.6],
    [0.12, -0.66],
    [0.22, -0.78],
    [0.25, -0.9],
    [0.2, -1.12, 1],
    [-0.26, -1.16],
    [-0.72, -1.12, 1],
    [-0.8, -0.9],
    [-0.76, -0.62],
    [-0.64, -0.36],
    [-0.52, -0.16],
    [-0.48, 0.06],
  ],
  child: [
    [-0.08, -0.32],
    [0.1, -0.38],
    [0.18, -0.46, 1],
    [0.08, -0.5],
    [0.16, -0.62],
    [0.18, -0.86, 1],
    [-0.24, -0.9],
    [-0.64, -0.86, 1],
    [-0.7, -0.64],
    [-0.64, -0.4],
    [-0.52, -0.2],
    [-0.44, 0.0],
  ],
  youth: [
    [-0.06, -0.36],
    [0.05, -0.4],
    [0.1, -0.48],
    [0.04, -0.55],
    [0.16, -0.7],
    [0.22, -0.9],
    [0.2, -1.12, 1],
    [-0.28, -1.16],
    [-0.78, -1.12, 1],
    [-0.86, -0.92],
    [-0.82, -0.62],
    [-0.7, -0.34],
    [-0.55, -0.14],
    [-0.49, 0.06],
  ],
};

/** the man's high collar point and cravat knot, and the youth's neckerchief knot (extra small shapes) */
const NECKWEAR: Partial<Record<Sitter, P[][]>> = {
  man: [
    [
      [-0.07, -0.3, 1],
      [0.03, -0.12, 1],
      [-0.05, -0.16],
      [-0.09, -0.24],
    ],
  ],
  youth: [
    [
      [-0.05, -0.32],
      [0.07, -0.36],
      [0.08, -0.44],
      [0.0, -0.48],
    ],
  ],
};

/** full figures: height in heads (chin to soles = heads - 1), body outline, legs (polygons), feet, arm */
interface FullDef {
  heads: number;
  body: P[];
  legs: P[][];
  shoes: [number, number][];
  arm: { s: [number, number]; e: [number, number]; h: [number, number]; w0: number; w1: number };
}
const FULL: Record<Sitter, FullDef> = {
  man: {
    heads: 7.6,
    body: [
      [-0.06, -0.42],
      [0.1, -0.56],
      [0.24, -0.9],
      [0.3, -1.4],
      [0.32, -1.85],
      [0.22, -2.35],
      [0.3, -2.6],
      [0.36, -3.4],
      [0.34, -3.62, 1],
      [-0.58, -3.6, 1],
      [-0.72, -2.95],
      [-0.56, -2.35],
      [-0.62, -1.5],
      [-0.7, -0.8],
      [-0.5, -0.42],
    ],
    legs: [
      [
        [0.1, -3.3],
        [0.32, -6.33],
        [0.04, -6.34],
        [-0.18, -3.3],
      ],
      [
        [-0.12, -3.3],
        [-0.24, -6.33],
        [-0.52, -6.34],
        [-0.42, -3.3],
      ],
    ],
    shoes: [
      [0.0, 0.64],
      [-0.58, 0.02],
    ],
    arm: { s: [-0.2, -0.82], e: [-0.12, -2.2], h: [0.12, -3.05], w0: 0.36, w1: 0.26 },
  },
  woman: {
    heads: 7.2,
    body: [
      [-0.06, -0.42],
      [0.1, -0.55],
      [0.28, -0.95],
      [0.3, -1.25],
      [0.12, -1.9],
      [0.3, -2.4],
      [0.46, -3.6],
      [0.62, -5.6],
      [0.72, -6.2, 1],
      [-1.04, -6.2, 1],
      [-1.06, -5.1],
      [-1.2, -3.6],
      [-1.36, -2.7],
      [-1.06, -2.05],
      [-0.46, -1.9],
      [-0.56, -1.1],
      [-0.6, -0.6],
      [-0.48, -0.42],
    ],
    legs: [],
    shoes: [[0.5, 0.86]],
    arm: { s: [-0.22, -0.8], e: [-0.06, -1.65], h: [0.3, -1.98], w0: 0.44, w1: 0.2 },
  },
  child: {
    heads: 4.7,
    body: [
      [-0.07, -0.34],
      [0.12, -0.44],
      [0.22, -0.46, 1],
      [0.16, -0.56],
      [0.28, -0.85],
      [0.36, -1.3],
      [0.62, -2.15],
      [0.6, -2.25, 1],
      [-0.72, -2.25, 1],
      [-0.6, -1.3],
      [-0.58, -0.8],
      [-0.44, -0.36],
    ],
    legs: [
      [
        [0.14, -2.1],
        [0.2, -3.56],
        [0.0, -3.57],
        [-0.06, -2.1],
      ],
      [
        [-0.16, -2.1],
        [-0.26, -3.56],
        [-0.46, -3.57],
        [-0.36, -2.1],
      ],
    ],
    shoes: [
      [-0.06, 0.34],
      [-0.52, -0.14],
    ],
    arm: { s: [-0.14, -0.7], e: [0.02, -1.4], h: [0.24, -1.85], w0: 0.32, w1: 0.22 },
  },
  youth: {
    heads: 7.4,
    body: [
      [-0.06, -0.42],
      [0.1, -0.52],
      [0.22, -0.9],
      [0.24, -1.6],
      [0.2, -2.1],
      [0.24, -2.58, 1],
      [-0.56, -2.56, 1],
      [-0.56, -1.7],
      [-0.62, -0.84],
      [-0.48, -0.42],
    ],
    legs: [
      [
        [0.14, -2.45],
        [0.46, -6.14],
        [0.2, -6.15],
        [-0.12, -2.45],
      ],
      [
        [-0.1, -2.45],
        [-0.3, -6.14],
        [-0.56, -6.15],
        [-0.4, -2.45],
      ],
    ],
    shoes: [
      [0.14, 0.74],
      [-0.62, -0.04],
    ],
    arm: { s: [-0.2, -0.82], e: [-0.18, -1.95], h: [0.0, -2.62], w0: 0.32, w1: 0.24 },
  },
};

/** the eye (head units) for headWorld() */
const EYE: Record<Sitter, [number, number]> = { man: [0.0, 0.55], woman: [0.0, 0.545], child: [0.0, 0.47], youth: [0.0, 0.55] };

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

/** the hats in head units: the man's top hat, the youth's flat cap */
const HATS: Partial<Record<Sitter, P[][]>> = {
  man: [
    // crown, a touch flared
    [
      [-0.6, 0.9, 1],
      [-0.64, 1.62],
      [-0.6, 1.74, 1],
      [0.2, 1.76, 1],
      [0.22, 1.66],
      [0.16, 0.92, 1],
    ],
    // brim, curling up at the sides
    [
      [-0.82, 0.98],
      [-0.66, 0.9],
      [-0.2, 0.88],
      [0.26, 0.9],
      [0.42, 0.98],
      [0.4, 1.0],
      [0.24, 0.95],
      [-0.2, 0.93],
      [-0.66, 0.95],
      [-0.8, 1.01],
    ],
  ],
  youth: [
    [
      [-0.66, 0.8],
      [-0.66, 0.98],
      [-0.42, 1.14],
      [0.0, 1.16],
      [0.22, 1.06],
      [0.42, 0.97, 1],
      [0.2, 0.93],
      [-0.1, 0.94],
      [-0.5, 0.86],
    ],
  ],
};

export interface DrawOpts {
  figure?: Figure;
  facing?: 1 | -1;
  hat?: boolean;
  arm?: number;
  color?: string;
}

/** the figure's extent in head units */
function extent(kind: Sitter, figure: Figure, hat: boolean) {
  const top = hat && kind === 'man' ? 1.77 : hat && kind === 'youth' ? 1.17 : kind === 'child' ? 1.06 : 1.03;
  if (figure === 'bust') {
    const x0 = kind === 'woman' ? -0.88 : kind === 'child' ? -0.68 : -0.86;
    const x1 = hat && kind === 'man' ? 0.43 : hat && kind === 'youth' ? 0.43 : 0.26;
    return { x0, x1, y0: kind === 'child' ? -0.93 : -1.19, y1: top };
  }
  const d = FULL[kind];
  const x0 = kind === 'woman' ? -1.4 : hat && kind === 'man' ? -0.84 : -0.76;
  const x1 = kind === 'woman' ? 0.88 : kind === 'man' ? 0.78 : 0.76;
  return { x0, x1, y0: 1 - d.heads - 0.01, y1: top };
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
  const U = (ux: number, uy: number): [number, number] => [x + facing * ux * k, y - (uy - ex.y0) * k];
  const fill = (pts: P[]) => c.fill(splinePath(pts, U));
  // head and neck, the hair's extras
  fill(HEADS[kind]);
  if (kind === 'child') fill(childCurls());
  if (kind === 'woman') {
    // the chignon and a ringlet behind the ear
    for (const [bx, by, br] of [
      [-0.71, 0.64, 0.155],
      [-0.64, 0.79, 0.1],
    ]) {
      c.beginPath();
      const [px, py] = U(bx, by);
      c.ellipse(px, py, br * k * 1.05, br * k, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.lineCap = 'round';
    c.lineWidth = 0.075 * k;
    c.beginPath();
    for (let i = 0; i <= 24; i++) {
      const v = i / 24;
      const [px, py] = U(-0.6 + 0.06 * Math.sin(v * Math.PI * 4) + v * 0.04, 0.46 - v * 0.52);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }
  for (const nw of NECKWEAR[kind] ?? []) fill(nw);
  if (hat) for (const hp of HATS[kind] ?? []) fill(hp);
  if (figure === 'bust') {
    fill(BUSTS[kind]);
  } else {
    const d = FULL[kind];
    const sole = 1 - d.heads;
    for (const L of d.legs) fill(L);
    // shoes: a rounded toe, a low heel
    for (const [hx, tx] of d.shoes) {
      const sh = 0.2;
      fill([
        [hx, sole + 0.01, 1],
        [hx - 0.02, sole + sh * 0.9],
        [hx + (tx - hx) * 0.45, sole + sh * 1.05],
        [tx - 0.06, sole + sh * 0.55],
        [tx, sole + sh * 0.2],
        [tx - 0.03, sole + 0.005, 1],
      ]);
    }
    fill(d.body);
    // the arm: a tapered sleeve shoulder → elbow → wrist, raised forward by `arm`, and the hand
    const A = d.arm;
    const r = clamp01(o.arm ?? 0);
    const rot = (p: [number, number], ang: number): [number, number] => {
      const dx = p[0] - A.s[0], dy = p[1] - A.s[1];
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [A.s[0] + dx * ca - dy * sa, A.s[1] + dx * sa + dy * ca];
    };
    const e = rot(A.e, r * 1.25);
    const hnd = rot(A.h, r * 1.25 + r * 0.3);
    const seg = (a: [number, number], b: [number, number], w0: number, w1: number): P[] => {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      return [
        [a[0] + (nx * w0) / 2, a[1] + (ny * w0) / 2],
        [b[0] + (nx * w1) / 2, b[1] + (ny * w1) / 2],
        [b[0] - (nx * w1) / 2, b[1] - (ny * w1) / 2],
        [a[0] - (nx * w0) / 2, a[1] - (ny * w0) / 2],
      ];
    };
    const mid = (A.w0 + A.w1) / 2;
    fill(seg(A.s, e, A.w0, mid));
    fill(seg(e, hnd, mid, A.w1));
    c.beginPath();
    {
      const [hx, hy] = U(hnd[0] + 0.03, hnd[1] - 0.1);
      c.ellipse(hx, hy, A.w1 * 0.5 * k, A.w1 * 0.62 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
    // the man carries a cane
    if (kind === 'man' && r < 0.3) {
      c.lineCap = 'round';
      c.lineWidth = 0.06 * k;
      const c0 = U(hnd[0] + 0.04, hnd[1] - 0.05), c1 = U(hnd[0] + 0.5, sole + 0.01);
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
    const [ex, ey] = EYE[o.kind];
    this.eye = new THREE.Vector3(ex * k, (ey - art.ex.y0) * k, 0);

    this.u = { uSil: { value: tex }, uTear: { value: 0 }, uFade: { value: 0 } };
    this.mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(HC.ink),
      roughness: 0.95,
      metalness: 0,
      side: THREE.DoubleSide,
      envMap: o.env ?? null,
      envMapIntensity: 0.01,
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
    this.mat.color.set(p.tint ?? '#030303');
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

// ---------------------------------------------------------------- the outlines, for jointed figures
/** the head-unit outlines and helpers, read by heroes/hc-puppet.ts (the jointed paper puppet). Read-only. */
export type SilPoint = P;
export const SIL_OUTLINES = { HEADS, BUSTS, NECKWEAR, HATS, FULL, EYE } as const;
export { splinePath as silSplinePath, extent as silExtent };
