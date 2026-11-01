import type { StitchWork } from '../../../heroes/wl-stitch.ts';

/**
 * STITCH ORDER (sweep 7, the contact lens): a scene's support is stitched before what rests on it, so nothing sits or
 * stands on air while the needle works. `StitchWork.schedule(prefix, t0, t1)` stitches a prefix's items in plan order,
 * and plan order is also what decides which fill lies over which (a later fill hides an earlier one); so the plans keep
 * their order for the layering, and the TIMES are reordered here.
 *
 *   stitchInOrder(work, t0, t1, [['work.talk.table', 0.6], [['work.talk.a', 'work.talk.b'], 1.5], ['work.talk.cap', 0.4]])
 *
 * Each group gets a share of [t0, t1] by its weight, one after another; a group of several prefixes is stitched in
 * parallel (both coasts' negotiators at once). Prefixes match as in `schedule` (an id equal to it or starting with it:
 * end a figure's prefix with '.' where another id shares its start, e.g. 'life.pub.b.' vs 'life.pub.board').
 */
export type StitchGroup = [string | string[], number];

export function stitchInOrder(work: StitchWork, t0: number, t1: number, groups: StitchGroup[]) {
  const tot = groups.reduce((s, g) => s + g[1], 0) || 1;
  let c = 0;
  for (const [p, wt] of groups) {
    const a = t0 + ((t1 - t0) * c) / tot;
    c += wt;
    const b = t0 + ((t1 - t0) * c) / tot;
    for (const q of Array.isArray(p) ? p : [p]) work.schedule(q, a, b);
  }
}
