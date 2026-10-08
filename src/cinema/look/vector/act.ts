import { curve, hold, springKick, springStep, wobble, type Key } from '../../kit/motion.ts';
import { hash } from '../../kit/anim.ts';

/**
 * ACTING helpers for the vector rig: pure functions of time a scene engine
 * calls every frame (frames render out of order: no state, no Math.random).
 *
 *   blink(t, t0)              one blink starting at t0: a fast close (70 ms), a slower open (130 ms)
 *   autoBlink(t, seed, every) a natural blink schedule (every ~3–5 s, jittered by seed), 0..1
 *   breath(t, period, phase)  0..1 inhale curve (a slow ease in, a quicker release)
 *   nod(t, t0, amp)           a nod landing on t0 (down then a small rebound), radians
 *   tiltTo(t, keys)           a held head tilt/turn through keys, springy settle
 *   glance(t, t0, t1, ease)   0 → 1 gaze shift at t0 (eyes lead), back at t1
 *   lead(t, d)                a time offset for overlap (the head follows the eyes by d)
 *   flick(t, t0, freq, amp)   a damped wiggle after t0 (a letter shaken, a hand flourish)
 *   settle(t, t0, freq, zeta) springStep, re-exported for poses that overshoot into place
 */

export function blink(t: number, t0: number) {
  return hold(t, t0, t0 + 0.07, t0 + 0.1, t0 + 0.23);
}

export function autoBlink(t: number, seed = 0, every = 3.8) {
  // blink slots every `every` s, each jittered within its slot
  const k = Math.floor(t / every);
  let v = 0;
  for (let i = k - 1; i <= k; i++) {
    const t0 = i * every + hash(i * 7.13 + seed * 31.7) * every * 0.7;
    v = Math.max(v, blink(t, t0));
  }
  return v;
}

export function breath(t: number, period = 3.6, phase = 0) {
  const u = ((t / period + phase) % 1 + 1) % 1;
  // inhale over 45% of the cycle, exhale faster, a short rest
  if (u < 0.45) return 0.5 - 0.5 * Math.cos((u / 0.45) * Math.PI);
  if (u < 0.8) return 0.5 + 0.5 * Math.cos(((u - 0.45) / 0.35) * Math.PI);
  return 0;
}

export function nod(t: number, t0: number, amp = 0.1, freq = 2.6) {
  // springKick peaks ~1/(4 freq) after release: release early so the deepest point lands on t0
  return amp * springKick(t, t0 - 0.25 / freq, freq, 0.45);
}

export function tiltTo(t: number, keys: Key[]) {
  return curve(t, keys);
}

export function glance(t: number, t0: number, t1 = Infinity, dur = 0.12) {
  return hold(t, t0, t0 + dur, t1, t1 + dur * 1.4);
}

export const lead = (t: number, d: number) => t - d;

export function flick(t: number, t0: number, freq = 5, amp = 0.15, decay = 0.25) {
  return amp * wobble(t, t0, freq, decay);
}

export const settle = springStep;
