import type { SectionCtx } from '../../../song.ts';
import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * CHORUS WORD TIMES (builder C). Every hit in ch1, ch2 and ch3 keys to an
 * aligned lyric word, found BY TEXT: the line by its normalised text (each
 * chorus's own wording; ch3 sings "It" for "They"), then the word by its text
 * (the k-th match when a word repeats in the line). FB holds the take's own
 * offsets from each chorus's first word ("Smart"), measured on ch1; they are
 * used only if the aligner ever loses a word and never drive a hit alone.
 *
 * Lines (ch3's wording after the slash):
 *   L1 "Smart is how you steer"
 *   L2 "It's not where you steer to"
 *   L3 "They could name the nest we'd call correct" / "It could know the world you'd call correct"
 *   L4 "And never build it for you"
 *   L5 "They're not aiming where we're aiming" / "It's not aiming where you're aiming"
 *   L6 "They were never aiming here" / "It was never aiming here"
 *   L7 "Oh, they're not aiming where we're aiming" / "Oh, it's not aiming where you're aiming"
 *   L8 "Never here"
 */

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z' ]/g, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** fallback offsets (s) from "Smart", measured on ch1 (used only if a word goes missing) */
export const FB = {
  smart: 0, how: 0.7, steer: 1.32, l1end: 1.77,
  its: 2.38, not2: 2.54, where2: 3.08, steer2: 3.92, to: 4.52, l2end: 4.96,
  they3: 5.32, name: 5.9, nest: 6.6, call: 7.32, correct: 7.88, l3end: 8.46,
  and4: 8.54, never4: 8.68, build: 9.04, it4: 9.7, for4: 9.94, you4: 10.5, l4end: 10.94,
  they5: 11.28, not5: 11.5, aiming5: 11.76, where5: 12.78, were5: 13.14, aiming5b: 13.44, l5end: 13.97,
  they6: 14.66, never6: 15.04, aiming6: 15.68, here6: 16.34, l6end: 16.9,
  oh7: 17.0, not7: 17.48, aiming7: 17.72, where7: 18.76, aiming7b: 19.42, l7end: 20.26,
  never8: 20.24, here8: 20.66, l8end: 21.02,
};

/** a chorus opens this long before its first word when pulled in (as video.ts sectionAt) */
export const PULL_LEAD = 0.12;
/** a held-back chorus keeps the screen this long after its last line (as video.ts) */
export const HOLD_TAIL = 0.25;

const LINE_TEXT: string[][] = [
  ['Smart is how you steer'],
  ["It's not where you steer to"],
  ["They could name the nest we'd call correct", "It could know the world you'd call correct"],
  ['And never build it for you'],
  ["They're not aiming where we're aiming", "It's not aiming where you're aiming"],
  ['They were never aiming here', 'It was never aiming here'],
  ["Oh, they're not aiming where we're aiming", "Oh, it's not aiming where you're aiming"],
  ['Never here'],
];

export interface ChorusTimes {
  /** 0 = ch1, 1 = ch2, 2 = ch3 */
  v: 0 | 1 | 2;
  id: string;
  /** when this chorus has the screen (pull-in / hold-back as video.ts) */
  start: number;
  end: number;
  /** each line's first word and last word's end */
  L: number[];
  Lend: number[];
  smart: number; how: number; steer: number;
  its: number; not2: number; where2: number; steer2: number; to: number;
  they3: number; name: number; nest: number; call: number; correct: number;
  and4: number; never4: number; build: number; it4: number; for4: number; you4: number;
  they5: number; not5: number; aiming5: number; where5: number; were5: number; aiming5b: number;
  they6: number; never6: number; aiming6: number; here6: number;
  oh7: number; not7: number; aiming7: number; where7: number; aiming7b: number;
  never8: number; here8: number;
}

function lineOf(lines: TimedLine[], k: number) {
  const want = LINE_TEXT[k].map(norm);
  return lines.find((l) => want.includes(norm(l.text)));
}
/** t0 of the k-th word in line l whose text is any of `words` */
function w0(l: TimedLine | undefined, words: string[], fb: number, k = 0) {
  if (!l) return fb;
  const ws = words.map(norm);
  const m = l.words.filter((w) => ws.includes(norm(w.text)));
  return m[k]?.t0 ?? fb;
}
const lend = (l: TimedLine | undefined, fb: number) => (l ? l.words[l.words.length - 1]?.t1 ?? l.t1 : fb);

export function chorusTimes(ctx: SectionCtx): ChorusTimes {
  const c = ctx.clock;
  const id = ctx.id;
  const v = (id === 'ch1' ? 0 : id === 'ch2' ? 1 : 2) as 0 | 1 | 2;
  const lines = c
    .linesIn(id)
    .slice()
    .sort((a, b) => (a.words[0]?.t0 ?? a.t0) - (b.words[0]?.t0 ?? b.t0));
  const [r0, r1] = c.range(id);
  const Ls = LINE_TEXT.map((_, k) => lineOf(lines, k));
  const base = Ls[0]?.words[0]?.t0 ?? lines[0]?.t0 ?? r0 + 0.12;
  const F = (k: keyof typeof FB) => base + FB[k];
  const first = (k: number, fb: keyof typeof FB) => Ls[k]?.words[0]?.t0 ?? F(fb);
  const last = lines[lines.length - 1];
  const start = Math.min(r0, base - PULL_LEAD);
  const end = Math.max(r1, last ? lend(last, r1) + HOLD_TAIL : r1);
  const [L1, L2, L3, L4, L5, L6, L7, L8] = Ls;
  return {
    v,
    id,
    start,
    end,
    L: [first(0, 'smart'), first(1, 'its'), first(2, 'they3'), first(3, 'and4'), first(4, 'they5'), first(5, 'they6'), first(6, 'oh7'), first(7, 'never8')],
    Lend: [lend(L1, F('l1end')), lend(L2, F('l2end')), lend(L3, F('l3end')), lend(L4, F('l4end')), lend(L5, F('l5end')), lend(L6, F('l6end')), lend(L7, F('l7end')), lend(L8, F('l8end'))],
    smart: w0(L1, ['smart'], F('smart')),
    how: w0(L1, ['how'], F('how')),
    steer: w0(L1, ['steer'], F('steer')),
    its: first(1, 'its'),
    not2: w0(L2, ['not'], F('not2')),
    where2: w0(L2, ['where'], F('where2')),
    steer2: w0(L2, ['steer'], F('steer2')),
    to: w0(L2, ['to'], F('to')),
    they3: first(2, 'they3'),
    name: w0(L3, ['name', 'know'], F('name')),
    nest: w0(L3, ['nest', 'world'], F('nest')),
    call: w0(L3, ['call'], F('call')),
    correct: w0(L3, ['correct'], F('correct')),
    and4: first(3, 'and4'),
    never4: w0(L4, ['never'], F('never4')),
    build: w0(L4, ['build'], F('build')),
    it4: w0(L4, ['it'], F('it4')),
    for4: w0(L4, ['for'], F('for4')),
    you4: w0(L4, ['you'], F('you4')),
    they5: first(4, 'they5'),
    not5: w0(L5, ['not'], F('not5')),
    aiming5: w0(L5, ['aiming'], F('aiming5'), 0),
    where5: w0(L5, ['where'], F('where5')),
    were5: w0(L5, ["we're", "you're"], F('were5')),
    aiming5b: w0(L5, ['aiming'], F('aiming5b'), 1),
    they6: first(5, 'they6'),
    never6: w0(L6, ['never'], F('never6')),
    aiming6: w0(L6, ['aiming'], F('aiming6')),
    here6: w0(L6, ['here'], F('here6')),
    oh7: first(6, 'oh7'),
    not7: w0(L7, ['not'], F('not7')),
    aiming7: w0(L7, ['aiming'], F('aiming7'), 0),
    where7: w0(L7, ['where'], F('where7')),
    aiming7b: w0(L7, ['aiming'], F('aiming7b'), 1),
    never8: w0(L8, ['never'], F('never8')),
    here8: w0(L8, ['here'], F('here8')),
  };
}
