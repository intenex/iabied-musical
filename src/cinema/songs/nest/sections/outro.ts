import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, path } from '../../../kit/anim.ts';
import { CnWorld, groundY, NIGHT_GRADE, SKY, type Clearing } from '../../../heroes/cn-world.ts';
import { drawNote, Nest } from '../../../heroes/cn-nest.ts';
import { Bird, nearestGap, type BirdPose } from '../../../heroes/cn-birds.ts';
import { outroTimes, type OutroTimes } from './intro-time.ts';
import { OUTRO, SHARED } from '../copy.ts';
import { CN } from '../palette.ts';

/**
 * OUTRO · 229.0–247.2 · "I hope so" (builder A). Storyboard: docs/storyboard-06.md (OUTRO).
 * Heroes: heroes/cn-world.ts (the hill, the sky, the little yellow star SKY.sol), cn-birds.ts (the
 * bullfinch pair), cn-nest.ts (drawNote).
 *
 * Shots (chosen by frame time):
 *   A  229.0 → "Do"-B_LEAD   back on the hill, wide and low behind them: the two birds small, lying in
 *                            the grass, and above them the little yellow star, twinkling (strings fade)
 *   B  → "I"-C_LEAD          over their shoulders toward the star; on "they'll" the mathematician's note
 *                            at the star: our Sun · that's us; on "think" he turns his head to her
 *                                                                "Do you think they'll figure it out in time?"
 *   C  → C_END after "so"    the rim-lit profile two-shot: she rests her head against his  "...I hope so."
 *   D  → CARD                the slow pull back from behind them, up and away: the pair low in frame, the
 *                            little yellow star high, the birds shrinking to specks on the hill (crickets)
 *   E  → 247.2               the pull back settles and drifts on under the end card (SHARED.endCard); no
 *                            model credits in the film (directive 5: they go on the separate credit screen)
 * Words: copy.ts OUTRO (+ SHARED.endCard). Word times: intro-time.ts (outroTimes). Edit map: ../EDIT.md (Outro).
 */

// ---------------------------------------------------------------- tweakables
/**
 * The scene's clear colour, set on every frame (sweep 10 round 9, the frame-order audit): this section never set
 * `cin.scene.background`, so a frame took the colour of whichever section had drawn on the page before it. In a straight
 * run the chorus (ch3) draws before the outro and leaves its own colour: that value.
 * `?cnbg=0` = before (not set here).
 */
const BACKGROUND = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnbg') === '0' ? null : 0x020306;
/** B starts this long before "Do" */
const B_LEAD = 0.35;
/** C starts this long before "I" */
const C_LEAD = 0.6;
/** C holds this long after "so" ends before the pull back */
const C_END = 0.75;
/** the end card comes up at this time (s; ~4.6 s before the take ends at 247.2) */
const CARD = 242.6;
/** where the birds lie (world xz of the pair's centre), their gap and heading (π = beaks toward -z, the star's side) */
const PAIR = { x: 0, z: 0.1, gap: 0.21, yaw: Math.PI };
/** she shifts at most this much toward him as she rests her head on his (m); the shift actually used is
 *  solved at setup so the two birds just touch (CONTACT) and never pass into each other */
const NESTLE = 0.11;
/** the gap left between the two birds' surfaces at full rest (m): her head just on his */
const CONTACT = 0.005;
/** C: at full rest the two lie cheek to cheek, the way a pair of bullfinches rests: their bodies turn in toward each
 *  other (NUZZLE.herYaw / himYaw, rad: heads together, tails apart), each gazes ahead turned a little toward the other
 *  (NUZZLE.turn, m sideways per m ahead, and NUZZLE.up), each head tips its crown toward the other's (her tilt, his tilt,
 *  rad) and she leans her body toward him (roll, rad); `ahead` (m) would stagger her forward of him. The solved shift
 *  then stops where her head meets his: side by
 *  side, their tails met first and held the heads a head's width apart (235.6); each looking at the other's head put a
 *  beak into a cheek (234.9-235.9) */
const NUZZLE = { herYaw: 0.3, himYaw: 0.1, turn: 0.25, up: 0.12, herTilt: 0.45, himTilt: 0.25, roll: 0.22, ahead: 0 };
/** look-dev: `?cnnuzzle=herYaw=0.5;himYaw=0.1` (any NUZZLE key; also `nestle` for NESTLE, `wingFold` for NUZZLE_WING) */
const NUZZLE_DEV: Record<string, number> = {};
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnnuzzle') : null;
  if (q) for (const kv of q.split(';')) NUZZLE_DEV[kv.split('=')[0]] = Number(kv.split('=')[1]);
  for (const k of Object.keys(NUZZLE)) if (k in NUZZLE_DEV) (NUZZLE as Record<string, number>)[k] = NUZZLE_DEV[k];
}
/** C: their inner wings, reaching toward each other while they lie side by side, fold back this much as she rests on
 *  him (0..1 of the reach), so the wings don't meet before the heads do */
const NUZZLE_WING = NUZZLE_DEV.wingFold ?? 0.7;
/** C: the contact solve counts only heads, bodies and tails (0), so her head comes to rest on his cheek and their inner
 *  wings cross behind, as a resting pair's do (1: the wings count too; his inner wing's primaries, flared from the
 *  flank, met her body first and held the heads 7 cm apart). `?cnnuzzle=solveWings=1` */
const NUZZLE_SOLVE_WINGS = (NUZZLE_DEV.solveWings ?? 0) > 0;
/** A: the low wide behind them (offset from the pair: right, up, back) and its fov (landscape, portrait) */
const A_CAM = { off: new THREE.Vector3(0.38, 0.16, 1.15), fov: [50, 70] };
/** B: over their shoulders (offset from the pair) */
const B_CAM = { off: new THREE.Vector3(0.22, 0.08, 0.6), fov: [40, 60] };
/** A and B as ONE eased push (sweep 10 r3 critic #2: the cut A -> B on the same axis at ~1.4x read as a jump cut):
 *  the camera travels from A's wide to B's over-the-shoulder end across both shots (the shots' words and notes keep
 *  their times). `?cnoutpush=0` = the cut as before */
const AB_PUSH = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnoutpush') === '0') };
/** C: the camera in front of their faces (offset from between their heads), landscape / portrait */
const C_CAM = { l: new THREE.Vector3(0.34, 0.02, -0.82), p: new THREE.Vector3(0.24, 0.05, -0.95) };
/** C: how far the camera pushes in over the shot (fraction of its distance) */
const C_PUSH = 0.18;
/** D: the pull back from behind them: start and end (offsets from the pair), and how long after the card it settles */
const D_FROM = new THREE.Vector3(0.26, 0.1, 0.75);
const D_TO = new THREE.Vector3(0.7, 2.1, 4.6);
const D_SETTLE = 1.2;
/** their seven-stone nest, glowing beside them (world xz), and its light on them (× the hero's default) */
const NEST_AT = { x: -0.36, z: 0.0 };
const NEST_LIGHT = 0.45;
/** the framing's fov eases onto its floor over about this many degrees (no kink where the floor takes over) */
const FOV_SOFT = 6;
/** grade */
const GRADE = { ...NIGHT_GRADE, vignette: 0.48 };
/** C (and D's first frames, where "...I hope so." still stands): the sky behind the last line. Facing them, the camera
 *  looks into the horizon glow and the haze, a grey-teal sky on which the lyric's soft dark ground read as a smudge
 *  (sweep 10 r3 critic #3, worst in 9:16). Here the sky is the deep night the rest of the outro has: `glow` the
 *  horizon glow (1 = as before), `exposure` the sky's brightness (1 = as before), eased back over `out` s into D.
 *  Look-dev `?cnoutsky=glow=1;exposure=1` = before */
const C_SKY = { glow: 0, exposure: 0.5, out: 1.2 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnoutsky') : null;
  if (q) for (const kv of q.split(';')) (C_SKY as Record<string, number>)[kv.split('=')[0]] = Number(kv.split('=')[1]);
}

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  w: CnWorld;
  him: Bird;
  her: Bird;
  nest: Nest;
}
let W: World;
let T: OutroTimes;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const G = (x: number, z: number, dy = 0) => V3(x, groundY(x, z) + dy, z);

function starts() {
  return { A: T.t0, B: T.do - B_LEAD, C: T.i - C_LEAD, D: T.soEnd + C_END, E: CARD };
}
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E'];
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- the pair
const pairC = () => G(PAIR.x, PAIR.z, 0.07);
/** between their heads at full rest (setup): outro C's camera frames this fixed point */
let restHeads = new THREE.Vector3();
/** the solved shift (setup: solveNestle) */
const NESTLE_MAX = NUZZLE_DEV.nestle ?? NESTLE;
let shift = NESTLE_MAX;
function herShift(t: number) {
  return shift * smooth(seg(t, T.i - 0.3, T.hope + 0.1));
}
function himPos() {
  return G(PAIR.x - PAIR.gap / 2, PAIR.z);
}
function herPos(t: number) {
  const x = PAIR.x + PAIR.gap / 2 - herShift(t);
  return G(x, PAIR.z);
}
/** a point far along the little yellow star's direction (for looks and framing) */
const solFrom = (p: THREE.Vector3, d = 8) => p.clone().addScaledVector(SKY.sol, d);

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  ap: number;
  clear?: Clearing[];
}
/**
 * a camera at `pos` that holds the pair low in frame and the little yellow star high: the aim sits
 * between them on the arc, and the fov opens just enough for both (never below `fovMin`)
 */
function pairAndStar(pos: THREE.Vector3, fovMin: number, portrait: boolean): { tgt: THREE.Vector3; focus: number; fov: number } {
  const toPair = pairC().sub(pos).normalize();
  const toSol = SKY.sol.clone();
  const theta = THREE.MathUtils.radToDeg(toPair.angleTo(toSol));
  // pair at ~85% of the frame height, star at ~20% (landscape); portrait has more height to spare
  const span = portrait ? 0.5 : 0.65;
  // a soft max (a hard max kinks the zoom where the star's angle crosses fovMin: a one-frame jolt at 239.9)
  const want = theta / span;
  const fov = (fovMin + want + Math.sqrt((fovMin - want) * (fovMin - want) + FOV_SOFT * FOV_SOFT)) / 2;
  const f = (span / 2 + (0.5 - span / 2 - 0.15)) / span;
  const dir = toPair.clone().lerp(toSol, Math.min(0.9, f * (portrait ? 0.9 : 1))).normalize();
  return { tgt: pos.clone().addScaledVector(dir, 4), focus: pos.distanceTo(pairC()), fov };
}
function camFor(ctx: SectionCtx, s: Shot, t: number): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = easeInOutCubic(seg(t, a, b));
  const c = pairC();
  if (AB_PUSH.on && (s === 'A' || s === 'B')) {
    // one push from A's opening frame to B's closing frame (AB_PUSH)
    const k = easeInOutCubic(seg(t, shotStart('A'), shotEnd('B')));
    const to = B_CAM.off.clone().add(V3(-0.04, 0.0, -0.1));
    const pos = c.clone().add(A_CAM.off.clone().lerp(to, k));
    const { tgt, focus, fov } = pairAndStar(pos, lerp(P ? A_CAM.fov[1] : A_CAM.fov[0], P ? B_CAM.fov[1] : B_CAM.fov[0], k), P);
    return { pos, tgt, fov, focus, ap: 0.004 };
  }
  switch (s) {
    case 'A': {
      const pos = c.clone().add(A_CAM.off).add(V3(-0.1, 0.02, -0.25).multiplyScalar(u));
      const { tgt, focus, fov } = pairAndStar(pos, P ? A_CAM.fov[1] : A_CAM.fov[0], P);
      return { pos, tgt, fov, focus, ap: 0.004 };
    }
    case 'B': {
      const pos = c.clone().add(B_CAM.off).add(V3(-0.04, 0.0, -0.1).multiplyScalar(u));
      const { tgt, focus, fov } = pairAndStar(pos, P ? B_CAM.fov[1] : B_CAM.fov[0], P);
      return { pos, tgt, fov, focus, ap: 0.004 };
    }
    case 'C': {
      // in front of them, a little to her side: both faces in the moonlight, her head on his
      // framed on where their heads rest at the end of the shot (fixed: a camera keyed to moving heads pops)
      const heads = restHeads.clone();
      // a gentle push in as she rests her head on his (C_PUSH of the way to them), a touch of arc
      const off = (P ? C_CAM.p : C_CAM.l).clone();
      const pos = heads.clone().add(off.multiplyScalar(1 - C_PUSH * u)).add(V3(-0.03 * u, 0.006 * u, 0));
      const tgt = heads.clone().add(V3(0, P ? -0.035 : -0.02, 0));
      const clear: Clearing[] = [0.3, 0.55, 0.8, 1.0].map((f) => ({ x: lerp(heads.x, pos.x, f), z: lerp(heads.z, pos.z, f), r: 0.1 + 0.1 * f, press: 0.9 }));
      return { pos, tgt, fov: P ? 40 : 28, focus: pos.distanceTo(heads), ap: 0.0035, clear };
    }
    case 'D':
    default: {
      // D: the slow pull back from behind them, up and away, the pair low in frame and the little yellow
      // star high, the birds shrinking to a pair of specks on the hill; E holds it (drifting on) under the card
      const k = easeInOutCubic(seg(t, shotStart('D'), CARD + D_SETTLE));
      const near = c.clone().add(D_FROM);
      const far = c.clone().add(D_TO);
      // along the curve by ARC LENGTH (kit path() splits u evenly between unequal segments: the speed jumped at
      // the middle point, a one-frame jolt at 239.9)
      const pos = new THREE.CatmullRomCurve3([near, near.clone().lerp(far, 0.3).add(V3(0, 0.15, 0)), far], false, 'centripetal').getPointAt(k);
      pos.add(V3(0.02, 0.06, 0.12).multiplyScalar(smooth(seg(t, CARD + D_SETTLE, T.t1))));
      const { tgt, focus, fov } = pairAndStar(pos, lerp(P ? 60 : 44, P ? 66 : 50, k), P);
      return { pos, tgt, fov, focus, ap: lerp(0.004, 0.0, k) };
    }
  }
}

/**
 * pose the pair at t: he turns to her on "think"; she rests her head on his on "I hope so". The change
 * from lying to the nuzzle is a blend (Bird.poseBlend), never a switch.
 */
function posePair(t: number) {
  const hp = himPos();
  const sp = herPos(t);
  const sol = solFrom(pairC(), 8);
  const turn = smooth(seg(t, T.think - 0.15, T.think + 0.45)) * (1 - 0.4 * smooth(seg(t, T.soEnd + 0.5, T.soEnd + 2.5)));
  const rest = smooth(seg(t, T.i - 0.25, T.hope + 0.15));
  const wing = 1 - NUZZLE_WING * rest;
  sp.add(V3(Math.sin(PAIR.yaw), 0, Math.cos(PAIR.yaw)).multiplyScalar(NUZZLE.ahead * rest));
  const herLie: BirdPose = { t, pos: sp, yaw: PAIR.yaw + NUZZLE.herYaw * rest, action: 'lie', side: 'R', wing, look: sol };
  const himAt = hp.clone().add(V3(0.5 * herShift(t), 0, 0));
  // at rest each gazes ahead, turned a little toward the other (cheek to crown, beaks past each other)
  const fw = V3(Math.sin(PAIR.yaw), NUZZLE.up, Math.cos(PAIR.yaw));
  const ahead = (from: Bird, to: Bird) => {
    const a = from.headWorld();
    const side = to.headWorld().sub(a).setY(0).normalize();
    return a.add(fw.clone().addScaledVector(side, NUZZLE.turn));
  };
  // he turns to her on "think", then (as she rests on him) back to the shared gaze ahead
  const himLook = (herHead: THREE.Vector3) => herHead.lerp(ahead(W.him, W.her), rest);
  const himPose = (look: THREE.Vector3): BirdPose => ({ t, pos: himAt, yaw: PAIR.yaw - NUZZLE.himYaw * rest, action: 'lie', side: 'L', wing, look: sol.clone().lerp(look, Math.max(turn, rest)), head: { tilt: NUZZLE.himTilt * rest } });
  // pose her lying for a first guess of her head, him toward it, then her nuzzle, then him again (deterministic
  // within the frame)
  W.her.pose(herLie);
  W.him.pose(himPose(himLook(W.her.headWorld())));
  W.her.poseBlend(herLie, { ...herLie, action: 'nuzzle', look: ahead(W.her, W.him).lerp(sol, 1 - rest), roll: -NUZZLE.roll, head: { tilt: -NUZZLE.herTilt } }, rest);
  W.him.pose(himPose(himLook(W.her.headWorld())));
  return { hp, sp };
}
/**
 * the CONTACT RULE for the nuzzle: find the largest shift (≤ NESTLE) at which the two birds, posed at full
 * rest, stay CONTACT apart (their skinned surfaces sampled), so she leans in until her head is on his and
 * no further. Runs once at setup.
 */
function solveNestle() {
  const tRest = T.hope + 0.3;
  const gapAt = (s: number) => {
    shift = s;
    posePair(tRest);
    if (NUZZLE_SOLVE_WINGS) return nearestGap(W.her.surfacePoints(2), W.him.surfacePoints(2));
    const noWing = (b: Bird) => b.surfacePartPoints(2).filter((x) => x.part !== 'wingL' && x.part !== 'wingR').map((x) => x.p);
    return nearestGap(noWing(W.her), noWing(W.him));
  };
  if (gapAt(NESTLE_MAX) >= CONTACT) return NESTLE_MAX;
  let lo = 0;
  let hi = NESTLE_MAX;
  if (gapAt(0) < CONTACT) return 0;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (gapAt(m) >= CONTACT) lo = m;
    else hi = m;
  }
  return lo;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = outroTimes(ctx);
    const cin = ctx.cin;
    const env = cin.envMap;
    const w = new CnWorld(cin, { stones: 24 });
    await w.ready;
    ctx.group.add(w.group);
    const him = new Bird('him', { env });
    const her = new Bird('her', { env });
    await Promise.all([him.ready, her.ready]);
    ctx.group.add(him.group, her.group);
    // their own correct nest beside them, glowing: the tiny warm point that finds them in the wide
    const nest = new Nest({ n: 7, env, seed: 31, stone: 0.032 });
    nest.group.position.copy(G(NEST_AT.x, NEST_AT.z));
    ctx.group.add(nest.group);
    W = { w, him, her, nest };
    shift = solveNestle();
    posePair(T.hope + 0.3);
    restHeads = W.him.headWorld().lerp(W.her.headWorld(), 0.5);
    (globalThis as { __cnNestle?: number }).__cnNestle = shift;
    // QA: the nuzzle at time t: the solved shift, the nearest gap between the birds, and between their heads (points
    // within 3 cm of each head bone)
    (globalThis as { __cnNuzzle?: unknown }).__cnNuzzle = (t: number) => {
      posePair(t);
      const a = W.her.surfacePoints(2);
      const b = W.him.surfacePoints(2);
      const ha = W.her.headWorld();
      const hb = W.him.headWorld();
      const near = (ps: THREE.Vector3[], c: THREE.Vector3) => ps.filter((p) => p.distanceTo(c) < 0.03);
      let best = Infinity;
      let pa = new THREE.Vector3();
      let pb = new THREE.Vector3();
      for (const p of a) for (const q of b) {
        const d = p.distanceTo(q);
        if (d < best) [best, pa, pb] = [d, p, q];
      }
      const r = (v: THREE.Vector3) => [v.x, v.y, v.z].map((x) => +x.toFixed(4));
      // the nearest gap between each pair of parts (her part : his part), cm
      const A = W.her.surfacePartPoints(2);
      const B = W.him.surfacePartPoints(2);
      const parts: Record<string, number> = {};
      for (const pa of ['head', 'body', 'wingL', 'wingR', 'tail'] as const) for (const pb of ['head', 'body', 'wingL', 'wingR', 'tail'] as const) {
        const g = nearestGap(A.filter((x) => x.part === pa).map((x) => x.p), B.filter((x) => x.part === pb).map((x) => x.p));
        if (g < 0.04) parts[`${pa}:${pb}`] = +(g * 100).toFixed(1);
      }
      return { shift, gap: best, at: [r(pa), r(pb)], herHead: r(ha), himHead: r(hb), heads: ha.distanceTo(hb), headGap: nearestGap(near(a, ha), near(b, hb)), parts };
    };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    // ---- the pair (posed first: the profile camera frames them)
    if (BACKGROUND !== null) cin.scene.background = new THREE.Color(BACKGROUND);
    const { hp, sp } = posePair(t);
    W.nest.update({ t, glow: 1, light: NEST_LIGHT });
    // ---- camera
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    // ---- the hill and the sky
    // light pressing under the birds: the grass stays up round them (it hides their feet)
    const clear: Clearing[] = [
      { x: hp.x, z: hp.z, r: 0.12, press: 0.5 },
      { x: sp.x, z: sp.z, r: 0.12, press: 0.5 },
      { x: NEST_AT.x, z: NEST_AT.z, r: W.nest.radius * 1.6 },
      ...(cam.clear ?? []),
    ];
    if (s === 'A' || s === 'B' || s === 'D') {
      const c = pairC();
      for (const f of [0.35, 0.7]) clear.push({ x: lerp(c.x, cam.pos.x, f), z: lerp(c.z, cam.pos.z, f), r: 0.2, press: 0.8 });
    }
    const late = s === 'D' || s === 'E';
    W.w.update(cin, {
      t,
      sub,
      wind: 0.6,
      gust: 0.35,
      grassAt: late ? { x: PAIR.x, z: PAIR.z + 1.5 } : { x: PAIR.x, z: PAIR.z + 0.4 },
      grassHeight: s === 'D' || s === 'E' ? lerp(0.62, 0.45, smooth(seg(t, shotStart('D'), CARD))) : 0.62,
      clear: clear.slice(0, 8),
      shadowAt: { x: PAIR.x, z: PAIR.z },
      shadowSize: late ? 3 : 1,
      sky: {
        // the little yellow star comes up as they look at it, and twinkles most on "I hope so"
        sol: 0.55 + 0.45 * smooth(seg(t, T.do - 0.5, T.time)) - 0.15 * smooth(seg(t, CARD, CARD + 1)),
        defocus: s === 'A' || s === 'B' ? 0.18 : 0.1,
        // the moons have set: the little yellow star is the brightest point in this sky
        moons: 0,
        // C_SKY: the deep night behind the last line in C, easing back over D's first moments
        ...(() => {
          const k = s === 'C' ? 1 : s === 'D' ? 1 - smooth(seg(t, shotStart('D'), shotStart('D') + C_SKY.out)) : 0;
          return { glow: lerp(1, C_SKY.glow, k), exposure: lerp(1, C_SKY.exposure, k) };
        })(),
      },
      fireflies: 1,
      dew: late ? 0.5 : 1,
    });
    // ---- grade
    const Gd = cin.grade;
    Object.assign(Gd, GRADE);
    if (s === 'E') Gd.exposure = 0.92;
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.25 : 1;
    const edge = 64;
    // B: who "they" are: a hairline note at the little yellow star
    if (s === 'B' || s === 'A') {
      const sp = W.w.moonScreen(cin, 'sol');
      const a = smooth(seg(t, T.do + 0.4, T.do + 0.8)) * (1 - smooth(seg(t, shotEnd('B') - 0.3, shotEnd('B'))));
      if (sp.visible && a > 0.01 && sp.y > edge && sp.y < cin.H - edge) {
        const right = sp.x < cin.W * 0.6;
        const lx = right ? Math.min(cin.W - edge - 380 * k, sp.x + 70 * k) : Math.max(edge + 380 * k, sp.x - 70 * k);
        const ly = Math.min(cin.H - edge, sp.y + 70 * k);
        drawNote(c, lx, ly, OUTRO.us, { a, k: k * 1.15, align: right ? 'left' : 'right', write: seg(t, T.do + 0.4, T.do + 1.1), leader: { x: sp.x, y: sp.y } });
      }
    }
    // E: the end card over the sky
    if (t < CARD - 0.02) return;
    const a = smooth(seg(t, CARD, CARD + 0.6));
    const lift = (1 - a) * 18;
    c.save();
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(2,4,10,0.85)';
    c.shadowBlur = 18;
    const ts = P ? 96 : 108;
    const cy = cin.cy + (P ? 120 : 40);
    c.font = `900 ${ts}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    c.fillStyle = CN.note;
    const title = SHARED.endCard.title;
    if (P) {
      const [l1, l2] = title.split(' · ');
      c.fillText(l1, cin.cx, cy - 70 + lift);
      c.font = `500 ${Math.round(ts * 0.4)}px "Martian Mono"`;
      c.fillText(l2 ?? '', cin.cx, cy + 6 + lift);
    } else c.fillText(title, cin.cx, cy - 30 + lift);
    // a warm ember glow under the title (the correct nest's colour)
    const g = cin.glow;
    g.save();
    g.globalAlpha = a * 0.35;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${ts}px "Big Shoulders Display"`;
    (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
    g.fillStyle = CN.ember;
    g.fillText(P ? title.split(' · ')[0] : title, cin.cx, (P ? cy - 70 : cy - 30) + lift);
    g.restore();
    const ss = P ? 25 : 22;
    c.font = `500 ${ss}px "Martian Mono"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ss * 0.14}px`;
    c.fillStyle = CN.note;
    const sub = SHARED.endCard.sub;
    let y = cy + (P ? 80 : 50) + lift;
    if (P) {
      const [l1, l2] = sub.split(' · ');
      c.fillText(l1, cin.cx, y);
      c.fillText(l2 ?? '', cin.cx, y + 36);
      y += 36;
    } else c.fillText(sub, cin.cx, y);
    // no model credits in the film (directive 5): they're on the musical's separate credit screen
    // (docs/models.md, assets/models.json: the bullfinch `dove`)
    void y;
    c.restore();
  },

  lyrics(ctx, t): LyricLook {
    const s = shotAt(t);
    const P = ctx.cin.portrait;
    // the spoken lines, quiet and centred: low under the birds, high over the two-shot
    // (D too: the line's tail runs past the cut, and 'low' laid it across the pair)
    if (s === 'C' || s === 'D') return { place: P ? 0.2 : 'high', theme: 'night' };
    // just above the horizon, clear of the birds and of the note at the star
    if (s === 'B') return { place: P ? 0.6 : 0.62, theme: 'night' };
    return { place: P ? 0.8 : 'low', theme: 'night' };
  },
};
export default section;
