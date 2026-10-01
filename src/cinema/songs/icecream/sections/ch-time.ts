import type { SectionCtx } from '../../../song.ts';
import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * CHORUS WORD TIMES (builder A). Every hit in ch1, ch2 and ch3 keys to an
 * aligned lyric word, found BY TEXT: the line by its normalised text (the
 * k-th line with that text when a line repeats), then the word by its text
 * (the k-th match when a word repeats in the line). The seconds in FB are the
 * aligned take's own values for ch1 (offsets from the chorus's first word),
 * used only if the aligner ever loses a word; they never drive a hit on
 * their own.
 *
 * Lines (all three choruses; ch3 swaps lines 3 and 4 and stops after "You get"):
 *   L1 "Ice cream! (Ice cream!)"          L5 "You don't get what you train for (no, no, no)"
 *   L2 "Nobody saw it coming"              L6 "You get ice cream"
 *   L3 "Ice cream! (Ice cream!)"           L7 "You don't get what you train for"
 *      ch3: "The AI's ice cream? (Nobody knows!)"
 *   L4 "And it has to be frozen"           L8 "You get something weird and sweet (ice cream!)"
 *      ch3: "And you won't see it coming"    ch3: "You get"
 */

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z' ]/g, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** fallback offsets (s) from the chorus's first sung word ("Ice" of L1), measured on ch1 */
export const FB = {
  ice1: 0, cream1: 0.28, eIce1: 1.05, eCream1: 1.26, l1end: 1.69,
  nobody: 1.5, saw: 2.16, coming: 2.64, l2end: 3.34,
  ice3: 3.78, cream3: 4.06, eIce3: 4.42, eCream3: 4.86, l3end: 4.99,
  and4: 5.12, has4: 5.5, be4: 5.92, frozen: 6.14, l4end: 6.84,
  you5: 6.9, dont5: 7.04, get5: 7.38, what5: 7.62, train5: 8.04, for5: 8.44, no1: 8.5, no2: 9.0, no3: 9.5, l5end: 9.85,
  you6: 9.56, get6: 9.72, ice6: 10.18, cream6: 10.42, l6end: 10.77,
  you7: 10.7, dont7: 10.8, get7: 11.1, what7: 11.42, youB7: 11.62, train7: 11.82, for7: 12.3, l7end: 12.65,
  you8: 12.48, get8: 12.68, something: 13.0, weird: 13.72, and8: 14.2, sweet: 14.4, eIce8: 15.06, eCream8: 15.34, l8end: 15.87,
};
/** ch3's own lines (offsets from its first "Ice") */
export const FB3 = {
  the3: 3.0, ais: 3.38, ice3: 3.76, cream3: 4.0, nobody3: 4.48, knows: 4.84, l3end: 5.19,
  and4: 5.2, you4: 5.4, wont: 5.62, see: 5.86, it4: 6.16, coming4: 6.32, l4end: 6.85,
  you8: 12.49, get8: 12.64, l8end: 12.7,
};

/** the section opens this long before its first word when pulled in (as video.ts sectionAt) */
export const PULL_LEAD = 0.12;
/** a held-back section keeps the screen this long after its last line (as video.ts) */
export const HOLD_TAIL = 0.25;

function lineBy(lines: TimedLine[], text: string, nth = 0) {
  const n = norm(text);
  return lines.filter((l) => norm(l.text) === n)[nth];
}
/** t0 of the k-th word whose text is `word` in line l (fallback fb) */
function w0(l: TimedLine | undefined, word: string, fb: number, k = 0) {
  if (!l) return fb;
  const m = l.words.filter((w) => norm(w.text) === norm(word));
  return m[k]?.t0 ?? fb;
}
const lend = (l: TimedLine | undefined, fb: number) => (l ? l.words[l.words.length - 1]?.t1 ?? l.t1 : fb);

export interface ChorusTimes {
  /** 0 = ch1, 1 = ch2, 2 = ch3 */
  v: 0 | 1 | 2;
  id: string;
  /** when this chorus has the screen (pull-in / hold-back as video.ts) */
  start: number;
  end: number;
  /** each line's first word */
  L: number[];
  ice1: number; cream1: number; eIce1: number; eCream1: number; l1end: number;
  nobody: number; saw: number; coming: number; l2end: number;
  /** L3: ch1/ch2 "Ice cream! (Ice cream!)"; ch3 "The AI's ice cream? (Nobody knows!)" */
  ice3: number; cream3: number; eIce3: number; eCream3: number; l3end: number;
  the3: number; ais: number; nobody3: number; knows: number;
  /** L4: ch1/ch2 "And it has to be frozen"; ch3 "And you won't see it coming" */
  and4: number; has4: number; be4: number; frozen: number; l4end: number;
  wont: number; see: number; coming4: number;
  you5: number; dont5: number; get5: number; what5: number; train5: number; for5: number; no: [number, number, number]; l5end: number;
  you6: number; get6: number; ice6: number; cream6: number; l6end: number;
  you7: number; dont7: number; get7: number; what7: number; youB7: number; train7: number; for7: number; l7end: number;
  /** L8: "You get something weird and sweet (ice cream!)" (ch3: "You get") */
  you8: number; get8: number; something: number; weird: number; and8: number; sweet: number; eIce8: number; eCream8: number; l8end: number;
  /** the frost-writing words of L7, each word's [t0, t1] (for the reveal) */
  words7: [number, number][];
}

export function chorusTimes(ctx: SectionCtx): ChorusTimes {
  const c = ctx.clock;
  const id = ctx.id;
  const v = (id === 'ch1' ? 0 : id === 'ch2' ? 1 : 2) as 0 | 1 | 2;
  const lines = c
    .linesIn(id)
    .slice()
    .sort((a, b) => (a.words[0]?.t0 ?? a.t0) - (b.words[0]?.t0 ?? b.t0));
  const [r0, r1] = c.range(id);
  const L1 = lineBy(lines, 'Ice cream! (Ice cream!)', 0);
  const base = L1?.words[0]?.t0 ?? lines[0]?.t0 ?? r0 + 0.36;
  const F = (k: keyof typeof FB) => base + FB[k];
  const G = (k: keyof typeof FB3) => base + FB3[k];
  const L2 = lineBy(lines, 'Nobody saw it coming');
  const L3 = v === 2 ? lineBy(lines, "The AI's ice cream? (Nobody knows!)") : lineBy(lines, 'Ice cream! (Ice cream!)', 1);
  const L4 = v === 2 ? lineBy(lines, "And you won't see it coming") : lineBy(lines, 'And it has to be frozen');
  const L5 = lineBy(lines, "You don't get what you train for (no, no, no)");
  const L6 = lineBy(lines, 'You get ice cream');
  const L7 = lineBy(lines, "You don't get what you train for");
  const L8 = v === 2 ? lineBy(lines, 'You get') : lineBy(lines, 'You get something weird and sweet (ice cream!)');
  const last = lines[lines.length - 1];
  const start = Math.min(r0, base - PULL_LEAD);
  const end = Math.max(r1, last ? lend(last, r1) + HOLD_TAIL : r1);
  const first = (l: TimedLine | undefined, fb: number) => l?.words[0]?.t0 ?? fb;
  const ice3 = v === 2 ? w0(L3, 'ice', G('ice3')) : first(L3, F('ice3'));
  const T: ChorusTimes = {
    v,
    id,
    start,
    end,
    L: [first(L1, F('ice1')), first(L2, F('nobody')), first(L3, v === 2 ? G('the3') : F('ice3')), first(L4, F('and4')), first(L5, F('you5')), first(L6, F('you6')), first(L7, F('you7')), first(L8, F('you8'))],
    ice1: first(L1, F('ice1')),
    cream1: w0(L1, 'cream', F('cream1')),
    eIce1: w0(L1, 'ice', F('eIce1'), 1),
    eCream1: w0(L1, 'cream', F('eCream1'), 1),
    l1end: lend(L1, F('l1end')),
    nobody: first(L2, F('nobody')),
    saw: w0(L2, 'saw', F('saw')),
    coming: w0(L2, 'coming', F('coming')),
    l2end: lend(L2, F('l2end')),
    ice3,
    cream3: w0(L3, 'cream', v === 2 ? G('cream3') : F('cream3')),
    eIce3: v === 2 ? G('nobody3') : w0(L3, 'ice', F('eIce3'), 1),
    eCream3: v === 2 ? G('knows') : w0(L3, 'cream', F('eCream3'), 1),
    l3end: lend(L3, v === 2 ? G('l3end') : F('l3end')),
    the3: v === 2 ? first(L3, G('the3')) : ice3,
    ais: v === 2 ? w0(L3, 'ais', G('ais')) : ice3,
    nobody3: v === 2 ? w0(L3, 'nobody', G('nobody3')) : ice3,
    knows: v === 2 ? w0(L3, 'knows', G('knows')) : ice3,
    and4: first(L4, v === 2 ? G('and4') : F('and4')),
    has4: w0(L4, 'has', F('has4')),
    be4: w0(L4, 'be', F('be4')),
    frozen: v === 2 ? w0(L4, 'see', G('see')) : w0(L4, 'frozen', F('frozen')),
    l4end: lend(L4, v === 2 ? G('l4end') : F('l4end')),
    wont: v === 2 ? w0(L4, 'wont', G('wont')) : 0,
    see: v === 2 ? w0(L4, 'see', G('see')) : 0,
    coming4: v === 2 ? w0(L4, 'coming', G('coming4')) : 0,
    you5: first(L5, F('you5')),
    dont5: w0(L5, 'dont', F('dont5')),
    get5: w0(L5, 'get', F('get5')),
    what5: w0(L5, 'what', F('what5')),
    train5: w0(L5, 'train', F('train5')),
    for5: w0(L5, 'for', F('for5')),
    no: [w0(L5, 'no', F('no1'), 0), w0(L5, 'no', F('no2'), 1), w0(L5, 'no', F('no3'), 2)],
    l5end: lend(L5, F('l5end')),
    you6: first(L6, F('you6')),
    get6: w0(L6, 'get', F('get6')),
    ice6: w0(L6, 'ice', F('ice6')),
    cream6: w0(L6, 'cream', F('cream6')),
    l6end: lend(L6, F('l6end')),
    you7: first(L7, F('you7')),
    dont7: w0(L7, 'dont', F('dont7')),
    get7: w0(L7, 'get', F('get7')),
    what7: w0(L7, 'what', F('what7')),
    youB7: w0(L7, 'you', F('youB7'), 1),
    train7: w0(L7, 'train', F('train7')),
    for7: w0(L7, 'for', F('for7')),
    l7end: lend(L7, F('l7end')),
    you8: first(L8, v === 2 ? G('you8') : F('you8')),
    get8: w0(L8, 'get', v === 2 ? G('get8') : F('get8')),
    something: v === 2 ? 0 : w0(L8, 'something', F('something')),
    weird: v === 2 ? 0 : w0(L8, 'weird', F('weird')),
    and8: v === 2 ? 0 : w0(L8, 'and', F('and8')),
    sweet: v === 2 ? 0 : w0(L8, 'sweet', F('sweet')),
    eIce8: v === 2 ? 0 : w0(L8, 'ice', F('eIce8')),
    eCream8: v === 2 ? 0 : w0(L8, 'cream', F('eCream8')),
    l8end: lend(L8, v === 2 ? G('l8end') : F('l8end')),
    words7: [],
  };
  T.words7 = L7
    ? L7.words.map((w) => [w.t0, w.t1] as [number, number])
    : [T.you7, T.dont7, T.get7, T.what7, T.youB7, T.train7, T.for7].map((x, i, a) => [x, a[i + 1] ?? T.l7end] as [number, number]);
  return T;
}
