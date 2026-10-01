import type { ProfessorPose } from '../../../heroes/gh-professor.ts';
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
