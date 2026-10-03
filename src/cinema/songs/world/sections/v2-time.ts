import type { SectionCtx } from '../../../song.ts';
import { screenSpan } from '../video.ts';

/**
 * Word times for builder B's v2, found by each LINE's text and then the WORD's
 * text (aligned timing); the aligned seconds below are the fallbacks, shifted by
 * the first line. The span on screen comes from video.ts screenSpan (61.31–86.93).
 */
export interface V2Times {
  start: number;
  end: number;
  three: number;
  loose: number;
  ai: number;
  reads: number;
  last: number;
  mind: number;
  l1End: number;
  every: number;
  understood: number;
  writes: number;
  smarter2: number;
  self: number;
  refined: number;
  l2End: number;
  smarter3: number;
  again1: number;
  again2: number;
  l3End: number;
  it4: number;
  looks: number;
  reactors: number;
  sees: number;
  inelegance: number;
  l4End: number;
}

const FB: V2Times = {
  start: 61.31, end: 86.93,
  three: 61.84, loose: 62.6, ai: 63.74, reads: 64.18, last: 64.6, mind: 65.96, l1End: 66.42,
  every: 68.72, understood: 69.56, writes: 71.16, smarter2: 71.66, self: 72.26, refined: 73.12, l2End: 73.82,
  smarter3: 75.2, again1: 76.94, again2: 78.74, l3End: 79.22,
  it4: 81.46, looks: 81.58, reactors: 82.1, sees: 84.86, inelegance: 85.8, l4End: 86.68,
};

interface Word { text: string; t0: number; t1: number }
interface Line { text: string; t0: number; t1: number; words: Word[] }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

export function v2Times(ctx: SectionCtx): V2Times {
  const lines = ctx.clock.linesIn('v2') as unknown as Line[];
  const find = (text: string) => lines.find((l) => norm(l.text) === norm(text));
  const L1 = find('Three years loose, the AI reads the last page of its own mind');
  const L2 = find('Every thought now understood, it writes a smarter self, refined');
  const L3 = find('Smarter, and again, and again');
  const L4 = find('It looks at our reactors and sees inelegance');
  const shift = L1 ? L1.t0 - FB.three : 0;
  const F = (k: keyof V2Times) => FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof V2Times, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t0 ?? F(k);
  const e = (l: Line | undefined, k: keyof V2Times) => l?.t1 ?? F(k);
  let start = FB.start;
  let end = FB.end;
  try {
    [start, end] = screenSpan(ctx.clock, 'v2');
  } catch {
    /* fallbacks */
  }
  return {
    start, end,
    three: w(L1, 'three', 'three'), loose: w(L1, 'loose', 'loose'), ai: w(L1, 'ai', 'ai'), reads: w(L1, 'reads', 'reads'), last: w(L1, 'last', 'last'), mind: w(L1, 'mind', 'mind'), l1End: e(L1, 'l1End'),
    every: w(L2, 'every', 'every'), understood: w(L2, 'understood', 'understood'), writes: w(L2, 'writes', 'writes'), smarter2: w(L2, 'smarter', 'smarter2'), self: w(L2, 'self', 'self'), refined: w(L2, 'refined', 'refined'), l2End: e(L2, 'l2End'),
    smarter3: w(L3, 'smarter', 'smarter3'), again1: w(L3, 'again', 'again1', 0), again2: w(L3, 'again', 'again2', 1), l3End: e(L3, 'l3End'),
    it4: w(L4, 'it', 'it4'), looks: w(L4, 'looks', 'looks'), reactors: w(L4, 'reactors', 'reactors'), sees: w(L4, 'sees', 'sees'), inelegance: w(L4, 'inelegance', 'inelegance'), l4End: e(L4, 'l4End'),
  };
}
