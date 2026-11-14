import * as THREE from 'three';
import { vinyl } from './materials.ts';
import type { V3 } from './rig.ts';

/**
 * DESIGNER TOY · HAIR AS STRANDS. The geometry half is pure (it runs in the meshing workers through sculpt.ts
 * buildPiece 'strands'); the material half runs on the page.
 *
 * ── WHAT IT IS ────────────────────────────────────────────────────────────
 *   A head of hair is tens of thousands of thin ribbons that always face the lens (expanded in the vertex stage), grown
 *   once per page from a GROOM: a list of LAYERS, each a set of GUIDE curves (head space, root → tip) and how a bundle of
 *   strands is laid round each guide (a lock: wide at the root, narrowing to its tip, flattened against the surface it
 *   lies on, a little frizz, a few flyaways, ragged ends). Under the strands the sculpted shell stays as a dark matte cap
 *   (sculpt.ts 'cap'), which also casts the hair's shadow: a ribbon is too thin for the shadow maps.
 *
 * ── THE API (for a groom's author: hair-groom.ts has June's and Felix's) ───
 *   const S = makeScalp(headExact(id), FACE[id].cranium.c)      the head by query, never by a hard-coded place:
 *     S.dir(d, h)        the point where the ray from the cranium's centre along d leaves the head, raised h off it
 *     S.cyl(th, y, h)    the same along the level ray at height y and azimuth th (0 the front, + the character's left):
 *                        for hair that hangs beside a face
 *     S.h(p), S.n(p)     a point's height over the head, and the head's outward normal there
 *   const g: Groom = { seed, scalp: S, layers: [ { name, guides, n, k, r0, r1, flat, w0, w1, ... } ] }   (Layer below)
 *   buildStrands(g)      → BufferGeometry: position (the strand's centre line), normal (the lock's, for the soft shading),
 *                          hairT (tangent), hairA (± half-width, u along the strand, a random per strand, the lock's
 *                          tone), ao (depth in the lock), skinIndex / skinWeight (the follow-through's bones, follow.ts)
 *   strandMaterial(o)    → the hair material (two highlights along the strand, see HAIR_LOOK)
 *   strandMesh(geo, mat, skeleton)   → the mesh (skinned to the hair's lock bones when there are any)
 *
 * ── THE SHADING ───────────────────────────────────────────────────────────
 *   Diffuse: wrapped light on the LOCK's normal (so the hair has the head's roundness and each lock its own), part of it
 *   Kajiya-Kay's sin(T, L); occlusion by depth in the lock (attribute ao) darkens the albedo, the direct light and the
 *   highlights. Specular: two Kajiya-Kay lobes along the tangent, shifted either way along the normal: a narrow one in
 *   the light's colour and a broad warm one in the hair's. A back light glows through the outline. Every lamp of the
 *   set reaches it through three.js's own light loop (spots with their shadow maps, the area lights, the room's
 *   environment), as it does the vinyl it is patched onto (materials.ts vinyl, medium 'hair').
 *
 * ── SIZE IN THE FRAME ─────────────────────────────────────────────────────
 *   A strand is never drawn thinner than HAIR_LOOK.minPx pixels: thinner, it would flicker between sub-frames. Where it
 *   is widened (a wide shot) its highlights broaden and its strand-to-strand tone evens out by the same share, so far
 *   hair reads as a soft mass and does not sparkle.
 *
 * `&toyhair=shell` plays the old sculpted shells (sculpt.ts STRANDS_ON).
 */

export type Field = (x: number, y: number, z: number) => number;

// ====================================================================== the look
/**
 * HAIR_LOOK: the strands' shading.
 *   wrap, sss      the diffuse light's wrap past the terminator and its tint there (vinyl's)
 *   kk             the share of the diffuse light that goes as sin(tangent, light) (0 = the lock's normal alone). Kept low,
 *                  and the highlights modest beside the albedo: a top light catches hair drawn up over the skull and
 *                  misses a fringe that hangs down, so at 0.45 with strong lobes June's mass read mid-brown and her fringe black
 *   self           how much the depth in the lock (ao) takes off the direct light (the albedo takes aoAlb of it too)
 *   specA, expA, shiftA   the first highlight: strength (in the light's colour), its exponent, its shift along the normal
 *   specB, expB, shiftB   the second: strength (× tintB of the hair's own colour), exponent, shift the other way
 *   jitter         each strand's own shift (± half of this): breaks the highlight into strands
 *   back           a back light through the outline (× the hair's colour lightened)
 *   root, tip      the albedo at the root (× this, up to `rootU` along the strand) and at the tip (× this)
 *   tone           lock-to-lock and strand-to-strand tone (± half of each)
 *   envSpec        how much of the room's mirror reflection is kept (a ribbon is not a mirror)
 *   amb            the room's diffuse light on the hair × this: hair scatters more of it than so dark an albedo returns, and
 *                  without it the side away from the lamps is a black cut-out with no strands
 *   area           the area lights' share of the highlights (the window, the screens, the rims: they surround a head, and at
 *                  full strength their lobes summed to an even brown over all of it; with the highlights off the hair is black)
 *   minPx          the thinnest a strand is drawn (pixels)
 *   floorE, floorK the same lift in proportion to the light reaching the hair (so a dim room's hair shows its locks and a
 *                  dark one's doesn't glow), strongest where that light is about `floorK`, gone under the pendant; 0: off
 *   floor, knee    the low-light floor: where the lit hair is darker than about `knee` (scene-linear luminance) a little of
 *                  the hair's own warm tone is added, shaped by the lock's depth, the lock's and the strand's tone and the
 *                  outline's rim, so locks still read in the dim films; it fades out as the hair gets light (nothing in a
 *                  normally lit scene). 0 = off
 */
export const HAIR_LOOK = {
  wrap: 0.25,
  sss: [0.32, 0.24, 0.2] as V3,
  aoAlb: 0.75,
  kk: 0.15,
  self: 0.75,
  specA: 0.0075,
  expA: 90,
  shiftA: -0.12,
  specB: 0.0035,
  tintB: [1.0, 0.8, 0.62] as V3,
  expB: 30,
  shiftB: 0.16,
  jitter: 0.22,
  back: 0.012,
  root: 0.62,
  rootU: 0.3,
  tip: 1.15,
  tone: [0.5, 0.3] as [number, number],
  envSpec: 0.12,
  area: 0.4,
  amb: 7,
  minPx: 1.15,
  floor: 0.012,
  knee: 0.02,
  floorE: 0.18,
  floorK: 0.3,
};

/** the cap under the strands: the hair's colour × `dark`, matte */
export const HAIR_CAP = { dark: 0.42 };
/** a wardrobe's hair look turned into the cap's (matte, dark, no gloss): for character.ts */
export function capLook<T extends { color: number }>(l: T): T {
  const c = new THREE.Color(l.color).multiplyScalar(HAIR_CAP.dark);
  return { ...l, color: c.getHex(), rough: 1, sheen: 0, coat: 0, speckle: 0, wrap: 0.5, aoAlb: 0.3 };
}

// ====================================================================== small maths
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** a seeded generator (mulberry32) */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const vadd = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const vsub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vdot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vcross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const vnorm = (a: V3): V3 => {
  const l = vlen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const vmix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** the great-circle blend of two unit vectors */
export function slerp(a: V3, b: V3, t: number): V3 {
  const c = Math.max(-1, Math.min(1, vdot(a, b)));
  const th = Math.acos(c);
  if (th < 1e-5) return vnorm(vmix(a, b, t));
  const s = Math.sin(th);
  const ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}
/** a smooth curve through points (Catmull-Rom), resampled to k points evenly in its parameter */
export function spline(pts: V3[], k: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < k; i++) out.push(splineAt(pts, (i / (k - 1)) * (pts.length - 1)));
  return out;
}
function splineAt(pts: V3[], s: number): V3 {
  const n = pts.length;
  const i = Math.max(0, Math.min(n - 2, Math.floor(s)));
  const t = s - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
  const t2 = t * t, t3 = t2 * t;
  const o: V3 = [0, 0, 0];
  for (let a = 0; a < 3; a++) o[a] = 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3);
  return o;
}

// ====================================================================== the scalp, by query
export interface Scalp {
  f: Field;
  c: V3;
  /** a point's height over the head (the field's value) */
  h(p: V3): number;
  /** the head's outward normal at (or off) the surface */
  n(p: V3): V3;
  /** where the ray from the cranium's centre along d (unit) leaves the head, raised `h` along the normal there */
  dir(d: V3, h?: number): V3;
  /** where the level ray at height y and azimuth th (0 the front, + the character's left) leaves the head, raised `h` */
  cyl(th: number, y: number, h?: number): V3;
}
export function makeScalp(f: Field, c: V3): Scalp {
  const E = 0.0015;
  const h = (p: V3) => f(p[0], p[1], p[2]);
  const n = (p: V3): V3 => vnorm([f(p[0] + E, p[1], p[2]) - f(p[0] - E, p[1], p[2]), f(p[0], p[1] + E, p[2]) - f(p[0], p[1] - E, p[2]), f(p[0], p[1], p[2] + E) - f(p[0], p[1], p[2] - E)]);
  const shoot = (o: V3, d: V3): V3 => {
    // (the last crossing out of the head along the ray: coarse steps from far in, then bisection)
    let lo = 0, hi = 0.45;
    const at = (t: number) => f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    for (let t = 0.44; t > 0; t -= 0.01) {
      if (at(t) < 0) {
        lo = t;
        hi = t + 0.01;
        break;
      }
    }
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (at(m) < 0) lo = m;
      else hi = m;
    }
    const t = (lo + hi) / 2;
    return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  };
  const lift = (p: V3, hh: number) => (hh ? vadd(p, n(p), hh) : p);
  return {
    f,
    c,
    h,
    n,
    dir: (d, hh = 0) => lift(shoot(c, d), hh),
    cyl: (th, y, hh = 0) => lift(shoot([0, y, c[2]], [Math.sin(th), 0, Math.cos(th)]), hh),
  };
}

// ====================================================================== a groom
export interface Guide {
  /** the lock's centre line, root → tip (head space); any number of points ≥ 2 */
  pts: V3[];
  /** the normal of the surface the lock lies on at each point (its flat side faces it); omitted: the scalp's there */
  nrm?: V3[];
  /** this lock's radius × this (default 1) */
  r?: number;
  /** this lock's bone (overrides the layer's) */
  bone?: number;
}
export interface Layer {
  name: string;
  guides: Guide[];
  /** strands per guide, points per strand */
  n: number;
  k: number;
  /** the lock's radius at the root and at the tip (head units), and the power of the way between (1 = straight) */
  r0: number;
  r1: number;
  rPow?: number;
  /** the lock's thickness along the surface's normal, as a share of its width (a lock lying on a head is flat) */
  flat: number;
  /** a strand's half-width at the root and at the tip (head units) */
  w0: number;
  w1: number;
  /** frizz: each strand's own wander at the tip (head units) and its waves along the strand */
  frizz?: number;
  frizzN?: number;
  /** flyaways: the share of strands that leave the lock, how far (× the lock's radius), and their lift off the surface at the tip */
  fly?: number;
  flyR?: number;
  flyLift?: number;
  /** ragged ends: each strand stops between 1 − cut and 1 of its guide */
  cut?: number;
  /** each point kept at least this far off the scalp (head units; undefined = free) */
  minH?: number;
  /** the follow-through: the lock bone (follow.ts LOCKS, + 1; 0 the head) and each point's weight on it from u (0 root … 1 tip) and its height over the scalp */
  bone?: number;
  boneW?: (u: number, h: number) => number;
  /** shading: the occlusion deep in the lock, and at the root */
  aoIn?: number;
  aoRoot?: number;
  /** how much each strand's normal leans across the lock (0 = all share the surface's normal, 1 = a round lock) */
  round?: number;
}
export interface Groom {
  seed: number;
  scalp: Scalp;
  layers: Layer[];
}

/** a groom's strands as one geometry of lens-facing ribbons (see the header) */
export function buildStrands(G: Groom): THREE.BufferGeometry {
  const S = G.scalp;
  let nPts = 0, nSeg = 0;
  for (const L of G.layers) {
    nPts += L.guides.length * L.n * L.k;
    nSeg += L.guides.length * L.n * (L.k - 1);
  }
  const pos = new Float32Array(nPts * 2 * 3);
  const nor = new Float32Array(nPts * 2 * 3);
  const tan = new Float32Array(nPts * 2 * 3);
  const par = new Float32Array(nPts * 2 * 4);
  const ao = new Float32Array(nPts * 2);
  const si = new Uint16Array(nPts * 2 * 4);
  const sw = new Float32Array(nPts * 2 * 4);
  const idx = new Uint32Array(nSeg * 6);
  let v = 0, ii = 0;
  const R = rng(G.seed);
  const P: V3[] = [];
  for (const L of G.layers) {
    const k = L.k;
    for (const gd of L.guides) {
      const kg = gd.pts.length;
      // the guide's frame at each of its points: tangent, the surface's normal, and across
      const gn: V3[] = gd.nrm ?? gd.pts.map((p) => S.n(p));
      const tone = R();
      const rot = R() * Math.PI * 2;
      const rs = gd.r ?? 1;
      const bone = gd.bone ?? L.bone ?? 0;
      for (let j = 0; j < L.n; j++) {
        // the strand's place in the lock's section (a disc, evenly: Vogel's spiral), a across, b along the normal
        const rr = Math.sqrt((j + 0.5) / L.n);
        const an = j * GOLDEN + rot;
        let a = rr * Math.cos(an), b = rr * Math.sin(an);
        const fly = R() < (L.fly ?? 0);
        if (fly) {
          a *= L.flyR ?? 1.6;
          b = Math.abs(b) * (L.flyR ?? 1.6);
        }
        const len = 1 - (L.cut ?? 0) * R();
        const rnd = R();
        const ph1 = R() * 6.283, ph2 = R() * 6.283, ph3 = R() * 6.283, ph4 = R() * 6.283;
        const fz = (L.frizz ?? 0) * (fly ? 3 : 0.6 + 0.8 * R());
        const fn = (L.frizzN ?? 1.5) * (0.7 + 0.6 * R());
        let prevS: V3 = [1, 0, 0];
        for (let i = 0; i < k; i++) {
          const u = i / (k - 1);
          const s = u * len * (kg - 1);
          const c = splineAt(gd.pts, s);
          const i0 = Math.max(0, Math.min(kg - 2, Math.floor(s)));
          const ft = s - i0;
          const N0 = vnorm(vmix(gn[i0], gn[i0 + 1], ft));
          const T = vnorm(vsub(splineAt(gd.pts, Math.min(kg - 1, s + 0.05)), splineAt(gd.pts, Math.max(0, s - 0.05))));
          let Sd = vcross(T, N0);
          if (vlen(Sd) < 1e-4) Sd = prevS;
          Sd = vnorm(Sd);
          prevS = Sd;
          const N = vnorm(vcross(Sd, T));
          const ul = u * len;
          const r = (L.r0 + (L.r1 - L.r0) * Math.pow(ul, L.rPow ?? 1)) * rs;
          const w1 = Math.sin(ul * fn * 6.283 + ph1) + 0.5 * Math.sin(ul * fn * 14.1 + ph2);
          const w2 = Math.sin(ul * fn * 6.283 + ph3) + 0.5 * Math.sin(ul * fn * 12.7 + ph4);
          const fa = fz * Math.pow(ul, 1.3);
          const oa = a * r + w1 * fa;
          const ob = b * r * L.flat + w2 * fa * 0.6 + (fly ? (L.flyLift ?? 0) * ul * ul : 0);
          let p: V3 = [c[0] + Sd[0] * oa + N[0] * ob, c[1] + Sd[1] * oa + N[1] * ob, c[2] + Sd[2] * oa + N[2] * ob];
          let hh = 0;
          if (L.minH !== undefined || L.boneW) hh = S.h(p);
          if (L.minH !== undefined && hh < L.minH) {
            // (out along the head's own normal: a lock's normal may point anywhere, a knot's underside faces the scalp)
            p = vadd(p, S.n(p), L.minH - hh);
            hh = L.minH;
          }
          P[i] = p;
          // attributes that don't need the strand's own tangent
          const o = (v + i * 2) * 3;
          const rd = L.round ?? 0.6;
          const ns = vnorm([N[0] + Sd[0] * a * rd, N[1] + Sd[1] * a * rd, N[2] + Sd[2] * a * rd]);
          const hw = (L.w0 + (L.w1 - L.w0) * Math.pow(u, 1.5)) * (1 - 0.85 * ss(0.9, 1, u));
          const occ = ((L.aoIn ?? 0.3) + (1 - (L.aoIn ?? 0.3)) * ss(-0.75, 0.7, fly ? 1 : b)) * ((L.aoRoot ?? 0.7) + (1 - (L.aoRoot ?? 0.7)) * ss(0, 0.3, u));
          const wb = bone ? Math.max(0, Math.min(1, L.boneW ? L.boneW(ul, hh) : 1)) : 0;
          for (let q = 0; q < 2; q++) {
            const oo = o + q * 3;
            pos[oo] = p[0];
            pos[oo + 1] = p[1];
            pos[oo + 2] = p[2];
            nor[oo] = ns[0];
            nor[oo + 1] = ns[1];
            nor[oo + 2] = ns[2];
            const o4 = (v + i * 2 + q) * 4;
            par[o4] = (q ? 1 : -1) * Math.max(hw, 1e-6);
            par[o4 + 1] = u;
            par[o4 + 2] = rnd;
            par[o4 + 3] = tone;
            ao[v + i * 2 + q] = occ;
            si[o4] = 0;
            si[o4 + 1] = bone;
            sw[o4] = 1 - wb;
            sw[o4 + 1] = wb;
          }
        }
        // the strand's own tangents
        for (let i = 0; i < k; i++) {
          const A = P[Math.max(0, i - 1)], B = P[Math.min(k - 1, i + 1)];
          const t = vnorm(vsub(B, A));
          for (let q = 0; q < 2; q++) {
            const oo = (v + i * 2 + q) * 3;
            tan[oo] = t[0];
            tan[oo + 1] = t[1];
            tan[oo + 2] = t[2];
          }
          if (i < k - 1) {
            const a0 = v + i * 2;
            idx[ii++] = a0;
            idx[ii++] = a0 + 1;
            idx[ii++] = a0 + 2;
            idx[ii++] = a0 + 1;
            idx[ii++] = a0 + 3;
            idx[ii++] = a0 + 2;
          }
        }
        v += k * 2;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('hairT', new THREE.BufferAttribute(tan, 3));
  g.setAttribute('hairA', new THREE.BufferAttribute(par, 4));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// ====================================================================== the material
const VERT_PRE = /* glsl */ `
attribute vec3 hairT;
attribute vec4 hairA;
uniform vec3 uHairView;
varying vec3 vHairT;
varying vec4 vHairP;
`;
const VERT_BODY = /* glsl */ `
{
  // the ribbon: each side pushed out across the strand, facing the lens; never thinner than uHairView.y pixels
  vec3 hT = hairT;
#ifdef USE_SKINNING
  hT = ( skinMatrix * vec4( hT, 0.0 ) ).xyz;
#endif
  vec3 hTv = normalize( ( modelViewMatrix * vec4( hT, 0.0 ) ).xyz );
  vec3 hSide = cross( hTv, normalize( -mvPosition.xyz ) );
  float hSl = length( hSide );
  hSide = hSl > 1e-4 ? hSide / hSl : vec3( 1.0, 0.0, 0.0 );
  float hW = abs( hairA.x ) * length( modelViewMatrix[0].xyz );
  float hPx = -mvPosition.z * 2.0 / ( projectionMatrix[1][1] * uHairView.x );
  float hDraw = max( hW, 0.5 * uHairView.y * hPx );
  // (stubble, uHairView.z: a hair widened to a pixel is drawn at the share of the pixel it covers (the fragment's alpha), so
  // far from the lens it is a soft shade on the skin, never a dot)
  mvPosition.xyz += hSide * hDraw * sign( hairA.x );
  gl_Position = projectionMatrix * mvPosition;
  vHairT = hTv;
  vHairP = vec4( hairA.y, hairA.z, hairA.w, clamp( hW / max( hDraw, 1e-9 ), 0.0, 1.0 ) );
}
`;
const FRAG_PRE = /* glsl */ `
varying vec3 vHairT;
varying vec4 vHairP;
uniform vec3 uHairSpecA;
uniform vec3 uHairSpecB;
uniform vec4 uHairLobe;
uniform vec4 uHairMix;
uniform vec4 uHairTone;
uniform vec3 uHairBack;
uniform vec4 uHairFloor;
uniform float uHairAlpha;
// the strand's two highlights for a light from L (view space), without the light's colour
vec3 hairLobes( vec3 L, vec3 V, vec3 N ) {
  vec3 T = normalize( vHairT );
  float lod = vHairP.w;
  float j = ( vHairP.y - 0.5 ) * uHairMix.z * lod;
  vec3 H = normalize( L + V );
  float a1 = dot( normalize( T + N * ( uHairLobe.z + j ) ), H );
  float a2 = dot( normalize( T + N * ( uHairLobe.w + j ) ), H );
  float s1 = sqrt( max( 1.0 - a1 * a1, 0.0 ) );
  float s2 = sqrt( max( 1.0 - a2 * a2, 0.0 ) );
  // (a strand widened to a pixel: broader, dimmer lobes, so far hair doesn't sparkle)
  float k1 = mix( 0.3, 1.0, lod ), k2 = mix( 0.6, 1.0, lod );
  float m = smoothstep( -0.35, 0.45, dot( N, L ) );
  return ( uHairSpecA * pow( s1, uHairLobe.x * k1 ) * sqrt( k1 ) + uHairSpecB * pow( s2, uHairLobe.y * k2 ) * sqrt( k2 ) ) * m;
}
// a back light through the hair's outline
float hairBack( vec3 L, vec3 V, vec3 N ) {
  float b = clamp( -dot( L, V ), 0.0, 1.0 );
  float e = 1.0 - clamp( dot( N, V ), 0.0, 1.0 );
  return b * b * b * e * e;
}
`;
const FRAG_COLOR = /* glsl */ `
{
  float hU = vHairP.x;
  float hTone = 1.0 + uHairTone.x * ( vHairP.z - 0.5 ) + uHairTone.y * ( vHairP.y - 0.5 ) * vHairP.w;
  diffuseColor.rgb *= hTone * mix( uHairTone.z, 1.0, smoothstep( 0.0, uHairMix.w, hU ) ) * mix( 1.0, uHairTone.w, smoothstep( 0.5, 1.0, hU ) );
  // (stubble: the hair's cover of its pixel, fading to its tip)
  if ( uHairAlpha > 0.0 ) diffuseColor.a *= min( 1.0, uHairAlpha * vHairP.w );
}
`;

/** the strands' material: vinyl's hair medium (so the look's lights, fills and the window's cap reach it) with the strand shading on top */
export function strandMaterial(o: { color: number; env?: THREE.Texture; envI?: number; direct?: number; thin?: boolean; alpha?: number }): THREE.MeshPhysicalMaterial {
  const K = HAIR_LOOK;
  const m = vinyl({ color: o.color, rough: 1, sheen: 0, coat: 0, wrap: K.wrap, sss: K.sss, speckle: 0, medium: 'hair', aoAlb: K.aoAlb, ao: true, env: o.env, envI: o.envI, direct: o.direct, side: THREE.DoubleSide, transparent: !!o.thin });
  // (stubble blends over the skin it grows on and writes no depth)
  if (o.thin) m.depthWrite = false;
  const col = new THREE.Color(o.color);
  // (the second highlight in the hair's own hue, lifted: dark hair's inner reflection is its colour, brighter and warmer)
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  const warm = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.7), 0.5).multiply(new THREE.Color(K.tintB[0], K.tintB[1], K.tintB[2]));
  const uniforms = {
    uHairView: { value: new THREE.Vector3(1080, K.minPx, o.thin ? 1 : 0) },
    uHairSpecA: { value: new THREE.Vector3(K.specA, K.specA, K.specA) },
    uHairSpecB: { value: new THREE.Vector3(warm.r, warm.g, warm.b).multiplyScalar(K.specB) },
    uHairLobe: { value: new THREE.Vector4(K.expA, K.expB, K.shiftA, K.shiftB) },
    uHairMix: { value: new THREE.Vector4(K.kk, K.self, K.jitter, K.rootU) },
    uHairTone: { value: new THREE.Vector4(K.tone[0], K.tone[1], K.root, K.tip) },
    uHairBack: { value: new THREE.Vector3(warm.r, warm.g, warm.b).multiplyScalar(K.back) },
    uHairFloor: { value: new THREE.Vector4(warm.r * K.floor, warm.g * K.floor, warm.b * K.floor, K.knee) },
    uHairAlpha: { value: o.thin ? (o.alpha ?? 1) : 0 },
  };
  m.userData.hairUniforms = uniforms;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    Object.assign(sh.uniforms, uniforms);
    const swap = (src: string, a: string, b: string, what: string) => {
      const out = src.replace(a, b);
      if (out === src) console.warn(`[look-toy] hair strands: the ${what} patch did not apply`);
      return out;
    };
    sh.vertexShader = swap(sh.vertexShader, '#include <common>', `#include <common>\n${VERT_PRE}`, 'vertex header');
    sh.vertexShader = swap(sh.vertexShader, '#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`, 'ribbon');
    let f = sh.fragmentShader;
    f = swap(f, '#include <dithering_pars_fragment>', `#include <dithering_pars_fragment>\n${FRAG_PRE}`, 'fragment header');
    f = swap(f, '#include <roughnessmap_fragment>', `${FRAG_COLOR}\n#include <roughnessmap_fragment>`, 'colour');
    // (the lock's normal as baked, whichever way the ribbon faces: no flip, no bump)
    f = swap(f, '#include <emissivemap_fragment>', `normal = normalize( vNormal );\n#include <emissivemap_fragment>`, 'normal');
    // the punctual lights: part of the diffuse as sin(T, L), the depth in the lock off the direct light, the two lobes
    f = swap(
      f,
      'vec3 irradiance = dotNL * directLight.color;',
      `vec3 irradiance = dotNL * directLight.color;
	float hSin = sqrt( max( 0.0, 1.0 - pow2( dot( normalize( vHairT ), directLight.direction ) ) ) );
	float hKK = mix( 1.0, hSin, uHairMix.x ) * mix( 1.0, vAO, uHairMix.y );
	irradiance *= hKK;
	toyExtra *= hKK;`,
      'diffuse',
    );
    f = swap(
      f,
      'vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );',
      `vec3 specularBRDF = vec3( 0.0 );
	reflectedLight.directSpecular += directLight.color * hairLobes( directLight.direction, geometryViewDir, geometryNormal ) * vAO * vAO;
	reflectedLight.directDiffuse += directLight.color * uHairBack * hairBack( directLight.direction, geometryViewDir, geometryNormal ) * vAO;`,
      'highlights',
    );
    // the area lights: the lobes toward the light's middle, on the light it would give a surface turned toward it
    f = swap(
      f,
      'reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );',
      `{
			vec3 hL = normalize( lightPos - position );
			vec3 hE = lightColor * LTC_Evaluate( normalize( normal + hL * 0.9 ), viewDir, position, mat3( 1.0 ), rectCoords ) * PI * ${K.area.toFixed(3)};
			reflectedLight.directSpecular += hE * hairLobes( hL, viewDir, normal ) * vAO * vAO;
			reflectedLight.directDiffuse += hE * uHairBack * hairBack( hL, viewDir, normal ) * vAO;
		}`,
      'area lights',
    );
    f = swap(f, '#include <aomap_fragment>', `reflectedLight.indirectSpecular *= ${K.envSpec.toFixed(3)};\nreflectedLight.indirectDiffuse *= ${K.amb.toFixed(3)};\n#include <aomap_fragment>`, 'room reflection');
    // the low-light floor (HAIR_LOOK.floor): the locks' structure in the hair's own tone where the lit hair is near black
    f = swap(
      f,
      '#include <opaque_fragment>',
      `{
	float hLum = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );
	float hRim = 1.0 - clamp( abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 0.0, 1.0 );
	float hStruct = ( 0.3 + 0.7 * vAO ) * max( 0.0, 0.55 + 1.0 * ( vHairP.z - 0.5 ) + 0.4 * ( vHairP.y - 0.5 ) * vHairP.w + 0.7 * hRim * hRim );
	// (… and by the light that reaches the hair, HAIR_LOOK.floorE: in a dim room the locks read in the room's own light, and
	// in the dark nothing glows)
	float hE = dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 );
	outgoingLight += uHairFloor.rgb * hStruct * ( 1.0 + ${(K.floorE / Math.max(K.floor, 1e-6)).toFixed(3)} * hE * exp( -hE / ${K.floorK.toFixed(3)} ) ) * exp( -hLum / max( uHairFloor.a, 1e-5 ) );
}
#include <opaque_fragment>`,
      'low-light floor',
    );
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `${prevKey.call(m)}-strands`;
  return m;
}

const _size = new THREE.Vector2();
/** the strands' mesh: skinned to the hair's lock bones (follow.ts LOCKS) when a skeleton is given; it takes shadows and casts none (the cap does) */
export function strandMesh(geo: THREE.BufferGeometry, mat: THREE.Material, sk: THREE.Skeleton | null): THREE.Mesh {
  let mesh: THREE.Mesh;
  if (sk) {
    const s = new THREE.SkinnedMesh(geo, mat);
    s.bind(sk, new THREE.Matrix4());
    mesh = s;
  } else mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'strands';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const u = (mat.userData.hairUniforms as { uHairView: { value: THREE.Vector3 } } | undefined)?.uHairView;
  mesh.onBeforeRender = (r) => {
    if (!u) return;
    const rt = r.getRenderTarget();
    u.value.x = rt ? rt.height : r.getDrawingBufferSize(_size).y;
  };
  return mesh;
}

// ====================================================================== stubble: short hairs on a morphing skin
export interface StubbleSpec {
  /** how many hairs, their length (head units, shortest to longest), half-width, colour, seed */
  n: number;
  len: [number, number];
  w: number;
  color: number;
  seed: number;
  /** how opaque a hair is at its root where it is wider than a pixel (thinner, it is drawn at its share of the pixel) */
  alpha?: number;
  /** how far each hair leans down from the skin's normal (0 = straight out) and strays (rad-ish) */
  droop: number;
  stray: number;
  /** where they grow: 0 … 1 at a point of the skin (head space) with its normal */
  density: (p: V3, n: V3) => number;
  /** which way a hair grows at a root (head space; default: the skin's normal leaning down by `droop`); `stray` still applies */
  dir?: (p: V3, n: V3) => V3;
  /** the mesh's name (default 'stubble') */
  name?: string;
}
/**
 * short hairs grown on a skin mesh (the face: sculpt-face.ts 'face'), each rooted in a triangle and carrying that triangle's
 * morph deltas, so the stubble rides the jaw, the lips and the cheeks as the skin does (give the mesh the skin's
 * morphTargetInfluences). A tapered blade a hair (three vertices); main thread (it reads the baked face), a few ms
 */
export function buildStubble(face: THREE.BufferGeometry, spec: StubbleSpec): THREE.BufferGeometry | null {
  const P = face.getAttribute('position') as THREE.BufferAttribute | undefined;
  const N = face.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const I = face.getIndex();
  if (!P || !N || !I) return null;
  const R = rng(spec.seed);
  const nt = I.count / 3;
  const cum = new Float64Array(nt);
  let tot = 0;
  const pt = (i: number): V3 => [P.getX(i), P.getY(i), P.getZ(i)];
  const nm = (i: number): V3 => [N.getX(i), N.getY(i), N.getZ(i)];
  for (let t = 0; t < nt; t++) {
    const a = I.getX(t * 3), b = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2);
    const pa = pt(a), pb = pt(b), pc = pt(c);
    const ctr: V3 = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
    const d = spec.density(ctr, vnorm(vadd(vadd(nm(a), nm(b)), nm(c))));
    if (d > 0) tot += 0.5 * vlen(vcross(vsub(pb, pa), vsub(pc, pa))) * d;
    cum[t] = tot;
  }
  if (tot <= 0) return null;
  const n = spec.n;
  const pos = new Float32Array(n * 3 * 3), nor = new Float32Array(n * 3 * 3), tan = new Float32Array(n * 3 * 3), par = new Float32Array(n * 3 * 4), ao = new Float32Array(n * 3);
  const idx = new Uint32Array(n * 3);
  const morphs = (face.morphAttributes.position ?? []) as THREE.BufferAttribute[];
  const mo = morphs.map(() => new Float32Array(n * 3 * 3));
  for (let h = 0; h < n; h++) {
    // a triangle by area × density, a point in it
    const x = R() * tot;
    let lo = 0, hi = nt - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (cum[m] < x) lo = m + 1;
      else hi = m;
    }
    const a = I.getX(lo * 3), b = I.getX(lo * 3 + 1), c = I.getX(lo * 3 + 2);
    let u = R(), v = R();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;
    const pa = pt(a), pb = pt(b), pc = pt(c);
    const p: V3 = [pa[0] * w + pb[0] * u + pc[0] * v, pa[1] * w + pb[1] * u + pc[1] * v, pa[2] * w + pb[2] * u + pc[2] * v];
    const na = nm(a), nb = nm(b), nc = nm(c);
    const nr = vnorm([na[0] * w + nb[0] * u + nc[0] * v, na[1] * w + nb[1] * u + nc[1] * v, na[2] * w + nb[2] * u + nc[2] * v]);
    const d0: V3 = spec.dir ? vnorm(spec.dir(p, nr)) : [nr[0], nr[1] - spec.droop, nr[2]];
    const dir = vnorm([d0[0] + (R() - 0.5) * spec.stray, d0[1] + (R() - 0.5) * spec.stray, d0[2] + (R() - 0.5) * spec.stray]);
    const len = spec.len[0] + (spec.len[1] - spec.len[0]) * R();
    const rnd = R(), tone = R();
    for (let q = 0; q < 3; q++) {
      const tip = q >> 1;
      const o = (h * 3 + q) * 3;
      // (rooted a hair under the skin, so a morph's small slide never bares the root)
      const k = tip ? len : -0.0003;
      pos[o] = p[0] + dir[0] * k;
      pos[o + 1] = p[1] + dir[1] * k;
      pos[o + 2] = p[2] + dir[2] * k;
      nor[o] = nr[0];
      nor[o + 1] = nr[1];
      nor[o + 2] = nr[2];
      tan[o] = dir[0];
      tan[o + 1] = dir[1];
      tan[o + 2] = dir[2];
      const o4 = (h * 3 + q) * 4;
      par[o4] = tip ? 0 : (q & 1 ? 1 : -1) * spec.w;
      par[o4 + 1] = tip;
      par[o4 + 2] = rnd;
      par[o4 + 3] = tone;
      ao[h * 3 + q] = tip ? 1 : 0.8;
      for (let m = 0; m < morphs.length; m++) {
        const M = morphs[m];
        mo[m][o] = M.getX(a) * w + M.getX(b) * u + M.getX(c) * v;
        mo[m][o + 1] = M.getY(a) * w + M.getY(b) * u + M.getY(c) * v;
        mo[m][o + 2] = M.getZ(a) * w + M.getZ(b) * u + M.getZ(c) * v;
      }
    }
    const v0 = h * 3;
    idx.set([v0, v0 + 1, v0 + 2], h * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('hairT', new THREE.BufferAttribute(tan, 3));
  g.setAttribute('hairA', new THREE.BufferAttribute(par, 4));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (mo.length) {
    g.morphAttributes.position = mo.map((arr) => new THREE.BufferAttribute(arr, 3));
    g.morphTargetsRelative = true;
  }
  return g;
}
/** the stubble's mesh on a skin mesh: its hairs (buildStubble), the strands' material thinned with distance, the skin's morph weights */
export function stubbleMesh(skin: THREE.Mesh, spec: StubbleSpec, o: { env?: THREE.Texture; envI?: number; direct?: number }): THREE.Mesh | null {
  const g = buildStubble(skin.geometry, spec);
  if (!g) return null;
  const mesh = strandMesh(g, strandMaterial({ color: spec.color, env: o.env, envI: o.envI, direct: o.direct, thin: true, alpha: spec.alpha }), null);
  mesh.name = spec.name ?? 'stubble';
  mesh.updateMorphTargets();
  if (skin.morphTargetInfluences) mesh.morphTargetInfluences = skin.morphTargetInfluences;
  return mesh;
}
