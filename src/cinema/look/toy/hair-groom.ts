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
 *           above her brow, a smaller one to her left; a soft edge of short fine locks down the temple and the sideburn
 *           (nothing loose over the cheek), wisps at the nape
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
// (r3:cast: Okafor's crop a soft grey)
export const HAIR_COLOR: Partial<Record<CharId, number>> = { june: 0x1a1310, felix: 0x231914, okafor: 0x8a857f, ada: 0x1c1410 };

// ====================================================================== hairlines (the height the hair starts at, by azimuth)
/**
 * JUNE_HAIRLINE: her forehead's height over the brows at the middle (head units), how much lower the line is by the brows'
 * tails, how far the sideburn comes down in front of the ear, how far the line comes forward over the temple between the
 * fringe and the sideburn (`temple`: no bare notch there), and how much it wanders (`ragged`: no ruled edge)
 */
export const JUNE_HAIRLINE = { forehead: 0.05, sides: 0.026, burn: 0.03, temple: 0.01, ragged: 0.003 };
/** June: a high forehead, down to the top of the ear at the temples, over the ear, low at the nape */
export function juneHairline(th: number) {
  // (measured off the face, rig.ts FACE: `forehead` over the brows at the front, a little lower toward the temples, down to
  // just over the ear's top, behind the ear, and round the skull's base at the nape)
  const F = FACE.june;
  const at = Math.abs(th);
  const earTh = Math.atan2(F.ear.c[0], F.ear.c[2] + 0.02);
  const temple = F.ear.c[1] + 0.018, behind = F.ear.c[1] - 0.05, nape = F.cranium.c[1] - F.cranium.r[1] * 0.93;
  const front = F.brow.y + JUNE_HAIRLINE.forehead - JUNE_HAIRLINE.sides * ss(0.05, 0.75, at);
  // (a sideburn in front of the ear, down to the ear's middle: no bare temple between the fringe and the ear)
  const burn = JUNE_HAIRLINE.burn * Math.exp(-(((at - (earTh - 0.2)) / 0.13) ** 2)) + JUNE_HAIRLINE.temple * Math.exp(-(((at - 0.95) / 0.18) ** 2));
  // (the line wanders a few mm from the part to the ear; clean behind the ear and at the nape)
  const ragged = JUNE_HAIRLINE.ragged * (Math.sin(th * 9 + 1.3) + 0.7 * Math.sin(th * 23 + 0.4) + 0.4 * Math.sin(th * 41 + 2.2)) * (1 - ss(earTh - 0.1, earTh + 0.25, at));
  return ragged + front + (temple - front) * ss(0.7, 1.08, at) - burn + 0.014 * Math.exp(-(((at - earTh) / 0.2) ** 2)) + (behind - temple) * ss(earTh + 0.2, earTh + 0.58, at) + (nape - behind) * ss(earTh + 0.63, earTh + 1.28, at);
}
/** how much Felix's line wanders (1 was a sawtooth in his closes; the baby hairs, HAIRLINE_FUZZ, make the edge irregular now) */
export const FELIX_RAGGED = 0.3;
/** Felix: a square front, the temples a little back, a sideburn in front of each ear, clear of the ear, low at the nape */
export function felixHairline(th: number) {
  const at = Math.abs(th);
  // (irregular: it wanders a few mm, so the front is no ruled edge)
  // (at the front: round the ears and the nape the line is clean)
  const ragged = FELIX_RAGGED * (0.005 * Math.sin(th * 9 + 1.3) + 0.0035 * Math.sin(th * 23 + 0.4) + 0.002 * Math.sin(th * 41 + 2.2)) * (1 - 0.8 * ss(0.7, 1.15, at));
  // (the line was drawn on the toy's head (brows at 0.177, the ear's top at 0.137, the skull's base at 0.012): it rides the
  // face's own brows, ears and skull, rig.ts FACE, so a re-sculpted head keeps a clean line round the ears and the nape)
  const F = FACE.felix;
  const dB = F.brow.y - 0.177, dE = F.ear.c[1] + F.ear.r[1] - 0.137, dN = F.cranium.c[1] - F.cranium.r[1] - 0.012;
  const fit = dB + (dE - dB) * ss(0.5, 1.5, at) + (dN - dE) * ss(1.7, 2.9, at);
  return fit + ragged + 0.1 + 0.118 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + 0.03 * Math.exp(-(((at - 0.62) / 0.2) ** 2)) - 0.03 * Math.exp(-(((at - 1.3) / 0.1) ** 2));
}
/**
 * r3:cast. Okafor: Felix's line on his own head, the front a centimetre higher and receded in a soft M at the temples (`m` up
 * at azimuth `mAt`), a short sideburn, clean round the ears and the nape
 */
export const OKAFOR_HAIRLINE = { front: 0.012, m: 0.04, mAt: 0.66, mW: 0.28, burn: 0.024 };
export function okaforHairline(th: number) {
  const at = Math.abs(th), K = OKAFOR_HAIRLINE;
  const ragged = (0.0014 * Math.sin(th * 9 + 0.7) + 0.0008 * Math.sin(th * 23 + 1.9)) * (1 - 0.8 * ss(0.7, 1.15, at));
  const F = FACE.okafor;
  const dB = F.brow.y - 0.177, dE = F.ear.c[1] + F.ear.r[1] - 0.137, dN = F.cranium.c[1] - F.cranium.r[1] - 0.012;
  const fit = dB + (dE - dB) * ss(0.5, 1.5, at) + (dN - dE) * ss(1.7, 2.9, at);
  return fit + ragged + 0.1 + 0.118 * Math.cos(th) + 0.02 * Math.cos(2 * th) + K.front * Math.exp(-((at / 0.5) ** 2)) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + K.m * Math.exp(-(((at - K.mAt) / K.mW) ** 2)) - K.burn * Math.exp(-(((at - 1.3) / 0.1) ** 2));
}
/** r3:cast. Ada: a child's round hairline, a high forehead, down in front of the ear, over it, low at the nape (June's line on her own head, no fringe or sideburn) */
export function adaHairline(th: number) {
  const F = FACE.ada;
  const at = Math.abs(th);
  const earTh = Math.atan2(F.ear.c[0], F.ear.c[2] + 0.02);
  const temple = F.ear.c[1] + 0.02, behind = F.ear.c[1] - 0.045, nape = F.cranium.c[1] - F.cranium.r[1] * 0.93;
  const front = F.brow.y + ADA_HAIR.forehead - 0.02 * ss(0.05, 0.75, at);
  const ragged = 0.0015 * (Math.sin(th * 9 + 2.1) + 0.6 * Math.sin(th * 23 + 0.9)) * (1 - ss(earTh - 0.1, earTh + 0.25, at));
  return ragged + front + (temple - front) * ss(0.7, 1.08, at) - 0.012 * Math.exp(-(((at - (earTh - 0.2)) / 0.13) ** 2)) + 0.012 * Math.exp(-(((at - earTh) / 0.2) ** 2)) + (behind - temple) * ss(earTh + 0.2, earTh + 0.58, at) + (nape - behind) * ss(earTh + 0.63, earTh + 1.28, at);
}
export const HAIRLINE: Partial<Record<CharId, (th: number) => number>> = { june: juneHairline, felix: felixHairline, okafor: okaforHairline, ada: adaHairline };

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
 *   fringe    the two curtains from the part: locks each side, strands a lock; `part` the part's azimuth (high on her
 *             left); each lock sweeps away from the part by about `reach` rad (right, left; never past `endTh`) and ends
 *             in a soft tip between over[0] and over[1] above the brow's height, never on the eye; `thin` of them would be
 *             thin separate strands that go on past the eye's outer corner (0: a lone strand over bare skin reads as a pen
 *             scratch); `lift` the swoop off the forehead; `rows` how far back from the hairline the roots go
 *   temple    the soft edge of the hairline from under the fringe down the temple, the sideburn and over the ear: `n`
 *             short locks a side of `kids` fine strands, rooted from azimuth `from` to just behind the ear, combed down
 *             and back toward the ear, `len` long (shorter over the ear by `ear`), bowing `fwd` rad toward the face and
 *             turning `back` rad toward the ear at the tip. They stay within about a centimetre of the hairline: tufts, not
 *             lines down the cheek
 *   knot      the bun: its centre's height along its axis from the cranium's centre (`at`), its radii (across, along its
 *             axis, front to back), loops wound round it, ends sticking out
 */
export const JUNE_HAIR = {
  back: { n: 760, kids: 26, r0: 0.017, r1: 0.008, lift: 0.0055, rise: 0.03 },
  fringe: { right: 96, left: 42, kids: 64, part: 0.34, reach: [0.95, 0.62] as [number, number], endTh: 1.0, over: [0.02, 0.04] as [number, number], thin: 0, lift: 0.021, rows: 0.034, locks: [4, 3] as [number, number], clump: 0.6, cheek: [0.13, -0.006, 0.1] as V3 },
  temple: { n: 130, kids: 22, from: 0.52, len: [0.014, 0.03] as [number, number], ear: 0.3, fwd: 0.04, back: 0.07 },
  knot: { at: 0.19, r: [0.075, 0.069, 0.073] as V3, loops: 100, kids: 46, ends: 20, tilt: 0.4, pitch: 0.3 },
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
  const browY = F.brow.y;
  // (the eye's outer corner, as an azimuth: past it a lock may fall beside the eye; before it, it ends above the brow)
  const eyeOut = Math.atan2(F.eye.x + F.eye.r * 0.95, 0.09);
  const curtain = (n: number, side: 1 | -1): Guide[] => {
    const out: Guide[] = [];
    // (the right curtain's roots run from the part across the forehead; the left's from the part to her left temple)
    const rootAz = (v: number) => (side < 0 ? mix(fr.part - 0.03, -0.6, v) : mix(fr.part + 0.03, 0.74, v));
    // (a few broad soft locks a curtain (`locks`): every strand's tip leans `clump` of the way to its lock's tip, and a lock
    // shares its lift, so the fringe has body and reads as grouped locks, not a flat sheet)
    const nl = side < 0 ? fr.locks[0] : fr.locks[1];
    const lk = Array.from({ length: nl }, () => ({ reach: 0.8 + 0.35 * R(), over: R(), lift: 0.85 + 0.3 * R(), off: (R() - 0.5) * 0.3 }));
    for (let g = 0; g < n; g++) {
      const v = (g + R()) / n;
      const w = R();
      const li = Math.min(nl - 1, Math.max(0, Math.floor(v * nl + (R() - 0.5) * 0.5)));
      const L = lk[li];
      const thR = rootAz(v);
      const yR = juneHairline(thR) + 0.004 + fr.rows * w;
      // (each lock sweeps away from the part and down, to its own tip: above the brow, never on the eye; the odd thin one
      // (`thin`) goes on past the eye's corner and falls beside it)
      const thin = R() < fr.thin;
      const reach = (side < 0 ? fr.reach[0] : fr.reach[1]) * (0.55 + 0.6 * R()) + (thin ? 0.25 : 0);
      // (a full lock stops short of the eye's corner; only a thin strand goes past it)
      const thE = side * Math.min(thin ? fr.endTh : eyeOut - 0.03, side * thR + reach);
      const past = ss(eyeOut + 0.02, eyeOut + 0.2, Math.abs(thE));
      const yE = Math.min(yR - 0.012, browY + fr.over[0] + (fr.over[1] - fr.over[0]) * R() - past * (0.02 + 0.05 * R()) * (thin ? 1.4 : 1));
      // (the lock's own tip; the right curtain's last lock goes on past the eye's corner and down beside the eye, its tip
      // turning in toward the cheekbone (`cheek`: how far past the corner, its height from the eye's, the bow out on the way))
      const outer = side < 0 && li === nl - 1;
      const thRc = rootAz((li + 0.5 + L.off) / nl);
      const thEc = outer ? side * (eyeOut + fr.cheek[0]) : side * Math.min(eyeOut - 0.03, side * thRc + (side < 0 ? fr.reach[0] : fr.reach[1]) * 0.85 * L.reach);
      const yEc = outer ? F.eye.y + fr.cheek[1] : browY + fr.over[0] + (fr.over[1] - fr.over[0]) * L.over;
      const c = fr.clump * (0.75 + 0.25 * R());
      const thT = mix(thE, thEc, c);
      const yT = Math.min(yR - 0.012, mix(yE, yEc, c));
      const bow = outer ? side * fr.cheek[2] * c : 0;
      const lift = fr.lift * L.lift * (0.85 + 0.3 * R()) * (side > 0 ? 0.8 : 1);
      const ctl: V3[] = [
        [thR, yR, 0.002 + 0.004 * w],
        // (the strands gather late: side by side off the root, into their lock toward the tip: no rolls)
        [mix(thR, mix(thE, thT, 0.25), 0.3) + bow * 0.5, mix(yR, mix(yE, yT, 0.25), 0.2), lift + 0.003 * w],
        [mix(thR, mix(thE, thT, 0.6), 0.7) + bow, mix(yR, mix(yE, yT, 0.6), 0.62), lift * (outer ? 0.5 : 0.8)],
        [thT, yT, (outer ? 0.004 : 0.0055) + 0.004 * R()],
      ];
      // (a thin strand is never drawn alone over the skin)
      if (!thin) out.push({ pts: spline(ctl, 14).map((c) => S.cyl(c[0], c[1], Math.max(0.002, c[2]))), r: 0.75 + 0.5 * R() });
    }
    return out;
  };
  const fringe = [...curtain(fr.right, -1), ...curtain(fr.left, 1)];

  // ---- the temple's soft edge: short fine locks off the hairline from under the fringe down the temple and the sideburn
  // and over the ear, combed down and back toward the ear (no long strand down the cheek: within a centimetre of the line)
  const temple: Guide[] = [];
  const earTh = Math.atan2(F.ear.c[0], F.ear.c[2] + 0.02);
  const tp = H.temple;
  for (const side of [1, -1])
    for (let g = 0; g < tp.n; g++) {
      // (rooted at random along the line, each its own length and turn: evenly spaced equal tufts read as a braid)
      const a0 = mix(tp.from, earTh + 0.28, R());
      // (short where it comes out from under the fringe, full down the temple and the sideburn, short again over the ear)
      const e = ss(earTh - 0.2, earTh - 0.02, a0);
      const len = mix(tp.len[0], tp.len[1], R()) * (0.45 + 0.55 * ss(tp.from, tp.from + 0.25, a0)) * mix(1, tp.ear, e);
      const yR = juneHairline(side * a0) + 0.003 + 0.011 * R();
      const bow = tp.fwd * (0.3 + 0.9 * R()) * (1 - e), back = tp.back * (-0.4 + 1.8 * R());
      const ph = R() * 6.283;
      const pts: V3[] = [];
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        pts.push(S.cyl(side * (a0 - bow * Math.sin(Math.PI * u) + back * u * u + 0.012 * Math.sin(u * 4 + ph) * u), yR - len * u * (1 - 0.2 * u), 0.0018 + 0.003 * Math.sin(Math.PI * u) + 0.002 * u));
      }
      temple.push({ pts, r: 0.7 + 0.6 * R() });
    }

  // ---- wisps at the nape: thin ends that escaped the knot, hanging off the hairline behind the ears and at the back
  const nape: Guide[] = [];
  for (let g = 0; g < 18; g++) {
    const th = Math.PI + (g - 8.5) * 0.115 + (R() - 0.5) * 0.14;
    const p0 = S.cyl(th, juneHairline(th) + 0.006, 0.0015);
    const n0 = S.n(p0);
    const out: V3 = vnorm([n0[0], 0, n0[2]]);
    // (short: a soft fringe of ends under the hairline, none a cord down the neck)
    const len = 0.01 + 0.018 * R();
    const sw = (R() - 0.5) * 0.9;
    const side = vcross(out, [0, 1, 0]);
    const pts: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      // (each curls its own way, none straight down)
      const cv = sw * (u + 0.5 * Math.sin(u * 3.1));
      pts.push([p0[0] + out[0] * len * 0.3 * u * u + side[0] * len * cv, p0[1] - len * u, p0[2] + out[2] * len * 0.3 * u * u + side[2] * len * cv]);
    }
    nape.push({ pts, nrm: pts.map(() => out) });
  }

  // ---- the knot: loops wound round it at every tilt, layered
  const kr = H.knot.r;
  const onKnot = (s: V3, k = 1): V3 => local([s[0] * kr[0] * k, s[1] * kr[1] * k, s[2] * kr[2] * k]);
  const radial = (p: V3): V3 => vnorm(vsub(p, bunC));
  const loops: Guide[] = [];
  for (let g = 0; g < H.knot.loops; g++) {
    // (a coil: the loops wind one way round the knot's axis, a little tilted (`tilt`), each climbing or dropping a little
    // (`pitch`); at every tilt it was a ball of fuzz)
    const tilt = H.knot.tilt * Math.pow(R(), 1.2);
    const psi = R() * 6.283;
    const A = vnorm([Math.tan(tilt) * Math.cos(psi), 1, Math.tan(tilt) * Math.sin(psi)]);
    const e1 = vnorm(vcross(A, Math.abs(A[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]));
    const e2 = vcross(A, e1);
    const o0 = mix(-0.5, 0.96, R());
    const pitch = (R() - 0.5) * H.knot.pitch;
    const layer = 0.88 + 0.16 * R();
    const ph0 = R() * 6.283, span = 2.4 + 2.4 * R();
    const pts: V3[] = [];
    for (let i = 0; i < 14; i++) {
      const ph = ph0 + (span * i) / 13;
      const o = Math.max(-0.6, Math.min(0.98, o0 + pitch * (i / 13 - 0.5)));
      const rho = Math.sqrt(1 - o * o);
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
    const len = 0.02 + 0.022 * R();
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
    { name: 'fringe', guides: fringe, n: fr.kids, k: 14, r0: 0.0092, r1: 0.0064, rPow: 1.5, flat: 0.4, w0: W0 * 0.66, w1: W1 * 0.28, frizz: 0.0034, frizzN: 0.9, fly: 0.004, flyR: 1.2, flyLift: 0.002, cut: 0.55, minH: 0.003, bone: 4, boneW: (u) => ss(0.12, 0.75, u), aoIn: 0.45, aoRoot: 0.92, round: 0.6 },
    { name: 'temple', guides: temple, n: tp.kids, k: 10, r0: 0.006, r1: 0.0058, flat: 0.35, w0: W0 * 0.62, w1: W1 * 0.28, frizz: 0.003, frizzN: 0.8, cut: 0.5, minH: 0.0016, aoIn: 0.45, aoRoot: 0.9, round: 0.6 },
    { name: 'nape', guides: nape, n: 18, k: 8, r0: 0.0055, r1: 0.005, flat: 0.4, w0: W0 * 0.62, w1: W1 * 0.3, frizz: 0.003, cut: 0.7, aoIn: 0.4, aoRoot: 0.7, round: 0.6 },
    { name: 'knot', guides: loops, n: H.knot.kids, k: 14, r0: 0.014, r1: 0.009, flat: 0.45, w0: W0, w1: W0 * 0.85, frizz: 0.0022, fly: 0.025, flyR: 1.5, flyLift: 0.008, cut: 0.2, minH: 0.004, bone: 1, aoIn: 0.14, aoRoot: 0.85, round: 0.95 },
    { name: 'ends', guides: ends, n: 30, k: 8, r0: 0.008, r1: 0.0065, flat: 0.7, w0: W0 * 0.66, w1: W1 * 0.3, frizz: 0.004, fly: 0.03, flyR: 1.4, cut: 0.65, bone: 1, aoIn: 0.45, aoRoot: 0.6, round: 0.7 },
    { name: 'loose', guides: loose, n: 70, k: 12, r0: 0.012, r1: 0.009, flat: 0.6, w0: W0 * 0.7, w1: W1 * 0.4, frizz: 0.003, fly: 0.02, flyR: 1.4, cut: 0.45, bone: 1, boneW: () => 1, aoIn: 0.35, aoRoot: 0.7, round: 0.8 },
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
  top: { kids: 44, len: 0.062, lift: 0.8, comb: -1.9, tousle: 1.5, keep: 0.55 },
  quiff: { kids: 48, len: 0.026, lift: 0.65, comb: -2.5 },
  // (the front hairline's own fine locks: `n` small locks of `kids` fine strands rooted within `rows` of the line out to
  // azimuth `to`, growing up and back `len`, so the big locks' round roots never draw the edge as teeth)
  edge: { n: 300, kids: 16, len: [0.012, 0.024] as [number, number], rows: 0.007, to: 0.95, r0: 0.0034 },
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
    const len = (mix(H.side.len, H.top.len, tp) + H.quiff.len * fr) * (0.86 + 0.24 * R()) * mix(mix(H.side.edge, 1, ss(0, 0.04, rt.over)), 1, tp);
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
    const curl = tp > 0.5 ? mix(2.1 + 0.5 * R(), 1.05 + 0.3 * R(), fr) : 1;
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
    // (… and a lock is no wider at its root than its root is above the line: a big lock's round root below the line drew
    // the edge as teeth)
    (fr > 0.5 ? quiff : tp > 0.5 ? top : side).push({ pts, r: Math.min(mix(0.6, 1, ss(0, 0.03, rt.over)), (rt.over + 0.003) / (tp > 0.5 ? 0.017 : 0.0105)) });
  }
  // ---- the front hairline's fine locks
  const edge: Guide[] = [];
  for (let g = 0; g < H.edge.n; g++) {
    const th = (((g + R()) / H.edge.n) * 2 - 1) * H.edge.to;
    const fade = 1 - ss(H.edge.to - 0.3, H.edge.to, Math.abs(th));
    const len = mix(H.edge.len[0], H.edge.len[1], R()) * mix(0.5, 1, fade);
    const psi = H.quiff.comb + (R() - 0.5) * 1.2;
    const want: V3 = [Math.sin(psi), 0, Math.cos(psi)];
    let p = S.cyl(th, felixHairline(th) + 0.0005 + H.edge.rows * R(), 0.0005);
    const pts: V3[] = [p];
    const a0 = 0.95 * (0.75 + 0.5 * R());
    for (let i = 1; i < 6; i++) {
      const s = (i - 0.5) / 5;
      const n = S.n(p);
      const t = vnorm(vsub(want, [n[0] * vdot(want, n), n[1] * vdot(want, n), n[2] * vdot(want, n)]));
      const a = a0 * (1 - 1.1 * s);
      const up = vnorm([n[0] * 0.25, n[1] * 0.25 + 0.73, n[2] * 0.25 - 0.18]);
      const st = len / 5;
      p = [p[0] + (t[0] * Math.cos(a) + up[0] * Math.sin(a)) * st, p[1] + (t[1] * Math.cos(a) + up[1] * Math.sin(a)) * st, p[2] + (t[2] * Math.cos(a) + up[2] * Math.sin(a)) * st];
      const h = S.h(p);
      if (h < 0.0012) p = vadd(p, n, 0.0012 - h);
      pts.push(p);
    }
    edge.push({ pts });
  }
  const W0 = 0.0008, W1 = 0.00036;
  const massW = (_u: number, h: number) => ss(M.lo, M.hi, h);
  const layers: Layer[] = [
    { name: 'edge', guides: edge, n: H.edge.kids, k: 6, r0: H.edge.r0, r1: H.edge.r0 * 0.8, flat: 0.4, w0: W0 * 0.6, w1: W1 * 0.4, frizz: 0.002, cut: 0.5, minH: 0.001, bone: 1, boneW: (u) => 0.5 * ss(0.2, 1, u), aoIn: 0.35, aoRoot: 0.7, round: 0.6 },
    { name: 'side', guides: side, n: H.side.kids, k: 5, r0: 0.0105, r1: 0.006, flat: 0.3, w0: W0, w1: W1 * 1.2, frizz: 0.0012, fly: 0.02, flyR: 1.3, cut: 0.3, minH: 0.001, aoIn: 0.35, aoRoot: 0.6, round: 0.5 },
    { name: 'top', guides: top, n: H.top.kids, k: 9, r0: 0.018, r1: 0.005, rPow: 1.2, flat: 0.55, w0: W0, w1: W1, frizz: 0.003, fly: 0.04, flyR: 1.6, flyLift: 0.004, cut: 0.22, minH: 0.001, bone: 2, boneW: massW, aoIn: 0.25, aoRoot: 0.55, round: 0.85 },
    { name: 'quiff', guides: quiff, n: H.quiff.kids, k: 10, r0: 0.017, r1: 0.005, rPow: 1.2, flat: 0.6, w0: W0, w1: W1, frizz: 0.003, fly: 0.04, flyR: 1.6, flyLift: 0.004, cut: 0.22, minH: 0.001, bone: 1, boneW: (u) => 0.85 * ss(0.15, 0.9, u), aoIn: 0.25, aoRoot: 0.55, round: 0.85 },
  ];
  return { seed: 0x2f61c9, scalp: S, layers };
}

// ====================================================================== Okafor (r3:cast)
/**
 * OKAFOR_HAIR: a close grey crop. `n` roots tried over the sphere (about half land above his hairline), `kids` hairs a
 * root, `len` long (head units; shorter at the hairline by `edge`), standing `lift` rad off the scalp and combed forward and
 * down; rigid on the head (no lock bones)
 */
export const OKAFOR_HAIR = { n: 6400, kids: 12, len: [0.0055, 0.008] as [number, number], edge: 0.55, lift: 0.5 };
function groomOkafor(): Groom {
  const id = 'okafor';
  const F = FACE[id];
  const S = makeScalp(headExact(id), F.cranium.c);
  const R = rng(0x0caf02);
  const H = OKAFOR_HAIR;
  const crop: Guide[] = [];
  for (const rt of roots(S, okaforHairline, H.n, R, 0.001)) {
    const d = rt.d;
    const len = mix(H.len[0], H.len[1], R()) * mix(H.edge, 1, ss(0, 0.03, rt.over));
    const a0 = H.lift * (0.7 + 0.6 * R());
    // (combed forward on top, down at the sides and the back)
    const tp = ss(0.3, 0.7, d[1]);
    const want = vnorm([(R() - 0.5) * 0.5, mix(-1, -0.1, tp), mix(-0.2, 1, tp) + (R() - 0.5) * 0.4]);
    const k = 4;
    const pts: V3[] = [];
    let p = vadd(rt.p, S.n(rt.p), 0.0004);
    pts.push(p);
    for (let i = 1; i < k; i++) {
      const s = (i - 0.5) / (k - 1);
      const n = S.n(p);
      const t = vnorm(vsub(want, [n[0] * vdot(want, n), n[1] * vdot(want, n), n[2] * vdot(want, n)]));
      const a = a0 * (1 - 0.8 * s);
      const st = len / (k - 1);
      p = [p[0] + (t[0] * Math.cos(a) + n[0] * Math.sin(a)) * st, p[1] + (t[1] * Math.cos(a) + n[1] * Math.sin(a)) * st, p[2] + (t[2] * Math.cos(a) + n[2] * Math.sin(a)) * st];
      const h = S.h(p);
      if (h < 0.001) p = vadd(p, n, 0.001 - h);
      pts.push(p);
    }
    crop.push({ pts, r: mix(0.6, 1, ss(0, 0.03, rt.over)) });
  }
  const layers: Layer[] = [{ name: 'crop', guides: crop, n: H.kids, k: 4, r0: 0.0075, r1: 0.0065, flat: 0.3, w0: 0.0008, w1: 0.00045, frizz: 0.0014, fly: 0.02, flyR: 1.2, cut: 0.3, minH: 0.0008, aoIn: 0.3, aoRoot: 0.5, round: 0.5 }];
  return { seed: 0x0caf71, scalp: S, layers };
}

// ====================================================================== Ada (r3:cast)
/**
 * ADA_HAIR: her hair parted in the middle and drawn up each side to a round puff.
 *   forehead  the hairline's height over the brows at the middle (head units)
 *   puff      each puff: its direction from the cranium's centre (`dir`, the left one; mirrored), its radius `r`, how far its
 *             centre stands off the scalp (`out` × r), `n` curly locks of `kids` hairs growing out of its middle, `curl` their
 *             wander (rad), `core` the cap's ball inside it (× r; sculpt.ts hairCap)
 *   back      the hair drawn over the scalp to the puff on its side: `n` roots tried over the sphere, `kids` hairs a lock,
 *             its radius root → puff, `lift` off the scalp
 */
export const ADA_HAIR = {
  forehead: 0.052,
  puff: { dir: [0.6, 0.76, -0.25] as V3, r: 0.056, out: 0.62, n: 190, kids: 60, curl: 1.1, core: 0.8 },
  back: { n: 760, kids: 22, r0: 0.016, r1: 0.008, lift: 0.0045 },
};
/** Ada's puffs (head space): each one's unit direction from the cranium's centre, its foot on the scalp, its centre and radius */
export function adaPuffs(): { d: V3; foot: V3; c: V3; r: number }[] {
  const F = FACE.ada, P = ADA_HAIR.puff;
  const S = makeScalp(headExact('ada'), F.cranium.c);
  return [1, -1].map((s) => {
    const d = vnorm([P.dir[0] * s, P.dir[1], P.dir[2]]);
    const foot = S.dir(d);
    return { d, foot, c: vadd(foot, d, P.r * P.out), r: P.r };
  });
}
function groomAda(): Groom {
  const id = 'ada';
  const F = FACE[id];
  const S = makeScalp(headExact(id), F.cranium.c);
  const R = rng(0x0ada01);
  const H = ADA_HAIR;
  const puffs = adaPuffs();
  const back: Guide[] = [], puff: Guide[] = [];
  for (const rt of roots(S, adaHairline, H.back.n, R)) {
    // (to the puff on its own side; the middle strip splits at the part)
    const P = puffs[rt.p[0] >= 0 ? 0 : 1];
    const lift = H.back.lift * (0.7 + 0.6 * R());
    const pts: V3[] = [];
    const K = 10;
    for (let i = 0; i < K; i++) {
      const u = i / (K - 1);
      const d = slerp(rt.d, P.d, u * 0.94);
      const p = S.dir(d, 0.0006 + lift * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 0.012 * ss(0.8, 1, u));
      pts.push(p);
    }
    pts.push(vadd(P.foot, P.d, 0.016));
    back.push({ pts, r: mix(0.6, 1, ss(0, 0.03, rt.over)) });
  }
  for (const P of puffs) {
    for (let i = 0; i < H.puff.n; i++) {
      // (a jittered Fibonacci sphere of locks out of the puff's middle; none down into the head)
      const y = 1 - (2 * (i + 0.5)) / H.puff.n;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const ph = i * GOLDEN;
      let d = vnorm([rr * Math.cos(ph) + (R() - 0.5) * 0.2, y + (R() - 0.5) * 0.2, rr * Math.sin(ph) + (R() - 0.5) * 0.2]);
      if (vdot(d, P.d) < -0.55) continue;
      const pts: V3[] = [];
      const K = 8;
      const ax = vnorm(vcross(d, [0.3, 0.9, 0.2]));
      const tw = (R() - 0.5) * 2 * H.puff.curl;
      const len = P.r * (0.9 + 0.1 * R());
      for (let k = 0; k < K; k++) {
        const u = k / (K - 1);
        // (each lock leans round as it grows: a soft curl, so the ball is a cloud, not a burst of spokes)
        const a = tw * u * u;
        const dd = vnorm([d[0] * Math.cos(a) + ax[0] * Math.sin(a), d[1] * Math.cos(a) + ax[1] * Math.sin(a), d[2] * Math.cos(a) + ax[2] * Math.sin(a)]);
        let p = vadd(P.c, dd, len * (0.25 + 0.75 * u));
        const h = S.h(p);
        if (h < 0.002) p = vadd(p, S.n(p), 0.002 - h);
        pts.push(p);
      }
      puff.push({ pts, r: 1 });
    }
  }
  const W0 = 0.0008, W1 = 0.00036;
  const layers: Layer[] = [
    { name: 'back', guides: back, n: H.back.kids, k: 12, r0: H.back.r0, r1: H.back.r1, flat: 0.3, w0: W0, w1: W0 * 0.8, frizz: 0.0018, fly: 0.03, flyR: 1.4, flyLift: 0.006, cut: 0.04, minH: 0.0012, aoIn: 0.3, aoRoot: 0.75, round: 0.55 },
    { name: 'puff', guides: puff, n: H.puff.kids, k: 9, r0: 0.01, r1: 0.014, flat: 0.9, w0: W0, w1: W1 * 1.4, frizz: 0.0045, frizzN: 2.5, fly: 0.015, flyR: 1.2, cut: 0.3, aoIn: 0.5, aoRoot: 0.9, round: 0.95 },
  ];
  return { seed: 0x0ada77, scalp: S, layers };
}

/** each character's groom (none: the sculpted shell, sculpt.ts HAIR) */
export const GROOMS: Partial<Record<CharId, () => Groom>> = { june: groomJune, felix: groomFelix, okafor: groomOkafor, ada: groomAda };

// ====================================================================== stubble
/**
 * FELIX_STUBBLE: his short beard as hairs (hair.ts buildStubble) on the face's skin: `n` hairs `len` long (head units), over
 * the upper lip (to `nose` under the nose's tip), the chin, and along the jaw up toward the sideburns under a line rising
 * `rise` per unit out from the mouth's corner; clear of the lips (`lip`: the clear oval's half-height, its half-width
 * × the mouth's), `cheek` of the chin's density out on the cheeks, thinning where the skin turns under the jaw. Its upper
 * edge is a feather, not a line: the line sits `up` higher and the density climbs over `soft` below it (`softLip` under the
 * nose) to the power `feather`. Each hair is a tapered blade `w` half-wide at the root; thinner than a pixel it is drawn at
 * `alpha` × its share of the pixel (hair.ts uHairAlpha), so in mediums and wides it is a soft shade, never dots
 */
export const FELIX_STUBBLE = { n: 34000, len: [0.0011, 0.0022] as [number, number], w: 0.00019, alpha: 1.9, color: 0x241812, nose: 0.014, rise: 0.62, lip: 0.0125, lipW: 1.2, up: 0.014, soft: 0.05, softLip: 0.008, feather: 1.7, cheek: 0.55 };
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
    alpha: K.alpha,
    seed: 0x5b0b1e,
    droop: 0.55,
    stray: 0.5,
    density: (p, n) => {
      const ax = Math.abs(p[0]);
      const out = ss(hw * 0.95, hw * 1.45, ax);
      const top = mix(ny - K.nose, my + 0.004 + K.up + Math.max(0, ax - hw * 1.15) * K.rise, out);
      // (the upper edge: tight under the nose, a long feather up the cheeks: it thins to nothing, no line)
      const edge = Math.pow(ss(0, mix(K.softLip, K.soft, out), top - p[1]), mix(1, K.feather, out));
      const lips = ss(1.0, 1.45, Math.hypot(p[0] / (hw * K.lipW), (p[1] - my) / K.lip));
      return edge * lips * ss(-0.8, -0.3, n[1]) * ss(-0.035, -0.005, p[2]) * ss(-0.02, 0.0, p[1]) * mix(1, K.cheek, out * ss(0.0, 0.03, p[1] - my + 0.02));
    },
  };
}

// ====================================================================== the hairline's baby hairs
/**
 * HAIRLINE_FUZZ: the soft edge where hair meets skin: short fine hairs (hair.ts buildStubble: blended at their share of a
 * pixel) rooted in the skin along the hairline, from `band` below the line (thinning to nothing there, to the power
 * `feather`; the band's width wanders by `wander` of itself) to `over` above it (under the strands' roots, over the cap's
 * edge); `n` hairs `len` long, `w` half-wide, `alpha` as the stubble's; `lift` how far they stand off the skin (0 flat … 1
 * straight out); `to` the azimuth they stop at (clean behind the ear and at the nape). `{ n: 0 }` turns it off
 */
export const HAIRLINE_FUZZ: Partial<Record<CharId, { n: number; len: [number, number]; w: number; alpha: number; band: number; over: number; feather: number; wander: number; lift: number; to: number }>> = {
  june: { n: 14000, len: [0.005, 0.011], w: 0.0002, alpha: 2.4, band: 0.013, over: 0.007, feather: 1.4, wander: 0.5, lift: 0.2, to: 1.75 },
  felix: { n: 18000, len: [0.005, 0.011], w: 0.00021, alpha: 2.4, band: 0.014, over: 0.008, feather: 1.4, wander: 0.5, lift: 0.28, to: 2.2 },
};
/** a character's baby hairs along the hairline (none: no groom, `n` 0, or `&toyhair=shell`) */
export function hairlineFuzzOf(id: CharId): StubbleSpec | null {
  const K = HAIRLINE_FUZZ[id], hl = HAIRLINE[id];
  if (!K || !hl || !K.n) return null;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyhair') === 'shell') return null;
  // (the distance to the line along the skin: the height over it, less where the line runs steep, as down the sideburn)
  const dist = (p: V3) => {
    const th = hairAz(p[0], p[2]);
    const slope = (hl(th + 0.03) - hl(th - 0.03)) / 0.06 / 0.085;
    return { th, d: (p[1] - hl(th)) / Math.hypot(1, slope), slope };
  };
  return {
    n: K.n,
    len: K.len,
    w: K.w,
    alpha: K.alpha,
    color: HAIR_COLOR[id] ?? 0x1a1310,
    seed: 0x0ba1b7 + id.length,
    droop: 0,
    stray: 0.45,
    name: 'hairline',
    density: (p) => {
      const { th, d } = dist(p);
      const band = K.band * (1 + K.wander * (0.6 * Math.sin(th * 13 + 0.7) + 0.4 * Math.sin(th * 31 + 2.1)));
      return Math.pow(ss(-band, 0, d), K.feather) * (1 - ss(K.over * 0.5, K.over, d)) * (1 - ss(K.to - 0.3, K.to, Math.abs(th)));
    },
    dir: (p, n) => {
      // (up and away from the line, along the skin: the way the hair above it is drawn)
      const { th, slope } = dist(p);
      const g: V3 = [-slope * Math.cos(th), 1, slope * Math.sin(th) - 0.25];
      const k = vdot(g, n);
      const t = vnorm([g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k]);
      return [t[0] + n[0] * K.lift, t[1] + n[1] * K.lift, t[2] + n[2] * K.lift];
    },
  };
}
