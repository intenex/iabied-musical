import type { SectionCtx } from '../../../song.ts';
import { findLine, screenSpan, wordEnd, wordT } from './ch2-time.ts';

/**
 * OUTRO word times (builder D): THE SKEPTIC (spoken, calm) "We'll beat them on
 * the beach." and THE LOOKOUT (whispered) "This time, the ship is a mind."
 * Keyed by line text + word text; FB_OUTRO is the aligned take, used only if
 * the aligner loses a word.
 */
export const OUTRO_LINES = {
  beach: "We'll beat them on the beach.",
  mind: 'This time, the ship is a mind.',
} as const;

export const FB_OUTRO = {
  well: 229.44, beat: 229.64, beach: 230.26, beachEnd: 230.67,
  this: 233.72, time: 233.98, timeEnd: 234.36, the: 235.86, ship: 236.08, is: 236.36, mind: 236.6, mindEnd: 237.07,
  /** the take's last wave (s) */
  end: 242.0,
};

export type OutroTimes = Record<keyof typeof FB_OUTRO, number> & { t0: number; t1: number };

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const b = findLine(ctx, 'outro', OUTRO_LINES.beach);
  const m = findLine(ctx, 'outro', OUTRO_LINES.mind);
  const [t0, t1] = screenSpan(ctx, 'outro');
  return {
    t0,
    t1,
    well: wordT(b, "We'll", F.well),
    beat: wordT(b, 'beat', F.beat),
    beach: wordT(b, 'beach', F.beach),
    beachEnd: wordEnd(b, 'beach', F.beachEnd),
    this: wordT(m, 'This', F.this),
    time: wordT(m, 'time', F.time),
    timeEnd: wordEnd(m, 'time', F.timeEnd),
    the: wordT(m, 'the', F.the),
    ship: wordT(m, 'ship', F.ship),
    is: wordT(m, 'is', F.is),
    mind: wordT(m, 'mind', F.mind),
    mindEnd: wordEnd(m, 'mind', F.mindEnd),
    end: Math.max(t1, F.end),
  };
}
