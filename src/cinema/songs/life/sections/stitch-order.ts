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

/**
 * A PERSON ARRIVES AS A PERSON (sweep 10 round 6; critic 4 #10). In plan order a figure is worked part by part (the
 * far leg, the far arm, the near leg, the tunic, the head, the near arm), and at the procession's pace that is a part
 * a frame: a leg, a slab, a headless body, then the walker. `stitchFigure` keeps the plan (so the layering) and
 * re-times each part inside the figure's window [t0, t1]:
 *   - the OUTLINES (ids ending '.line': the walnut stem stitch round every part) first, feet to head, so the whole
 *     person is on the linen as a drawn outline within the first frames;
 *   - then everything else (fills, shades, folds, the face, the fingers) rising from the feet to the head, each part
 *     overlapping the next, so the wool climbs the outline instead of arriving in blocks.
 * All shares of the window: `outSpan` the outlines' start from the feet (0) to the head, `outLen` how long each takes;
 * `fillAt` when the wool starts at the feet, `fillSpan` how much later at the head, `fillLen` how long each part takes
 * (fillAt + fillSpan + fillLen = 1 ends on t1). A part's height is its lowest point between the figure's feet and top.
 */
export interface FigureFlow {
  outSpan: number;
  outLen: number;
  fillAt: number;
  fillSpan: number;
  fillLen: number;
}

export function stitchFigure(work: StitchWork, prefix: string, t0: number, t1: number, flow: FigureFlow) {
  const S = work.strokes(prefix);
  if (!S.length) return;
  const lo = Math.min(...S.map((s) => s.y0));
  const H = Math.max(1e-6, Math.max(...S.map((s) => s.y1)) - lo);
  // one window per id (the hair's strands and the fingers share theirs); shorter ids first, so an id that begins
  // another keeps its own window
  const byId = new Map<string, number>();
  for (const s of S) byId.set(s.id, Math.min(byId.get(s.id) ?? Infinity, s.y0));
  const D = t1 - t0;
  for (const [id, y] of [...byId].sort((a, b) => a[0].length - b[0].length)) {
    const u = (y - lo) / H;
    const line = id.endsWith('.line');
    const a = t0 + D * (line ? flow.outSpan * u : flow.fillAt + flow.fillSpan * u);
    work.schedule(id, a, a + D * (line ? flow.outLen : flow.fillLen));
  }
}

/**
 * Every figure under `prefix` (found by its head, `<figure>.head.fill`) re-timed by `stitchFigure` inside the window
 * its schedule already gave it, so a scene's order (the tub before the children, one friend after another) stays as
 * it is and only the order INSIDE each person changes. Call it after the scene's schedules; figures stitched long ago
 * or never (no window) are left alone.
 */
export function flowFigures(work: StitchWork, prefix: string, flow: FigureFlow) {
  for (const h of work.strokes(prefix)) {
    if (!h.id.endsWith('.head.fill')) continue;
    const fig = h.id.slice(0, -'head.fill'.length);
    const idx = work.itemsOf(fig);
    const t0 = Math.min(...idx.map((i) => work.items[i].t0));
    const t1 = Math.max(...idx.map((i) => work.items[i].t1));
    if (!(t1 - t0 > 0.05) || Math.abs(t0) > 1e5 || Math.abs(t1) > 1e5) continue;
    stitchFigure(work, fig, t0, t1, flow);
  }
}
