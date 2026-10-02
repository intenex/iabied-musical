import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusFB } from './ch2-time.ts';

/**
 * FINAL CHORUS word times (builder D): the same chorus as ch2, keyed by line
 * text + word text (ch2-time.ts helpers). FB_FINAL is the aligned take, used
 * only if the aligner loses a word.
 */
export const FB_FINAL: ChorusFB = {
  point1: 207.31, stick1: 207.65, and1: 208.34, fall: 208.76, fallEnd: 209.25,
  point2: 209.78, stick2: 210.1, and2: 210.96, gone: 211.42, goneEnd: 211.91,
  you1: 212.28, know1: 212.72, allowed1: 213.34, allowed1End: 214.32,
  you2: 214.9, game: 215.68, on: 216.14, onEnd: 216.44,
  how1: 216.38, was1: 216.56, that1: 216.68, allowedQ1: 217.08, allowedQ1End: 217.82,
  how2: 218.02, was2: 219.0, that2: 219.3, allowedQ2: 219.68, allowedQ2End: 221.4,
  you3: 221.9, cant: 222.08, dodge: 222.54, what: 223.1, dont: 223.86, understand: 224.64, understandEnd: 226.36,
  how3: 226.85, was3: 227.02, that3: 227.14, allowedQ3: 227.52, allowedQ3End: 228.11,
};

export const finalTimes = (ctx: SectionCtx) => chorusTimes(ctx, 'final', FB_FINAL);
