import * as THREE from 'three';
import { DIMS, FACE, hipHeight, type CharId, type V3 } from './rig.ts';

/**
 * DESIGNER TOY · FOLLOW-THROUGH (overlap): the loose parts (June's knot and the loops slipping out of it, Felix's quiff)
 * lag behind the head's moves and settle after them, as damped springs, PURE in t.
 *
 * ── THE MODEL ─────────────────────────────────────────────────────────────
 *   Each lock is a mass on a damped spring hung from its driver (the head): its lag d behind where the rig carries it
 *   solves d'' + 2ζω d' + ω² d = −x''(t), x the mass's place as the rig carries it (world). The answer is the convolution
 *   d(t) = −∫ h''(τ) (x(t−τ) − x(t)) dτ (h the spring's impulse response, integrated by parts twice), and for x linear
 *   between samples it is exact and closed form:
 *       d(t) = Σ_segments (Δy / Δτ) · (h(τ_b) − h(τ_a)),   y(τ) = x(t−τ) − x(t)
 *   The samples are the rig's posed head on a fixed grid (FollowInput, built once per shot by the look, like STEADY), plus
 *   the head as posed at t itself, so the lag is continuous in t, sub-frame by sub-frame, with no state between calls.
 *   Before the window (FOLLOW.window) the actor is taken as still; h fades to nothing over the window's last part, so a
 *   sample leaving the window leaves at no weight.
 *   Gravity: a lock that hangs (`hang`) swings to hang as the head tips (its sag, g/ω², turned into the head's frame,
 *   less the bind's, which the sculpt already has).
 *   The lag (metres) turns the lock about its pivot by |d⊥| / |r| (r pivot → mass), × gain, eased into `max`.
 *
 * ── THE API ───────────────────────────────────────────────────────────────
 *   c.followSample()          after a pose: the rig's frames now (world matrices), one grid sample
 *   c.follow = { t, samples } before the frame's own pose: the grid samples before t (ascending); null = no follow-through
 *   LOCKS[id]                 each character's locks; the hair's skin weights come from the sculpt's primitives (sculpt.ts
 *                             hair: each lock's primitives on its bone, HAIR_BONES), its bones are posed by character.ts
 */

/** the rig's frames at one moment (world matrices): the head group's, and the hips' and chest's skinning matrices (bind figure → world) */
export interface FollowSample {
  t: number;
  head: THREE.Matrix4;
  hips?: THREE.Matrix4;
  chest?: THREE.Matrix4;
  /** the head's turn on the chest as posed (figure space: chest⁻¹ · head), for HOLD_CREEP */
  hrel?: THREE.Quaternion;
  /** the chest's turn as posed (figure space = world's axes: the root is unrotated), for HEAD_DRAG */
  cq?: THREE.Quaternion;
}
/** the grid samples before t (ascending t) */
export interface FollowInput {
  t: number;
  samples: FollowSample[];
}

/**
 * FOLLOW: the samples' grid (s; the look samples on it) and how far back they reach (s); h fades over the window's last `fade`.
 * `hangHz`: the stiffness the hang under gravity is figured at (Hz; a spring's own if stiffer). The springs are soft for their
 * timing (the lag peaks 2-4 frames after the move, as Pixar's) and scaled down by `gain` for their size; figured at their own
 * hz, the sag (g/ω²) swung June's loops 17° from a 20° head tilt alone, at rest
 */
export const FOLLOW = { dt: 1 / 30, window: 1.4, fade: 0.35, g: 9.81, hangHz: 4 };

export interface LockSpec {
  /** the bone's name (the hair's skeleton: bone 0 is the head itself) */
  name: string;
  /** a lock carried by another (a loop on the knot): its pivot rides the parent's turn */
  parent?: number;
  /** head space: the pivot (where it hangs from) and the mass's centre */
  pivot: V3;
  mass: V3;
  /** the spring: natural frequency (Hz), damping ratio */
  hz: number;
  zeta: number;
  /** the lag's turn × gain (1 = physical), the most it turns (rad), and how much it hangs under gravity (0-1) */
  gain: number;
  max: number;
  hang: number;
  /**
   * squash and stretch: the lag along the lock (toward its pivot +) × `squash` over its length is how much it squashes
   * (its height in head space × 1 − s, its width × 1 + s/2), at most `squashMax`: June's knot bounces a beat behind each
   * step, squashes on the sit's landing and bobs through a laugh's pulses (a turn alone can't show a lag along the lock, and
   * from in front a walk's lag is all along the lock or toward the lens; the bun "flips rigidly with the head and doesn't bob
   * through the laugh", critic r8, 19 50.98-51.82). The knot's `gain` 1 and `max` 0.32 make its tip readable in a 12 fps strip
   */
  squash?: number;
  squashMax?: number;
  /**
   * a lock that SHIFTS instead of turning (HAIR_MASS): its bone moves by its mass's lag (head space, × gain, its length eased
   * into `max` head units) and its weights are the hair's own (bone 0's) share × `w`, rising with the hair's height over the
   * scalp from `lo` to `hi` (sculpt.ts): the hairline stays put and the hair's bulk shears behind the head's moves, a soft mass
   * instead of a rigid shell. Locks parented to it ride its shift
   */
  shift?: { lo: number; hi: number; w: number };
  /** a shift lock's quick second spring on top (its lag × gain added before the ease into `max`): the bulk's bounce on fast moves
   *  the slow spring filters out (a laugh's "ha" pulses at 5-6 Hz) */
  jiggle?: { hz: number; zeta: number; gain: number };
}

/** June's knot: as sculpt.ts hairJune places it (B the knot's axis, up and back from the cranium's centre) */
export function juneKnot() {
  const C = FACE.june.cranium.c;
  const l = Math.hypot(0.95, 0.32);
  const B: V3 = [0, 0.95 / l, -0.32 / l];
  const at = (k: number): V3 => [C[0] + B[0] * k, C[1] + B[1] * k, C[2] + B[2] * k];
  // the knot's own frame: x across, y along B, z = x × y
  const Zr: V3 = [0, -B[2], B[1]];
  const local = (p: V3): V3 => {
    const c = at(0.168);
    return [c[0] + p[0], c[1] + p[1] * B[1] + p[2] * Zr[1], c[2] + p[1] * B[2] + p[2] * Zr[2]];
  };
  return { C, B, at, local };
}

/**
 * JUNE_SWEEP: the big soft lock across June's forehead (sculpt.ts hairJune's sweep) on a bone of its own, weighted by a tag
 * round it (`c`, radii `r`; its distance × `soft` widens the blend into the cap). It turns about the CRANIUM's centre, so its lag
 * slides it over the skull (never into the forehead or out of the hair) and the fringe drags and settles over her brow in every
 * close-up, where the knot is out of the frame (critic r10: "no visible drag or settle on the bun, hair", 19 50.98-51.82)
 */
export const JUNE_SWEEP = { c: [-0.045, 0.25, 0.09] as V3, r: [0.1, 0.065, 0.075] as V3, soft: 0.35 };
/**
 * HAIR_MASS: the hair's bulk as a soft mass on each head (critic r13, four critics in a row: "Felix's hair a rigid shell", "June's
 * bun locked through a big head drop"): a shift lock (LockSpec.shift) with its mass at the top of the cap (`mass`, head space),
 * the spring (hz, zeta), `gain`, the most it shifts (`max`, head units) and its weight ramp over the scalp (lo, hi, w; sculpt
 * units). The quiff, the knot and the sweep ride it (their `parent`)
 */
export const HAIR_MASS = {
  felix: { mass: [0, 0.27, 0.03] as V3, hz: 1.6, zeta: 0.42, gain: 0.55, max: 0.01, lo: 0.005, hi: 0.022, w: 1, jiggle: { hz: 4, zeta: 0.35, gain: 0.12 } },
  june: { mass: [0, 0.29, -0.02] as V3, hz: 1.6, zeta: 0.42, gain: 0.55, max: 0.012, lo: 0.003, hi: 0.014, w: 1, jiggle: { hz: 4, zeta: 0.35, gain: 0.12 } },
};
const massLock = (id: 'june' | 'felix'): LockSpec => {
  const H = HAIR_MASS[id];
  return { name: 'mass', pivot: FACE[id].cranium.c, mass: H.mass, hz: H.hz, zeta: H.zeta, gain: H.gain, max: H.max, hang: 0, shift: { lo: H.lo, hi: H.hi, w: H.w }, jiggle: H.jiggle };
};
/**
 * LOCKS: each character's follow-through. June: the knot (tied), the two loose loops slipping out of it (looser, they hang);
 * Felix: the quiff. Okafor's crop and Ada's puffs (banded) stay put.
 * TUNING (2026-10-18, tools/toycast/follow.mts + followsim.py): `hz` sets WHEN (the lag peaks about a quarter period after
 * the move: 2-2.6 Hz puts it 2-3 frames behind at 12 fps, as Pixar's hair; at 4.5 Hz it was inside a frame and never read),
 * `gain` sets HOW MUCH (soft springs at gain 1 lag 2-7 cm on the walk's 3-5 m/s² and the sit's stop: the turn pinned at `max`
 * and flipped side to side in a frame), `max` only guards the snaps (Felix's 2-frame lean). Raise gain for more swing, hz for a
 * quicker settle, zeta for fewer overshoots (0.26-0.3: one clear overshoot, then settled within ~0.5 s).
 * RETUNED (critic r9, 2026-10-18: "the bun is rigid through the head drop and the turn, no lag or settle anywhere"): on 01's sit
 * the knot's lag reached 6-14 cm (the head drops 30 cm in half a second), so at gain 1 the knot sat pinned at `max` (18°) for
 * the whole sit and the loops at theirs (26°), flipping side to side at the stops: a constant tilt reads as the sculpt, not as
 * a lag. Now the gains put the big moves in tanh's knee under a higher `max` (knot 1° → 23° on the drop → 6° → 15° overshoot
 * → 3°; loops to 34°), zeta 0.36-0.42 (one overshoot, then settled), the knot's squash doubled (a bob a beat behind), and
 * Felix's quiff 12° → ~20° on 01's 94.1 lift. The cardigan's panels can't swing much further: at gain 1.2 / max 0.35 the front
 * swung into June's hand as it dropped to her lap (01 96.1, 5.4 cm skin-through), so they're 0.8 / 0.24, damped like the hair. Measure: tools/toycast/follow.mts + followangles.py over 01 37.5-38.9 and 93.9-94.7
 * RUN 3, critic r12 ("nothing drags or settles in any strip"; its spec: a lag of 2-4 frames, a 10-20% overshoot, settled in 8-12
 * frames): every lock 1.3-1.5 Hz (the lag peaks 3-4 frames after the move at 12 fps; at 2.4 Hz it peaked inside 2 and flipped
 * with the head) at zeta 0.45-0.5 (one 16-20% overshoot), gains down to keep the slower springs' bigger lag in range, and the
 * quiff's volume moved into its own lock (sculpt.ts FELIX_QUIFF) so the whole tuft swings, not a lock buried in the cap.
 * RUN 3 (critic r10: still "no visible drag or settle on the bun", and the pack judges 480 px tiles where June is ~75 px tall):
 * the knot tips further (gain 0.6, max 0.6: 33° on 01's sit drop at 38.08, was 24°) and bobs more (squash 1.6, at most 0.24),
 * the loops to 40°, all at zeta 0.32 (one clear overshoot, settled in ~0.5 s)
 * RUN 4 (the user: "fidgety"): the knot's squash 1.6 -> 0.8, at most 0.3 -> 0.2: it flipped between its limits (0.70 <-> 1.30) on
 * every walk step
 */
export const LOCKS: Partial<Record<CharId, LockSpec[]>> = (() => {
  const K = juneKnot();
  const mid = (pts: V3[]): V3 => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0] as V3);
  return {
    june: [
      { name: 'knot', parent: 5, pivot: K.at(0.13), mass: K.at(0.172), hz: 1.5, zeta: 0.5, gain: 0.35, max: 0.8, hang: 0.25, squash: 0.8, squashMax: 0.2 },
      { name: 'loopL', parent: 1, pivot: K.local([0.04, -0.006, 0.03]), mass: K.local(mid([[0.068, -0.004, 0.044], [0.082, -0.016, 0.018], [0.062, -0.022, -0.01]])), hz: 1.3, zeta: 0.4, gain: 0.7, max: 0.9, hang: 0.8 },
      { name: 'loopR', parent: 1, pivot: K.local([-0.045, -0.004, -0.03]), mass: K.local(mid([[-0.072, 0.006, -0.046], [-0.086, 0.004, -0.03]])), hz: 1.35, zeta: 0.4, gain: 0.7, max: 0.9, hang: 0.8 },
      // (the sweep: about the cranium's centre, a slide of at most `max` rad × ~14 cm, so ~1.3 cm at the fringe; no hang)
      // (on its own, not riding the mass: the two turns compounded at the seam of their weights by the part and opened a hole
      // onto her scalp for a frame on a fast head move, 19 at 52.82, critic r16's must-fix)
      { name: 'sweep', pivot: FACE.june.cranium.c, mass: JUNE_SWEEP.c, hz: 1.5, zeta: 0.5, gain: 0.8, max: 0.12, hang: 0 },
      // (the hair's bulk, HAIR_MASS: bone 5, after the others so their sculpt tags keep their bones)
      massLock('june'),
    ],
    // (run 3: the big moves swing it through tanh's straight part instead of pinning it at `max` (at gain 1.5 / max 0.5 it sat at
    // 28° through 01's whole 94.0-94.4 lift: one held tilt, no drag). Turned about the cranium's centre instead (as June's sweep)
    // it slid like a wig. Past `max` 0.42 its lift off the cap showed the scalp under it (01 92.19, with FELIX_QUIFF's volume)
    felix: [{ name: 'quiff', pivot: [0.05, 0.25, 0.092], mass: [-0.01, 0.282, 0.094], hz: 1.5, zeta: 0.5, gain: 0.45, max: 0.42, hang: 0.15 }, massLock('felix')],
  };
})();

/**
 * CLOTH: the garments' panels that follow through, each a bone hung from the hips at `pivot` (bind figure space), its mass at
 * `mass` (the hem), a damped spring as the locks' (hz, zeta, gain, max, hang). Its weights on the garment's body (sculpt.ts
 * clothWeights): from 0 at height y0 down to `w` at y1 (figure y), round the body from angle a0 to a1 (atan2(x, z): 0 the
 * front, + the character's left), feathered over `feather` rad; on the pieces named (an under-layer takes the same, so the two
 * move as one). June's cardigan: its two loose fronts and its back swing behind her stride and settle when she stops (rigid,
 * "the cardigan hem stays rigid through the stride and the stop", critic r2, 01 at 1.35-2.6 s).
 * `driver` 'chest': the panel still rests as the hips carry it (its weights are the hips' share, so at rest nothing moves),
 * but it swings about `pivot` as the CHEST carries it, by its hem's lag behind the chest's motion: a seated body's hips hardly
 * move when it bends, sits back or lifts its chest, so a hips-driven front never moved there (critic r10: "no visible drag or
 * settle on the cardigan", 01 37.87-38.12; the overshirt on Felix's 94.19 lift). The pivot is up at the chest, so the hem swings
 * on a 30 cm arc. `inK`: the share of a swing in toward the body that it keeps (the body is in the way; the cloth-through).
 * `flare`: the hem's lag ALONG the panel (toward its pivot: the body dropping away under it, as in a sit) turns it out from the
 * body by this × that lag (a turn alone sees only the lag across the panel, and a sit's lag is nearly all along it)
 */
export interface ClothSpec {
  name: string;
  pivot: V3;
  mass: V3;
  hz: number;
  zeta: number;
  gain: number;
  max: number;
  hang: number;
  y0: number;
  y1: number;
  w: number;
  a0: number;
  a1: number;
  feather: number;
  pieces: string[];
  driver?: 'hips' | 'chest';
  inK?: number;
  flare?: number;
  /** the body bones whose shares pass to the panel (default the hips'): one twin bone per source, each that bone's own
   *  transform turned about the pivot, so at rest the garment is exactly as before (a front from the collar down takes the
   *  chest's and the spine's shares too, so the whole open front swings and hangs, not just its hem) */
  src?: ClothSrc[];
}
export type ClothSrc = 'hips' | 'spine' | 'chest';
/** each character's panel bones in order (one per panel per source): character.ts makes them after the body's, sculpt.ts
 *  clothWeights weights them, both from this list */
export function clothBones(id: CharId) {
  const out: { spec: ClothSpec; src: ClothSrc; panel: number }[] = [];
  (CLOTH[id] ?? []).forEach((spec, panel) => {
    for (const src of spec.src ?? ['hips']) out.push({ spec, src, panel });
  });
  return out;
}
/**
 * FRONT: the chest-driven fronts (June's cardigan, Felix's open overshirt): the pivot's height over the hip joint and its radius
 * round the body (figure units), the spring (hz, zeta: one overshoot, settled in ~0.5 s), `gain`, `max` (rad), and `inK` (a swing
 * in toward the body keeps this share). Felix's `a0` is inside his opening's edge by half the feather, so the overshirt's edge
 * itself swings whole
 */
export const FRONT = {
  june: { pivotY: 0.16, pivotR: 0.085, hz: 1.9, zeta: 0.32, gain: 1.8, max: 0.36, inK: 0.3, flare: 1.4 },
  felix: { pivotY: 0.235, pivotR: 0.085, hz: 2.0, zeta: 0.32, gain: 1.6, max: 0.3, inK: 0.3, flare: 1.2, a0: 0.2, a1: 1.15, y0: 0.2, hem: -0.04 },
};
export const CLOTH: Partial<Record<CharId, ClothSpec[]>> = (() => {
  const hy = hipHeight(DIMS.june);
  const hem = hy - 0.075;
  const panel = (name: string, a0: number, a1: number, r: number): ClothSpec => {
    const am = (a0 + a1) / 2;
    return {
      name,
      pivot: [Math.sin(am) * r * 0.85, hy + 0.06, Math.cos(am) * r * 0.85 - 0.006],
      mass: [Math.sin(am) * r, hem + 0.02, Math.cos(am) * r - 0.006],
      hz: 1.6,
      zeta: 0.36,
      gain: 0.8,
      max: 0.24,
      hang: 0.2,
      y0: hy + 0.05,
      y1: hem + 0.01,
      w: 0.85,
      a0,
      a1,
      feather: 0.35,
      pieces: ['outer', 'top'],
    };
  };
  // (a front hung from the chest: FRONT)
  const front = (base: ClothSpec, F: { pivotY: number; pivotR: number; hz: number; zeta: number; gain: number; max: number; inK: number; flare: number }, hy0: number): ClothSpec => {
    const am = (base.a0 + base.a1) / 2;
    return { ...base, pivot: [Math.sin(am) * F.pivotR, hy0 + F.pivotY, Math.cos(am) * F.pivotR], hz: F.hz, zeta: F.zeta, gain: F.gain, max: F.max, driver: 'chest', inK: F.inK, flare: F.flare };
  };
  const hyF = hipHeight(DIMS.felix);
  const FF = FRONT.felix;
  const felixFront = (name: string, a0: number, a1: number): ClothSpec => {
    const am = (a0 + a1) / 2;
    const r = 0.1;
    return front(
      {
        name,
        pivot: [0, 0, 0],
        mass: [Math.sin(am) * r, hyF + FF.hem + 0.015, Math.cos(am) * r],
        hz: 0, zeta: 0, gain: 0, max: 0,
        hang: 0.2,
        y0: hyF + FF.y0,
        src: ['hips', 'spine', 'chest'],
        y1: hyF + FF.hem + 0.005,
        w: 0.85,
        a0,
        a1,
        feather: 0.35,
        pieces: ['outer', 'top'],
      },
      FF,
      hyF,
    );
  };
  return {
    june: [front(panel('hemL', 0.05, 1.75, 0.12), FRONT.june, hy), front(panel('hemR', -1.75, -0.05, 0.12), FRONT.june, hy), panel('hemB', 1.75, 2 * Math.PI - 1.75, 0.13)],
    felix: [felixFront('frontL', FF.a0, FF.a1), felixFront('frontR', -FF.a1, -FF.a0)],
  };
})();

/**
 * FLESH: the cheeks' follow-through, for the face (face.ts reads FacePose.lag: the flesh's lag behind the head, head space, m;
 * pixar-face's flesh morph turns it into the cheeks, jowls and mouth corners moving as one soft mass). A light spring (the lag
 * peaks 2-3 frames behind at 12 fps), measured at the cheek's middle (character.ts fleshLag)
 */
export const FLESH = { hz: 2.8, zeta: 0.35 };
/**
 * FLESH_CALM (anim-r1 `fleshcalm`): the flesh as a stiffer, damped spring. FLESH's 2.8 Hz at zeta 0.35 rang at a walk's step
 * rate (June's walk-in in 01 steps about four times a second, her head bobbing 3 cm): its lag ran to 3-5 cm either way, so
 * FLESH_LAG held the cheeks at its limits and flipped them between them each step, 1 cm in a frame (01 1.2-2.6, 13, 14, 16),
 * and a laugh's "ha"s swung them limit to limit too (the face critic's "5 mm jowl bounce", 19 50.4). A cheek rides its skull:
 * at 6 Hz and 0.6 a walk's lag is 0.8-1.7 cm, a laugh's 3 mm, a seated close's 1 mm, and each settles without ringing
 */
export const FLESH_CALM = { hz: 6, zeta: 0.6 };

/**
 * HOLD_CREEP (anim-r1, moving holds; `&toyoff=holdlife`): the head never parks dead on a pose. Its turn on the chest trails the
 * turn the acting asks for by a slow, well-damped spring (`hz`, `zeta`), `gain` of the way: a nod, a tilt or a new eye-line
 * arrives at about four fifths of its turn on time and creeps the rest in over the next half second, so the hold after it
 * still moves a little and settles (critic r17: "seven near-identical frames read as dead", June's close in 16 at 33.6-34.2 in
 * today's timing; studios keep a hold alive with a drift and a late settle). The eyes are aimed after the head, so the eye-line
 * stays on its target. `max` caps the trail (rad). The neck takes `neck` of it, the head the rest
 */
export const HOLD_CREEP = { hz: 0.9, zeta: 0.8, gain: 0.2, max: 0.08, neck: 0.35 };
/**
 * HEAD_DRAG (anim-r1, overlap; `&toyoff=overlap`): the head is a weight on the neck, so when the chest turns under it (a sit's
 * lean, a laugh's arch and curl, a lean in, the walk's twist and roll) the head trails the turn by `gain` of a damped spring's
 * lag (`hz`, `zeta`) and catches up a beat later, the neck taking `neck` of it: the body's own overlap, a move breaking through
 * the spine to the head instead of the head riding the chest as one block (critic r17: "peaks never escalate through the body";
 * every critic: overlap 2 of 5). `max` caps it (rad). The eyes are aimed after, so the eye-line holds. It trails the chest's
 * tips and rolls, not its turns about the world's up: a head leads a turn (the eyes first), it doesn't drag behind it
 */
export const HEAD_DRAG = { hz: 1.6, zeta: 0.6, gain: 0.4, max: 0.08, neck: 0.4 };

// ------------------------------------------------------------------ the spring
/** h(τ): the damped spring's impulse response, faded to 0 over the window's end */
function hResp(tau: number, w: number, s: number, wd: number) {
  if (tau <= 0) return 0;
  const W = FOLLOW.window, F = FOLLOW.fade;
  const fade = tau <= W - F ? 1 : tau >= W ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (tau - (W - F))) / F);
  void w;
  return Math.exp(-s * tau) * (Math.sin(wd * tau) / wd) * fade;
}

const _v = new THREE.Vector3();
/**
 * a mass's lag behind its rig-carried place (world metres) at t: x(t) its place now, xs its places at the samples' times
 * (ascending, all before t)
 */
export function lagOf(t: number, xNow: THREE.Vector3, ts: number[], xs: THREE.Vector3[], hz: number, zeta: number, out = new THREE.Vector3()) {
  const w = 2 * Math.PI * hz;
  const s = zeta * w, wd = w * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  out.set(0, 0, 0);
  // nodes from τ = 0 (now, y = 0) back through the samples
  let tauA = 0, hA = 0;
  let yA = _v.set(0, 0, 0).clone();
  for (let i = ts.length - 1; i >= 0; i--) {
    const tauB = t - ts[i];
    if (tauB <= tauA + 1e-9) continue;
    if (tauA >= FOLLOW.window) break;
    const yB = xs[i].clone().sub(xNow);
    const hB = hResp(tauB, w, s, wd);
    // Σ (Δy / Δτ)(h_b − h_a)
    out.addScaledVector(yB.clone().sub(yA), (hB - hA) / (tauB - tauA));
    tauA = tauB;
    hA = hB;
    yA = yB;
  }
  // (before the first sample the actor is taken as still: y stays at its last value, no more terms)
  return out;
}

/** the gravity sag's change in the head's frame (head space units: metres / scale), for a spring of hz */
export function sagOf(hz: number, headQ: THREE.Quaternion, scale: number, out = new THREE.Vector3()) {
  const w = 2 * Math.PI * Math.max(hz, FOLLOW.hangHz);
  const k = FOLLOW.g / (w * w) / scale;
  out.set(0, -1, 0).applyQuaternion(headQ.clone().invert()).sub(_v.set(0, -1, 0)).multiplyScalar(k);
  return out;
}
