import type { SceneTiming } from './types.ts';

/**
 * A time in a retimed scene (tools/voice/retime.ts shortened some of its beats) → the same moment in the timing it
 * had before, through every pass in `retimed`. Anything keyed to the old times maps through this: the released films'
 * camera pins (look-approved.ts), which match a shot by its start. A moment inside a cut maps to the cut's end, where
 * what followed the beat was. A scene that was never retimed maps to itself.
 */
export function beforeRetime(t: Pick<SceneTiming, 'retimed'>, at: number): number {
  let x = at;
  const passes = t.retimed ?? [];
  for (let k = passes.length - 1; k >= 0; k--) {
    let removed = 0;
    for (const [a, b] of passes[k].cuts) {
      if (x + removed < a - 1e-6) break;
      removed += b - a;
    }
    x += removed;
  }
  return Math.round(x * 1000) / 1000;
}
