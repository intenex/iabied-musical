import * as THREE from 'three';
import { seg } from '../../../kit/anim.ts';

/**
 * THE CALM CAMERA (the polish pass, 2026-10-23): the helpers every No. 17 shot uses so a move is one slow, eased,
 * motivated move and never a whip, a kink or a one-frame jump (the user's rule since the book scenes, 2026-10-19:
 * "cameras hold still within a shot, or make one slow, eased, motivated move").
 *   mj(u)                  minimum-jerk ease 0..1: zero velocity AND zero acceleration at both ends, so a move that
 *                          starts or stops never kinks (easeInOutCubic stops with zero velocity but a corner in
 *                          acceleration; smooth() a corner at the ends' acceleration too)
 *   ease(t, t0, t1)        mj over a time window
 *   glideV3(t, keys)       a path through keyed holds, min-jerk between each pair: [{ t, p }] (a hold = two keys
 *                          with the same p)
 *   steady(f, t, lo, hi)   a time filter over a camera function: the average of f over ±STEADY.window around t,
 *                          clamped to the shot [lo, hi]. It turns a camera that follows something discrete (a rung
 *                          index, a chaser's head) into one continuous move, and rounds off any kink, without
 *                          changing where the shot starts, rests or lands
 *   dip(env, amp)          the camera's answer to a stomp: one small downward dip that settles (env is a kickAt
 *                          envelope, amp metres). It replaces the kit's shake() (noise: a wobble; the brief, 2026-10-23)
 *   kickAt(t, t0, tau)     a stomp's envelope that starts FROM REST (round 3, cam-b: the kit's softHit starts at its
 *                          full slope on the impact's frame, its 0.08 s attack two frames at 30 fps, so a dip driven
 *                          by it jumped in one frame; mv-cam-a's finding, after No. 07's kick.ts). Same call shape
 *                          and depth as softHit(t, t0, tau): it peaks at softHit's peak KICK_RISE s after the impact
 *                          and settles over ~0.4 s
 * Measure a section's camera with the probe in docs/progress/mv/17.md › Tools (screen px per frame; calm < ~25).
 */

/** the steady filter's half-window (s) and its taps */
export const STEADY = { window: 0.45, taps: 13 };

export const mj = (u: number) => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * x * (10 + x * (-15 + 6 * x));
};
export const ease = (t: number, t0: number, t1: number) => mj(seg(t, t0, t1));

/** a stomp kick's rise (s): from rest on the impact to the bottom of its dip (4-5 frames at 30 fps) */
export const KICK_RISE = 0.15;
/** the kit softHit's attack (s), for kickAt's matching depth */
const SOFT_ATTACK = 0.08;
/** the camera kick's envelope for an impact at t0 (see the header): 0 before it, x² e^(2(1 − x)) from rest, scaled to
 *  softHit(t, t0, tau)'s peak; a longer tau settles more slowly */
export function kickAt(t: number, t0: number, tau = 0.12) {
  if (t <= t0) return 0;
  const a = SOFT_ATTACK;
  const peak = (tau / (a + tau)) * Math.pow(a / (a + tau), a / tau);
  const x = (t - t0) / (KICK_RISE * Math.max(1, tau / 0.16));
  return peak * x * x * Math.exp(2 * (1 - x));
}

export type Key = { t: number; p: THREE.Vector3Like };
/** a path through keyed holds: before the first key its p, after the last its p, min-jerk between neighbours */
export function glideV3(t: number, keys: Key[]): THREE.Vector3 {
  if (t <= keys[0].t) return new THREE.Vector3().copy(keys[0].p as THREE.Vector3);
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = keys[i - 1];
      const b = keys[i];
      const u = mj((t - a.t) / Math.max(1e-6, b.t - a.t));
      return new THREE.Vector3(a.p.x + (b.p.x - a.p.x) * u, a.p.y + (b.p.y - a.p.y) * u, a.p.z + (b.p.z - a.p.z) * u);
    }
  }
  return new THREE.Vector3().copy(keys[keys.length - 1].p as THREE.Vector3);
}

export type Pose = { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number; focus?: number };
/** the steady filter: a raised-cosine average of f over [t − w, t + w], each sample clamped into the shot [lo, hi] */
export function steady(f: (t: number) => Pose, t: number, lo: number, hi: number, w = STEADY.window, taps = STEADY.taps): Pose {
  const pos = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  let fov = 0;
  let focus = 0;
  let hasFocus = true;
  let sw = 0;
  for (let k = 0; k < taps; k++) {
    const x = (k / (taps - 1)) * 2 - 1;
    const wt = 0.5 + 0.5 * Math.cos(Math.PI * x);
    if (wt <= 0) continue;
    const ts = Math.min(hi, Math.max(lo, t + x * w));
    const p = f(ts);
    pos.addScaledVector(p.pos, wt);
    tgt.addScaledVector(p.tgt, wt);
    fov += p.fov * wt;
    if (p.focus === undefined) hasFocus = false;
    else focus += p.focus * wt;
    sw += wt;
  }
  return { pos: pos.multiplyScalar(1 / sw), tgt: tgt.multiplyScalar(1 / sw), fov: fov / sw, focus: hasFocus ? focus / sw : undefined };
}

/** one small downward dip that settles: the camera's answer to a stomp (env: a softHit envelope 0..1; amp in m) */
export const dip = (env: number, amp: number) => new THREE.Vector3(0, -amp * Math.min(1, env), 0);
