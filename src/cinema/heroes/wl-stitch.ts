import * as THREE from 'three';
import { STROKE_FONT } from './sh-trails.ts';
import { unAgx, hexRGB } from './wd-print.ts';
import { HALL_U, HALL_GLSL } from './wl-light.ts';
import { WL } from '../songs/life/palette.ts';

/**
 * THE NEEDLEWORK KIT (No. 19 "Where There's Life"; builder A owns it, every builder stitches with it). A real
 * embroidery in the Bayeux idiom, built as the real thing: unbleached plain-weave LINEN (≈20 threads/cm, slubs,
 * flax shives, age tone, warp sheen, translucent when the sun is behind it) and crewel WOOL (two plies twisted,
 * a fuzz halo, the abrash of hand-dyed lots) and GILT thread (a metal strip wound on a silk core, couched in pairs
 * with tiny yellow silk stitches), laid from a STITCH PLAN (pure data: paths, shapes, lettering) as real stitches:
 * stem, split, running, laid-and-couched ("Bayeux stitch"), satin, French knots, couched gilt, cross stitch.
 * Every thread is real geometry standing 0.3–1 mm off the cloth (instanced tubes that dive into the linen at
 * their holes), lit by the hall's light (wl-light › HALL_GLSL), and casts its own shadow on the linen from the
 * key light (the raking sun where it reaches, else the soft window light), so relief reads at macro. The
 * designer's iron-gall INK underdrawing feathers into the weave and draws itself; stitches appear in TIME-LAPSE
 * in order; UNPICKING draws them out (lifting, kinked), leaves the NEEDLE HOLES and lets the ink line show again;
 * the BACK of the work (knots, short returns, travelling threads) can be built and seen, and shows through the
 * linen as shadow when the sun is behind it. Everything is a pure function of the time you pass.
 *
 * Units: metres. Plans are in CLOTH 2D: x right along the cloth, y up from the cloth's bottom hem.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { StitchWork, ClothSurface, Linen, Needle, Strand, layoutText, flipbook, crossCells, wool,
 *            type StitchPlan, type Stitch, type P2 } from '../../../heroes/wl-stitch.ts';
 *
 *   // 1. THE PLAN (pure data; panels export theirs from sections/<id>-panel.ts)
 *   type P2 = [x, y]
 *   interface StitchBase { color: string (hex: WL.*); id?: string ('war.missile.2': dotted, schedule/unpick by
 *                          prefix); seq?: number (stitching order; default array order) }
 *   type Stitch =
 *     | { kind: 'stem'|'split'|'running'|'gilt'; path: P2[]; closed?; width? (m, wool ≈ 0.0022); rows? (stem: 2 = a
 *         bold double line, as big captions use) }
 *                         stem: the Bayeux outline (a rope of slanting overlapping stitches); split: fine detail;
 *                         running: dashes; gilt: two gilt threads couched with yellow silk
 *     | { kind: 'laid'|'satin'; poly: P2[]; holes?: P2[][]; angle? (lay direction, rad; default 0.35);
 *         couch? (couching colour; default = color); width?; spacing? (couching rows, m); metal?: true (gilt) }
 *                         laid: laid threads side by side, couching threads across them, each tacked down
 *     | { kind: 'knot'; at: P2[]; size? }                 French knots
 *     | { kind: 'cross'; cells: P2[] (centres); cell? (m, 0.0025) }   cross stitch on the counted grid
 *     | { kind: 'ink'; path: P2[]; width?; opacity? }      the designer's underdrawing (iron-gall ink)
 *     | { kind: 'text'; text; box: {x,y,w,h}; style: 'stem'|'gilt'|'cross'|'ink'; align?, valign?, maxCap?,
 *         minCap?, width?, dots?: boolean (a stitched dot between words; default true for stem/gilt) }
 *                         Roman capitals laid out in the box (fit: the largest cap that fits; overflow → qa-fit)
 *   interface StitchPlan { items: Stitch[] }
 *
 *   // 2. THE CLOTH it's stitched on
 *   const surf = new ClothSurface({ origin, right, normal, up?, sag?: { spacing, depth, decay, top },
 *                                   wave?: { amp, len, phase } })   // origin = cloth (0,0) in world
 *   surf.point(x, y) / surf.normal(x, y) / surf.frame(x, y) → world (with the sag); surf.uniforms (GLSL)
 *   const linen = new Linen(surf, { x0, y0, w, h, seg?: 0.04, seams?: number[] (x), hem?: true, tone?: 0..1 age,
 *                                   backColor? })                   // add linen.mesh
 *
 *   // 3. THE WORK
 *   const w = new StitchWork(plan, { surface: surf, at?: [x, y] (plan origin in cloth 2D), back?: false,
 *                                    inkUnder?: false (a faint ink line under every stitched path, revealed
 *                                    by unpicking), seed?, fuzz?: 1, relief?: 1 });   // add w.group
 *   w.schedule(prefix, t0, t1)            matching items stitch in seq order across [t0, t1] (an even stitch rate)
 *   w.scheduleTimes(prefix, starts[], dur)  the i-th matching item (seq order) from starts[i] over dur s
 *   w.unpick(prefix, u0, u1)              drawn out in reverse order across [u0, u1]: holes left, ink returns
 *   w.hide(prefix) / w.show(prefix)       never stitched / always stitched (the default is: stitched long ago)
 *   w.edge(prefix, t) → { active, p: P2, dir: P2, world, normal }   the working edge (where the needle is)
 *   w.items(prefix) → indices; w.bounds(prefix) → { x0, y0, x1, y1 } in cloth 2D
 *   w.update(t, sub?)                     EVERY sub-frame: t = sub.frameT for stepped time-lapse (stitches
 *                                         appear one frame at a time, as the real thing), or sub.t for smooth
 *   w.lod = 0..1                          extra fibre fade (fast moves, far): 1 = average tone only
 *   w.backThread(path: P2[], { color, width?, id?, seq? }) → item   an extra thread on the BACK only (C's "one
 *                                         thread"); seen on the back, and through the linen when backlit
 *   w.fade = 0..1                         years of sun: dyes bleach toward WL.samplerFaded (browns least)
 *   w.backlit = k                         how strongly back threads show through the linen (× the real light)
 *   w.inkOpacity = k                      the designer's ink lines' strength (also WorkOpts.ink)
 *   WorkOpts.stack: true                  lay later fills ON TOP of earlier ones (default: a later fill hides
 *                                         what's under it, so stacked plans don't poke through: no stacking,
 *                                         as the Bayeux)
 *
 *   // 4. LETTERING, FLIPBOOK, CELLS, the NEEDLE
 *   layoutText(text, box, { style, align, valign, maxCap, minCap, id }) → { items, cap, lines, overflow }
 *   flipbook(plan | (k) => plan, n, dx) → one plan: n copies stepped dx apart along x (the stitched flipbook)
 *   crossCells(cells: [i, j][], pitch, origin: P2) → P2[] centres
 *   const nd = new Needle({ thread?: hex, gilt?: false, len?: 0.045 }); add nd.group;
 *   nd.pose({ tip: Vector3, eyeDir: Vector3 (unit, tip → eye), threadTo?: Vector3[] (the tail's path from the
 *            eye back to the cloth), visible? })
 *   new Strand({ color, gilt?, width? }); strand.set(points: Vector3[]) — a free thread (a drawn-out length)
 *
 * Colours are DISPLAY colours (WL.*): wool shows as written under the hall's reference light.
 */

// ---------------------------------------------------------------- types
export type P2 = [number, number];
export interface StitchBase {
  color: string;
  id?: string;
  seq?: number;
  /** m: a stem, split, running or stem-lettered item lies this much higher, over a laid ground's couching rows (they
   * cut through it otherwise: v3's tag on the submarine's room). Default 0 */
  raise?: number;
}
export type Stitch =
  | (StitchBase & { kind: 'stem' | 'split' | 'running' | 'gilt'; path: P2[]; closed?: boolean; width?: number; rows?: number })
  | (StitchBase & { kind: 'laid' | 'satin'; poly: P2[]; holes?: P2[][]; angle?: number; couch?: string; width?: number; spacing?: number; metal?: boolean; /** false: a laid ground with no couching rows (lettering couched over it holds it down; rows would cut the letters) */ couched?: boolean })
  | (StitchBase & { kind: 'knot'; at: P2[]; size?: number })
  | (StitchBase & { kind: 'cross'; cells: P2[]; cell?: number })
  | (StitchBase & { kind: 'ink'; path: P2[]; width?: number; opacity?: number })
  | (StitchBase & {
      kind: 'text';
      text: string;
      box: { x: number; y: number; w: number; h: number };
      style: 'stem' | 'gilt' | 'cross' | 'ink';
      align?: 'left' | 'center' | 'right';
      valign?: 'top' | 'middle' | 'bottom';
      maxCap?: number;
      minCap?: number;
      width?: number;
      dots?: boolean;
    });
export interface StitchPlan {
  items: Stitch[];
}

/** the kit's default sizes (m) */
export const STITCH = {
  /** crewel wool thread width */
  wool: 0.0022,
  /** stem stitch length and advance (× length) */
  stemLen: 0.0042,
  stemStep: 0.5,
  /** laid threads' spacing (× width): they touch, and spread a little as they lie */
  laidGap: 0.82,
  /** couching rows' spacing and tacking stitches' spacing (m) */
  couch: 0.0062,
  tack: 0.0045,
  /** gilt thread width (each of the pair) and its silk tacks' spacing */
  gilt: 0.0013,
  giltTack: 0.0032,
  /** a cross stitch cell */
  cell: 0.0025,
  /** ink line width */
  ink: 0.0007,
  /** how long a stitch takes to be drawn out when unpicked (s) */
  pull: 0.14,
  /** a long thread is laid in straight pieces this long (m) so it follows the cloth */
  piece: 0.006,
};

// ---------------------------------------------------------------- tiny utils
const hash1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len2 = (a: P2) => Math.hypot(a[0], a[1]);
/** display hex → the linear albedo that shows as that colour under unit light */
export function wool(hex: string): THREE.Vector3 {
  const [r, g, b] = unAgx(hexRGB(hex));
  return new THREE.Vector3(r, g, b);
}
const albedoCache = new Map<string, THREE.Vector3>();
const alb = (hex: string) => {
  let v = albedoCache.get(hex);
  if (!v) albedoCache.set(hex, (v = wool(hex)));
  return v;
};
/** a metal's reflectance: its linear colour (the hue holds in any light; unAgx's display mapping bends gold red) */
const metalAlb = (hex: string) => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(1.3);
};
const darker = (hex: string, k = 0.78) => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
};

/** arclength resample of a polyline at spacing ds (keeps the ends) */
function resample(path: P2[], ds: number, closed = false): { pts: P2[]; s: number[]; total: number } {
  const P = closed ? [...path, path[0]] : path.slice();
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + len2(sub(P[i], P[i - 1])));
  const total = cum[cum.length - 1];
  const n = Math.max(1, Math.round(total / ds));
  const pts: P2[] = [];
  const s: number[] = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * total;
    while (j < cum.length - 1 && cum[j] < t) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    const f = (t - cum[j - 1]) / seg;
    pts.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * f, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * f]);
    s.push(t);
  }
  return { pts, s, total };
}
/** point and unit tangent at arclength t along a resampled path */
function along(r: { pts: P2[]; s: number[]; total: number }, t: number): { p: P2; d: P2 } {
  const { pts, s } = r;
  t = Math.max(0, Math.min(r.total, t));
  let j = 1;
  while (j < s.length - 1 && s[j] < t) j++;
  const seg = s[j] - s[j - 1] || 1;
  const f = (t - s[j - 1]) / seg;
  const a = pts[j - 1];
  const b = pts[j];
  const d = sub(b, a);
  const L = len2(d) || 1;
  return { p: [a[0] + d[0] * f, a[1] + d[1] * f], d: [d[0] / L, d[1] / L] };
}
/** scanline intersections of a horizontal line y with polygons (even-odd), sorted x pairs */
function scan(polys: P2[][], y: number): number[] {
  const xs: number[] = [];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
  }
  return xs.sort((p, q) => p - q);
}
const rot = (p: P2, c: number, s: number): P2 => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
function inPoly(p: P2, poly: P2[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-12) + a[0]) c = !c;
  }
  return c;
}
/** a later fill that hides what's under it (stitched over, so nothing is laid there: the Bayeux doesn't stack) */
interface Cover {
  /** the covering fill's place in the stitching order (its item is resolved after compiling) */
  j: number;
  outer: P2[];
  holes: P2[][];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const inCover = (p: P2, c: Cover) => p[0] >= c.x0 && p[0] <= c.x1 && p[1] >= c.y0 && p[1] <= c.y1 && inPoly(p, c.outer) && !c.holes.some((h) => inPoly(p, h));
/** split [a, b] intervals at `cut` intervals: each piece tagged with the first cut covering it (−1 = none) */
function splitIv(segs: [number, number][], cuts: [number, number, number][]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [a, b] of segs) {
    const xs = [a, b];
    for (const [c0, c1] of cuts) {
      if (c0 > a && c0 < b) xs.push(c0);
      if (c1 > a && c1 < b) xs.push(c1);
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i++) {
      const m = (xs[i] + xs[i + 1]) / 2;
      const c = cuts.find(([c0, c1]) => m > c0 && m < c1);
      const tag = c ? c[2] : -1;
      const last = out[out.length - 1];
      if (last && Math.abs(last[1] - xs[i]) < 1e-9 && last[2] === tag) last[1] = xs[i + 1];
      else out.push([xs[i], xs[i + 1], tag]);
    }
  }
  return out;
}
/**
 * The spans of a scanline inside a fill: inside its outline (polys[0]) and outside its holes (polys[1..]): a hole
 * that runs past the outline only cuts, it never adds (even-odd over outline and holes together would fill it)
 */
function fillSpans(polys: P2[][], y: number, inset: number): [number, number][] {
  const X = scan([polys[0]], y);
  let segs: [number, number][] = [];
  for (let k = 0; k + 1 < X.length; k += 2) segs.push([X[k] + inset, X[k + 1] - inset]);
  if (polys.length > 1) {
    const H = scan(polys.slice(1), y);
    const holes: [number, number][] = [];
    for (let k = 0; k + 1 < H.length; k += 2) holes.push([H[k] - inset, H[k + 1] + inset]);
    segs = subtractIv(segs, holes);
  }
  return segs.filter(([a, b]) => b > a);
}
/** remove the parts of [a, b] intervals covered by `cut` intervals */
function subtractIv(segs: [number, number][], cut: [number, number][]): [number, number][] {
  let out = segs;
  for (const [c0, c1] of cut) {
    const next: [number, number][] = [];
    for (const [a, b] of out) {
      if (c1 <= a || c0 >= b) next.push([a, b]);
      else {
        if (c0 > a) next.push([a, c0]);
        if (c1 < b) next.push([c1, b]);
      }
    }
    out = next;
  }
  return out;
}
function bboxOf(pts: P2[]) {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    y0 = Math.min(y0, p[1]);
    x1 = Math.max(x1, p[0]);
    y1 = Math.max(y1, p[1]);
  }
  return { x0, y0, x1, y1 };
}
function itemPts(it: Stitch): P2[] {
  if ('path' in it) return it.path;
  if ('poly' in it) return it.poly;
  if ('at' in it) return it.at;
  if ('cells' in it) return it.cells;
  if ('box' in it) return [[it.box.x, it.box.y], [it.box.x + it.box.w, it.box.y + it.box.h]];
  return [];
}

// ---------------------------------------------------------------- THE CLOTH SURFACE
export interface ClothOpts {
  /** world position of cloth (0, 0) (bottom-left of the cloth's flat plane) */
  origin: THREE.Vector3Like;
  /** unit: cloth +x in world */
  right: THREE.Vector3Like;
  /** unit: the side the front faces */
  normal: THREE.Vector3Like;
  /** the hanging: tapes every `spacing` m along x (from x = 0); the top edge between them sags `depth`, the sag
   *  dying away below the top over `decay` m; `top` = the cloth's top edge (cloth y) */
  sag?: { spacing: number; depth: number; decay: number; top: number };
  /** soft vertical folds: amplitude (m, out of the plane), wavelength (m), phase */
  wave?: { amp: number; len: number; phase?: number };
}

export const CLOTH_GLSL = /* glsl */ `
uniform mat4 uClothM; uniform vec4 uClothSag; uniform vec4 uClothWave;
vec3 clothLocal(vec2 q){
  float scal = 0.0;
  float below = 0.0;
  if (uClothSag.x > 0.0) {
    float s = sin(3.14159265 * q.x / uClothSag.x);
    scal = s * s;
    below = max(0.0, uClothSag.w - q.y);
  }
  float fall = exp(-below / max(uClothSag.z, 1e-3));
  float dy = -uClothSag.y * scal * fall;
  float dz = uClothSag.y * 0.55 * scal * fall;
  float wv = uClothWave.x * (sin(6.2831853 * q.x / max(uClothWave.y, 1e-3) + uClothWave.z) * 0.75 + sin(6.2831853 * q.x / max(uClothWave.y * 2.7, 1e-3) + uClothWave.z * 1.7 + 1.3) * 0.25);
  dz += wv * (0.55 + 0.45 * clamp(q.y / max(uClothSag.w, 0.1), 0.0, 1.0));
  return vec3(q.x, q.y + dy, dz);
}
vec3 clothWorld(vec2 q){ return (uClothM * vec4(clothLocal(q), 1.0)).xyz; }
vec3 clothNormal(vec2 q){
  float e = 0.004;
  vec3 a = clothLocal(q);
  vec3 tx = clothLocal(q + vec2(e, 0.0)) - a;
  vec3 ty = clothLocal(q + vec2(0.0, e)) - a;
  return normalize(mat3(uClothM) * normalize(cross(tx, ty)));
}
vec3 clothAxisX(){ return normalize(mat3(uClothM) * vec3(1.0, 0.0, 0.0)); }
vec3 clothAxisY(){ return normalize(mat3(uClothM) * vec3(0.0, 1.0, 0.0)); }
`;

export class ClothSurface {
  readonly uniforms = {
    uClothM: { value: new THREE.Matrix4() },
    uClothSag: { value: new THREE.Vector4(0, 0, 0.1, 1) },
    uClothWave: { value: new THREE.Vector4(0, 1, 0, 0) },
  };
  readonly origin = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  readonly up = new THREE.Vector3();
  readonly normalW = new THREE.Vector3();
  constructor(o: ClothOpts) {
    this.set(o);
  }
  set(o: ClothOpts) {
    this.origin.copy(o.origin as THREE.Vector3);
    this.right.copy(o.right as THREE.Vector3).normalize();
    this.normalW.copy(o.normal as THREE.Vector3).normalize();
    this.up.crossVectors(this.normalW, this.right).normalize();
    this.uniforms.uClothM.value.makeBasis(this.right, this.up, this.normalW).setPosition(this.origin);
    const s = o.sag;
    this.uniforms.uClothSag.value.set(s?.spacing ?? 0, s?.depth ?? 0, s?.decay ?? 0.1, s?.top ?? 1);
    const w = o.wave;
    this.uniforms.uClothWave.value.set(w?.amp ?? 0, w?.len ?? 1, w?.phase ?? 0, 0);
  }
  /** cloth-local displaced coordinates (x, y, out-of-plane) */
  local(x: number, y: number): THREE.Vector3 {
    const S = this.uniforms.uClothSag.value;
    const W = this.uniforms.uClothWave.value;
    let scal = 0;
    let below = 0;
    if (S.x > 0) {
      const s = Math.sin((Math.PI * x) / S.x);
      scal = s * s;
      below = Math.max(0, S.w - y);
    }
    const fall = Math.exp(-below / Math.max(S.z, 1e-3));
    const dy = -S.y * scal * fall;
    let dz = S.y * 0.55 * scal * fall;
    const wv = W.x * (Math.sin((2 * Math.PI * x) / Math.max(W.y, 1e-3) + W.z) * 0.75 + Math.sin((2 * Math.PI * x) / Math.max(W.y * 2.7, 1e-3) + W.z * 1.7 + 1.3) * 0.25);
    dz += wv * (0.55 + 0.45 * Math.min(1, Math.max(0, y / Math.max(S.w, 0.1))));
    return new THREE.Vector3(x, y + dy, dz);
  }
  /** world point of cloth (x, y), with the sag */
  point(x: number, y: number, out = new THREE.Vector3()) {
    return out.copy(this.local(x, y)).applyMatrix4(this.uniforms.uClothM.value);
  }
  normal(x: number, y: number, out = new THREE.Vector3()) {
    const e = 0.004;
    const a = this.local(x, y);
    const tx = this.local(x + e, y).sub(a);
    const ty = this.local(x, y + e).sub(a);
    const n = tx.cross(ty).normalize();
    return out.copy(n).applyMatrix3(new THREE.Matrix3().setFromMatrix4(this.uniforms.uClothM.value)).normalize();
  }
  /** a local frame at (x, y): position, right (along x), up (along y), normal */
  frame(x: number, y: number) {
    const p = this.point(x, y);
    const r = this.point(x + 0.01, y).sub(p).normalize();
    const n = this.normal(x, y);
    const u = new THREE.Vector3().crossVectors(n, r).normalize();
    return { p, right: r, up: u, normal: n };
  }
}

// ---------------------------------------------------------------- THE MACRO LOOK (the kit's shaders below read it)
/**
 * THE NEEDLEWORK UNDER A MACRO LENS (sweep 10 round 3, critic 19 AAA gap 1; EDIT.md › Look). One shot puts the medium
 * a hand's width from the lens (the prayer's P5, 236.4-240.1: the needle at the IF's first stitch), and there the kit's
 * threads were smooth moulded tubes, the gold a glowing orange hose, the needle a white streak. A work, its linen, a
 * needle and its thread each take a `macro` level (0..1; 0 = the frames as before, and every other shot leaves it 0):
 *   wool: `fibre` the fibres' streaks along each ply (tone and a little relief), `crease` how far the two plies read as
 *     two round strands with a sharp crease between them (not a soft wave), `stray` loose light fibres, `halo` how far
 *     the fuzz stands off the thread (× its radius, added to the shell);
 *   stitch shadows: under the lens the cloth's front is lit by the room, a big soft source, so a stitch sinks into a
 *     small soft shadow: its reach is at most `throw` × the thread's width, its blur at least `soft`, and `shadow`
 *     scales its darkness (linen shows in the gaps between threads, not black);
 *   linen: `weave` × the weave's relief, `gapDark` how much darker the gaps between its threads fall;
 *   the gold thread on the needle: two plies of gilt strip wound on silk (`lobe` the plies' relief in the thread's
 *     outline, `wraps` turns of the strip per twist), lit as metal: the room mirrored, small glints on the crowns, no
 *     glow. `goldBody` and `goldPeak` are its body's and its brightest glint's level against the linen beside it (a
 *     soft shoulder between them: gold never outshines the cloth by more than `goldPeak`), `goldGain` the level in;
 *   the needle: polished steel (`steelEnv` the room in it, `steelSpec` the lights' own line down the shaft, `steelCloth`
 *     how much of the linen its far flanks mirror), and `ground` its and its thread's soft shadow on the linen
 *     (occlusion where they near the cloth).
 * A/B without editing: `?wlmacro=0` (off: the frames as before round 3's second builder).
 */
export const MACRO_LOOK = {
  fibre: 0.34, crease: 0.85, stray: 0.5, halo: 0.45,
  throw: 0.5, soft: 0.75, shadow: 0.6,
  weave: 2.2, gapDark: 0.2,
  lobe: 0.2, wraps: 5, goldBody: 0.62, goldPeak: 1.45, goldGain: 0.5,
  steelEnv: 0.9, steelSpec: 0.8, steelCloth: 0.75, ground: 0.8,
};
const MACRO_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlmacro') === '0');
/**
 * A LAID THREAD STAYS ONE THREAD UNDER LATER FILLS (sweep 10 round 3, the macro's leftover): a laid or satin thread is
 * cut into pieces where later fills cross it (each piece hides while its fill is stitched). A piece shorter than
 * `min` x the thread's width was dropped as too short to stitch, so where two later fills come that close to each
 * other the linen showed through the fill as a small hole (the hill under the needle macro, 236.4-240.1: about ten).
 * `join`: a short piece that continues a neighbouring piece of the same thread is kept (it is the same thread, with
 * no end of its own); a short piece on its own (a sliver at the shape's edge) is still dropped.
 * A/B without editing: `--q "&wlmend=0"`.
 */
export const LAID_MEND = { join: true, min: 0.5 };
const LAID_MEND_ON = LAID_MEND.join && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlmend') === '0');
const MLK = (v: number) => v.toFixed(4);

// ---------------------------------------------------------------- THE LINEN
/**
 * LINEN WITH RELIEF FROM A STEP BACK (sweep 10, lift 2; EDIT.md › Look). The weave's bump fades below about a pixel a
 * thread, and from one to three metres the ground was plain cream with faint tone streaks: paper, not cloth. A
 * hand-woven linen keeps a relief at that distance: its thick (slubbed) threads stand in runs, along the warp and
 * along the weft, and the light catches the side of each run that faces it. So the picture lamps over the hanging draw
 * the weft runs (lit above, shaded below), and the low sun draws the warp runs as it rakes along the cloth.
 *   `relief`: how steep the runs stand (the tilt of the cloth's normal across one run; 0 = off, the frames as before);
 *   `coarse`: runs per metre of the broad relief that still reads in wide shots (the fine one is the tone streaks'
 *     own 380 a metre, so a lighter streak is also the raised one); `coarseK`: its share of `relief`;
 *   `fade`: [a, b] in runs per pixel: each relief is whole below a, gone above b (no detail finer than the pixels:
 *     nothing to shimmer in a move);
 *   `swing`: the most the relief may brighten or darken the cloth's light, as a share (0.05 = five percent), with a
 *     soft knee. A light that rakes along the cloth (the low sun on "And win", 115 s) would otherwise draw the warp
 *     runs as hard stripes, where the lamps from above draw them gently (0.08 still read as corduroy there);
 *     0 = no cap.
 * Shading only: the cloth's shape, the stitches and their shadows don't move. A/B without editing: `?wllinen=0`
 * (try a strength with `&wllinenk=0.3`, a cap with `&wllinens=0.1`).
 */
export const LINEN_LOOK = { relief: 0.22, coarse: 130, coarseK: 0.5, fade: [0.22, 0.5] as [number, number], swing: 0.05 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wllinen') === '0') LINEN_LOOK.relief = 0;
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('wllinenk')) LINEN_LOOK.relief = Number(new URLSearchParams(location.search).get('wllinenk'));
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('wllinens')) LINEN_LOOK.swing = Number(new URLSearchParams(location.search).get('wllinens'));
const LLK = { on: LINEN_LOOK.relief > 0, f: (v: number) => v.toFixed(4) };
const LINEN_VERT = /* glsl */ `
${CLOTH_GLSL}
uniform vec4 uRect; // x0, y0, w, h
varying vec2 vQ; varying vec3 vW; varying vec3 vN; varying vec3 vX;
void main(){
  vec2 q = uRect.xy + uv * uRect.zw;
  vQ = q;
  vec3 p = clothWorld(q);
  vW = p;
  vN = clothNormal(q);
  vX = normalize(clothWorld(q + vec2(0.002, 0.0)) - p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const LINEN_FRAG = /* glsl */ `
${HALL_GLSL}
uniform vec3 uLinen; uniform vec3 uLinenB; uniform vec3 uLining; uniform float uAge; uniform float uPitch; uniform float uLod;
uniform vec4 uRect; uniform float uSeams[12]; uniform float uNSeams; uniform float uHem; uniform float uBack;
uniform float uMacro; uniform vec3 uCapA[4]; uniform vec3 uCapB[4]; uniform float uCapR[4]; uniform float uCapN;
varying vec2 vQ; varying vec3 vW; varying vec3 vN; varying vec3 vX;
float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
// plain weave height field (g in thread units): warp runs along y, weft along x; each goes over, then under
float weave(vec2 g, out float warpTop, out vec2 tone){
  vec2 c = floor(g);
  vec2 f = fract(g) - 0.5;
  // slubs: each thread thickens and thins along its length
  float tw = 0.7 + 0.32 * vnoise(vec3(c.x * 3.17, g.y * 0.045, 1.7)) + 0.16 * step(0.86, vnoise(vec3(c.x * 5.1, g.y * 0.11, 3.3)));
  float tf = 0.7 + 0.32 * vnoise(vec3(g.x * 0.045, c.y * 3.31, 5.9)) + 0.16 * step(0.86, vnoise(vec3(g.x * 0.11, c.y * 4.7, 7.1)));
  float ax = 2.0 * f.x / tw; float pw = sqrt(max(0.0, 1.0 - ax * ax));
  float ay = 2.0 * f.y / tf; float pf = sqrt(max(0.0, 1.0 - ay * ay));
  // over/under: the warp crests where the weft dips
  float uw = 0.5 + 0.5 * cos(3.14159265 * (g.y - 0.5 + c.x));
  float uf = 1.0 - uw;
  float hw = pw * (0.45 + 0.55 * uw);
  float hf = pf * (0.45 + 0.55 * uf);
  warpTop = step(hf, hw);
  tone = vec2(h11(c.x * 1.31 + 7.0), h11(c.y * 1.77 + 3.0));
  return max(hw, hf);
}
void main(){
  bool front = gl_FrontFacing;
  vec3 N = normalize(vN) * (front ? 1.0 : -1.0);
  vec3 V = normalize(cameraPosition - vW);
  vec2 g = vQ / uPitch;
  float px = max(fwidth(g.x), fwidth(g.y));
  float lod = max(uLod, smoothstep(0.3, 0.95, px));
  float warpTop; vec2 tone;
  float H = weave(g, warpTop, tone);
  float e = 0.18;
  float wt2; vec2 tn2;
  float Hx = weave(g + vec2(e, 0.0), wt2, tn2);
  float Hy = weave(g + vec2(0.0, e), wt2, tn2);
  vec3 X = normalize(vX); vec3 Y = normalize(cross(N, X)) * (front ? 1.0 : -1.0);
  X = normalize(cross(Y, N));
  // (MACRO_LOOK.weave: under the macro lens the weave stands in relief)
  float bump = 0.55 * (1.0 - lod) * (1.0 + (${MLK(MACRO_LOOK.weave)} - 1.0) * uMacro);
  vec3 n = normalize(N - (X * (Hx - H) + Y * (Hy - H) * (front ? 1.0 : -1.0)) / e * bump);
  // colour: unbleached flax, each thread its own tone, gaps dark, shives, age mottle
  float thr = mix(tone.y, tone.x, warpTop);
  vec3 col = mix(uLinenB, uLinen, 0.55 + 0.45 * thr);
  float gap = 1.0 - smoothstep(0.02, 0.32, H);
  col *= mix(1.0, mix(0.42, 0.88, lod), gap);
  if (uMacro > 0.0) {
    // MACRO_LOOK: each linen thread's own fibres (streaks along it), its flanks falling into the gaps
    float fl = mix(vnoise(vec3(g.x * 0.8, g.y * 7.0, 3.0)), vnoise(vec3(g.x * 7.0, g.y * 0.8, 6.0)), warpTop);
    col *= 1.0 + ((fl - 0.5) * 0.3 - ${MLK(MACRO_LOOK.gapDark)} * (1.0 - smoothstep(0.1, 0.75, H))) * uMacro * (1.0 - lod);
  }
  float sh = step(0.985, vnoise(vec3(vQ.x * 260.0, vQ.y * 34.0, 9.0))) * step(0.5, vnoise(vec3(vQ * 900.0, 2.0)));
  col = mix(col, uLining * 0.45, sh * (1.0 - lod) * 0.8);
  float mott = fbm3(vec3(vQ * 2.2, 4.0));
  col *= 0.9 + 0.16 * mott * uAge + 0.04 * vnoise(vec3(vQ * 14.0, 1.0));
  col = mix(col, col * vec3(1.03, 0.95, 0.8), uAge * 0.6 * smoothstep(0.45, 0.85, mott));
  // the streaks a slubbed linen shows from a step back: thicker and thinner threads in runs, each way
  float runW = vnoise(vec3(vQ.x * 380.0, vQ.y * 9.0, 2.0)); float runF = vnoise(vec3(vQ.x * 9.0, vQ.y * 380.0, 5.0));
  float streak = runW * 0.6 + runF * 0.4;
  col *= 1.0 + (streak - 0.5) * mix(0.05, 0.12, smoothstep(0.2, 0.8, px));
${
  LLK.on
    ? `  // LINEN_LOOK: the runs of thick threads as relief (the fine runs are the streaks above, the broad ones their own),
  // each faded by its own size in pixels; the tilt is the height's step over half a run, toward the lower side
  vec3 nFlat = n;
  {
    vec2 mpp = vec2(fwidth(vQ.x), fwidth(vQ.y));
    vec2 k1 = 1.0 - smoothstep(${LLK.f(LINEN_LOOK.fade[0])}, ${LLK.f(LINEN_LOOK.fade[1])}, mpp * 380.0);
    vec2 k2 = (1.0 - smoothstep(${LLK.f(LINEN_LOOK.fade[0])}, ${LLK.f(LINEN_LOOK.fade[1])}, mpp * ${LLK.f(LINEN_LOOK.coarse)})) * ${LLK.f(LINEN_LOOK.coarseK)};
    float cz = ${LLK.f(LINEN_LOOK.coarse)};
    float sx = k1.x * (vnoise(vec3(vQ.x * 380.0 + 0.5, vQ.y * 9.0, 2.0)) - runW)
             + k2.x * (vnoise(vec3(vQ.x * cz + 0.5, vQ.y * 4.0, 11.0)) - vnoise(vec3(vQ.x * cz, vQ.y * 4.0, 11.0)));
    float sy = k1.y * (vnoise(vec3(vQ.x * 9.0, vQ.y * 380.0 + 0.5, 5.0)) - runF)
             + k2.y * (vnoise(vec3(vQ.x * 4.0, vQ.y * cz + 0.5, 13.0)) - vnoise(vec3(vQ.x * 4.0, vQ.y * cz, 13.0)));
    n = normalize(n - (X * sx + Y * sy * (front ? 1.0 : -1.0)) * ${LLK.f(LINEN_LOOK.relief * 2)});
  }
`
    : ''
}
  // old stains and foxing, faint
  float stain = smoothstep(0.62, 0.8, fbm3(vec3(vQ * 6.0, 9.0)));
  col = mix(col, col * vec3(0.93, 0.86, 0.72), stain * 0.35 * uAge);
  float fox = step(0.993, vnoise(vec3(vQ * 120.0, 3.0)));
  col = mix(col, col * vec3(0.78, 0.62, 0.48), fox * 0.5 * uAge);
  // seams: a ridge and its line of stitches
  float seam = 0.0;
  for (int i = 0; i < 12; i++) { if (float(i) >= uNSeams) break; float d = abs(vQ.x - uSeams[i]); seam = max(seam, 1.0 - smoothstep(0.0006, 0.0022, d)); }
  // hems: a turned band top and bottom (a fold ridge at the edge, hemming stitches)
  float hemB = smoothstep(0.016, 0.012, vQ.y - uRect.y) * uHem;
  float hemT = smoothstep(0.016, 0.012, uRect.y + uRect.w - vQ.y) * uHem;
  float edge = max(hemB, hemT);
  col *= 1.0 - 0.12 * seam - 0.05 * edge;
  if (!front) col = mix(col, uLining, 0.35);
  // light: wrapped diffuse (linen scatters), a little warp sheen, and light through the cloth
  vec3 irr = hallIrrSoft(vW, n, 0.25);
${
  LLK.on && LINEN_LOOK.swing > 0
    ? `  // LINEN_LOOK.swing: the relief's share of the light, soft-capped (a raking light can't draw hard stripes)
  {
    vec3 irr0 = hallIrrSoft(vW, nFlat, 0.25);
    float d = dot(irr, vec3(0.2126, 0.7152, 0.0722)) / max(dot(irr0, vec3(0.2126, 0.7152, 0.0722)), 1e-4) - 1.0;
    irr = irr0 + (irr - irr0) * inversesqrt(1.0 + d * d / ${LLK.f(LINEN_LOOK.swing * LINEN_LOOK.swing)});
  }
`
    : ''
}  float capK = 1.0;
  if (uCapN > 0.5) {
    // MACRO_LOOK.ground: the needle and its thread over the cloth: a soft shade where they near it (the room's
    // light they block), and their shadow from the key where the key lights this side
    float kf; float ks; vec3 K = hallKey(vW, N, kf, ks);
    float kd = dot(K, N); float keep = 1.0; float shd = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uCapN) break;
      vec3 a = uCapA[i]; vec3 u = uCapB[i] - a; float r = uCapR[i]; float A = max(dot(u, u), 1e-10);
      vec3 pa = vW - a;
      float d = length(pa - u * clamp(dot(pa, u) / A, 0.0, 1.0));
      keep *= 1.0 - 0.8 * clamp(1.6 * r / max(d, 1.6 * r), 0.0, 1.0) * smoothstep(14.0 * r, 2.0 * r, d);
      if (kd > 0.02) {
        float Bq = dot(u, K); float Dq = dot(u, -pa); float Eq = dot(K, -pa);
        float den = A - Bq * Bq;
        float sq = den > 1e-12 ? clamp((Bq * Eq - Dq) / den, 0.0, 1.0) : 0.0;
        float tr = max(dot(a + u * sq - vW, K), 0.0);
        sq = clamp(dot(vW + K * tr - a, u) / A, 0.0, 1.0);
        float dr = length(a + u * sq - (vW + K * tr));
        float bl = r * 0.35 + tr * (0.03 + ks * 0.5);
        shd = max(shd, (1.0 - smoothstep(r - bl, r + bl, dr)) * smoothstep(0.02, 0.2, kd));
      }
    }
    capK = mix(1.0, keep * (1.0 - shd * kf * 0.85), ${MLK(MACRO_LOOK.ground)});
    irr *= capK;
  }
  vec3 c = col * irr;
  vec3 hv = normalize(V + uSunDir);
  float an = pow(max(0.0, 1.0 - abs(dot(mix(Y, X, 1.0 - warpTop), hv))), 18.0) * (1.0 - lod) * 0.25;
  c += uSunCol * sunMask(vW) * an * 0.12;
  float tr = mix(0.18, 0.62, gap) * mix(1.0, 0.32, lod) + 0.12 * lod;
  c += col * vec3(1.0, 0.86, 0.62) * hallTrans(vW, N) * tr * uBack * mix(1.0, capK, 0.6);
  gl_FragColor = vec4(wlSafe(hallFog(c, vW)), 1.0);
}`;

export interface LinenOpts {
  x0?: number;
  y0?: number;
  w: number;
  h: number;
  /** mesh spacing (m) along the cloth: fine enough for the sag */
  seg?: number;
  /** seam positions (cloth x) */
  seams?: number[];
  /** turned hems top and bottom (default true) */
  hem?: boolean;
  /** 0..1 age tone */
  age?: number;
  /** colours (display hex) */
  color?: string;
  dark?: string;
  lining?: string;
  /** threads per metre (default 2000 = 20 per cm) */
  count?: number;
}

/** the linen ground: a mesh following the surface, with the procedural weave (double-sided: the back is lining-toned) */
export class Linen {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly surface: ClothSurface, o: LinenOpts) {
    const seg = o.seg ?? 0.04;
    const g = new THREE.PlaneGeometry(1, 1, Math.max(1, Math.ceil(o.w / seg)), Math.max(1, Math.ceil(o.h / Math.max(seg, 0.03))));
    const seams = new Array(12).fill(0);
    (o.seams ?? []).slice(0, 12).forEach((x, i) => (seams[i] = x));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...HALL_U,
        ...surface.uniforms,
        uRect: { value: new THREE.Vector4(o.x0 ?? 0, o.y0 ?? 0, o.w, o.h) },
        uLinen: { value: alb(o.color ?? WL.linen) },
        uLinenB: { value: alb(o.dark ?? '#C4B697') },
        uLining: { value: alb(o.lining ?? WL.linenDeep) },
        uAge: { value: o.age ?? 0.6 },
        uPitch: { value: 1 / (o.count ?? 2000) },
        uLod: { value: 0 },
        uSeams: { value: seams },
        uNSeams: { value: Math.min(12, o.seams?.length ?? 0) },
        uHem: { value: o.hem === false ? 0 : 1 },
        uBack: { value: 1 },
        uMacro: { value: 0 },
        uCapA: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
        uCapB: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
        uCapR: { value: [0, 0, 0, 0] },
        uCapN: { value: 0 },
      },
      vertexShader: LINEN_VERT,
      fragmentShader: LINEN_FRAG,
      side: THREE.DoubleSide,
    });
    this.mat.extensions = { ...(this.mat.extensions ?? {}), derivatives: true } as never;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  set lod(v: number) {
    this.mat.uniforms.uLod.value = v;
  }
  /** how much light comes through this linen from behind (1 = physical; ramp it for a reveal) */
  set backlit(v: number) {
    this.mat.uniforms.uBack.value = v;
  }
  /** 0..1: the linen under a macro lens (MACRO_LOOK: the weave in relief, each thread's fibres); 0 = as ever */
  set macro(k: number) {
    this.mat.uniforms.uMacro.value = MACRO_ON ? k : 0;
  }
  /**
   * Things lying over this linen that shade it (MACRO_LOOK.ground): up to four capsules in world space (a needle's
   * shaft, pieces of its thread). Pass [] for none (the default; the frames as ever).
   */
  ground(caps: { a: THREE.Vector3Like; b: THREE.Vector3Like; r: number }[]) {
    const u = this.mat.uniforms;
    const n = MACRO_ON ? Math.min(4, caps.length) : 0;
    for (let i = 0; i < n; i++) {
      (u.uCapA.value[i] as THREE.Vector3).copy(caps[i].a as THREE.Vector3);
      (u.uCapB.value[i] as THREE.Vector3).copy(caps[i].b as THREE.Vector3);
      u.uCapR.value[i] = caps[i].r;
    }
    u.uCapN.value = n;
  }
}

// ---------------------------------------------------------------- THREADS (instanced tubes)
const KIND = { wool: 0, silk: 1, gilt: 2, laid: 3 } as const;
function threadTemplate(NU = 9, NT = 7) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < NU; i++) {
    const u = 0.5 - 0.5 * Math.cos((Math.PI * i) / (NU - 1));
    for (let j = 0; j < NT; j++) pos.push(u, (j / NT) * Math.PI * 2, 0);
  }
  for (let i = 0; i < NU - 1; i++)
    for (let j = 0; j < NT; j++) {
      const a = i * NT + j;
      const b = i * NT + ((j + 1) % NT);
      const c = (i + 1) * NT + j;
      const d = (i + 1) * NT + ((j + 1) % NT);
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const SCHED_GLSL = /* glsl */ `
uniform sampler2D uItems; uniform vec2 uItemsSize; uniform float uTime; uniform float uPull;
vec4 itemSched(float idx){
  vec2 c = vec2(mod(idx, uItemsSize.x), floor(idx / uItemsSize.x));
  return texture2D(uItems, (c + 0.5) / uItemsSize);
}
// a stitch under a later fill is hidden while that fill is stitched (from halfway through its stitching until
// it's unpicked)
bool coveredNow(float hideItem){
  if (hideItem < -0.5) return false;
  vec4 hs = itemSched(hideItem);
  return uTime >= 0.5 * (hs.x + hs.y) && uTime < min(hs.z, hs.w);
}
`;

/**
 * THE RAKING SUN (sweep 7, window 10; EDIT.md › Light). Where the sun is the key and GRAZES the cloth (its n·L under
 * `ndl[1]`, full by `ndl[0]`: the low dawn sun along the north wall from "Rise" to "alone", az 6–9°, n·L 0.1–0.16;
 * ch2, the bridge and the final's higher sun stay as they were), the relief carries it:
 *   threads: the sun's share across each thread follows the thread's own slope (`gain` + 1) × as steeply as the soft
 *     wrap, around the flat-facing value, so the crowns catch it and the grooves fall dark while the dye keeps its tone;
 *   shadows on the linen (`shadow`): a thread's shadow takes away the sun the linen actually gets (Linen wraps it,
 *     0.25), not only the bare n·L share, so at a graze it falls about half dark instead of a quarter.
 * gain 0 and shadow false = off (as before window 10).
 */
export const RAKE = { gain: 1.5, ndl: [0.14, 0.36] as [number, number], shadow: true };
/** A/B: `?wlrake=gain` overrides RAKE.gain (0 = off) */
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlrake')) RAKE.gain = Number(new URLSearchParams(location.search).get('wlrake'));
/**
 * Wool seen against the sun (its fibres' forward scatter, the backlit glow): the window's bars' shadows across it are
 * averaged over a 3x3 grid `soft` m apart across the sun's beam, so a mullion's shadow falls on the wool as the soft band
 * it is on the linen round it (sweep 9, critic 19 #5: on the last panel's hill, in front of the east window, it was a
 * hard near-black oblong, tape stuck on the hill, while the linen barely darkened). `k`: the glow's strength.
 */
export const BACKGLOW = { soft: 0.06, k: 0.35 };
/**
 * THREAD THAT READS AS THREAD at the film's real distances (sweep 10; EDIT.md › Look). From one to three metres the plies,
 * the fuzz and the weave all fade to their average tone, and a fill was one flat value: a print of a tapestry. These three
 * need no sub-pixel detail, so they survive the fade:
 *   `lustre`: wool's soft shine runs ALONG the thread (a Kajiya-Kay lobe on the thread's own direction, from the key
 *     light and the eye), so a fill laid one way is lighter or darker than its neighbour, and it shifts as the dawn and
 *     the camera move. `bias` is the lobe's level that leaves a thread as it was (below it the thread darkens a little),
 *     `power` the lobe's width (wool is dull: low), `white` how much of the shine is the light's colour, not the dye's;
 *   `proud`: across each thread the side toward the key lifts and the side away falls (its real tube normal against
 *     the cloth's), so a stitch reads as a round thing lying on the cloth (the grazing sun already has RAKE: left alone);
 *   `throw`: under the big soft window key a stitch's shadow on the linen fell wholly under the stitch itself. Its throw
 *     is now at least `throw` × the thread's width, and its blur is capped at `soft` (hallKey's softness), so each
 *     stitch has a fine soft shadow on the side away from the windows. The sun's own shadows are untouched.
 *   `far`: [a, b], pixels across a thread's width on screen, measured along the pixel's long side on the cloth:
 *     `proud` and the dark half of `lustre` are whole at b pixels a thread or more and gone at a or fewer. Down the
 *     gallery (the wides at 0-7, 132-135, 184-190, 242-245 s) the eye sees only each thread's near flank, and with the
 *     light beyond it that flank is all "the side away": every stitched figure went near-black, a print, where the
 *     close-ups show blue, ochre and red wool (sweep 10 round 3, critic 19 #4). [0, 0] = no fade (as before round 3).
 *   `flat`: 0..1, how much the far view's wool is lit as the cloth it lies on (the cloth's normal for the thread's
 *     own, and an even occlusion), so far figures are colour blocks on linen, not their threads' dark flanks.
 *   `clear`: [a, b]: a stitch's shadow and needle holes are a decal on the linen, pulled toward the lens by a polygon
 *     offset that grows with the cloth's slope to the eye (it keeps the decal off the linen's own facets). Down the
 *     gallery that pull is centimetres, far more than a thread's height, so the SHADOWS DREW OVER THE THREADS that
 *     cast them: the stitched people at 186.5 and 243 were black cut-outs in both aspects, whatever the threads'
 *     own shading did (sweep 10 round 3, critic 19 #4; `far` and `flat` above only lit what was under that black).
 *     Now a shadow fades as the pull (the offset's factor, 2, × the eye-distance's step over one pixel) nears its
 *     thread's height over the linen along the eye's ray: whole where that height is b × the pull or more, gone at
 *     a ×. Close shots are untouched at 1080p (the pull there is a fraction of a thread); a half-size probe has
 *     pixels twice as big, so it fades sooner than the film does. [0, 0] = off. A/B: `&wlclear=0`.
 * A/B without editing: `?wlthread=0` (all off, the frames as before sweep 10), `&wlfar=0` (the far fade off).
 */
export const THREAD_LOOK = { lustre: 0.6, bias: 0.34, power: 7, white: 0.05, proud: 0.55, throw: 0.55, soft: 0.3, far: [0.7, 2.2] as [number, number], flat: 0.7, clear: [1.0, 1.5] as [number, number] };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlclear') === '0') THREAD_LOOK.clear = [0, 0];
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlfar') === '0') THREAD_LOOK.far = [0, 0];
if (typeof location !== 'undefined' && (new URLSearchParams(location.search).get('wlfar') ?? '').includes(':')) THREAD_LOOK.far = new URLSearchParams(location.search).get('wlfar')!.split(':').map(Number) as [number, number];
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlthread') === '0') Object.assign(THREAD_LOOK, { lustre: 0, proud: 0, throw: 0, soft: 9 });
const TLK = { on: THREAD_LOOK.lustre > 0 || THREAD_LOOK.proud > 0, f: (v: number) => v.toFixed(4) };
/**
 * THE PICTURE LAMPS RAKE THE WORK (sweep 10 round 3, critic 19 AAA gap 2; EDIT.md › Look). Before the sun the key is
 * the row of lamps over the hanging (wl-light ROW), and they stand out in the room: their light meets the cloth at
 * about 45 degrees, nearly frontal, so in the verses' close-ups (16.7-71.7) a fill's shadow hid under its own outline
 * and each laid thread was lit alike on both sides: a pattern printed on the cloth. For the RELIEF ONLY (the stitches'
 * shadows on the linen, each thread's lit and shaded flank, the lustre) the lamps are taken as hung close over the
 * cloth: their light's share along the cloth is kept and its share into it divided by `gain`, so a stitch's shadow
 * reaches `gain` × as far down the linen and a thread's upper flank lifts as its lower one falls. The cloth's own
 * light, its exposure and its colours are untouched. `soft`: the least blur of those longer shadows (a picture
 * lamp's hood is a small soft source: the shadow must read as a shadow, not as a thicker outline). `proud`: × the
 * THREAD_LOOK.proud flank under these lamps. `rows`: how far each thread's flanks fall into the valley between it
 * and its neighbours (so a laid fill reads as rows of thread, not as its plies' chevrons), whole where a thread is
 * `px[1]` pixels wide or more, gone at `px[0]`. gain 1 = all off (the frames as before). A/B: `?wlrowrake=1`.
 */
export const ROW_RAKE = { gain: 2.6, soft: 0.5, proud: 2.2, rows: 0.4, px: [3, 6] as [number, number] };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlrowrake')) ROW_RAKE.gain = Number(new URLSearchParams(location.search).get('wlrowrake'));
const ROW_RAKE_GLSL = (K: string, N: string, soft: string) =>
  ROW_RAKE.gain !== 1 ? `if (abs(${soft} - 0.10) < 0.005) ${K} = normalize(${K} - ${N} * dot(${K}, ${N}) * ${(1 - 1 / ROW_RAKE.gain).toFixed(4)});` : '';
const RAKE_GLSL = /* glsl */ `
float sunMaskSoft(vec3 p){
  vec3 a = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
  vec3 b = cross(a, uSunDir);
  float s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += sunMask(p + (a * float(i) + b * float(j)) * ${BACKGLOW.soft.toFixed(4)});
  return s / 9.0;
}
float rakeW(vec3 nc){ float c = dot(nc, uSunDir); return c > 0.0 ? 1.0 - smoothstep(${RAKE.ndl[0].toFixed(3)}, ${RAKE.ndl[1].toFixed(3)}, c) : 0.0; }
`;

const THREAD_VERT = /* glsl */ `
${CLOTH_GLSL}
${SCHED_GLSL}
attribute vec4 iAB; attribute vec4 iDim; attribute vec3 iCol; attribute vec4 iMeta; attribute float iAux; attribute float iHide;
uniform vec2 uOrigin; uniform float uInflate; uniform float uRelief;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying float vU; varying float vTh; varying vec3 vCol;
varying vec4 vMeta; varying float vE; varying float vWid; varying float vUnder; varying vec3 vNc;
void main(){
  vec4 s = itemSched(iMeta.y);
  float ta = mix(s.x, s.y, iMeta.z);
  float tu = mix(s.w, s.z, iMeta.z);
  if (uTime < ta || uTime >= tu || coveredNow(iHide)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float pull = clamp((uTime - (tu - uPull)) / uPull, 0.0, 1.0);
  vec2 a = iAB.xy + uOrigin; vec2 b = iAB.zw + uOrigin;
  vec2 d = b - a; float len = max(length(d), 1e-5); vec2 dir = d / len; vec2 sd = vec2(-dir.y, dir.x);
  float u = position.x; float th = position.y;
  float wid = iDim.x; float lift = iDim.y * uRelief; float side = iDim.z;
  float kind = iMeta.w;
  float rl = (kind > 2.5 ? 0.6 : 0.5) * wid;
  float rv = (kind > 1.5 && kind < 2.5 ? 0.45 : (kind > 2.5 ? 0.24 : 0.32)) * wid * uRelief;
  float ramp = min(len * (kind < 0.5 ? 0.3 : 0.45), max(wid * (kind < 0.5 ? 0.55 : 0.8), 0.0005));
  bool rA = mod(iDim.w, 2.0) > 0.5; bool rB = iDim.w > 1.5;
  float e = (rA ? smoothstep(0.0, ramp, u * len) : 1.0) * (rB ? smoothstep(0.0, ramp, (1.0 - u) * len) : 1.0);
  float c = (lift + rv) * e - rv * 0.95 * (1.0 - e);
  c += pull * (0.003 + len * 0.7) * sin(3.14159 * u) * (1.0 + 0.5 * sin(u * 19.0 + iMeta.x * 40.0));
  float infl = 1.0 + uInflate;
  float rl2 = rl * (0.7 + 0.3 * e) * infl;
  float rv2 = rv * infl;
  float ct = cos(th); float st = sin(th);
  vec2 q0 = a + d * u;
  vec2 q = q0 + sd * rl2 * ct;
  vec3 P = clothWorld(q);
  vec3 N = clothNormal(q0) * side;
  vec3 Tw = normalize(clothWorld(q0 + dir * 0.002) - clothWorld(q0));
  vec3 Sw = normalize(clothWorld(q0 + sd * 0.002) - clothWorld(q0));
  float h = c + rv2 * st;
  vec3 W = P + N * h;
  // the tube's normal (an ellipse: gradient of (x/rl)^2 + (y/rv)^2), tilted along the axis where it dives in
  float e2 = (rA ? smoothstep(0.0, ramp, (u + 0.02) * len) : 1.0) * (rB ? smoothstep(0.0, ramp, (0.98 - u) * len) : 1.0);
  float de = (e2 - e) / (0.02 * len);
  de = clamp(de, -4.0 / max(ramp, 1e-4), 4.0 / max(ramp, 1e-4));
  float slope = (lift + rv * 1.95) * de;
  vec3 n = normalize(Sw * side * ct / max(rl2, 1e-5) + N * st / max(rv2, 1e-5));
  n = normalize(n - Tw * slope * max(st, 0.0));
  vNc = N;
  vW = W; vN = n; vT = Tw; vU = iAux + u * len; vTh = th; vCol = iCol; vMeta = iMeta; vE = e; vWid = wid; vUnder = st;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}`;

const THREAD_FRAG = /* glsl */ `
${HALL_GLSL}
${RAKE_GLSL}
uniform float uLod; uniform float uMacro; uniform float uFuzz; uniform float uShell; uniform float uFade; uniform vec3 uFadeCol;
varying vec3 vW; varying vec3 vN; varying vec3 vT; varying float vU; varying float vTh; varying vec3 vCol;
varying vec4 vMeta; varying float vE; varying float vWid; varying float vUnder; varying vec3 vNc;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  vec3 T = normalize(vT);
  vec3 B = normalize(cross(n, T));
  float kind = vMeta.w;
  bool gilt = kind > 1.5 && kind < 2.5;
  bool silk = kind > 0.5 && kind < 1.5;
  float pitch = vWid * (gilt ? 0.9 : (silk ? 1.2 : 1.75));
  float px = fwidth(vU) / pitch;
  float lod = max(uLod, smoothstep(0.16, 0.55, px));
  // two plies twisted (S-twist): crowns and grooves running diagonally round the thread
  float ph = 6.2831853 * (vU / pitch) - 2.0 * vTh + vMeta.x * 6.0;
  float ply = 0.5 + 0.5 * cos(ph);
  float fib = vnoise(vec3(vU / pitch * 7.0 - vTh * 4.0, vTh * 3.0 + vMeta.x * 17.0, vU * 900.0));
  float slope = -sin(ph) * (1.0 - lod);
  // MACRO_LOOK: under the macro lens the two plies are two round strands with a sharp crease between them, and each
  // ply shows its fibres: streaks along it (a little against the twist), in tone and in relief
  float micro = uMacro * (1.0 - lod);
  float fibT = 0.0; float strayF = 0.0;
  if (micro > 0.0) {
    float hp = 0.5 * ph;
    float crown = abs(cos(hp));
    ply = mix(ply, crown, micro * ${MLK(MACRO_LOOK.crease)});
    slope = mix(slope, -sin(hp) * sign(cos(hp)) * 1.3, micro * ${MLK(MACRO_LOOK.crease)});
    float ac = vTh * 7.0 + vU / pitch * 2.2 + vMeta.x * 40.0;
    float al = vU / pitch * 3.1 - vTh * 0.6;
    float f1 = vnoise(vec3(ac, al, vMeta.x * 13.0));
    float f2 = vnoise(vec3(ac * 2.3 + 5.0, al * 1.7, vMeta.x * 29.0));
    float f1b = vnoise(vec3(ac + 0.6, al, vMeta.x * 13.0));
    fibT = (f1 * 0.62 + f2 * 0.38 - 0.5) * micro;
    n = normalize(n + B * (f1b - f1) * 0.9 * micro * ${MLK(MACRO_LOOK.fibre)} / 0.34);
    strayF = smoothstep(0.80, 0.93, vnoise(vec3(ac * 1.4 + 11.0, al * 0.45, vMeta.x * 53.0))) * micro * ${MLK(MACRO_LOOK.stray)};
  }
  n = normalize(n + (T * 0.55 + B * 0.2) * slope * (gilt ? 0.8 : 0.6));
  // abrash: hand-dyed lots streak a little inside a fill; each thread its own tone
  vec3 base = vCol * (0.9 + 0.13 * vnoise(vec3(vW * 22.0 + vMeta.x * 3.0)) + 0.1 * (fract(vMeta.x * 91.7) - 0.5));
  if (uFade > 0.0) {
    // years of sun: dyes bleach toward a pale greyish tan; strong colours most, dark browns least
    float mx = max(base.r, max(base.g, base.b)); float mn = min(base.r, min(base.g, base.b));
    float sens = clamp((mx - mn) / max(mx, 1e-3) * 1.3, 0.18, 1.0);
    float lum = dot(base, vec3(0.3, 0.55, 0.15));
    vec3 tgt = uFadeCol * (0.55 + 0.45 * clamp(lum / max(dot(uFadeCol, vec3(0.3, 0.55, 0.15)), 1e-3), 0.0, 1.4));
    base = mix(base, tgt, clamp(uFade, 0.0, 1.0) * sens);
  }
  float detail = mix(0.58 + 0.42 * ply, 0.8, lod);
  detail *= mix(0.88 + 0.24 * fib, 1.0, lod);
  if (micro > 0.0) {
    // the crease between the plies is a narrow dark line (not half the thread in shade), the fibres streak the dye
    detail = mix(detail, mix(0.42, 1.0, pow(ply, 0.6)) * (0.9 + 0.2 * fib), micro * ${MLK(MACRO_LOOK.crease)});
    detail *= 1.0 + fibT * 2.0 * ${MLK(MACRO_LOOK.fibre)};
  }
  float ao = mix(0.5, 1.0, vE) * mix(0.72, 1.0, smoothstep(-0.6, 0.4, vUnder));
  // (MACRO_LOOK: each row is round: its flanks fall into the valley between it and its neighbours)
  if (micro > 0.0) ao *= mix(1.0, mix(1.0, 0.46, smoothstep(0.25, 0.74, abs(cos(vTh)))), micro);
  vec3 col;
  if (gilt) {
    // a metal strip wound on a yellow silk core: bright wraps, darker gaps
    float wrap = smoothstep(0.15, 0.55, ply);
    vec3 gold = base;
    vec3 spec = hallSpec(vW, n, V, mix(0.22, 0.4, lod));
    // out of the direct sun gilt still mirrors the warm room: the sunlit floor and walls, the lime-wash
    vec3 roomEnv = uRoomCol * 2.2 + uBounceCol * 2.5 + uEastCol * 0.8 + uSunCol * 0.05;
    vec3 core = vec3(0.55, 0.38, 0.1) * hallIrr(vW, n);
    // gold leaf over a yellow core: a deep, saturated metal colour (pale only in its brightest glints)
    gold *= vec3(1.0, 0.95, 0.8);
    vec3 metal = gold * (spec * 1.3 + roomEnv * 0.6 + hallIrr(vW, n) * 0.25);
    // keep it gold, not white: compress the brightest glints toward the gold's own hue
    float mk = max(metal.r, max(metal.g, metal.b));
    metal = mix(metal, gold / max(max(gold.r, max(gold.g, gold.b)), 1e-3) * mk, smoothstep(0.8, 3.0, mk) * 0.5);
    col = mix(core * 0.5, metal, mix(wrap, 0.82, lod)) * ao;
    // the metal mirrors the cloth it lies on: when the sun is behind the linen, the gold takes its glow
    vec3 glow = hallTrans(vW, normalize(vNc)) * vec3(1.0, 0.86, 0.62) * 0.2;
    col += gold * glow * (0.35 + 0.65 * max(0.0, -dot(n, normalize(vNc)) + 0.4)) * mix(wrap, 0.8, lod);
    // metal is opaque: against glowing linen it stays a deep, saturated gold (never a pale wash)
    float gl = dot(col, vec3(0.3, 0.55, 0.15));
    col = max(mix(vec3(gl), col, 1.3), 0.0);
  } else {
    vec3 ncl = normalize(vNc);
${
  TLK.on && THREAD_LOOK.far[1] > 0
    ? `    // THREAD_LOOK.far: a thread about a pixel wide (down the gallery) shows only its near flank: no relief there,
    // and (flat) it takes the light as the cloth it lies on
    float near = smoothstep(${TLK.f(THREAD_LOOK.far[0])}, ${TLK.f(THREAD_LOOK.far[1])}, vWid / max(max(length(dFdx(vW)), length(dFdy(vW))), 1e-7));
    float flatK = (1.0 - near) * ${TLK.f(THREAD_LOOK.flat)};
    n = normalize(mix(n, ncl, flatK));
    ao = mix(ao, 0.85, flatK);`
    : `    float near = 1.0;`
}
    vec3 irr = hallIrrSoft(vW, n, silk ? 0.15 : 0.4);
    // the raking sun (RAKE): where it grazes the cloth, steeper across each thread round the flat-facing value
    float rk = ${RAKE.gain.toFixed(3)} * rakeW(ncl);
    if (rk > 0.0) {
      float wr = silk ? 0.15 : 0.4;
      float fl = max((dot(ncl, uSunDir) + wr) / (1.0 + wr), 0.0);
      float nd = max((dot(n, uSunDir) + wr) / (1.0 + wr), 0.0);
      irr += uSunCol * sunMask(vW) * (max(fl + (nd - fl) * (1.0 + rk), 0.0) - nd);
    }
    col = base * detail * ao * irr;
    if (${TLK.on ? 'true' : 'false'}) {
      // THREAD_LOOK: the lustre along the thread and the proud flank, both from the key
      float kf; float ksoft;
      vec3 K = hallKey(vW, ncl, kf, ksoft);
      ${ROW_RAKE_GLSL('K', 'ncl', 'ksoft')}
      float tl = dot(T, K); float tv = dot(T, V);
      float kk = pow(max(sqrt(max(1.0 - tl * tl, 0.0)) * sqrt(max(1.0 - tv * tv, 0.0)) - tl * tv, 0.0), ${TLK.f(THREAD_LOOK.power)});
      float lus = kk - ${TLK.f(THREAD_LOOK.bias)}; lus = lus < 0.0 ? lus * near : lus;
      col += (base + ${TLK.f(THREAD_LOOK.white)}) * irr * kf * ${TLK.f(THREAD_LOOK.lustre)} * lus * ao;
      float pr = ${TLK.f(THREAD_LOOK.proud)} * kf * (dot(n, K) - dot(ncl, K)) * (ksoft < 0.02 ? 1.0 - rakeW(ncl) : 1.0) * near;
${
  ROW_RAKE.gain !== 1
    ? `      if (abs(ksoft - 0.10) < 0.005) {
        // ROW_RAKE: under the picture lamps the flank lifts and falls more, and each thread's sides sink into the
        // valley beside it, where a thread is wide enough on screen to show them
        float wide = smoothstep(${TLK.f(ROW_RAKE.px[0])}, ${TLK.f(ROW_RAKE.px[1])}, vWid / max(max(length(dFdx(vW)), length(dFdy(vW))), 1e-7));
        pr *= mix(1.0, ${TLK.f(ROW_RAKE.proud)}, wide);
        col *= 1.0 - ${TLK.f(ROW_RAKE.rows)} * wide * (1.0 - uMacro) * smoothstep(0.3, 0.74, abs(cos(vTh)));
      }`
    : ''
}
      col *= clamp(1.0 + pr, 0.45, 1.6);
      col = max(col, 0.0);
    }
    // sheen: fibres catching the light at grazing angles (silk is glossier)
    float rim = pow(max(0.0, 1.0 - abs(dot(n, V))), silk ? 2.0 : 3.0);
    col += base * irr * rim * (silk ? 0.45 : 0.22);
    // MACRO_LOOK.stray: loose fibres lying on the thread catch the light
    col += (base * 0.6 + 0.12) * irr * strayF * ao + (base * 0.7 + 0.05) * irr * max(fibT, 0.0) * 1.1 * ao;
    if (silk) col += hallSpec(vW, n, V, 0.35) * 0.06 * ply;
    // backlit fibres glow (forward scattering), under the window's bars' soft shadows (BACKGLOW)
    float fwd = pow(max(dot(-V, uSunDir), 0.0), 5.0);
    if (fwd > 0.002) col += base * uSunCol * sunMaskSoft(vW) * fwd * ${BACKGLOW.k.toFixed(3)};
  }
  if (uShell > 0.5) {
    // the fuzz halo: loose fibres standing off the thread
    float hair = vnoise(vec3(vU / pitch * 16.0 + vTh * 2.0, vTh * 11.0, vMeta.x * 31.0 + vU * 1500.0));
    float sil = pow(max(0.0, 1.0 - abs(dot(normalize(vN), V))), 2.0);
    if (micro > 0.0) {
      // under the macro lens the halo is single hairs, long and thin, lying a little across the thread
      float hm = vnoise(vec3(vU / pitch * 7.0 + vTh * 10.0, vTh * 26.0 - vU / pitch * 34.0, vMeta.x * 31.0));
      hair = mix(hair, 0.62 + (hm - 0.5) * 1.5, micro);
      sil = mix(sil, sqrt(sil), micro * 0.6);
    }
    float a = smoothstep(0.62, 0.9, hair) * sil * uFuzz * (1.0 - lod) * (gilt ? 0.0 : 1.0) * vE;
    if (a < 0.01) discard;
    gl_FragColor = vec4(wlSafe(col * 1.35), clamp(a * 0.45, 0.0, 1.0));
    return;
  }
  gl_FragColor = vec4(wlSafe(hallFog(col, vW)), 1.0);
}`;

// ---------------------------------------------------------------- DECALS on the linen: shadows, holes, ink
const DECAL_VERT = /* glsl */ `
${CLOTH_GLSL}
${SCHED_GLSL}
${HALL_GLSL}
${RAKE_GLSL}
attribute vec4 iAB; attribute vec4 iDim; attribute vec4 iMeta; attribute float iHide;
uniform vec2 uOrigin; uniform float uRelief; uniform float uBack; uniform float uMacro;
varying vec2 vQ; varying vec4 vAB; varying vec4 vDim; varying vec4 vMeta; varying vec3 vW; varying vec2 vOffS; varying vec2 vOffK;
varying float vFrac; varying float vSoft; varying float vState; varying float vInk; varying float vTrans;
void main(){
  vec4 s = itemSched(iMeta.y);
  float ta = mix(s.x, s.y, iMeta.z);
  float tu = mix(s.w, s.z, iMeta.z);
  float kind = iDim.w;
  vState = uTime >= tu ? 2.0 : 1.0;
  vInk = 1.0;
  if (kind > 0.5 && kind < 1.5) {
    // ink: draws itself (the segment being drawn is clipped to its share), never unpicked
    float step = max(iMeta.w, 1e-4) * (s.y - s.x);
    vInk = clamp((uTime - ta) / max(step, 1e-4), 0.0, 1.0);
    if (uTime < ta) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    vState = 1.0;
  } else if (uTime < ta || coveredNow(iHide)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec2 a = iAB.xy + uOrigin; vec2 b = iAB.zw + uOrigin;
  vec2 d = b - a; float len = max(length(d), 1e-5); vec2 dir = d / len; vec2 sd = vec2(-dir.y, dir.x);
  float side = iDim.z;
  vec2 mid = (a + b) * 0.5;
  vec3 Pm = clothWorld(mid);
  vec3 N = clothNormal(mid) * side;
  vec3 X = clothAxisX(); vec3 Y = clothAxisY();
  float frac; float soft;
  vec3 K = hallKey(Pm, N, frac, soft);
  bool rowKey = abs(soft - 0.10) < 0.005;
  ${ROW_RAKE_GLSL('K', 'N', 'soft')}
  if (${RAKE.shadow ? 'true' : 'false'} && soft < 0.02) {
    // the sun is the key (RAKE): at a graze its shadow takes away the sun the linen gets (Linen wraps it, 0.25)
    vec3 LU = vec3(0.3, 0.55, 0.15);
    float sw = dot(uSunCol, LU) * sunMask(Pm) * max((dot(N, uSunDir) + 0.25) / 1.25, 0.0);
    float tot2 = dot(hallIrrSoft(Pm, N, 0.25), LU);
    frac = mix(frac, max(frac, sw / max(tot2, 1e-5)), rakeW(N));
  }
  float kz = max(dot(K, N), 0.12);
  vOffS = -vec2(dot(K, X), dot(K, Y)) / kz;
  vOffS = clamp(vOffS, vec2(-5.0), vec2(5.0));
  vec3 Ks = normalize(vec3(0.18, 0.55, 1.0));
  vOffK = -vec2(dot(Ks, X), dot(Ks, Y)) / max(dot(Ks, N), 0.3);
  if (soft >= 0.02 && kind < 0.5) {
    // THREAD_LOOK.throw: under the soft window key a stitch's shadow never hides wholly under the stitch
    float hk = iDim.y * uRelief; float l = length(vOffS) * hk; float want = ${TLK.f(THREAD_LOOK.throw)} * iDim.x;
    if (l > 1e-7 && l < want) vOffS *= want / l;
    soft = min(soft, ${TLK.f(THREAD_LOOK.soft)});
  }
  if (rowKey && ${ROW_RAKE.gain !== 1 ? 'true' : 'false'}) soft = max(soft, ${ROW_RAKE.soft.toFixed(3)});
  if (uMacro > 0.0 && kind < 0.5) {
    // MACRO_LOOK: under the macro lens a stitch sinks into a small soft shadow (the room lights the cloth's front)
    float hk = iDim.y * uRelief; float l = length(vOffS) * hk; float want = ${MLK(MACRO_LOOK.throw)} * iDim.x;
    if (l > want) vOffS *= mix(1.0, want / l, uMacro);
    soft = mix(soft, max(soft, ${MLK(MACRO_LOOK.soft)}), uMacro);
  }
  vFrac = frac; vSoft = soft;
  // a back thread shows through the linen as a shadow, as much as the light comes from behind
  vec3 Nf = clothNormal(mid);
  float tr = dot(hallTrans(Pm, Nf), vec3(0.3, 0.55, 0.15)) * uBack;
  float rf = dot(hallIrr(Pm, Nf), vec3(0.3, 0.55, 0.15));
  vTrans = tr / max(tr + rf * 1.6, 1e-4);
  // (an ink segment keeps its opacity in iDim.y: it casts nothing, so its quad only covers the line and its wick)
  float h = (kind > 0.5) ? 0.0 : iDim.y * uRelief;
  float ext = h * max(length(vOffS), length(vOffK)) + h * soft * 2.0 + iDim.x * 0.6 + 0.0006;
  vec2 q = mid + dir * (position.x * (len * 0.5 + ext)) + sd * (position.y * (iDim.x * 0.5 + ext));
  vQ = q; vAB = vec4(a, b); vDim = iDim; vMeta = iMeta;
  float sideOut = kind > 1.5 ? 1.0 : side;
  vec3 W = clothWorld(q) + clothNormal(q) * sideOut * 0.00006;
  vW = W;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}`;
const DECAL_FRAG = /* glsl */ `
uniform vec3 uInkTint; uniform float uRelief; uniform float uInkLod; uniform float uInkOp; uniform float uMacro;
varying vec2 vQ; varying vec4 vAB; varying vec4 vDim; varying vec4 vMeta; varying vec3 vW; varying vec2 vOffS; varying vec2 vOffK;
varying float vFrac; varying float vSoft; varying float vState; varying float vInk; varying float vTrans;
float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float capsule(vec2 p, vec2 a, vec2 b, float r){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0); return length(pa - ba * h) - r; }
void main(){
  vec2 a = vAB.xy; vec2 b = vAB.zw;
  float w = vDim.x; float kind = vDim.w;
  float dark = 0.0;
  if (kind > 0.5 && kind < 1.5) {
    // iron-gall ink, feathered into the weave (it wicks along the threads)
    vec2 bb = a + (b - a) * vInk;
    float wick = (vn2(vQ * vec2(2000.0, 300.0)) - 0.5) * 0.00028 + (vn2(vQ * vec2(300.0, 2000.0)) - 0.5) * 0.00028;
    // the pen's pressure swells and thins the line
    float swell = 0.8 + 0.4 * vn2(vQ * 260.0 + 7.0);
    // one continuous line: a segment covers only its own span (round caps at the path's ends only), so the
    // joints don't darken twice
    vec2 pa = vQ - a; vec2 ba = bb - a;
    float t = dot(pa, ba) / max(dot(ba, ba), 1e-12);
    float caps = vMeta.x;
    float inSpan = (t < 0.0 && mod(caps, 2.0) < 0.5) || (t >= 1.0 && caps < 1.5 && vInk >= 1.0) ? 0.0 : 1.0;
    float dd = length(pa - ba * clamp(t, 0.0, 1.0)) - (w * 0.5 * swell + wick);
    float cov = (1.0 - smoothstep(-0.00012, 0.00018, dd)) * inSpan;
    float wet = 0.85 + 0.15 * vn2(vQ * 800.0);
    vec3 m = mix(vec3(1.0), uInkTint, cov * wet * vDim.y * uInkOp);
    gl_FragColor = vec4((any(isnan(m)) ? vec3(1.0) : clamp(m, 0.0, 1.0)), 1.0);
    return;
  }
  if (kind > 1.5) {
    // a thread on the BACK seen through the linen when the light comes from behind (soft: the cloth scatters it)
    float dt = capsule(vQ, a, b, w * 0.45);
    float cov = 1.0 - smoothstep(-0.0004, 0.0009, dt);
    float mmT = 1.0 - cov * clamp(vTrans, 0.0, 1.0) * 0.9;
    gl_FragColor = vec4(vec3(isnan(mmT) ? 1.0 : clamp(mmT, 0.0, 1.0)), 1.0);
    return;
  }
  float h = vDim.y * uRelief;
  if (vState < 1.5) {
    // the thread's shadow from the key: its body swept along the light (shorter where it dives into its holes)
    float fl = vMeta.w;
    vec2 o = vOffS * h;
    float ka = mod(fl, 2.0) > 0.5 ? 0.35 : 1.0;
    float kb = fl > 1.5 ? 0.35 : 1.0;
    float blur = h * vSoft * 1.5 + 0.00012;
    float ds = min(capsule(vQ, a + o * ka * 0.5, b + o * kb * 0.5, w * 0.42), capsule(vQ, a + o * ka, b + o * kb, w * 0.4));
    ds = min(ds, capsule(vQ, a, b, w * 0.42));
    float sun = 1.0 - smoothstep(-blur, blur, ds);
    // soft occlusion from the sky (contact shadow)
    vec2 mk = (a + b) * 0.5 + vOffK * h * 0.5;
    float dk = min(capsule(vQ, a, mk, w * 0.5), capsule(vQ, mk, b, w * 0.5));
    float ao = 1.0 - smoothstep(-0.0002, 0.0005, dk);
    dark = sun * vFrac * 0.85 + ao * 0.16 * (1.0 - vFrac * 0.6);
    dark *= mix(1.0, ${MLK(MACRO_LOOK.shadow)}, uMacro);
  }
  // the needle holes at both ends (the linen dimples; after unpicking, dark pinholes with the fibres pushed aside)
  float rH = w * (vState > 1.5 ? 0.24 : 0.3);
  float ha = mod(vMeta.w, 2.0) > 0.5 ? length(vQ - a) - rH : 1.0; float hb = vMeta.w > 1.5 ? length(vQ - b) - rH : 1.0;
  float hole = 1.0 - smoothstep(-0.00008, 0.00012, min(ha, hb));
  float ring = (1.0 - smoothstep(0.0, 0.00035, min(ha, hb))) - hole;
  if (vState > 1.5) dark = max(dark, hole * 0.72 - ring * 0.0) ;
  else dark = max(dark, hole * 0.35);
${
  THREAD_LOOK.clear[1] > 0
    ? `  if (vState < 1.5) {
    // THREAD_LOOK.clear: never draw a stitch's shadow over the stitch (the polygon offset's pull against its height)
    vec3 Vd = vW - cameraPosition; float Dd = length(Vd);
    float cosT = max(abs(dot(normalize(cross(dFdx(vW), dFdy(vW))), Vd / Dd)), 0.02);
    float pull = 2.0 * max(abs(dFdx(Dd)), abs(dFdy(Dd)));
    dark *= smoothstep(${TLK.f(THREAD_LOOK.clear[0])}, ${TLK.f(THREAD_LOOK.clear[1])}, max(h, 0.0005) / cosT / max(pull, 1e-7));
  }`
    : ''
}
  float lift = vState > 1.5 ? ring * 0.06 : 0.0;
  float mm = 1.0 - dark + lift;
  gl_FragColor = vec4(vec3(isnan(mm) ? 1.0 : clamp(mm, 0.0, 1.2)), 1.0);
}`;

// ---------------------------------------------------------------- the compiled work
interface ThreadInst {
  a: P2;
  b: P2;
  w: number;
  lift: number;
  side: number;
  col: THREE.Vector3;
  seed: number;
  item: number;
  order: number;
  kind: number;
  /** 1 = dives into the cloth at a, 2 = at b (a long thread is laid in pieces that only dive at its ends) */
  flags: number;
  /** metres along the whole thread where this piece starts (keeps the ply twist continuous) */
  uOff: number;
  /** a later fill that lies over this stitch (its ordered index; −1 none): hidden while that fill is stitched */
  hide: number;
}
interface DecalInst {
  a: P2;
  b: P2;
  w: number;
  h: number;
  side: number;
  kind: number;
  seed: number;
  item: number;
  order: number;
  step: number;
  hide: number;
}
interface ItemRec {
  id: string;
  seq: number;
  n: number;
  t0: number;
  t1: number;
  u0: number;
  u1: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface WorkOpts {
  surface: ClothSurface;
  /** the plan's origin in cloth 2D */
  at?: P2;
  /** build the back of the work too (knots, returns, travelling threads) */
  back?: boolean;
  /** a faint ink line under every stitched path (revealed by unpicking) */
  inkUnder?: boolean | number;
  seed?: number;
  fuzz?: number;
  relief?: number;
  /** true = later fills are laid ON TOP of earlier ones (default: they hide what's under them, as the Bayeux) */
  stack?: boolean;
  /** a multiplier on the designer's ink lines (default 1) */
  ink?: number;
}

const FAR = 1e7;

export class StitchWork {
  readonly group = new THREE.Group();
  readonly threads: THREE.Mesh;
  /** the same threads with a far cheaper tube (a few vertices): far away, a thread is a pixel or two */
  readonly threadsLo: THREE.Mesh;
  /** the detail level now shown: 0 full (fibre fuzz, shadows), 1 no fuzz, 2 the cheap tubes only */
  detail = 0;
  /** the work's extent in world space (for culling and the detail level) */
  readonly sphere = new THREE.Sphere();
  readonly fuzz: THREE.Mesh;
  readonly decals: THREE.Mesh;
  readonly items: ItemRec[] = [];
  private readonly T: ThreadInst[] = [];
  private readonly D: DecalInst[] = [];
  private schedTex: THREE.DataTexture;
  private sched: Float32Array;
  private common!: Record<string, THREE.IUniform>;
  private readonly tMat: THREE.ShaderMaterial;
  private readonly fMat: THREE.ShaderMaterial;
  private readonly dMat: THREE.ShaderMaterial;
  private dirty = true;
  private seed: number;
  private covers: Cover[] = [];
  /** ordered index → the item index its compile started at */
  private firstItem: number[] = [];
  /** the first later fill covering p (its ordered index), or −1 */
  private coverAt(p: P2) {
    for (const c of this.covers) if (inCover(p, c)) return c.j;
    return -1;
  }
  /** extra fibre fade (fast moves, far shots): 1 = the average tone only */
  lod = 0;
  constructor(
    readonly plan: StitchPlan,
    readonly o: WorkOpts,
  ) {
    this.seed = o.seed ?? 1;
    const ordered = plan.items.map((it, i) => ({ it, i, seq: it.seq ?? i })).sort((p, q) => p.seq - q.seq || p.i - q.i);
    // every fill hides what was stitched before it where they overlap (no stacking: nothing is laid under it)
    const fills: (Cover | null)[] = ordered.map(({ it }, j) => (it.kind === 'laid' || it.kind === 'satin') && it.poly.length > 2 ? { j, outer: it.poly, holes: it.holes ?? [], ...bboxOf(it.poly) } : null);
    ordered.forEach(({ it, seq }, i) => {
      this.firstItem[i] = this.items.length;
      const bb = bboxOf(itemPts(it));
      this.covers = [];
      if (o.stack !== true)
        for (let j = i + 1; j < ordered.length; j++) {
          const c = fills[j];
          if (c && c.x0 < bb.x1 && c.x1 > bb.x0 && c.y0 < bb.y1 && c.y1 > bb.y0) this.covers.push(c);
        }
      this.compile(it, seq);
    });
    this.covers = [];
    if (o.back) this.buildBack();
    // the schedule texture: one texel per item (t0, t1, u0, u1)
    const W = Math.min(1024, Math.max(1, this.items.length));
    const H = Math.max(1, Math.ceil(this.items.length / W));
    this.sched = new Float32Array(W * H * 4);
    this.schedTex = new THREE.DataTexture(this.sched, W, H, THREE.RGBAFormat, THREE.FloatType);
    this.schedTex.minFilter = this.schedTex.magFilter = THREE.NearestFilter;
    this.schedTex.needsUpdate = true;
    for (const r of this.items) {
      r.t0 = r.t1 = -FAR;
      r.u0 = r.u1 = FAR;
    }
    const at = new THREE.Vector2(...(o.at ?? [0, 0]));
    const common = {
      ...HALL_U,
      ...o.surface.uniforms,
      uItems: { value: this.schedTex },
      uItemsSize: { value: new THREE.Vector2(W, H) },
      uTime: { value: 0 },
      uPull: { value: STITCH.pull },
      uOrigin: { value: at },
      uRelief: { value: o.relief ?? 1 },
      uLod: { value: 0 },
      uMacro: { value: 0 },
    };
    this.common = common;
    // threads (instanced tubes) and decals (instanced quads on the linen): see upload()
    const tg = threadTemplate();
    const dg = new THREE.InstancedBufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    dg.setIndex([0, 1, 2, 2, 1, 3]);
    const fade = { uFade: { value: 0 }, uFadeCol: { value: alb(WL.samplerFaded) } };
    this.tMat = new THREE.ShaderMaterial({
      uniforms: { ...common, ...fade, uInflate: { value: 0 }, uFuzz: { value: o.fuzz ?? 1 }, uShell: { value: 0 } },
      vertexShader: THREAD_VERT,
      fragmentShader: THREAD_FRAG,
      side: THREE.DoubleSide,
    });
    this.tMat.extensions = { ...(this.tMat.extensions ?? {}), derivatives: true } as never;
    this.threads = new THREE.Mesh(tg, this.tMat);
    this.threadsLo = new THREE.Mesh(threadTemplate(3, 4), this.tMat);
    this.threadsLo.visible = false;
    this.threads.frustumCulled = false;
    this.fMat = new THREE.ShaderMaterial({
      uniforms: { ...common, ...fade, uInflate: { value: 0.35 }, uFuzz: { value: o.fuzz ?? 1 }, uShell: { value: 1 } },
      vertexShader: THREAD_VERT,
      fragmentShader: THREAD_FRAG,
      transparent: true,
      depthWrite: false,
    });
    this.fMat.extensions = { ...(this.fMat.extensions ?? {}), derivatives: true } as never;
    this.fuzz = new THREE.Mesh(tg, this.fMat);
    this.fuzz.frustumCulled = false;
    this.fuzz.renderOrder = 3;
    const ink = alb(WL.ink);
    const lin = alb(WL.linen);
    this.dMat = new THREE.ShaderMaterial({
      uniforms: { ...common, uInkTint: { value: new THREE.Vector3(ink.x / lin.x, ink.y / lin.y, ink.z / lin.z) }, uInkLod: { value: 0 }, uInkOp: { value: o.ink ?? 1 }, uBack: { value: 1 } },
      vertexShader: DECAL_VERT,
      fragmentShader: DECAL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
      blendEquation: THREE.AddEquation,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    this.decals = new THREE.Mesh(dg, this.dMat);
    this.decals.frustumCulled = false;
    this.decals.renderOrder = 1;
    this.group.add(this.decals, this.threads, this.threadsLo, this.fuzz);
    this.upload();
  }

  /** the work's world bounding sphere from its items' cloth bounds (culling; the detail level) */
  private bound() {
    const at = this.o.at ?? [0, 0];
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    for (const r of this.items) {
      if (r.x0 > r.x1) continue;
      x0 = Math.min(x0, r.x0);
      y0 = Math.min(y0, r.y0);
      x1 = Math.max(x1, r.x1);
      y1 = Math.max(y1, r.y1);
    }
    if (x0 > x1) {
      x0 = y0 = 0;
      x1 = y1 = 0.01;
    }
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 2; j++) pts.push(this.o.surface.point(at[0] + x0 + ((x1 - x0) * i) / 4, at[1] + y0 + ((y1 - y0) * j) / 2));
    this.sphere.setFromPoints(pts);
    this.sphere.radius += 0.03;
    for (const m of [this.threads, this.threadsLo, this.fuzz, this.decals]) {
      (m.geometry as THREE.BufferGeometry).boundingSphere = this.sphere.clone();
      m.frustumCulled = true;
    }
  }

  /**
   * Show the detail the camera needs: full (fibre fuzz and stitch shadows) up close, no fuzz from a step back,
   * the cheap tubes alone from across the room. The hall calls it every sub-frame; call it yourself after cin.shot
   * for a work outside a hall.
   */
  setDetail(level: 0 | 1 | 2) {
    this.detail = level;
    this.threads.visible = level < 2;
    this.threadsLo.visible = level === 2;
    this.fuzz.visible = level === 0;
    this.decals.visible = level < 2;
  }
  autoDetail(eye: THREE.Vector3Like, near = 1.2, far = 3.5) {
    const d = Math.max(0, new THREE.Vector3(eye.x, eye.y, eye.z).distanceTo(this.sphere.center) - this.sphere.radius);
    this.setDetail(d < near ? 0 : d < far ? 1 : 2);
  }

  /** (re)build the instance buffers from the compiled threads and decals */
  private upload() {
    const tg = this.threads.geometry as THREE.InstancedBufferGeometry;
    const n = this.T.length;
    const iAB = new Float32Array(n * 4);
    const iDim = new Float32Array(n * 4);
    const iCol = new Float32Array(n * 3);
    const iMeta = new Float32Array(n * 4);
    const iAux = new Float32Array(n);
    const iHide = new Float32Array(n);
    const hideItem = (h: number) => (h >= 0 && this.firstItem[h] !== undefined ? this.firstItem[h] : -1);
    this.T.forEach((s, k) => {
      iHide[k] = hideItem(s.hide);
      iAB.set([s.a[0], s.a[1], s.b[0], s.b[1]], k * 4);
      iDim.set([s.w, s.lift, s.side, s.flags], k * 4);
      iCol.set([s.col.x, s.col.y, s.col.z], k * 3);
      iMeta.set([s.seed, s.item, s.order, s.kind], k * 4);
      iAux[k] = s.uOff;
    });
    tg.setAttribute('iAux', new THREE.InstancedBufferAttribute(iAux, 1));
    tg.setAttribute('iHide', new THREE.InstancedBufferAttribute(iHide, 1));
    tg.setAttribute('iAB', new THREE.InstancedBufferAttribute(iAB, 4));
    tg.setAttribute('iDim', new THREE.InstancedBufferAttribute(iDim, 4));
    tg.setAttribute('iCol', new THREE.InstancedBufferAttribute(iCol, 3));
    tg.setAttribute('iMeta', new THREE.InstancedBufferAttribute(iMeta, 4));
    tg.instanceCount = n;
    // the cheap tubes share every instance attribute
    const lo = this.threadsLo.geometry as THREE.InstancedBufferGeometry;
    for (const name of ['iAux', 'iHide', 'iAB', 'iDim', 'iCol', 'iMeta']) lo.setAttribute(name, tg.getAttribute(name));
    lo.instanceCount = n;
    const dg = this.decals.geometry as THREE.InstancedBufferGeometry;
    const m = this.D.length;
    const dAB = new Float32Array(m * 4);
    const dDim = new Float32Array(m * 4);
    const dMeta = new Float32Array(m * 4);
    const dHide = new Float32Array(m);
    this.D.forEach((s, k) => {
      dHide[k] = hideItem(s.hide);
      dAB.set([s.a[0], s.a[1], s.b[0], s.b[1]], k * 4);
      dDim.set([s.w, s.h, s.side, s.kind], k * 4);
      dMeta.set([s.seed, s.item, s.order, s.step], k * 4);
    });
    dg.setAttribute('iAB', new THREE.InstancedBufferAttribute(dAB, 4));
    dg.setAttribute('iDim', new THREE.InstancedBufferAttribute(dDim, 4));
    dg.setAttribute('iMeta', new THREE.InstancedBufferAttribute(dMeta, 4));
    dg.setAttribute('iHide', new THREE.InstancedBufferAttribute(dHide, 1));
    dg.instanceCount = m;
    this.bound();
  }

  /** 0..1 years of sun: the dyes bleach toward WL.samplerFaded (strong colours most, dark browns least) */
  set fade(k: number) {
    this.tMat.uniforms.uFade.value = k;
    this.fMat.uniforms.uFade.value = k;
  }
  /** 0..1: the work under a macro lens (MACRO_LOOK: fibres, creased plies, small soft stitch shadows); 0 = as ever */
  set macro(k: number) {
    const m = MACRO_ON ? k : 0;
    this.common.uMacro.value = m;
    this.fMat.uniforms.uInflate.value = 0.35 + MACRO_LOOK.halo * m;
  }
  /** how strongly the back's threads show through the linen when the light comes from behind (1 = physical) */
  set backlit(k: number) {
    this.dMat.uniforms.uBack.value = k;
  }
  /** the designer's ink: a multiplier on every ink line's strength (notes a touch fainter than the drawing) */
  set inkOpacity(k: number) {
    this.dMat.uniforms.uInkOp.value = k;
  }

  // ------------------------------------------------ compile a plan item into instances
  private newItem(it: Stitch, seq: number, suffix = ''): number {
    const id = (it.id ?? `item${this.items.length}`) + suffix;
    this.items.push({ id, seq, n: 0, t0: -FAR, t1: -FAR, u0: FAR, u1: FAR, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    return this.items.length - 1;
  }
  private thread(item: number, a: P2, b: P2, w: number, lift: number, col: THREE.Vector3, kind: number, opts: { side?: number; shadow?: boolean; through?: boolean; dive?: number; uOff?: number; hide?: number } = {}) {
    const hide = opts.hide ?? -1;
    const r = this.items[item];
    const seed = hash1(this.T.length * 0.618 + this.seed * 13.1);
    // a long thread is laid in short straight pieces so it follows the cloth's sag and folds (a chord
    // metres long would pass under the linen); only its two ends dive into the cloth
    const L = len2(sub(b, a));
    const nPiece = Math.max(1, Math.ceil(L / STITCH.piece));
    for (let k = 0; k < nPiece; k++) {
      const f0 = k / nPiece;
      const f1 = (k + 1) / nPiece;
      const pa: P2 = [a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0];
      const pb: P2 = [a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1];
      // dive = which ends of the WHOLE thread go into the cloth (1 = a, 2 = b; default both)
      const dive = opts.dive ?? 3;
      const flags = (k === 0 && dive & 1 ? 1 : 0) + (k === nPiece - 1 && dive & 2 ? 2 : 0);
      const t: ThreadInst = { a: pa, b: pb, w, lift, side: opts.side ?? 1, col, seed, item, order: r.n, kind, flags, uOff: (opts.uOff ?? 0) + L * f0, hide };
      this.T.push(t);
      if (opts.shadow !== false) this.D.push({ a: pa, b: pb, w, h: lift + w * (kind === KIND.gilt ? 0.9 : 0.62), side: t.side, kind: 0, seed, item, order: r.n, step: flags, hide });
      if (opts.through) this.D.push({ a: pa, b: pb, w, h: 0, side: -1, kind: 2, seed, item, order: r.n, step: flags, hide: -1 });
    }
    r.n++;
    r.x0 = Math.min(r.x0, a[0], b[0]);
    r.y0 = Math.min(r.y0, a[1], b[1]);
    r.x1 = Math.max(r.x1, a[0], b[0]);
    r.y1 = Math.max(r.y1, a[1], b[1]);
  }
  private inkSeg(item: number, a: P2, b: P2, w: number, opacity: number, caps = 3) {
    const r = this.items[item];
    this.D.push({ a, b, w, h: opacity, side: 1, kind: 1, seed: caps, item, order: r.n, step: 0, hide: -1 });
    r.n++;
    r.x0 = Math.min(r.x0, a[0], b[0]);
    r.y0 = Math.min(r.y0, a[1], b[1]);
    r.x1 = Math.max(r.x1, a[0], b[0]);
    r.y1 = Math.max(r.y1, a[1], b[1]);
  }
  /** normalise orders to 0..1 within each item (call after an item is complete) */
  private seal(item: number, fromT: number, fromD: number) {
    const r = this.items[item];
    const n = Math.max(1, r.n);
    for (let k = fromT; k < this.T.length; k++) if (this.T[k].item === item) this.T[k].order /= n;
    for (let k = fromD; k < this.D.length; k++)
      if (this.D[k].item === item) {
        this.D[k].order /= n;
        if (this.D[k].kind === 1) this.D[k].step = 1 / n;
      }
  }

  private compile(it: Stitch, seq: number) {
    if (it.kind === 'text') {
      const L = layoutText(it.text, it.box, { style: it.style, align: it.align, valign: it.valign, maxCap: it.maxCap, minCap: it.minCap, id: it.id ?? 'stitch/text', width: it.width, dots: it.dots });
      L.items.forEach((sub, k) => this.compile({ ...sub, color: it.color, id: `${it.id ?? 'text'}.${k}`, ...(it.raise ? { raise: it.raise } : {}) } as Stitch, seq + k * 1e-4));
      return;
    }
    const fromT = this.T.length;
    const fromD = this.D.length;
    const item = this.newItem(it, seq);
    const col = alb(it.color);
    const inkUnder = this.o.inkUnder === true ? 0.35 : typeof this.o.inkUnder === 'number' ? this.o.inkUnder : 0;
    switch (it.kind) {
      case 'stem':
      case 'split':
      case 'running': {
        const w = it.width ?? STITCH.wool;
        const L = it.kind === 'split' ? w * 1.4 : it.kind === 'running' ? w * 2.2 : Math.max(STITCH.stemLen * (w / STITCH.wool), w * 1.6);
        const step = it.kind === 'stem' ? L * STITCH.stemStep : it.kind === 'split' ? L * 0.72 : L * 1.7;
        const r = resample(it.path, Math.min(step * 0.5, 0.002), it.closed);
        if (r.total < 1e-5) break;
        const n = Math.max(1, Math.round((r.total - (it.kind === 'running' ? 0 : L)) / step));
        const ds = it.kind === 'running' ? r.total / Math.max(1, n) : (r.total - Math.min(L, r.total)) / Math.max(1, n);
        const rows = (it as { rows?: number }).rows ?? 1;
        for (let row = 0; row < rows; row++) {
          // a second row of stem stitch beside the first (bold lettering), offset across the line
          const ro = rows > 1 ? (row - (rows - 1) / 2) * w * 0.9 : 0;
          for (let k = 0; k <= n; k++) {
            // the hand: each stitch a little longer or shorter, a little off the line, the wool a little fuller
            const hj = (q: number) => hash1(this.seed * 7.1 + this.T.length * 0.37 + k * 13.7 + row * 5.3 + q) - 0.5;
            const s0 = Math.max(0, k * ds + hj(1) * ds * 0.18);
            const s1 = Math.min(r.total, s0 + (it.kind === 'running' ? ds * 0.6 : L * (1 + hj(2) * 0.18)));
            if (s1 - s0 < w * 0.6) continue;
            const A = along(r, s0);
            const B = along(r, s1);
            // stem stitch slants: each stitch starts a little to one side and ends a little to the other
            const sl = it.kind === 'stem' ? w * 0.32 : 0;
            const nA: P2 = [-A.d[1], A.d[0]];
            const nB: P2 = [-B.d[1], B.d[0]];
            const wob = hj(3) * w * 0.16;
            const a: P2 = [A.p[0] + nA[0] * (ro - sl + wob), A.p[1] + nA[1] * (ro - sl + wob)];
            const b: P2 = [B.p[0] + nB[0] * (ro + sl + wob), B.p[1] + nB[1] * (ro + sl + wob)];
            const lift = (it.kind === 'stem' ? (k % 2) * w * 0.12 : 0) + (it.raise ?? 0);
            const hide = this.covers.length ? this.coverAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) : -1;
            this.thread(item, a, b, w * (1 + hj(4) * 0.14), lift, col, KIND.wool, { hide });
          }
        }
        if (inkUnder) this.inkPath(item, it.path, STITCH.ink, inkUnder, it.closed);
        break;
      }
      case 'gilt': {
        // `width` is the whole stroke: one couched pair is 2 × STITCH.gilt wide; a bolder stroke is laid as
        // several pairs side by side (or nué), all tacked down together
        const total = Math.max(it.width ?? STITCH.gilt * 2, STITCH.gilt * 2);
        const w = Math.min(total / 2, STITCH.gilt * 1.25);
        const rows = Math.max(2, Math.round(total / (w * 1.04)));
        const r = resample(it.path, 0.004, it.closed);
        if (r.total < 1e-5) break;
        const n = Math.max(1, Math.round(r.total / 0.0055));
        const silk = alb('#C9A23A');
        for (let row = 0; row < rows; row++) {
          const o = (row - (rows - 1) / 2) * w * 1.04;
          for (let k = 0; k < n; k++) {
            const A = along(r, (k / n) * r.total);
            const B = along(r, ((k + 1) / n) * r.total);
            const nA: P2 = [-A.d[1], A.d[0]];
            const nB: P2 = [-B.d[1], B.d[0]];
            const hide = this.covers.length ? this.coverAt(A.p) : -1;
            this.thread(item, [A.p[0] + nA[0] * o, A.p[1] + nA[1] * o], [B.p[0] + nB[0] * o, B.p[1] + nB[1] * o], w, 0, metalAlb(it.color), KIND.gilt, { hide });
          }
        }
        const nt = Math.max(1, Math.round(r.total / STITCH.giltTack));
        const hw = (rows * w * 1.04) / 2 + w * 0.35;
        for (let k = 0; k <= nt; k++) {
          const A = along(r, ((k + (rows > 2 ? 0.5 * (k % 2) : 0)) / nt) * r.total);
          const nA: P2 = [-A.d[1], A.d[0]];
          if (rows > 2) {
            // a wide stroke: the silk tacks brick across it in pairs of rows
            for (let row = 0; row + 1 < rows; row += 2) {
              const o0 = (row - (rows - 1) / 2) * w * 1.04 - w * 0.5;
              const o1 = o0 + w * 2.08 + w * 0.1;
              this.thread(item, [A.p[0] + nA[0] * o0, A.p[1] + nA[1] * o0], [A.p[0] + nA[0] * o1, A.p[1] + nA[1] * o1], w * 0.38, w * 0.62, silk, KIND.silk, { shadow: false });
            }
          } else this.thread(item, [A.p[0] - nA[0] * hw, A.p[1] - nA[1] * hw], [A.p[0] + nA[0] * hw, A.p[1] + nA[1] * hw], w * 0.38, w * 0.62, silk, KIND.silk, { shadow: false });
        }
        if (inkUnder) this.inkPath(item, it.path, STITCH.ink, inkUnder, it.closed);
        break;
      }
      case 'laid':
      case 'satin': {
        const w = it.width ?? STITCH.wool;
        const ang = it.angle ?? 0.35;
        const c = Math.cos(-ang);
        const s = Math.sin(-ang);
        const polys = [it.poly, ...(it.holes ?? [])].map((p) => p.map((q) => rot(q, c, s)));
        const ys = polys.flat().map((p) => p[1]);
        const xs = polys.flat().map((p) => p[0]);
        const y0 = Math.min(...ys);
        const y1 = Math.max(...ys);
        const x0 = Math.min(...xs);
        const x1 = Math.max(...xs);
        const back = (p: P2): P2 => rot(p, Math.cos(ang), Math.sin(ang));
        const metal = it.kind === 'laid' && it.metal;
        // later fills over this one, in the same rotated frame
        const cutPolys = this.covers.map((cv) => [cv.outer, ...cv.holes].map((p) => p.map((q) => rot(q, c, s))));
        const cutsAt = (y: number) => {
          const iv: [number, number, number][] = [];
          cutPolys.forEach((cp, ci) => {
            const X = scan(cp, y);
            for (let k = 0; k + 1 < X.length; k += 2) iv.push([X[k] - w * 0.2, X[k + 1] + w * 0.2, this.covers[ci].j]);
          });
          return iv;
        };
        const gap = w * (it.kind === 'satin' ? 0.8 : STITCH.laidGap) * (metal ? 1.05 : 1);
        const tw = metal ? STITCH.gilt * 1.6 : w;
        // the laid threads, side by side across the shape
        for (let y = y0 + gap * 0.5; y < y1; y += gap) {
          const segs = fillSpans(polys, y, w * 0.15);
          const pieces: [number, number, number][] = cutPolys.length ? splitIv(segs, cutsAt(y)) : segs.map(([a2, b2]) => [a2, b2, -1]);
          for (let pi = 0; pi < pieces.length; pi++) {
            const [xa, xb, hide] = pieces[pi];
            // a laid thread crossing under a later fill is one thread: it only dives at the shape's own edges
            const prev = pieces[pi - 1];
            const next = pieces[pi + 1];
            if (xb - xa < w * LAID_MEND.min) {
              // too short to stitch on its own; LAID_MEND: kept where it continues a neighbouring piece
              const joins = (prev && Math.abs(prev[1] - xa) < 1e-9) || (next && Math.abs(next[0] - xb) < 1e-9);
              if (!LAID_MEND_ON || !joins || xb - xa < w * 0.02) continue;
            }
            const dive = (prev && Math.abs(prev[1] - xa) < 1e-9 ? 0 : 1) + (next && Math.abs(next[0] - xb) < 1e-9 ? 0 : 2);
            this.thread(item, back([xa, y]), back([xb, y]), tw, it.kind === 'satin' ? w * 0.18 : 0, metal ? metalAlb(it.color) : col, metal ? KIND.gilt : it.kind === 'satin' ? KIND.wool : KIND.laid, { hide, dive });
          }
        }
        if (it.kind === 'laid' && it.couched !== false) {
          // couching threads across them, each tacked down by tiny stitches
          const cc = alb(it.couch ?? it.color);
          const sp = it.spacing ?? STITCH.couch;
          const lw = w * 0.8;
          const liftC = w * 0.42;
          const off = hash1(this.items.length * 3.7 + this.seed) * sp;
          for (let x = x0 + off; x < x1; x += sp) {
            // a vertical scan in the rotated frame: swap axes
            const rotPolys = polys.map((p) => p.map((q) => [q[1], q[0]] as P2));
            const vbase = fillSpans(rotPolys, x, w * 0.4);
            const vcuts: [number, number, number][] = [];
            cutPolys.forEach((cp, ci) => {
              const Z = scan(cp.map((p) => p.map((q) => [q[1], q[0]] as P2)), x);
              for (let k = 0; k + 1 < Z.length; k += 2) vcuts.push([Z[k] - w * 0.3, Z[k + 1] + w * 0.3, this.covers[ci].j]);
            });
            const vsegs: [number, number, number][] = vcuts.length ? splitIv(vbase, vcuts) : vbase.map(([a2, b2]) => [a2, b2, -1]);
            for (let k = 0; k < vsegs.length; k++) {
              const [ya, yb, hide] = vsegs[k];
              if (yb - ya < w) continue;
              this.thread(item, back([x, ya]), back([x, yb]), lw, liftC, metal ? alb('#C9A23A') : cc, metal ? KIND.silk : KIND.wool, { hide });
              const nt = Math.max(1, Math.round((yb - ya) / STITCH.tack));
              for (let j = 0; j <= nt; j++) {
                const yy = ya + ((yb - ya) * (j + 0.5 * (k % 2))) / (nt + 0.5);
                if (yy > yb) continue;
                this.thread(item, back([x - lw * 0.62, yy]), back([x + lw * 0.62, yy]), lw * 0.42, liftC + lw * 0.42, metal ? alb('#C9A23A') : cc, metal ? KIND.silk : KIND.wool, { shadow: false, hide });
              }
            }
          }
        }
        if (inkUnder) this.inkPath(item, it.poly, STITCH.ink, inkUnder, true);
        break;
      }
      case 'knot': {
        const sz = it.size ?? STITCH.wool * 1.5;
        for (const p of it.at) {
          const hide = this.covers.length ? this.coverAt(p) : -1;
          // a French knot: the thread wrapped round the needle and sunk: three short loops in a rosette
          const r0 = hash1(p[0] * 913 + p[1] * 71) * Math.PI;
          for (let k = 0; k < 3; k++) {
            const a = r0 + (k * Math.PI) / 3;
            const dx = Math.cos(a) * sz * 0.5;
            const dy = Math.sin(a) * sz * 0.5;
            this.thread(item, [p[0] - dx, p[1] - dy], [p[0] + dx, p[1] + dy], sz * 0.62, sz * (0.16 + 0.1 * k), col, KIND.wool, { shadow: k === 2, hide });
          }
        }
        break;
      }
      case 'cross': {
        const cs = it.cell ?? STITCH.cell;
        const w = cs * 0.36;
        for (const p of it.cells) {
          const hide = this.covers.length ? this.coverAt(p) : -1;
          const h = cs * 0.42;
          this.thread(item, [p[0] - h, p[1] - h], [p[0] + h, p[1] + h], w, 0, col, KIND.wool, { shadow: false, hide });
          this.thread(item, [p[0] - h, p[1] + h], [p[0] + h, p[1] - h], w, w * 0.32, col, KIND.wool, { hide });
        }
        break;
      }
      case 'ink': {
        this.inkPath(item, it.path, it.width ?? STITCH.ink, it.opacity ?? 0.9, false);
        break;
      }
    }
    this.seal(item, fromT, fromD);
  }
  private inkPath(item: number, path: P2[], w: number, opacity: number, closed?: boolean) {
    const r = resample(path, 0.003, closed);
    const n = r.pts.length - 1;
    for (let k = 0; k < n; k++) {
      if (len2(sub(r.pts[k + 1], r.pts[k])) < 1e-6) continue;
      this.inkSeg(item, r.pts[k], r.pts[k + 1], w, opacity, (k === 0 && !closed ? 1 : 0) + (k === n - 1 && !closed ? 2 : 0));
    }
  }
  /** the back of the work: short returns behind stem stitch, knots at each item's start and end, travelling threads */
  private buildBack() {
    const n0 = this.T.length;
    const byItem = new Map<number, ThreadInst[]>();
    for (let k = 0; k < n0; k++) {
      const t = this.T[k];
      if (t.side < 0) continue;
      // couched gold (and its silk tacks) has no back: its ends are plunged and tied off, never carried
      if (t.kind === KIND.gilt || t.kind === KIND.silk) continue;
      let l = byItem.get(t.item);
      if (!l) byItem.set(t.item, (l = []));
      l.push(t);
    }
    let prevEnd: { p: P2; col: THREE.Vector3; item: number } | null = null;
    for (const [item, list] of byItem) {
      const r = this.items[item];
      const nBefore = r.n;
      list.sort((p, q) => p.order - q.order);
      const col = list[0].col;
      const w = list[0].w * 0.9;
      // knots where the thread starts and ends
      const s = list[0].a;
      const e = list[list.length - 1].b;
      for (const p of [s, e]) this.thread(item, [p[0] - w * 0.6, p[1]], [p[0] + w * 0.6, p[1] + w * 0.2], w * 1.3, w * 0.4, col, KIND.wool, { side: -1, shadow: false, through: true });
      // returns: behind each stitch, the thread runs from its end hole to the next stitch's start hole
      for (let k = 0; k + 1 < list.length; k++) {
        const a = list[k].b;
        const b = list[k + 1].a;
        if (len2(sub(b, a)) < w * 0.3 || len2(sub(b, a)) > 0.02) continue;
        this.thread(item, a, b, w, 0, col, KIND.wool, { side: -1, shadow: false, through: true });
      }
      // travelling: from the last item's end to this one's start, when the same wool carries on
      if (prevEnd && prevEnd.col === col && len2(sub(s, prevEnd.p)) < 0.15) this.thread(item, prevEnd.p, s, w, 0, col, KIND.wool, { side: -1, shadow: false, through: true });
      prevEnd = { p: e, col, item };
      // re-normalise the orders of the back threads into the item's span
      for (let k = n0; k < this.T.length; k++) if (this.T[k].item === item && this.T[k].side < 0) this.T[k].order = Math.min(1, (this.T[k].order - nBefore) / Math.max(1, this.T.length - n0) + 0.999);
    }
  }

  /**
   * An extra thread on the BACK only (C's "one thread": a travelling thread from house to house). It shows on the
   * back, and through the linen as a soft shadow when the light comes from behind. Schedule it by its id like
   * any item (default: always there).
   */
  backThread(path: P2[], o: { color: string; width?: number; id?: string; seq?: number }) {
    if (path.length < 2) return -1;
    const fromT = this.T.length;
    const fromD = this.D.length;
    const item = this.newItem({ kind: 'stem', path, color: o.color, id: o.id ?? `back${this.items.length}` } as Stitch, o.seq ?? 1e6);
    const col = alb(o.color);
    const w = o.width ?? STITCH.wool * 0.9;
    // one continuous thread along the back: it only goes through the cloth at its two ends
    const r = resample(path, 0.01);
    const last = r.pts.length - 2;
    for (let k = 0; k <= last; k++)
      this.thread(item, r.pts[k], r.pts[k + 1], w, 0, col, KIND.wool, { side: -1, shadow: false, through: true, dive: (k === 0 ? 1 : 0) + (k === last ? 2 : 0), uOff: r.s[k] });
    this.seal(item, fromT, fromD);
    this.ensureSched();
    this.upload();
    this.dirty = true;
    return item;
  }
  /** grow the schedule texture when items were added after construction */
  private ensureSched() {
    const size = this.common.uItemsSize.value as THREE.Vector2;
    if (this.items.length <= size.x * size.y) return;
    const W = Math.min(1024, Math.max(1, this.items.length));
    const H = Math.max(1, Math.ceil(this.items.length / W));
    this.sched = new Float32Array(W * H * 4);
    this.schedTex.dispose();
    this.schedTex = new THREE.DataTexture(this.sched, W, H, THREE.RGBAFormat, THREE.FloatType);
    this.schedTex.minFilter = this.schedTex.magFilter = THREE.NearestFilter;
    this.schedTex.needsUpdate = true;
    this.common.uItems.value = this.schedTex;
    size.set(W, H);
  }

  // ------------------------------------------------ schedule
  private match(prefix: string) {
    const out: number[] = [];
    this.items.forEach((r, i) => {
      if (prefix === '' || prefix === '*' || r.id === prefix || r.id.startsWith(prefix + '.') || r.id.startsWith(prefix)) out.push(i);
    });
    return out.sort((a, b) => this.items[a].seq - this.items[b].seq || a - b);
  }
  /** item indices matching a prefix, in stitching order */
  itemsOf(prefix: string) {
    return this.match(prefix);
  }
  schedule(prefix: string, t0: number, t1: number) {
    const idx = this.match(prefix);
    const tot = idx.reduce((s, i) => s + Math.max(1, this.items[i].n), 0) || 1;
    let c = 0;
    for (const i of idx) {
      const r = this.items[i];
      r.t0 = t0 + ((t1 - t0) * c) / tot;
      c += Math.max(1, r.n);
      r.t1 = t0 + ((t1 - t0) * c) / tot;
    }
    this.dirty = true;
  }
  scheduleTimes(prefix: string, starts: number[], dur: number) {
    const idx = this.match(prefix);
    idx.forEach((i, k) => {
      const r = this.items[i];
      const t = starts[Math.min(k, starts.length - 1)] ?? -FAR;
      r.t0 = t;
      r.t1 = t + dur;
    });
    this.dirty = true;
  }
  unpick(prefix: string, u0: number, u1: number) {
    this.unpickIdx(this.match(prefix).reverse(), u0, u1);
  }
  /** `unpick` over exactly these items (ids; any order: they come out in reverse stitching order) */
  unpickIds(ids: string[], u0: number, u1: number) {
    const want = new Set(ids);
    this.unpickIdx(this.match('').filter((i) => want.has(this.items[i].id)).reverse(), u0, u1);
  }
  private unpickIdx(idx: number[], u0: number, u1: number) {
    const tot = idx.reduce((s, i) => s + Math.max(1, this.items[i].n), 0) || 1;
    let c = 0;
    for (const i of idx) {
      const r = this.items[i];
      // within an item the shader draws the last stitch out first (u1 → u0 reversed by order)
      r.u1 = u0 + ((u1 - u0) * c) / tot;
      c += Math.max(1, r.n);
      r.u0 = u0 + ((u1 - u0) * c) / tot;
      // the shader maps order 0 → u0 … order 1 → u1 reversed: tu = mix(u1, u0, order)
      const a = r.u0;
      r.u0 = r.u1;
      r.u1 = a;
    }
    this.dirty = true;
  }
  /** the strokes under a prefix (a text item's letters' strokes are `<id>.<k>`): their ids, stitch counts and bounds
   *  (work coords, as `bounds`), in stitching order */
  strokes(prefix: string) {
    const at = this.o.at ?? [0, 0];
    return this.match(prefix).map((i) => {
      const r = this.items[i];
      return { id: r.id, n: Math.max(1, r.n), x0: r.x0 + at[0], y0: r.y0 + at[1], x1: r.x1 + at[0], y1: r.y1 + at[1] };
    });
  }
  /** `unpick` one item by its exact id (a prefix match would take `<id>0`… too) */
  unpickItem(id: string, u0: number, u1: number) {
    const r = this.items.find((q) => q.id === id);
    if (!r) return;
    // as unpick leaves an item: u0 its window's start, u1 its end (the shader draws its last stitch out first)
    r.u0 = u0;
    r.u1 = u1;
    this.dirty = true;
  }
  /** how long each stitch takes to be drawn out when unpicked (s; STITCH.pull): longer, it rises in a loop first */
  set pull(s: number) {
    this.common.uPull.value = s;
  }
  hide(prefix: string) {
    for (const i of this.match(prefix)) {
      this.items[i].t0 = this.items[i].t1 = FAR;
    }
    this.dirty = true;
  }
  show(prefix: string) {
    for (const i of this.match(prefix)) {
      const r = this.items[i];
      r.t0 = r.t1 = -FAR;
      r.u0 = r.u1 = FAR;
    }
    this.dirty = true;
  }
  /** the bounding box (cloth 2D, plan coords + at) of the matching items */
  bounds(prefix: string) {
    const at = this.o.at ?? [0, 0];
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    for (const i of this.match(prefix)) {
      const r = this.items[i];
      x0 = Math.min(x0, r.x0);
      y0 = Math.min(y0, r.y0);
      x1 = Math.max(x1, r.x1);
      y1 = Math.max(y1, r.y1);
    }
    return { x0: x0 + at[0], y0: y0 + at[1], x1: x1 + at[0], y1: y1 + at[1] };
  }
  /** the working edge at time t: where the last stitch of the matching items went in */
  edge(prefix: string, t: number) {
    const at = this.o.at ?? [0, 0];
    const idx = new Set(this.match(prefix));
    let best: ThreadInst | null = null;
    let bestT = -Infinity;
    let active = false;
    for (const s of this.T) {
      if (!idx.has(s.item) || s.side < 0) continue;
      const r = this.items[s.item];
      const ta = r.t0 + (r.t1 - r.t0) * s.order;
      if (ta <= t && ta >= bestT) {
        bestT = ta;
        best = s;
        active = t <= r.t1 + 0.05;
      }
    }
    if (!best) return { active: false, p: [0, 0] as P2, dir: [1, 0] as P2, world: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1) };
    const p: P2 = [best.b[0] + at[0], best.b[1] + at[1]];
    const d = sub(best.b, best.a);
    const L = len2(d) || 1;
    return { active, p, dir: [d[0] / L, d[1] / L] as P2, world: this.o.surface.point(p[0], p[1]), normal: this.o.surface.normal(p[0], p[1]) };
  }
  /** pose for time t (sub.frameT for stepped time-lapse); call every sub-frame */
  update(t: number) {
    if (this.dirty) {
      this.items.forEach((r, i) => this.sched.set([r.t0, r.t1, r.u0, r.u1], i * 4));
      this.schedTex.needsUpdate = true;
      this.dirty = false;
    }
    for (const m of [this.tMat, this.fMat, this.dMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uLod.value = this.lod;
    }
  }
  /** the number of thread instances (for budgets) */
  get count() {
    return this.T.length;
  }
}

// ---------------------------------------------------------------- LETTERING (Roman capitals)
/** width factors that turn the single-stroke font's even letters into Roman proportions */
const ROMAN_W: Record<string, number> = { O: 1.28, C: 1.18, D: 1.18, G: 1.22, Q: 1.28, M: 1.32, W: 1.38, A: 1.12, N: 1.08, H: 1.04, V: 1.08, X: 1.04, Y: 1.04, K: 1.0, U: 1.04, T: 1.0, R: 0.96, B: 0.9, P: 0.9, E: 0.78, F: 0.76, L: 0.76, S: 0.84, I: 0.62, J: 0.7 };
const PUNCT_W: Record<string, number> = { '.': 0.35, ',': 0.35, ':': 0.35, "'": 0.3, '’': 0.3, '-': 0.7, '!': 0.35, '?': 0.9 };
function glyphW(ch: string) {
  return ROMAN_W[ch] ?? PUNCT_W[ch] ?? 1;
}
const GAP = 1.5; // between letters (font units; cap = 6)
/** stitched captions carry small serifs across their stems' feet and heads (Roman capitals) */
const ROMAN_SERIFS = true;
const SPACE = 2.6;
function chaikin(p: [number, number][], n = 2): [number, number][] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: [number, number][] = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[i + 1];
      r.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}
function wordWidth(w: string) {
  let x = 0;
  for (const ch of w) x += 4 * glyphW(ch) + GAP;
  return Math.max(0, x - GAP);
}

export interface TextOpts {
  style: 'stem' | 'gilt' | 'cross' | 'ink';
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  maxCap?: number;
  minCap?: number;
  id?: string;
  width?: number;
  dots?: boolean;
  /** line height (× cap) */
  lead?: number;
}
export interface TextLayout {
  items: Stitch[];
  cap: number;
  lines: { text: string; x: number; y: number; w: number }[];
  overflow: boolean;
}

function reportOverflow(id: string, text: string, need: string) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __fitOverflows?: { id: string; text: string; need: string }[] };
  const list = (w.__fitOverflows ??= []);
  if (list.some((x) => x.id === id && x.text === text)) return;
  list.push({ id, text, need });
  console.warn(`[fit] OVERFLOW ${id}: "${text}" needs ${need}`);
}

/**
 * Lay `text` out in Roman capitals inside `box` (cloth metres): the largest cap height (≤ maxCap, ≥ minCap) at
 * which the words wrap into the box; words are parted by a stitched dot (Bayeux captions), '·' is a stronger stop.
 * Returns plan items (without colour) ready for a StitchWork; overflow is reported to qa-fit.
 */
export function layoutText(text: string, box: { x: number; y: number; w: number; h: number }, o: TextOpts): TextLayout {
  const words = text
    .toUpperCase()
    .replace(/’/g, "'")
    .split(/\s+/)
    .filter(Boolean);
  const lead = o.lead ?? 1.5;
  const dots = o.dots ?? (o.style === 'stem' || o.style === 'gilt');
  const sp = dots ? SPACE * 1.25 : SPACE;
  const maxCap = Math.min(o.maxCap ?? box.h, box.h);
  const minCap = o.minCap ?? Math.min(maxCap, 0.006);
  const wrapAt = (cap: number) => {
    const k = cap / 6;
    const lines: string[][] = [];
    let cur: string[] = [];
    let cw = 0;
    for (const w of words) {
      const ww = wordWidth(w) * k;
      const add = cur.length ? sp * k + ww : ww;
      if (cur.length && cw + add > box.w) {
        lines.push(cur);
        cur = [w];
        cw = ww;
      } else {
        cur.push(w);
        cw += add;
      }
    }
    if (cur.length) lines.push(cur);
    const widest = Math.max(...lines.map((l) => (wordWidth(l.join('')) + sp * (l.length - 1)) * k), 0);
    const h = cap + (lines.length - 1) * cap * lead;
    return { lines, ok: widest <= box.w + 1e-6 && h <= box.h + 1e-6, h };
  };
  let cap = maxCap;
  let best = wrapAt(cap);
  while (!best.ok && cap > minCap) {
    cap = Math.max(minCap, cap * 0.96);
    best = wrapAt(cap);
  }
  const overflow = !best.ok;
  if (overflow) reportOverflow(o.id ?? 'stitch/text', text, `${best.lines.length} line(s) at cap ${(cap * 1000).toFixed(1)} mm in ${(box.w * 100).toFixed(1)} × ${(box.h * 100).toFixed(1)} cm`);
  const k = cap / 6;
  const items: Stitch[] = [];
  const out: TextLayout['lines'] = [];
  const blockH = best.h;
  const top = o.valign === 'bottom' ? box.y + blockH : o.valign === 'top' ? box.y + box.h : box.y + box.h / 2 + blockH / 2;
  const w = o.width ?? Math.min(0.0029, Math.max(0.0012, cap * 0.082));
  // captions are worked in two rows of stem stitch, as the Bayeux's letters are (a bolder, rope-like line that holds
  // its own in the lamplight; sweep 8: from 16 mm capitals, they were a thin single line up to 24 mm)
  const rows = o.style === 'stem' && cap >= 0.016 ? 2 : 1;
  const strokesOf = (ch: string, x: number, y: number, li: number, ci: number) => {
    const g = STROKE_FONT[ch === '’' ? "'" : ch];
    if (!g) return [] as P2[][];
    const wf = glyphW(ch);
    // a hand's irregularity: each letter a touch rotated, scaled and off the baseline
    const seed = li * 31.7 + ci * 7.3 + text.length;
    const r = (hash1(seed) - 0.5) * 0.05;
    const sc = 1 + (hash1(seed + 1) - 0.5) * 0.05;
    const dy = (hash1(seed + 2) - 0.5) * 0.05 * cap;
    const cr = Math.cos(r);
    const sr = Math.sin(r);
    // Roman capitals: round letters rounder, and a small serif across the foot or head of every upright stem
    const round = 'OCGQDSU'.includes(ch) ? 3 : 2;
    const strokes: [number, number][][] = g.map((st) => chaikin(st.map(([px, py]) => [px, py] as [number, number]), round));
    if (ROMAN_SERIFS && /[A-Z]/.test(ch) && !'OCGQSJ'.includes(ch)) {
      for (const st of g) {
        for (const end of [0, st.length - 1]) {
          const p = st[end];
          const q = st[end === 0 ? 1 : st.length - 2];
          if (!q) continue;
          const dx = Math.abs(p[0] - q[0]);
          const dyv = Math.abs(p[1] - q[1]);
          // an upright (or near-upright) stem ending on the baseline or the cap line
          if ((p[1] <= 0.05 || p[1] >= 5.95) && dyv > dx * 1.6) {
            const half = 0.62;
            strokes.push([[p[0] - half, p[1]], [p[0] + half, p[1]]]);
          }
        }
      }
    }
    return strokes.map((st) =>
      st.map(([px, py]) => {
        const lx = (px * wf - 2 * wf) * k * sc;
        const ly = (py - 3) * k * sc;
        return [x + 2 * wf * k + lx * cr - ly * sr, y + 3 * k + dy + lx * sr + ly * cr] as P2;
      }),
    );
  };
  best.lines.forEach((ln, li) => {
    const lw = (wordWidth(ln.join('')) + sp * (ln.length - 1)) * k;
    const x0 = o.align === 'left' ? box.x : o.align === 'right' ? box.x + box.w - lw : box.x + (box.w - lw) / 2;
    const base = top - cap - li * cap * lead;
    out.push({ text: ln.join(' '), x: x0, y: base, w: lw });
    let x = x0;
    ln.forEach((word, wi) => {
      if (wi > 0) {
        if (dots && word !== '·' && ln[wi - 1] !== '·') items.push({ kind: 'knot', at: [[x + (sp * k) / 2, base + cap * 0.42]], size: w * 1.25, color: '' });
        x += sp * k;
      }
      if (word === '·') {
        items.push({ kind: 'knot', at: [[x + 1.5 * k, base + cap * 0.62], [x + 1.5 * k, base + cap * 0.22]], size: w * 1.4, color: '' });
        x += 3 * k;
        return;
      }
      [...word].forEach((ch, ci) => {
        const strokes = strokesOf(ch, x, base, li, wi * 40 + ci);
        for (const s of strokes) {
          if (o.style === 'cross') continue;
          const kind = o.style === 'ink' ? 'ink' : o.style === 'gilt' ? 'gilt' : 'stem';
          items.push(kind === 'ink' ? { kind, path: s, width: Math.max(STITCH.ink, cap * 0.05), color: '' } : ({ kind, path: s, width: kind === 'gilt' ? (o.width ?? Math.max(STITCH.gilt * 2, cap * 0.07)) : rows > 1 ? w * 0.8 : w, color: '', rows } as Stitch));
        }
        if (o.style === 'cross') items.push({ kind: 'cross', cells: rasterCells(strokes, STITCH.cell, cap * 0.09), cell: STITCH.cell, color: '' });
        x += (4 * glyphW(ch) + GAP) * k;
      });
    });
  });
  return { items, cap, lines: out, overflow };
}

/** sample strokes on a counted grid: every cell whose centre lies within `r` of a stroke */
function rasterCells(strokes: P2[][], pitch: number, r: number): P2[] {
  const pts = strokes.flat();
  if (!pts.length) return [];
  const x0 = Math.min(...pts.map((p) => p[0])) - r;
  const x1 = Math.max(...pts.map((p) => p[0])) + r;
  const y0 = Math.min(...pts.map((p) => p[1])) - r;
  const y1 = Math.max(...pts.map((p) => p[1])) + r;
  const out: P2[] = [];
  const segD = (p: P2, a: P2, b: P2) => {
    const ab = sub(b, a);
    const ap = sub(p, a);
    const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / Math.max(1e-12, ab[0] * ab[0] + ab[1] * ab[1])));
    return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t);
  };
  for (let y = Math.floor(y0 / pitch) * pitch + pitch / 2; y <= y1; y += pitch)
    for (let x = Math.floor(x0 / pitch) * pitch + pitch / 2; x <= x1; x += pitch) {
      let d = 1e9;
      for (const s of strokes) for (let i = 0; i + 1 < s.length; i++) d = Math.min(d, segD([x, y], s[i], s[i + 1]));
      if (d <= Math.max(r, pitch * 0.5)) out.push([x, y]);
    }
  return out;
}

// ---------------------------------------------------------------- helpers
/** the stitched flipbook: n copies of a plan (or of plan k), each stepped dx along x */
export function flipbook(plan: StitchPlan | ((k: number) => StitchPlan), n: number, dx: number, idPrefix = 'flip'): StitchPlan {
  const items: Stitch[] = [];
  for (let k = 0; k < n; k++) {
    const p = typeof plan === 'function' ? plan(k) : plan;
    const mv = (q: P2): P2 => [q[0] + k * dx, q[1]];
    for (const it of p.items) {
      const id = `${idPrefix}.${k}.${it.id ?? 'x'}`;
      const c: Stitch = { ...it, id } as Stitch;
      if ('path' in c) (c as { path: P2[] }).path = c.path.map(mv);
      if ('poly' in c) {
        (c as { poly: P2[] }).poly = c.poly.map(mv);
        if (c.holes) (c as { holes?: P2[][] }).holes = c.holes.map((h) => h.map(mv));
      }
      if ('at' in c) (c as { at: P2[] }).at = c.at.map(mv);
      if ('cells' in c) (c as { cells: P2[] }).cells = c.cells.map(mv);
      if ('box' in c) (c as { box: { x: number; y: number; w: number; h: number } }).box = { ...c.box, x: c.box.x + k * dx };
      items.push(c);
    }
  }
  return { items };
}
/** counted-grid cells [i, j] → metre centres */
export function crossCells(cells: [number, number][], pitch = STITCH.cell, origin: P2 = [0, 0]): P2[] {
  return cells.map(([i, j]) => [origin[0] + (i + 0.5) * pitch, origin[1] + (j + 0.5) * pitch]);
}

// ---------------------------------------------------------------- THE NEEDLE and free threads
const STEEL_FRAG = /* glsl */ `
${HALL_GLSL}
uniform float uMacro; uniform vec3 uClothN; uniform vec3 uClothCol; uniform vec3 uAxis;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  vec3 spec = hallSpec(vW, n, V, 0.16);
  vec3 col = vec3(0.32, 0.33, 0.35) * hallIrr(vW, n) * 0.25 + spec * vec3(0.62, 0.63, 0.66);
  if (uMacro > 0.0) {
    // MACRO_LOOK: polished steel is a mirror. Down the shaft it shows the dim room behind the lens (a dark grey), the
    // key's own image as a hard line with a soft foot, and on its far flanks the bright linen it lies over; drawn wire
    // has faint streaks along it. Levels are set against the linen beside it (ref), so it reads at any exposure
    vec3 LU = vec3(0.3, 0.55, 0.15);
    float ref = max(dot(hallIrrSoft(vW, V, 0.25), LU) * 0.75, 1e-5);
    vec3 ax = normalize(uAxis);
    float kf; float ks; vec3 K = hallKey(vW, V, kf, ks);
    vec3 h = normalize(K + V); vec3 hp = normalize(h - ax * dot(h, ax) + n * 1e-4);
    float streak = vnoise(vec3(vUv2.x * 70.0, vUv2.y * 5.0, 3.0));
    float nh = max(dot(normalize(n + cross(n, ax) * (streak - 0.5) * 0.08), hp), 0.0);
    float line = pow(nh, 140.0); float foot = pow(nh, 9.0);
    float s = max(dot(n, V), 0.0);
    float flank = smoothstep(0.7, 0.2, s) * step(0.5, dot(uClothN, uClothN));
    vec3 tint = hallIrrSoft(vW, V, 0.25) / max(dot(hallIrrSoft(vW, V, 0.25), LU), 1e-5);
    vec3 m = vec3(0.80, 0.83, 0.88) * tint * ref * (0.26 * ${MLK(MACRO_LOOK.steelEnv)} + (0.3 * foot + 1.5 * line) * ${MLK(MACRO_LOOK.steelSpec)});
    m += uClothCol / max(dot(uClothCol, LU), 1e-5) * tint * ref * flank * 0.8 * ${MLK(MACRO_LOOK.steelCloth)};
    m *= 0.92 + 0.16 * streak;
    col = mix(col, m, uMacro);
  }
  gl_FragColor = vec4(wlSafe(col), 1.0);
}`;
const SIMPLE_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv2 = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** a crewel needle (steel, an elongated eye) with its tail of thread */
export class Needle {
  readonly group = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly tail: Strand;
  readonly len: number;
  readonly r: number;
  private readonly mat: THREE.ShaderMaterial;
  constructor(o: { thread?: string; gilt?: boolean; len?: number; r?: number } = {}) {
    this.len = o.len ?? 0.045;
    const L = this.len;
    const r = o.r ?? 0.00045;
    this.r = r;
    // profile along +y: the point at y = 0, the eye near y = L
    const prof: THREE.Vector2[] = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const y = (i / N) * L;
      const t = y / L;
      let rad = r;
      if (t < 0.12) rad = r * Math.pow(t / 0.12, 0.7);
      if (t > 0.86) rad = r * (1 + 0.35 * Math.sin(((t - 0.86) / 0.14) * Math.PI));
      if (t > 0.995) rad = r * 0.5;
      prof.push(new THREE.Vector2(Math.max(rad, 1e-5), y));
    }
    const g = new THREE.LatheGeometry(prof, 14);
    g.computeVertexNormals();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, uMacro: { value: 0 }, uClothN: { value: new THREE.Vector3() }, uClothCol: { value: alb(WL.linen) }, uAxis: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: SIMPLE_VERT,
      fragmentShader: STEEL_FRAG,
    });
    this.body = new THREE.Mesh(g, this.mat);
    this.body.frustumCulled = false;
    // the eye: a dark slot through the head
    const eye = new THREE.Mesh(new THREE.BoxGeometry(r * 0.7, L * 0.07, r * 2.6), new THREE.MeshBasicMaterial({ color: 0x050403 }));
    eye.position.y = L * 0.93;
    this.body.add(eye);
    this.group.add(this.body);
    this.tail = new Strand({ color: o.thread ?? (o.gilt ? WL.gold : WL.madder), gilt: o.gilt, width: o.gilt ? STITCH.gilt * 1.4 : STITCH.wool });
    this.group.add(this.tail.mesh);
  }
  /**
   * 0..1: the needle and its thread under a macro lens (MACRO_LOOK: mirror steel, a plied gilt thread); 0 = as ever.
   * `clothN`: the normal of the cloth it works over (its far flanks mirror the linen).
   */
  setMacro(k: number, clothN?: THREE.Vector3Like) {
    const m = MACRO_ON ? k : 0;
    this.mat.uniforms.uMacro.value = m;
    if (clothN) (this.mat.uniforms.uClothN.value as THREE.Vector3).copy(clothN as THREE.Vector3);
    else (this.mat.uniforms.uClothN.value as THREE.Vector3).set(0, 0, 0);
    this.tail.macro = m;
  }
  /** tip: where the point is (world); eyeDir: from the tip toward the eye; threadTo: the tail's path from the eye */
  pose(o: { tip: THREE.Vector3Like; eyeDir: THREE.Vector3Like; threadTo?: THREE.Vector3[]; visible?: boolean }) {
    this.group.visible = o.visible ?? true;
    const d = new THREE.Vector3().copy(o.eyeDir as THREE.Vector3).normalize();
    this.body.position.copy(o.tip as THREE.Vector3);
    this.body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    (this.mat.uniforms.uAxis.value as THREE.Vector3).copy(d);
    if (o.threadTo && o.threadTo.length) {
      const eye = new THREE.Vector3().copy(o.tip as THREE.Vector3).addScaledVector(d, this.len * 0.93);
      this.tail.set([eye, ...o.threadTo]);
      this.tail.mesh.visible = this.group.visible;
    } else this.tail.mesh.visible = false;
  }
  /** re-thread: the tail's colour and kind (gilt or wool); the next pose() lays it at the new width */
  thread(color: string, gilt: boolean) {
    this.tail.style(color, gilt, gilt ? STITCH.gilt * 1.4 : STITCH.wool);
  }
  /** the eye's world position */
  eye() {
    const d = new THREE.Vector3(0, 1, 0).applyQuaternion(this.body.quaternion);
    return this.body.position.clone().addScaledVector(d, this.len * 0.93);
  }
}

const STRAND_FRAG = /* glsl */ `
${HALL_GLSL}
uniform vec3 uCol; uniform float uGilt; uniform float uW; uniform float uMacro;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  float ph = vUv2.x * 6.2831853 - vUv2.y * 12.566;
  float ply = 0.5 + 0.5 * cos(ph);
  vec3 col;
  if (uGilt > 0.5) col = uCol * (hallSpec(vW, n, V, 0.25) * 1.5 + hallIrr(vW, n) * 0.18) * (0.6 + 0.4 * ply);
  else col = uCol * hallIrrSoft(vW, n, 0.4) * (0.62 + 0.38 * ply) + uCol * hallIrr(vW, n) * pow(max(0.0, 1.0 - abs(dot(n, V))), 3.0) * 0.25;
  if (uMacro > 0.0 && uGilt > 0.5) {
    // MACRO_LOOK: two plies of gilt strip wound on yellow silk. Each ply is a round strand (a sharp crease between
    // them), the strip's turns run across it with the silk showing in their joins; it is lit as metal: the room
    // mirrored, small glints where a crown faces a light, and no light of its own
    vec3 dpx = dFdx(vW); vec3 dpy = dFdy(vW); vec2 dux = dFdx(vUv2); vec2 duy = dFdy(vUv2);
    vec3 T = dpx * duy.y - dpy * dux.y;
    T = normalize(T - n * dot(T, n) + n * 1e-6);
    vec3 B = normalize(cross(n, T));
    float hp = 0.5 * ph;
    float crown = abs(cos(hp));
    float wph = (vUv2.x * ${MLK(MACRO_LOOK.wraps)} + vUv2.y * 2.0) * 6.2831853;
    float join = smoothstep(0.80, 0.97, 0.5 + 0.5 * cos(wph));
    vec3 n2 = normalize(n + (T * 0.6 + B * 0.25) * (-sin(hp) * sign(cos(hp))) * 1.1 + (T * 0.8 - B * 0.3) * (-sin(wph)) * 0.16);
    vec3 gold = uCol * vec3(1.0, 0.93, 0.74);
    vec3 irr = hallIrr(vW, n2);
    vec3 metal = gold * (hallSpec(vW, n2, V, 0.2) * 1.2 + wlEnvR(vW, reflect(-V, n2), 0.3) * 0.7 + irr * 0.22);
    // a satin sheen along the twist: each crown brightest where it turns to the lens and the key
    float kf; float ks; vec3 K = hallKey(vW, V, kf, ks);
    float sheen = pow(max(dot(n2, normalize(K + V)), 0.0), 6.0);
    metal *= 0.55 + 1.6 * sheen;
    metal *= mix(0.3, 1.0, smoothstep(0.0, 0.5, crown));
    vec3 core = vec3(0.50, 0.33, 0.09) * irr * 0.6 * mix(0.5, 1.0, crown);
    vec3 m = mix(metal, core, join * 0.75) * ${MLK(MACRO_LOOK.goldGain)};
    // gold never outshines the cloth beside it by more than goldPeak: a soft shoulder from its body's level up
    vec3 LU = vec3(0.3, 0.55, 0.15);
    float ref = max(dot(hallIrrSoft(vW, V, 0.25), LU) * 0.75, 1e-5);
    float lo = ${MLK(MACRO_LOOK.goldBody)} * ref; float span = (${MLK(MACRO_LOOK.goldPeak)} - ${MLK(MACRO_LOOK.goldBody)}) * ref;
    float lm = max(dot(m, LU), 1e-6);
    float lc = lm < lo ? lm : lo + span * (1.0 - exp(-(lm - lo) / span));
    m *= lc / lm;
    col = mix(col, m, uMacro);
  }
  gl_FragColor = vec4(wlSafe(col), 1.0);
}`;

/** a free length of thread through world points (a needle's tail, a drawn-out kinked length) */
export class Strand {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  /** the path last laid (world): a few points along it, for whoever shades the cloth under it */
  private path: THREE.Vector3[] = [];
  constructor(private o: { color: string; gilt?: boolean; width?: number; segments?: number }) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, uCol: { value: alb(o.color) }, uGilt: { value: o.gilt ? 1 : 0 }, uW: { value: o.width ?? STITCH.wool }, uMacro: { value: 0 } },
      vertexShader: SIMPLE_VERT,
      fragmentShader: STRAND_FRAG,
    });
    this.mat.extensions = { ...(this.mat.extensions ?? {}), derivatives: true } as never;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.mesh.frustumCulled = false;
  }
  /** 0..1: the thread under a macro lens (MACRO_LOOK: plied, its outline lobed, metal that mirrors); 0 = as ever */
  set macro(k: number) {
    this.mat.uniforms.uMacro.value = k;
  }
  get macro() {
    return this.mat.uniforms.uMacro.value as number;
  }
  /** the thread's width (m) */
  get width() {
    return this.o.width ?? STITCH.wool;
  }
  /** `n` points evenly along the path last laid (world) */
  samples(n: number): THREE.Vector3[] {
    if (this.path.length < 2) return [];
    const curve = new THREE.CatmullRomCurve3(this.path, false, 'centripetal');
    return Array.from({ length: n }, (_, i) => curve.getPointAt(i / (n - 1)));
  }
  /** a new colour, kind and width (no-op when unchanged) */
  style(color: string, gilt: boolean, width: number) {
    if (this.o.color === color && !!this.o.gilt === gilt && this.o.width === width) return;
    this.o = { ...this.o, color, gilt, width };
    this.mat.uniforms.uCol.value = alb(color);
    this.mat.uniforms.uGilt.value = gilt ? 1 : 0;
    this.mat.uniforms.uW.value = width;
  }
  set(points: THREE.Vector3[]) {
    if (points.length < 2) {
      this.mesh.visible = false;
      return;
    }
    this.path = points.map((p) => p.clone());
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const L = curve.getLength();
    const fine = this.macro > 0;
    const segs = fine ? Math.max(8, Math.min(520, Math.round(L / 0.00022))) : Math.max(8, Math.min(160, Math.round(L / 0.0015)));
    const w = this.o.width ?? STITCH.wool;
    const r = w * 0.5;
    const g = new THREE.TubeGeometry(curve, segs, r, fine ? 14 : 6, false);
    // uv.x along in "twists" so the ply pattern keeps its scale
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * L) / (w * 1.75));
    if (fine) {
      // MACRO_LOOK.lobe: the two plies stand in the thread's outline (round strands, a crease between), as the shader
      // shades them: the same phase
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      const nor = g.getAttribute('normal') as THREE.BufferAttribute;
      const k = MACRO_LOOK.lobe * this.macro;
      for (let i = 0; i < pos.count; i++) {
        const hp = 0.5 * (uv.getX(i) * Math.PI * 2 - uv.getY(i) * Math.PI * 4);
        const d = r * k * (Math.abs(Math.cos(hp)) - 1);
        pos.setXYZ(i, pos.getX(i) + nor.getX(i) * d, pos.getY(i) + nor.getY(i) * d, pos.getZ(i) + nor.getZ(i) * d);
      }
    }
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }
}
