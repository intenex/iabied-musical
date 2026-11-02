import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SIL_OUTLINES, silSplinePath, silExtent, type SilPoint, type Sitter } from './hc-silhouette.ts';

/**
 * THE JOINTED PAPER PUPPET (No. 07 "Hopes and Copes"; rebuilt in sweep 7, mv7-07).
 * A Victorian toy-theatre figure, cut apart at the joints: the head on a brass
 * split pin at the neck, a hinged jaw (worked by a thread), the arm on pins at
 * the shoulder and the elbow. Each part is a real piece of card (CARD_T thick,
 * its pale board core showing at the cut edges) faced with lamp-black paper and
 * "bronzed" the way silhouette cutters finished their best work: fine gold
 * strokes for the hair and ear, the collar and neckerchief, the coat's lapel
 * and buttons, the cuff and the fingers, the trouser creases and the shoes'
 * welts (BRONZE, `detail*` below). The black paper has a soft sheen, so the
 * candle draws a highlight across it. The parts are stacked in front of each
 * other at the joints (the overlaps hide the cuts). The legs are tailored
 * trousers with knees, calves and a break over real shoes (heels, an arch).
 * It stands in the slot of a varnished wooden foot block, and the card can
 * rock in its slot (a figure pushed along its slide leans and settles).
 *
 * The outline comes from hc-silhouette.ts (one outline set, so whole it reads
 * as the one-piece silhouette); each part's shape is drawn on a canvas, traced
 * (marching squares) and extruded, so the card has real edges.
 *
 * Units: metres; the figure faces +x on its root, card in the x/y plane facing +z.
 *
 *   const p = new PaperPuppet({ kind: 'youth', height: 0.2, env: cin.envMap, legs: 'stout' });
 *   group.add(p.root);                  // feet on its origin (on the foot block)
 *   p.set({                             // every sub-frame (radians; all optional, 0 = the rest pose)
 *     lean,                             //   the card in its slot: + = the top back (toward -x)
 *     head,                             //   at the neck: + = chin up
 *     jaw,                              //   0 shut .. 1 open (JAW_MAX)
 *     shoulder, elbow,                  //   + = swing forward/up (rest: REST_ARM)
 *   });
 *   p.headWorld(out?)                   // world point at the eye
 *   p.handWorld(out?)                   // world point in the hand's grip (a held string)
 *   p.size                              // { w, h } of the black shape (m)
 *
 * The talking itself (jaw, nods, a question's lift) comes from songs/hopes/sections/speech.ts.
 */

/** the jaw's widest opening (rad) */
export const JAW_MAX = 0.16;
/** the arm's rest (rad at the shoulder, at the elbow): a little forward, as the old standee was cut */
export const REST_ARM = { shoulder: 0.44, elbow: 0.12 };
/** a top hat's brim (head units, from hc-silhouette's HATS.man): the hair's bronzing stops under it */
const HAT_BRIM = 0.87;
/** the card's thickness (m; the board core shows at every cut edge) */
export const CARD_T = 0.0006;
/** the finish: the black paper (sRGB), its roughness; the bronzing's gold (sRGB), roughness, metalness; the board core */
export const BRONZE = {
  paper: [24, 21, 20] as [number, number, number],
  paperRough: 0.56,
  gold: [184, 146, 80] as [number, number, number],
  goldRough: 0.36,
  goldMetal: 0.7,
  /** the strokes' widths (head units): hair, the main lines, fine lines */
  hairW: 0.011,
  lineW: 0.016,
  fineW: 0.01,
  board: '#a39278',
  /** the split pins' radius (head units) */
  pinR: 0.055,
};

type P = SilPoint;
type Pt = [number, number];
const { HEADS, NECKWEAR, HATS, FULL, EYE } = SIL_OUTLINES;

/** the joints (head units: chin 0, crown 1, +x the face's side) */
const JOINT = {
  /** the neck pin: the head turns about it; head and body overlap in a band around it */
  neck: [-0.27, -0.22] as Pt,
  neckBand: [-0.32, -0.1] as Pt,
  /** the jaw's hinge under the ear, the mouth line and the slot it opens from */
  hinge: [-0.32, 0.36] as Pt,
  mouthY: 0.212,
  mouthX: -0.03,
  chinBottom: -0.05,
};

/** tailored trousers (the one-piece cut's 0.26-unit bars read as sticks at desk scale): the near leg a little
 *  forward, thigh, knee and calf, the hem breaking on the shoe; the far leg straight under him */
const STOUT_LEGS: Partial<Record<Sitter, P[][]>> = {
  youth: [
    [
      [-0.2, -2.4],
      [0.26, -2.45],
      [0.34, -3.1],
      [0.4, -4.2],
      [0.45, -5.0],
      [0.53, -5.9],
      [0.6, -6.2, 1],
      [0.08, -6.22, 1],
      [0.12, -5.9],
      [0.03, -5.1],
      [-0.02, -4.35],
      [-0.1, -3.4],
    ],
    [
      [-0.58, -2.4],
      [-0.05, -2.45],
      [-0.06, -3.3],
      [-0.1, -4.25],
      [-0.08, -5.0],
      [-0.05, -5.9],
      [-0.03, -6.2, 1],
      [-0.62, -6.22, 1],
      [-0.6, -5.9],
      [-0.58, -5.0],
      [-0.46, -4.35],
      [-0.53, -3.4],
    ],
  ],
};
/** the shoes under the stout trousers: [heel x, toe x] (head units); a real foot's length is about a head */
const STOUT_SHOES: Partial<Record<Sitter, [number, number][]>> = {
  youth: [
    [0.1, 0.92],
    [-0.66, 0.16],
  ],
};

export interface PuppetOpts {
  kind: Sitter;
  height?: number;
  hat?: boolean;
  legs?: 'stout' | 'cut';
  env?: THREE.Texture;
  seed?: number;
  shadows?: boolean;
  /** the wooden foot block (default true) */
  standee?: boolean;
}
export interface PuppetPose {
  lean?: number;
  head?: number;
  jaw?: number;
  shoulder?: number;
  elbow?: number;
}

/** the shape canvases' height (px; traced, never uploaded) and the trace's grid step (px) */
const TEX_H = 2048;
const TRACE_STEP = 3;

/** marching squares over a canvas's red channel (threshold 128): closed loops in canvas px */
function traceLoops(px: Uint8ClampedArray, W: number, H: number, step: number): Pt[][] {
  const gw = Math.floor((W - 1) / step) + 1, gh = Math.floor((H - 1) / step) + 1;
  const v = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) v[j * gw + i] = px[(Math.min(H - 1, j * step) * W + Math.min(W - 1, i * step)) * 4] / 255;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= gw || j >= gh ? 0 : v[j * gw + i]);
  // an edge id: horizontal edge (i,j)-(i+1,j) = 2*(j*(gw+1)+i); vertical (i,j)-(i,j+1) = that + 1
  const hid = (i: number, j: number) => 2 * ((j + 1) * (gw + 3) + (i + 1));
  const vid = (i: number, j: number) => hid(i, j) + 1;
  const pos = new Map<number, Pt>();
  const link = new Map<number, number[]>();
  const put = (id: number, p: Pt) => {
    if (!pos.has(id)) pos.set(id, p);
  };
  const seg = (a: number, b: number) => {
    (link.get(a) ?? link.set(a, []).get(a)!).push(b);
    (link.get(b) ?? link.set(b, []).get(b)!).push(a);
  };
  const lerpT = (a: number, b: number) => (Math.abs(b - a) < 1e-6 ? 0.5 : (0.5 - a) / (b - a));
  for (let j = -1; j < gh; j++) {
    for (let i = -1; i < gw; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      const k = (a > 0.5 ? 8 : 0) | (b > 0.5 ? 4 : 0) | (c > 0.5 ? 2 : 0) | (d > 0.5 ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const T = hid(i, j), B = hid(i, j + 1), L = vid(i, j), R = vid(i + 1, j);
      put(T, [(i + lerpT(a, b)) * step, j * step]);
      put(B, [(i + lerpT(d, c)) * step, (j + 1) * step]);
      put(L, [i * step, (j + lerpT(a, d)) * step]);
      put(R, [(i + 1) * step, (j + lerpT(b, c)) * step]);
      const centre = (a + b + c + d) / 4 > 0.5;
      switch (k) {
        case 1: case 14: seg(L, B); break;
        case 2: case 13: seg(B, R); break;
        case 3: case 12: seg(L, R); break;
        case 4: case 11: seg(T, R); break;
        case 6: case 9: seg(T, B); break;
        case 7: case 8: seg(L, T); break;
        case 5: if (centre) { seg(L, T); seg(B, R); } else { seg(L, B); seg(T, R); } break;
        case 10: if (centre) { seg(T, R); seg(L, B); } else { seg(L, T); seg(B, R); } break;
      }
    }
  }
  const seen = new Set<number>();
  const loops: Pt[][] = [];
  for (const start of link.keys()) {
    if (seen.has(start)) continue;
    const loop: Pt[] = [];
    let prev = -1, cur = start;
    for (let guard = 0; guard < 1e6; guard++) {
      seen.add(cur);
      loop.push(pos.get(cur)!);
      const nb = link.get(cur)!;
      const next = nb[0] !== prev ? nb[0] : nb[1];
      if (next === undefined || next === start) break;
      if (seen.has(next)) break;
      prev = cur;
      cur = next;
    }
    if (loop.length >= 4) loops.push(simplify(loop, 0.7));
  }
  return loops;
}
/** Ramer-Douglas-Peucker on a closed loop */
function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 8) return pts;
  const rdp = (a: number, b: number, out: Pt[]) => {
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let worst = -1, wi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
      if (d > worst) (worst = d), (wi = i);
    }
    if (worst > eps) {
      rdp(a, wi, out);
      rdp(wi, b, out);
    } else out.push(pts[a]);
  };
  const half = Math.floor(pts.length / 2);
  const out: Pt[] = [];
  rdp(0, half, out);
  rdp(half, pts.length - 1, out);
  out.push(pts[pts.length - 1]);
  return out;
}
function area(p: Pt[]) {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]);
  return s / 2;
}
function inside(pt: Pt, poly: Pt[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** loops (metres) → shapes with holes (nesting by containment) */
function toShapes(loops: Pt[][]): THREE.Shape[] {
  const ls = loops.filter((l) => Math.abs(area(l)) > 1e-9).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const shapes: { loop: Pt[]; shape: THREE.Shape }[] = [];
  const depth: number[] = [];
  ls.forEach((l, i) => {
    let d = 0, parent = -1;
    for (let j = 0; j < i; j++) if (inside(l[0], ls[j])) (d++, (parent = j));
    depth.push(d);
    const v = l.map(([x, y]) => new THREE.Vector2(x, y));
    if (d % 2 === 0) shapes.push({ loop: l, shape: new THREE.Shape(v) });
    else {
      const host = shapes.find((s) => s.loop === ls[parent]);
      host?.shape.holes.push(new THREE.Path(v));
    }
  });
  return shapes.map((s) => s.shape);
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296);
}

export class PaperPuppet {
  readonly root = new THREE.Group();
  /** the card in its slot (rocks about the foot) */
  readonly paper = new THREE.Group();
  readonly size: { w: number; h: number };
  private headG = new THREE.Group();
  private jawG = new THREE.Group();
  private shoulderG = new THREE.Group();
  private elbowG = new THREE.Group();
  /** the hand's grip (in the forearm's frame): where a held string or card is pinched */
  private grip = new THREE.Vector3();
  private mats: THREE.MeshStandardMaterial[] = [];
  private eye = new THREE.Vector3();

  constructor(o: PuppetOpts) {
    const kind = o.kind;
    const hat = !!o.hat;
    const shadows = o.shadows ?? true;
    const ex0 = silExtent(kind, 'full', hat);
    // room for the stout cut's longer shoes
    const ex = o.legs === 'cut' ? ex0 : { ...ex0, x0: Math.min(ex0.x0, -0.8), x1: Math.max(ex0.x1, 1.02) };
    const uw = ex.x1 - ex.x0, uh = ex.y1 - ex.y0;
    const pad = 0.03 * uh;
    const H = TEX_H;
    const kpx = H / (uh + pad * 2);
    const W = Math.ceil((uw + pad * 2) * kpx);
    const shapeH = o.height ?? 0.2;
    const k = shapeH / uh; // metres per head unit
    this.size = { w: (ex0.x1 - ex0.x0) * k, h: shapeH };
    // canvas px of a head-unit point, and metres (paper-local, feet at y = 0)
    const X = (x: number, y: number): [number, number] => [(x - ex.x0 + pad) * kpx, H - (y - ex.y0 + pad) * kpx];
    const M = (p: Pt) => new THREE.Vector2(p[0] * k, (p[1] - ex.y0) * k);
    // canvas px → metres, and metres → the skin's uv
    const toM = ([px, py]: Pt): Pt => [(px / kpx + ex.x0 - pad) * k, ((H - py) / kpx - pad) * k];
    const uvOf = (x: number, y: number) => new THREE.Vector2(((x / k - ex.x0 + pad) * kpx) / W, ((y / k + pad) * kpx) / H);
    const UV: THREE.UVGenerator = {
      generateTopUV: (_g, v, a, b, c) => [uvOf(v[a * 3], v[a * 3 + 1]), uvOf(v[b * 3], v[b * 3 + 1]), uvOf(v[c * 3], v[c * 3 + 1])],
      generateSideWallUV: (_g, v, a, b, c, d) => [a, b, c, d].map((i) => uvOf(v[i * 3], v[i * 3 + 1])),
    };

    const env = o.env ?? null;
    const R = rng((o.seed ?? 7) * 7919 + 17);
    const goldCss = `rgb(${BRONZE.gold.join(',')})`;
    const goldOrm = `rgb(0,${Math.round(BRONZE.goldRough * 255)},${Math.round(BRONZE.goldMetal * 255)})`;
    const edge = new THREE.MeshStandardMaterial({ color: new THREE.Color(BRONZE.board), roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.05 });
    this.mats.push(edge);

    /** a skin: the black paper with its bronzing (colour) and its roughness/metal (G/B), at `res` x the shape canvas */
    const skin = (res: number, detail: (c: CanvasRenderingContext2D, ink: string) => void) => {
      const w = Math.round(W * res), h = Math.round(H * res);
      const make = (base: string, ink: string, noise: (d: Uint8ClampedArray, i: number, n: number) => void) => {
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const c = cv.getContext('2d', { willReadFrequently: true })!;
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        c.save();
        c.scale(res, res);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        detail(c, ink);
        c.restore();
        const img = c.getImageData(0, 0, w, h);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) noise(d, i, R() - 0.5);
        c.putImageData(img, 0, 0);
        return cv;
      };
      const [pr, pg, pb] = BRONZE.paper;
      const col = make(`rgb(${pr},${pg},${pb})`, goldCss, (d, i, n) => {
        const g = n * 5;
        d[i] += g;
        d[i + 1] += g;
        d[i + 2] += g;
      });
      const orm = make(`rgb(0,${Math.round(BRONZE.paperRough * 255)},0)`, goldOrm, (d, i, n) => {
        d[i + 1] += n * 34;
      });
      const map = new THREE.CanvasTexture(col);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const ormT = new THREE.CanvasTexture(orm);
      ormT.colorSpace = THREE.NoColorSpace;
      ormT.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ map, roughnessMap: ormT, metalnessMap: ormT, roughness: 1, metalness: 1, envMap: env, envMapIntensity: 0.22 });
      this.mats.push(mat);
      return mat;
    };

    /** one part of card: its shape drawn, traced and extruded (front face at the group's z = 0, CARD_T deep) */
    const part = (draw: (c: CanvasRenderingContext2D) => void, face: THREE.Material, parent: THREE.Object3D, pivot: Pt | null) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff';
      c.strokeStyle = '#fff';
      draw(c);
      const loops = traceLoops(c.getImageData(0, 0, W, H).data, W, H, TRACE_STEP).map((l) => l.map(toM));
      const geo = new THREE.ExtrudeGeometry(toShapes(loops), { depth: CARD_T, bevelEnabled: false, curveSegments: 1, steps: 1, UVGenerator: UV });
      const pv = pivot ? M(pivot) : new THREE.Vector2(0, 0);
      geo.translate(-pv.x, -pv.y, -CARD_T);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, [face, edge]);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    };
    const fill = (c: CanvasRenderingContext2D, pts: P[]) => c.fill(silSplinePath(pts, X));
    const rect = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
      const [ax, ay] = X(x0, y1);
      const [bx, by] = X(x1, y0);
      c.rect(ax, ay, bx - ax, by - ay);
    };
    const polyPath = (pts: Pt[]) => {
      const p = new Path2D();
      pts.forEach(([x, y], i) => {
        const [px, py] = X(x, y);
        if (i === 0) p.moveTo(px, py);
        else p.lineTo(px, py);
      });
      p.closePath();
      return p;
    };
    // the bronzing's pen: strokes in head units
    const pen = (c: CanvasRenderingContext2D, ink: string, w: number, alpha = 1) => {
      c.strokeStyle = ink;
      c.fillStyle = ink;
      c.globalAlpha = alpha;
      c.lineWidth = w * kpx;
    };
    const line = (c: CanvasRenderingContext2D, ...pts: Pt[]) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(...X(x, y)) : c.moveTo(...X(x, y))));
      c.stroke();
    };
    const curve = (c: CanvasRenderingContext2D, a: Pt, ctl: Pt, b: Pt) => {
      c.beginPath();
      c.moveTo(...X(a[0], a[1]));
      const [qx, qy] = X(ctl[0], ctl[1]);
      c.quadraticCurveTo(qx, qy, ...X(b[0], b[1]));
      c.stroke();
    };
    const dot = (c: CanvasRenderingContext2D, p: Pt, r: number, ring = false) => {
      const [px, py] = X(p[0], p[1]);
      c.beginPath();
      c.arc(px, py, r * kpx, 0, Math.PI * 2);
      if (ring) c.stroke();
      else c.fill();
    };

    const d = FULL[kind];
    const sole = 1 - d.heads;
    const stout = o.legs !== 'cut';
    const legs = stout ? (STOUT_LEGS[kind] ?? d.legs) : d.legs;
    const shoes = stout ? (STOUT_SHOES[kind] ?? d.shoes) : d.shoes;
    const A = d.arm;
    const elbowPt: Pt = [A.e[0], A.e[1]];
    const handPt: Pt = [A.h[0], A.h[1]];
    const mid = (A.w0 + A.w1) / 2;
    // the forearm's direction and its front (the face's side)
    const fa = { dx: handPt[0] - elbowPt[0], dy: handPt[1] - elbowPt[1] };
    const faL = Math.hypot(fa.dx, fa.dy) || 1;
    const along: Pt = [fa.dx / faL, fa.dy / faL];
    const front: Pt = along[1] < 0 ? [-along[1], along[0]] : [along[1], -along[0]];
    const onArm = (s: number, n: number): Pt => [handPt[0] + along[0] * s + front[0] * n, handPt[1] + along[1] * s + front[1] * n];
    const limb = (a: Pt, b: Pt, w0: number, w1: number): P[] => {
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
    const disc = (c: CanvasRenderingContext2D, p: Pt, r: number, ry = r) => {
      const [px, py] = X(p[0], p[1]);
      c.beginPath();
      c.ellipse(px, py, r * kpx, ry * kpx, 0, 0, Math.PI * 2);
      c.fill();
    };
    /** a shoe in profile: the heel block, the arch's gap, the welt, the toe (corners flagged) */
    const shoe = (hx: number, tx: number): P[] => {
      const L = tx - hx;
      return [
        [hx, sole + 0.004, 1],
        [hx - 0.025, sole + 0.14],
        [hx + 0.02, sole + 0.3],
        [hx + 0.45 * L, sole + 0.33],
        [hx + 0.74 * L, sole + 0.21],
        [tx - 0.06, sole + 0.13],
        [tx, sole + 0.05],
        [tx - 0.035, sole + 0.002, 1],
        [hx + 0.5 * L, sole + 0.002, 1],
        [hx + 0.42 * L, sole + 0.045, 1],
        [hx + 0.25 * L, sole + 0.045, 1],
        [hx + 0.23 * L, sole + 0.004, 1],
      ];
    };
    // the hand in profile on the forearm's axis (s along from the wrist, n toward the front): palm, fingers curled in, the thumb
    const HAND: Pt[] = [
      [-0.04, -0.1],
      [0.1, -0.12],
      [0.24, -0.1],
      [0.33, -0.05],
      [0.35, 0.02],
      [0.3, 0.07],
      [0.2, 0.08],
      [0.16, 0.14],
      [0.08, 0.15],
      [0.02, 0.11],
      [-0.04, 0.1],
    ];
    const hand: P[] = HAND.map(([s, n]) => onArm(s, n));

    // ---- the bronzing (gold strokes on the black paper)
    const skinBody = skin(1, (c, ink) => {
      // the shirt collar and the neckerchief's folds
      pen(c, ink, BRONZE.lineW);
      curve(c, [-0.42, -0.4], [-0.2, -0.3], [0.0, -0.31]);
      pen(c, ink, BRONZE.fineW, 0.85);
      line(c, [-0.02, -0.34], [0.05, -0.42]);
      line(c, [0.0, -0.4], [0.03, -0.47]);
      // the coat: the lapel's roll and its notch, three buttons, the hem, the back seam and vent
      pen(c, ink, BRONZE.lineW);
      curve(c, [0.0, -0.47], [0.15, -0.68], [0.2, -1.08]);
      line(c, [0.04, -0.62], [0.13, -0.6]);
      for (const y of [-1.2, -1.5, -1.8]) {
        pen(c, ink, BRONZE.fineW);
        dot(c, [0.165, y], 0.03, true);
        dot(c, [0.165, y], 0.009);
      }
      pen(c, ink, BRONZE.fineW, 0.8);
      curve(c, [-0.5, -2.47], [-0.15, -2.5], [0.2, -2.46]);
      curve(c, [-0.44, -0.95], [-0.47, -1.7], [-0.44, -2.1]);
      line(c, [-0.44, -2.1], [-0.46, -2.5]);
      // the trousers: a crease down each leg, the knee's folds, the hems breaking on the shoes
      pen(c, ink, BRONZE.fineW, 0.9);
      curve(c, [0.12, -2.62], [0.22, -4.3], [0.36, -6.1]);
      curve(c, [-0.3, -2.62], [-0.3, -4.3], [-0.32, -6.1]);
      pen(c, ink, BRONZE.fineW, 0.6);
      curve(c, [0.04, -4.3], [0.14, -4.2], [0.28, -4.36]);
      curve(c, [0.06, -4.55], [0.16, -4.45], [0.3, -4.58]);
      curve(c, [-0.44, -4.4], [-0.32, -4.3], [-0.18, -4.42]);
      curve(c, [0.16, -6.02], [0.36, -5.94], [0.52, -6.06]);
      curve(c, [-0.56, -6.02], [-0.36, -5.94], [-0.1, -6.06]);
      // the shoes: the welt along the sole (broken by the arch), the toe cap
      for (const [hx, tx] of shoes) {
        const L = tx - hx;
        pen(c, ink, BRONZE.lineW);
        line(c, [hx + 0.5 * L, sole + 0.05], [tx - 0.05, sole + 0.05]);
        line(c, [hx - 0.01, sole + 0.05], [hx + 0.22 * L, sole + 0.05]);
        pen(c, ink, BRONZE.fineW, 0.9);
        curve(c, [hx + 0.72 * L, sole + 0.2], [hx + 0.78 * L, sole + 0.1], [hx + 0.74 * L, sole + 0.05]);
      }
    });
    const skinHead = skin(0.75, (c, ink) => {
      // (in a hat, the hair shows only under the brim: HAT_BRIM; the hat gets its own bronzing below)
      const capped = hat && kind === 'man';
      if (capped) {
        const [x0, y0] = X(-3, HAT_BRIM);
        const [x1, y1] = X(3, -3);
        c.save();
        c.beginPath();
        c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
        c.clip();
      }
      // the hair, combed forward over the crown to the forelock; the hairline round the temple
      pen(c, ink, BRONZE.hairW, 0.95);
      const N = 16;
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const a: Pt = [-0.58 + 0.2 * s * s, 0.22 + 0.8 * s];
        const b: Pt = [-0.42 + 0.54 * Math.pow(s, 0.8), 0.5 + 0.46 * Math.pow(s, 0.7)];
        const ctl: Pt = [(a[0] + b[0]) / 2 - 0.03, Math.max(a[1], b[1]) + 0.1 - 0.04 * s];
        curve(c, a, ctl, b);
      }
      pen(c, ink, BRONZE.fineW, 0.7);
      for (let i = 0; i < 9; i++) {
        const s = i / 8;
        curve(c, [-0.5 + 0.3 * s, 0.6 + 0.35 * s], [-0.3 + 0.32 * s, 0.86 + 0.13 * s], [-0.1 + 0.2 * s, 0.82 + 0.1 * s]);
      }
      pen(c, ink, BRONZE.lineW);
      curve(c, [0.1, 0.9], [-0.06, 0.82], [-0.12, 0.62]);
      curve(c, [-0.12, 0.62], [-0.16, 0.5], [-0.14, 0.42]);
      if (capped) {
        c.restore();
        // the top hat: the brim's rolled edge, the band round the crown, the light down the crown's front edge
        pen(c, ink, BRONZE.lineW);
        curve(c, [-0.8, 0.975], [-0.22, 0.86], [0.4, 0.975]);
        pen(c, ink, BRONZE.fineW, 0.9);
        line(c, [-0.6, 1.0], [0.17, 1.0]);
        line(c, [-0.61, 1.1], [0.18, 1.1]);
        pen(c, ink, BRONZE.fineW, 0.6);
        curve(c, [0.12, 1.14], [0.15, 1.42], [0.16, 1.68]);
        line(c, [-0.55, 1.71], [0.15, 1.72]);
      }
      // the ear
      pen(c, ink, BRONZE.lineW);
      c.beginPath();
      c.moveTo(...X(-0.18, 0.53));
      c.bezierCurveTo(...X(-0.3, 0.6), ...X(-0.36, 0.42), ...X(-0.28, 0.32));
      c.quadraticCurveTo(...X(-0.24, 0.27), ...X(-0.2, 0.3));
      c.stroke();
      pen(c, ink, BRONZE.fineW, 0.85);
      curve(c, [-0.21, 0.47], [-0.28, 0.46], [-0.26, 0.38]);
      // an eyelash's glint and the line of the lips
      pen(c, ink, BRONZE.fineW, 0.8);
      line(c, [0.07, 0.56], [0.11, 0.545]);
    });
    const skinArm = skin(0.75, (c, ink) => {
      // the sleeve's folds at the elbow, the coat cuff, the shirt cuff, the fingers and the thumb
      pen(c, ink, BRONZE.fineW, 0.7);
      const e = elbowPt;
      curve(c, [e[0] + 0.1, e[1] + 0.12], [e[0] + 0.02, e[1] + 0.02], [e[0] + 0.12, e[1] - 0.1]);
      curve(c, [e[0] + 0.12, e[1] + 0.26], [e[0] + 0.04, e[1] + 0.18], [e[0] + 0.14, e[1] + 0.08]);
      pen(c, ink, BRONZE.lineW);
      line(c, onArm(-0.24, -0.16), onArm(-0.22, 0.16));
      line(c, onArm(-0.1, -0.15), onArm(-0.09, 0.15));
      pen(c, ink, BRONZE.fineW);
      dot(c, onArm(-0.17, -0.06), 0.014);
      dot(c, onArm(-0.18, 0.04), 0.014);
      pen(c, ink, BRONZE.fineW, 0.9);
      line(c, onArm(0.2, -0.11), onArm(0.29, 0.05));
      line(c, onArm(0.14, -0.12), onArm(0.22, 0.06));
      curve(c, onArm(0.04, 0.1), onArm(0.12, 0.06), onArm(0.17, 0.11));
    });

    // ---- the hierarchy: root → paper (slot) → body; body → head (neck) → jaw; body → shoulder → elbow
    // each part is CARD_T deep; the stack at the joints: body, the jaw and the upper arm on it, the head and the forearm on those
    const gap = 0.00008;
    this.root.add(this.paper);
    const blockH = o.standee === false ? 0 : shapeH * 0.057;
    this.paper.position.y = blockH;
    const body = new THREE.Group();
    this.paper.add(body);
    // the body: trousers, shoes, coat, the lower neck and the neckerchief
    part(
      (c) => {
        for (const L of legs) fill(c, L);
        if (stout) for (const [hx, tx] of shoes) fill(c, shoe(hx, tx));
        else
          for (const [hx, tx] of shoes) {
            const sh = 0.2;
            fill(c, [
              [hx, sole + 0.01, 1],
              [hx - 0.02, sole + sh * 0.9],
              [hx + (tx - hx) * 0.45, sole + sh * 1.05],
              [tx - 0.06, sole + sh * 0.55],
              [tx, sole + sh * 0.2],
              [tx - 0.03, sole + 0.005, 1],
            ]);
          }
        fill(c, d.body);
        c.save();
        c.beginPath();
        rect(c, -2, -3, 2, JOINT.neckBand[1]);
        c.clip();
        fill(c, HEADS[kind]);
        c.restore();
        for (const nw of NECKWEAR[kind] ?? []) fill(c, nw);
      },
      skinBody,
      body,
      null,
    );
    // the head on its neck pin (the jaw's slot cut out of it)
    const nk = M(JOINT.neck);
    this.headG.position.set(nk.x, nk.y, 2 * CARD_T + 2 * gap);
    body.add(this.headG);
    const jawSlot = polyPath([
      [JOINT.mouthX, JOINT.mouthY],
      [0.6, JOINT.mouthY],
      [0.6, JOINT.chinBottom + 0.02],
      [JOINT.mouthX, JOINT.chinBottom + 0.02],
    ]);
    part(
      (c) => {
        c.save();
        c.beginPath();
        rect(c, -2, JOINT.neckBand[0], 2, 3);
        c.clip();
        fill(c, HEADS[kind]);
        if (hat) for (const hp of HATS[kind] ?? []) fill(c, hp);
        c.restore();
        // the jaw's slot: the lower lip and chin are the jaw's
        c.save();
        c.globalCompositeOperation = 'destination-out';
        c.fill(jawSlot);
        c.restore();
      },
      skinHead,
      this.headG,
      JOINT.neck,
    );
    // the jaw, hinged under the ear (its back runs under the cheek, hidden), one card behind the head
    const hg = M(JOINT.hinge);
    this.jawG.position.set(hg.x - nk.x, hg.y - nk.y, -(CARD_T + gap));
    this.headG.add(this.jawG);
    const jawClip = polyPath([
      [JOINT.mouthX, JOINT.mouthY],
      [0.6, JOINT.mouthY],
      [0.6, JOINT.chinBottom],
      [-0.4, JOINT.chinBottom],
      [-0.4, JOINT.hinge[1] - 0.02],
      [JOINT.hinge[0] + 0.06, JOINT.hinge[1] + 0.02],
    ]);
    part(
      (c) => {
        c.save();
        c.clip(jawClip);
        fill(c, HEADS[kind]);
        c.restore();
      },
      skinHead,
      this.jawG,
      JOINT.hinge,
    );
    // the arm: shoulder → elbow (a rounded cap at each pin), elbow → wrist, the hand
    const sh = M(A.s);
    this.shoulderG.position.set(sh.x, sh.y, CARD_T + gap);
    body.add(this.shoulderG);
    part(
      (c) => {
        fill(c, limb(A.s, elbowPt, A.w0 * 1.1, mid * 0.98));
        disc(c, A.s, A.w0 * 0.55);
        disc(c, elbowPt, mid * 0.49);
      },
      skinArm,
      this.shoulderG,
      A.s,
    );
    const el = M(elbowPt);
    this.elbowG.position.set(el.x - sh.x, el.y - sh.y, CARD_T + gap);
    this.shoulderG.add(this.elbowG);
    part(
      (c) => {
        fill(c, limb(elbowPt, onArm(-0.02, 0), mid, A.w1 * 0.92));
        disc(c, elbowPt, mid * 0.5);
        if (stout) fill(c, hand);
        else disc(c, [handPt[0] + 0.03, handPt[1] - 0.1], A.w1 * 0.5, A.w1 * 0.62);
      },
      skinArm,
      this.elbowG,
      elbowPt,
    );
    const gp = M(onArm(0.16, 0.02));
    this.grip.set(gp.x - el.x, gp.y - el.y, CARD_T);
    const [eyx, eyy] = EYE[kind];
    const eyeM = M([eyx, eyy]);
    this.eye.set(eyeM.x - nk.x, eyeM.y - nk.y, 0);

    // ---- the brass split pins at the neck, the shoulder and the elbow (domed heads on the front card)
    const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c79a52'), metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 0.7 });
    this.mats.push(brass);
    const pinR = BRONZE.pinR * k;
    const pinGeo = new THREE.SphereGeometry(pinR, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    pinGeo.rotateX(Math.PI / 2);
    pinGeo.scale(1, 1, 0.42);
    for (const g of [this.headG, this.shoulderG, this.elbowG]) {
      const pin = new THREE.Mesh(pinGeo, brass);
      pin.position.set(0, 0, 0.00002);
      pin.castShadow = false;
      pin.receiveShadow = shadows;
      g.add(pin);
    }

    // ---- the standee's foot block: varnished wood, rounded edges, the slot's lip the card stands in
    if (o.standee !== false) {
      const w = Math.max(this.size.w * 0.9, shapeH * 0.22);
      const grain = document.createElement('canvas');
      grain.width = 512;
      grain.height = 128;
      const g = grain.getContext('2d')!;
      g.fillStyle = '#6a3f24';
      g.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 70; i++) {
        const y = R() * 128, a = 0.08 + R() * 0.18;
        g.strokeStyle = R() < 0.5 ? `rgba(40,20,10,${a})` : `rgba(150,95,55,${a * 0.7})`;
        g.lineWidth = 0.6 + R() * 2.2;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 3 + (R() - 0.5) * 1.5);
        g.stroke();
      }
      const wmap = new THREE.CanvasTexture(grain);
      wmap.colorSpace = THREE.SRGBColorSpace;
      wmap.anisotropy = 8;
      const wood = new THREE.MeshStandardMaterial({ map: wmap, roughness: 0.42, envMap: env, envMapIntensity: 0.16 });
      this.mats.push(wood);
      const bh = shapeH * 0.045, bd = shapeH * 0.12;
      const block = new THREE.Mesh(new RoundedBoxGeometry(w, bh, bd, 3, Math.min(bh, bd) * 0.18), wood);
      block.position.set(0, bh / 2, 0);
      const lh = shapeH * 0.014;
      const lip = new THREE.Mesh(new RoundedBoxGeometry(w * 0.92, lh, shapeH * 0.05, 2, lh * 0.35), wood);
      lip.position.set(0, bh + lh / 2 - lh * 0.15, -CARD_T / 2);
      for (const b of [block, lip]) {
        b.castShadow = b.receiveShadow = shadows;
        this.root.add(b);
      }
      this.paper.position.y = bh + lh * 0.85 - shapeH * 0.004;
    }
    this.set({});
  }

  set(p: PuppetPose) {
    this.paper.rotation.z = p.lean ?? 0;
    this.headG.rotation.z = p.head ?? 0;
    this.jawG.rotation.z = -JAW_MAX * Math.max(0, Math.min(1, p.jaw ?? 0));
    this.shoulderG.rotation.z = p.shoulder ?? REST_ARM.shoulder;
    this.elbowG.rotation.z = p.elbow ?? REST_ARM.elbow;
  }

  /** world point at the eye */
  headWorld(out = new THREE.Vector3()) {
    this.headG.updateWorldMatrix(true, false);
    return out.copy(this.eye).applyMatrix4(this.headG.matrixWorld);
  }

  /** world point in the hand's grip (a held string's top: No. 07 v3 D's ticket) */
  handWorld(out = new THREE.Vector3()) {
    this.elbowG.updateWorldMatrix(true, false);
    return out.copy(this.grip).applyMatrix4(this.elbowG.matrixWorld);
  }

  /** tint the paper (multiplies the black and its bronzing) */
  tint(c: THREE.ColorRepresentation = '#ffffff') {
    for (const m of this.mats) if (m.map && m.metalnessMap) m.color.set(c);
  }
}

