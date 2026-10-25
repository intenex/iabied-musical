import type { ProfessorPose } from '../../../heroes/gh-professor.ts';
import * as THREE from 'three';
import { lerp } from '../../../kit/anim.ts';

/** shared puppet animation helpers for the lecture-stage sections (intro, outro; builder A) */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** mouth: open on each spoken word (a quick flap per syllable-ish) */
export function talkAt(words: { t0: number; t1: number }[], t: number) {
  for (const q of words) {
    if (t >= q.t0 - 0.02 && t <= q.t1 + 0.04) {
      const u = (t - q.t0) / Math.max(0.1, q.t1 - q.t0);
      return 0.35 + 0.65 * Math.abs(Math.sin(u * Math.PI * Math.max(1, Math.round((q.t1 - q.t0) / 0.16))));
    }
  }
  return 0;
}

/**
 * a camera kick on an impact: 0 before t0, a quick eased rise over `attack` s, then an exponential settle (tau).
 * Use it as ONE directional nudge (a dip, a push), never as the amplitude of noise: the r1 shake() kicks and the
 * constant handheld noise read as jitter (the user's rule: cameras hold or make one eased move).
 */
export function kick(t: number, t0: number, tau = 0.2, attack = 0.06) {
  if (t < t0) return 0;
  const a = Math.min(1, (t - t0) / attack);
  return a * a * (3 - 2 * a) * Math.exp(-Math.max(0, t - t0 - attack) / tau);
}

/**
 * a light swell over a run of impacts (round 3: what replaces the full-frame flashes): each impact rises over `attack`
 * s and settles over `tau` s (kick()), and they merge (1 − Π(1 − k)), so a fast run of slams reads as one sustained
 * lift that breathes with them, never one blink per impact (a blink per letter strobed at up to 15 Hz).
 */
export function swell(t: number, times: number[], tau = 0.5, attack = 0.12) {
  let q = 1;
  for (const t0 of times) q *= 1 - kick(t, t0, tau, attack);
  return 1 - q;
}

/** blend two Professor poses (angles, lean, fluster…); `hold` switches at the midpoint */
export function mixPose(a: Partial<ProfessorPose>, b: Partial<ProfessorPose>, k: number): Partial<ProfessorPose> {
  const A = (x: number[] | undefined, n: number) => x ?? new Array(n).fill(0);
  const aa = A(a.arm, 3);
  const ba = A(b.arm, 3);
  const ab = A(a.backArm, 2);
  const bb = A(b.backArm, 2);
  return {
    arm: [lerp(aa[0], ba[0], k), lerp(aa[1], ba[1], k), lerp(aa[2], ba[2], k)],
    backArm: [lerp(ab[0], bb[0], k), lerp(ab[1], bb[1], k)],
    lean: lerp(a.lean ?? 0, b.lean ?? 0, k),
    head: lerp(a.head ?? 0, b.head ?? 0, k),
    hold: k < 0.5 ? a.hold : b.hold,
    fluster: lerp(a.fluster ?? 0, b.fluster ?? 0, k),
    breath: lerp(a.breath ?? 0, b.breath ?? 0, k),
    blush: lerp(a.blush ?? 0, b.blush ?? 0, k),
    specs: lerp(a.specs ?? 0, b.specs ?? 0, k),
  };
}

/** a word's onset (or end) in a line, matched by text; fb if missing; nth for repeats */
export function wordAt(line: { words: { text: string; t0: number; t1: number }[] } | undefined, word: string, fb: number, end = false, nth = 0) {
  const ws = line?.words.filter((q) => norm(q.text) === norm(word)) ?? [];
  const x = ws[nth];
  return (end ? x?.t1 : x?.t0) ?? fb;
}

/**
 * a crane from close to far that moves evenly ON SCREEN: the distance to the subject grows geometrically and the
 * direction turns on a great circle (a lerped position whips near the subject and crawls at the far end; No. 04's v3
 * crane from the pawn ran 180 px a frame)
 */
export function crane(fromPos: THREE.Vector3, fromLook: THREE.Vector3, toPos: THREE.Vector3, toLook: THREE.Vector3, u: number) {
  const look = fromLook.clone().lerp(toLook, u);
  const a = fromPos.clone().sub(fromLook);
  const b = toPos.clone().sub(toLook);
  const da = a.length();
  const db = b.length();
  const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), a.clone().normalize());
  const qb = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().normalize());
  const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(qa.slerp(qb, u));
  return { pos: look.clone().addScaledVector(dir, da * Math.pow(db / da, u)), look };
}
