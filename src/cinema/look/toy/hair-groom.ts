import { FACE, type CharId, type V3 } from './rig.ts';
import { headExact, faceAnchors } from './sculpt-face.ts';
import { HAIR_MASS, juneKnot } from './follow.ts';
import { makeScalp, rng, slerp, spline, vadd, vcross, vdot, vnorm, vsub, type Groom, type Guide, type Layer, type Scalp, type StubbleSpec } from './hair.ts';

/**
 * DESIGNER TOY · THE GROOMS: each character's hair as guide curves for hair.ts buildStrands. Pure (runs in the meshing
 * workers). Every curve is laid on the head BY QUERY (hair.ts Scalp: the head's field), so a re-sculpted or re-scaled head
 * keeps its hair.
 *
 *   June    very dark brown, pulled up and back into a messy knot on the crown (loops wound round it, ends sticking out,
 *           two loose loops), a parted fringe: the big curtain sweeps across her forehead to her right temple and hangs
 *           to the cheekbone, a smaller one to her left; a loose strand in front of each ear, wisps at the nape
 *   Felix   dark brown, short: close at the sides and back with a clean line round the ears and the nape, longer tousled
 *           locks on top, the front lifted off the forehead in a soft quiff
 *
 * The lock bones (follow.ts LOCKS, + 1): June 1 the knot, 2 and 3 its loose loops, 4 the fringe's sweep, 5 the hair's mass;
 * Felix 1 the quiff, 2 the mass.
 */

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** azimuth round the head, 0 = straight ahead, + the character's left (as sculpt.ts az) */
export const hairAz = (x: number, z: number) => Math.atan2(x, z + 0.02);

/** the strands' colours (the wardrobe's hair colour is the family's; June's reads near-black, Felix's a warmer dark brown) */
export const HAIR_COLOR: Partial<Record<CharId, number>> = { june: 0x120e0d, felix: 0x1c1410 };

// ====================================================================== hairlines (the height the hair starts at, by azimuth)
/** June: a high forehead, down to the top of the ear at the temples, over the ear, low at the nape */
export function juneHairline(th: number) {
  const at = Math.abs(th);
  const front = 0.236 - 0.05 * ss(0.05, 0.75, at);
  return front + (0.128 - front) * ss(0.75, 1.15, at) + 0.014 * Math.exp(-(((at - 1.52) / 0.2) ** 2)) + (0.065 - 0.128) * ss(1.72, 2.1, at) + (0.012 - 0.065) * ss(2.15, 2.8, at);
}
/** Felix: a square front, the temples a little back, a sideburn in front of each ear, clear of the ear, low at the nape */
export function felixHairline(th: number) {
  const at = Math.abs(th);
  // (irregular: it wanders a few mm, so the front is no ruled edge)
  // (at the front: round the ears and the nape the line is clean)
  const ragged = (0.005 * Math.sin(th * 9 + 1.3) + 0.0035 * Math.sin(th * 23 + 0.4) + 0.002 * Math.sin(th * 41 + 2.2)) * (1 - 0.8 * ss(0.7, 1.15, at));
  return ragged + 0.1 + 0.118 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + 0.03 * Math.exp(-(((at - 0.62) / 0.2) ** 2)) - 0.03 * Math.exp(-(((at - 1.3) / 0.1) ** 2));
}
export const HAIRLINE: Partial<Record<CharId, (th: number) => number>> = { june: juneHairline, felix: felixHairline };

/** roots spread evenly over the scalp above a hairline: directions from the cranium's centre (a jittered Fibonacci sphere) */
function roots(S: Scalp, hl: (th: number) => number, n: number, R: () => number, inset = 0.002) {
  const out: { d: V3; p: V3; over: number }[] = [];
  const j = 0.6 / Math.sqrt(n);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const ph = i * GOLDEN;
    const d = vnorm([r * Math.cos(ph) + (R() - 0.5) * j, y + (R() - 0.5) * j, r * Math.sin(ph) + (R() - 0.5) * j]);
    const p = S.dir(d);
    const over = p[1] - hl(hairAz(p[0], p[2]));
    if (over > inset) out.push({ d, p, over });
  }
  return out;
}

// ====================================================================== June
/**
 * JUNE_HAIR: June's groom.
 *   back      the hair drawn up and back to the knot: `n` roots tried over the sphere (about half land above the hairline),
 *             `kids` strands a lock, its radius root → knot, how far off the scalp it rides (`lift`) and rises into the knot
 *   fringe    the curtains: guides each, strands a guide; `part` the part's azimuth (her left of centre); each curtain
 *             sweeps to the temple (azimuth `sweepTh`, height `sweepY`: the brow's tail) and hangs to azimuth `endTh`
 *             between heights endY[0] (the shortest) and endY[1] (the cheekbone); `lift` its
 *             swoop off the forehead; `rows` how far back from the hairline its roots go; `dip` how far the odd lock falls
 *             below the curtain's edge (a soft edge, not a ruled one)
 *   knot      the bun: its centre's height along its axis from the cranium's centre (`at`), its radii (across, along its
 *             axis, front to back), loops wound round it, ends sticking out
 */
export const JUNE_HAIR = {
  back: { n: 760, kids: 26, r0: 0.017, r1: 0.008, lift: 0.0055, rise: 0.03 },
  fringe: { right: 70, left: 36, kids: 40, part: 0.32, sweepTh: 0.8, sweepY: 0.158, endTh: 1.0, endY: [0.115, 0.04] as [number, number], lift: 0.02, rows: 0.034, dip: 0.012 },
  knot: { at: 0.184, r: [0.08, 0.062, 0.076] as V3, loops: 96, kids: 46, ends: 14 },
};

function groomJune(): Groom {
  const id = 'june';
  const F = FACE[id];
  const S = makeScalp(headExact(id), F.cranium.c);
  const R = rng(0x1a2b3c);
  const K = juneKnot();
  const H = JUNE_HAIR;
  const M = HAIR_MASS.june;
  const B = K.B;
  const X: V3 = [1, 0, 0];
  const Z: V3 = [0, -B[2], B[1]];
  const bunC = K.at(H.knot.at);
  const local = (p: V3): V3 => [bunC[0] + p[0] * X[0] + p[1] * B[0] + p[2] * Z[0], bunC[1] + p[0] * X[1] + p[1] * B[1] + p[2] * Z[1], bunC[2] + p[0] * X[2] + p[1] * B[2] + p[2] * Z[2]];
  const massW = (_u: number, h: number) => ss(M.lo, M.hi, h);

  // ---- the hair drawn up and back into the knot
  const back: Guide[] = [];
  for (const rt of roots(S, juneHairline, H.back.n, R)) {
    const along = vsub(rt.d, [B[0] * vdot(rt.d, B), B[1] * vdot(rt.d, B), B[2] * vdot(rt.d, B)]);
    const t = vnorm(along);
    const rho = 0.2 + 0.1 * R();
    const dEnd = vnorm([B[0] * Math.cos(rho) + t[0] * Math.sin(rho), B[1] * Math.cos(rho) + t[1] * Math.sin(rho), B[2] * Math.cos(rho) + t[2] * Math.sin(rho)]);
    const lift = H.back.lift * (0.7 + 0.6 * R());
    const pts: V3[] = [];
    for (let i = 0; i < 14; i++) {
      const u = i / 13;
      const rise = ss(0.68, 1, u);
      pts.push(S.dir(slerp(rt.d, dEnd, u), 0.0012 + lift * ss(0, 0.3, u) + H.back.rise * rise * rise));
    }
    back.push({ pts });
  }

  // ---- the fringe's two curtains from the part
  const fr = H.fringe;
  const curtain = (n: number, side: 1 | -1): Guide[] => {
    const out: Guide[] = [];
    for (let g = 0; g < n; g++) {
      const v = (g + R()) / n;
      const w = R();
      // (the right curtain's roots run from the part across the forehead; the left's from the part to her left temple)
      const thR = side < 0 ? mix(fr.part - 0.03, -0.62, v) : mix(fr.part + 0.03, 0.74, v);
      const yR = juneHairline(thR) + 0.005 + fr.rows * w;
      // (across the forehead to the temple, falling as it goes: over the brow's tail, clear of its head; then down the
      // side of the face to the cheekbone, the ends curling out)
      const dip = fr.dip * Math.pow(R(), 2.5);
      const thT = side * (fr.sweepTh + 0.07 * R());
      const yT = Math.min(yR - 0.01, fr.sweepY + 0.022 * R() - dip + (side > 0 ? 0.008 : 0));
      const thE = side * (fr.endTh + 0.07 * R() - 0.04 * w);
      const yE = Math.min(yT - 0.02, mix(fr.endY[0], fr.endY[1], Math.pow(R(), 0.8)) + (side > 0 ? 0.012 : 0));
      const lift = fr.lift * (0.75 + 0.5 * R()) * (side > 0 ? 0.8 : 1);
      const ctl: V3[] = [
        [thR, yR, 0.0025 + 0.004 * w],
        [mix(thR, thT, 0.3), mix(yR, yT, 0.26), lift + 0.004 * w],
        [mix(thR, thT, 0.68), mix(yR, yT, 0.66), lift * 0.8],
        [thT, yT, 0.0075],
        [mix(thT, thE, 0.75), mix(yT, yE, 0.5), 0.007],
        [thE, yE, 0.014],
      ];
      out.push({ pts: spline(ctl, 18).map((c) => S.cyl(c[0], c[1], Math.max(0.002, c[2]))), r: dip > 0.004 ? 0.5 : 1 });
    }
    return out;
  };
  const fringe = [...curtain(fr.right, -1), ...curtain(fr.left, 1)];

  // ---- a loose strand in front of each ear
  const ear: Guide[] = [];
  for (const side of [1, -1])
    for (let g = 0; g < 3; g++) {
      const th0 = side * (1.06 + 0.05 * g);
      const y0 = juneHairline(th0) + 0.006;
      const y1 = 0.05 + 0.02 * R();
      const ph = R() * 6.283;
      const pts: V3[] = [];
      for (let i = 0; i < 14; i++) {
        const u = i / 13;
        pts.push(S.cyl(th0 - side * (0.1 * u + 0.025 * Math.sin(u * 5 + ph) * u), mix(y0, y1, u), 0.003 + 0.011 * Math.pow(u, 1.4)));
      }
      ear.push({ pts });
    }

  // ---- wisps at the nape: short ends that escaped the knot, hanging off the hairline
  const nape: Guide[] = [];
  for (let g = 0; g < 11; g++) {
    const th = Math.PI + (g - 5) * 0.15 + (R() - 0.5) * 0.08;
    const p0 = S.cyl(th, juneHairline(th) + 0.007, 0.0015);
    const n0 = S.n(p0);
    const out: V3 = vnorm([n0[0], 0, n0[2]]);
    const len = 0.024 + 0.016 * R();
    const sw = (R() - 0.5) * 0.5;
    const side = vcross(out, [0, 1, 0]);
    const pts: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      pts.push([p0[0] + out[0] * len * 0.35 * u * u + side[0] * len * sw * u, p0[1] - len * u, p0[2] + out[2] * len * 0.35 * u * u + side[2] * len * sw * u]);
    }
    nape.push({ pts, nrm: pts.map(() => out) });
  }

  // ---- the knot: loops wound round it at every tilt, layered
  const kr = H.knot.r;
  const onKnot = (s: V3, k = 1): V3 => local([s[0] * kr[0] * k, s[1] * kr[1] * k, s[2] * kr[2] * k]);
  const radial = (p: V3): V3 => vnorm(vsub(p, bunC));
  const loops: Guide[] = [];
  for (let g = 0; g < H.knot.loops; g++) {
    const tilt = 0.8 * Math.pow(R(), 1.4);
    const psi = R() * 6.283;
    const A = vnorm([Math.tan(tilt) * Math.cos(psi), 1, Math.tan(tilt) * Math.sin(psi)]);
    const e1 = vnorm(vcross(A, Math.abs(A[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]));
    const e2 = vcross(A, e1);
    const o = mix(-0.5, 0.82, R());
    const rho = Math.sqrt(1 - o * o);
    const layer = 0.82 + 0.22 * R();
    const ph0 = R() * 6.283, span = 1.7 + 2.3 * R();
    const pts: V3[] = [];
    for (let i = 0; i < 14; i++) {
      const ph = ph0 + (span * i) / 13;
      const c = Math.cos(ph) * rho, s = Math.sin(ph) * rho;
      pts.push(onKnot([c * e1[0] + s * e2[0] + o * A[0], c * e1[1] + s * e2[1] + o * A[1], c * e1[2] + s * e2[2] + o * A[2]], layer));
    }
    loops.push({ pts, nrm: pts.map(radial) });
  }
  // (ends sticking out of it: off its surface along a tangent, curling out and a little down)
  const ends: Guide[] = [];
  for (let g = 0; g < H.knot.ends; g++) {
    const y = mix(-0.15, 0.95, R());
    const r = Math.sqrt(1 - y * y), ph = R() * 6.283;
    const p0 = onKnot([r * Math.cos(ph), y, r * Math.sin(ph)], 0.92);
    const n0 = radial(p0);
    const t0 = vnorm(vcross(n0, vnorm([R() - 0.5, R() - 0.5, R() - 0.5])));
    const len = 0.024 + 0.026 * R();
    const pts: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      pts.push([p0[0] + t0[0] * len * u + n0[0] * len * 0.45 * u * u, p0[1] + t0[1] * len * u + n0[1] * len * 0.45 * u * u - len * 0.55 * u * u * u, p0[2] + t0[2] * len * u + n0[2] * len * 0.45 * u * u]);
    }
    ends.push({ pts, nrm: pts.map(() => n0) });
  }
  // (the two loose loops slipping out of it, each on its own bone: follow.ts LOCKS loopL, loopR)
  const loose: Guide[] = [
    { pts: spline(([[0.04, -0.006, 0.03], [0.068, -0.004, 0.044], [0.082, -0.016, 0.018], [0.062, -0.022, -0.01]] as V3[]).map(local), 10), bone: 2 },
    { pts: spline(([[-0.045, -0.004, -0.03], [-0.072, 0.006, -0.046], [-0.086, 0.004, -0.03], [-0.07, -0.012, -0.012]] as V3[]).map(local), 10), bone: 3 },
  ].map((g) => ({ ...g, nrm: g.pts.map(radial) }));

  const W0 = 0.00075, W1 = 0.00034;
  const layers: Layer[] = [
    { name: 'back', guides: back, n: H.back.kids, k: 14, r0: H.back.r0, r1: H.back.r1, flat: 0.3, w0: W0, w1: W0 * 0.8, frizz: 0.0016, fly: 0.03, flyR: 1.4, flyLift: 0.01, cut: 0.04, minH: 0.0012, bone: 5, boneW: massW, aoIn: 0.3, aoRoot: 0.75, round: 0.55 },
    { name: 'fringe', guides: fringe, n: fr.kids, k: 18, r0: 0.0085, r1: 0.0022, rPow: 2.2, flat: 0.7, w0: W0 * 1.15, w1: W1 * 1.2, frizz: 0.0022, fly: 0.03, flyR: 1.5, flyLift: 0.004, cut: 0.34, minH: 0.0035, bone: 4, boneW: (u) => ss(0.12, 0.75, u), aoIn: 0.28, aoRoot: 0.7, round: 0.7 },
    { name: 'ear', guides: ear, n: 20, k: 14, r0: 0.005, r1: 0.002, flat: 0.5, w0: W0, w1: W1, frizz: 0.002, fly: 0.05, flyR: 2, cut: 0.3, minH: 0.003, bone: 4, boneW: (u) => ss(0.1, 0.7, u), aoIn: 0.4, aoRoot: 0.8, round: 0.7 },
    { name: 'nape', guides: nape, n: 9, k: 8, r0: 0.006, r1: 0.0015, flat: 0.5, w0: W0 * 0.9, w1: W1, frizz: 0.0025, fly: 0.1, flyR: 2, cut: 0.4, aoIn: 0.4, aoRoot: 0.7, round: 0.6 },
    { name: 'knot', guides: loops, n: H.knot.kids, k: 14, r0: 0.014, r1: 0.009, flat: 0.45, w0: W0, w1: W0 * 0.85, frizz: 0.0018, fly: 0.04, flyR: 1.5, flyLift: 0.008, cut: 0.12, minH: 0.004, bone: 1, aoIn: 0.14, aoRoot: 0.85, round: 0.95 },
    { name: 'ends', guides: ends, n: 12, k: 8, r0: 0.005, r1: 0.0008, rPow: 0.7, flat: 0.7, w0: W0, w1: W1, frizz: 0.003, fly: 0.12, flyR: 2, cut: 0.4, bone: 1, aoIn: 0.45, aoRoot: 0.6, round: 0.7 },
    { name: 'loose', guides: loose, n: 24, k: 12, r0: 0.007, r1: 0.003, flat: 0.7, w0: W0, w1: W1, frizz: 0.002, fly: 0.06, flyR: 1.8, cut: 0.2, bone: 1, boneW: () => 1, aoIn: 0.35, aoRoot: 0.7, round: 0.8 },
  ];
  return { seed: 0x51ed27, scalp: S, layers };
}

// ====================================================================== Felix
/**
 * FELIX_HAIR: Felix's groom.
 *   n        roots tried over the sphere (about half land above the hairline)
 *   side     the sides and back: a lock's strands, its length (shorter still at the hairline: `edge` of it), how flat it lies (rad)
 *   top      the top: strands, length, the lift off the scalp at the root (rad), the comb's heading (rad from the front, − his right)
 *            and how far each lock strays from it (the tousle, rad)
 *   quiff    the front: extra length and lift, its heading once it is up
 */
export const FELIX_HAIR = {
  n: 2300,
  side: { kids: 14, len: 0.015, edge: 0.55, lift: 0.14 },
  top: { kids: 44, len: 0.07, lift: 0.85, comb: -1.9, tousle: 1.5, keep: 0.55 },
  quiff: { kids: 48, len: 0.026, lift: 0.65, comb: -2.5 },
};

function groomFelix(): Groom {
  const id = 'felix';
  const F = FACE[id];
  const S = makeScalp(headExact(id), F.cranium.c);
  const R = rng(0x77aa11);
  const H = FELIX_HAIR;
  const M = HAIR_MASS.felix;
  const side: Guide[] = [], top: Guide[] = [], quiff: Guide[] = [];
  for (const rt of roots(S, felixHairline, H.n, R, 0.001)) {
    const d = rt.d;
    const tp = ss(0.3, 0.62, d[1]);
    const fr = ss(0.15, 0.6, d[2]) * ss(0.3, 0.55, d[1]);
    const len = (mix(H.side.len, H.top.len, tp) + H.quiff.len * fr) * (0.8 + 0.4 * R()) * mix(mix(H.side.edge, 1, ss(0, 0.04, rt.over)), 1, tp);
    const a0 = (mix(H.side.lift, H.top.lift, tp) + H.quiff.lift * fr) * (0.75 + 0.5 * R());
    const psi = mix(H.top.comb, H.quiff.comb, fr) + (R() - 0.5) * H.top.tousle * (1 - 0.5 * fr);
    const cTop: V3 = [Math.sin(psi), 0, Math.cos(psi)];
    // (the sides comb down behind the ear and back in front of it: nothing hangs onto the temples)
    const fz = ss(-0.1, 0.5, d[2]);
    const want = vnorm([mix((R() - 0.5) * 0.25, cTop[0], tp), mix(mix(-1, -0.6, fz), 0, tp), mix(mix(-0.3, -0.8, fz), cTop[2], tp)]);
    // (fewer, fatter locks on top: `keep` of the roots there)
    if (tp > 0.5 && rt.over > 0.02 && R() > H.top.keep) continue;
    const k = tp > 0.5 ? 9 : 5;
    // (the top's locks curl over to their tips; the front's stay up, leaning back off the forehead)
    const curl = tp > 0.5 ? mix(1.9 + 0.5 * R(), 0.9 + 0.3 * R(), fr) : 1;
    const pts: V3[] = [];
    let p = vadd(rt.p, S.n(rt.p), 0.0005);
    pts.push(p);
    for (let i = 1; i < k; i++) {
      const s = (i - 0.5) / (k - 1);
      const n = S.n(p);
      const t = vnorm(vsub(want, [n[0] * vdot(want, n), n[1] * vdot(want, n), n[2] * vdot(want, n)]));
      const a = a0 * (1 - curl * s);
      const st = len / (k - 1);
      // (the front grows UP off the hairline, not out along the forehead's normal: a quiff, not a peak over the brow)
      const up = fr > 0 ? vnorm([n[0] * (1 - 0.75 * fr), n[1] * (1 - 0.75 * fr) + 0.73 * fr, n[2] * (1 - 0.75 * fr) - 0.18 * fr]) : n;
      p = [p[0] + (t[0] * Math.cos(a) + up[0] * Math.sin(a)) * st, p[1] + (t[1] * Math.cos(a) + up[1] * Math.sin(a)) * st, p[2] + (t[2] * Math.cos(a) + up[2] * Math.sin(a)) * st];
      const h = S.h(p);
      if (h < 0.0012) p = vadd(p, n, 0.0012 - h);
      pts.push(p);
    }
    // (a soft hairline: the locks thin toward it)
    (fr > 0.5 ? quiff : tp > 0.5 ? top : side).push({ pts, r: mix(0.6, 1, ss(0, 0.03, rt.over)) });
  }
  const W0 = 0.0008, W1 = 0.00036;
  const massW = (_u: number, h: number) => ss(M.lo, M.hi, h);
  const layers: Layer[] = [
    { name: 'side', guides: side, n: H.side.kids, k: 5, r0: 0.0105, r1: 0.006, flat: 0.3, w0: W0, w1: W1 * 1.2, frizz: 0.0012, fly: 0.02, flyR: 1.3, cut: 0.3, minH: 0.001, aoIn: 0.35, aoRoot: 0.6, round: 0.5 },
    { name: 'top', guides: top, n: H.top.kids, k: 9, r0: 0.018, r1: 0.005, rPow: 1.2, flat: 0.55, w0: W0, w1: W1, frizz: 0.003, fly: 0.04, flyR: 1.6, flyLift: 0.004, cut: 0.22, minH: 0.001, bone: 2, boneW: massW, aoIn: 0.25, aoRoot: 0.55, round: 0.85 },
    { name: 'quiff', guides: quiff, n: H.quiff.kids, k: 10, r0: 0.017, r1: 0.005, rPow: 1.2, flat: 0.6, w0: W0, w1: W1, frizz: 0.003, fly: 0.04, flyR: 1.6, flyLift: 0.004, cut: 0.22, minH: 0.001, bone: 1, boneW: (u) => 0.85 * ss(0.15, 0.9, u), aoIn: 0.25, aoRoot: 0.55, round: 0.85 },
  ];
  return { seed: 0x2f61c9, scalp: S, layers };
}

/** each character's groom (none: the sculpted shell, sculpt.ts HAIR) */
export const GROOMS: Partial<Record<CharId, () => Groom>> = { june: groomJune, felix: groomFelix };

// ====================================================================== stubble
/**
 * FELIX_STUBBLE: his short beard as hairs (hair.ts buildStubble) on the face's skin: `n` hairs `len` long (head units), over
 * the upper lip (to `nose` under the nose's tip), the chin, and along the jaw up toward the sideburns under a line rising
 * `rise` per unit out from the mouth's corner; clear of the lips (`lip`: the clear oval's half-height, its half-width
 * × the mouth's), soft at its upper edge (`soft`), `cheek` of the chin's density out on the cheeks, thinning where the skin
 * turns under the jaw
 */
export const FELIX_STUBBLE = { n: 10000, len: [0.0015, 0.003] as [number, number], w: 0.00036, color: 0x241812, nose: 0.014, rise: 0.62, lip: 0.0125, lipW: 1.2, soft: 0.024, cheek: 0.5 };
/** a character's stubble (none: clean-shaven, or `&toyhair=shell`) */
export function stubbleOf(id: CharId): StubbleSpec | null {
  if (id !== 'felix') return null;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyhair') === 'shell') return null;
  const K = FELIX_STUBBLE;
  const A = faceAnchors(id);
  const hw = FACE[id].mouth.hw;
  const my = A.mouth[1], ny = A.nose[1];
  return {
    n: K.n,
    len: K.len,
    w: K.w,
    color: K.color,
    seed: 0x5b0b1e,
    droop: 0.55,
    stray: 0.5,
    density: (p, n) => {
      const ax = Math.abs(p[0]);
      const out = ss(hw * 0.95, hw * 1.45, ax);
      const top = mix(ny - K.nose, my + 0.004 + Math.max(0, ax - hw * 1.15) * K.rise, out);
      const lips = ss(1.0, 1.45, Math.hypot(p[0] / (hw * K.lipW), (p[1] - my) / K.lip));
      return ss(0, K.soft, top - p[1]) * lips * ss(-0.8, -0.3, n[1]) * ss(-0.035, -0.005, p[2]) * ss(-0.02, 0.0, p[1]) * mix(1, K.cheek, out * ss(0.0, 0.03, p[1] - my + 0.02));
    },
  };
}
