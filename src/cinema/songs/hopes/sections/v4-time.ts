import type { SectionCtx } from '../../../song.ts';
import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * VERSE 4 WORD TIMES (builder C). Every hit in v4 keys to an aligned lyric
 * word, found BY TEXT: the line by its normalised text, then the word by its
 * text (the k-th match when a word repeats). FB holds the take's own times
 * (s), used only if the aligner ever loses a word; they never drive a hit on
 * their own while the word is there.
 *
 * Lines:
 *   L1 (chorus) "Then surely it will leave us Earth and take the rest of space!"
 *   L2 (her)    "It's point-two percent of all the planets, but it's the starting place!"
 *   L3 (her)    "Go ask a fifty-billionaire for a hundred million, please,"
 *   L4 (her)    "To build a little palace for the ants, and see if he agrees!"
 */

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** the line whose normalised text matches (any of) `text` */
export function lineOf(lines: TimedLine[], text: string | string[]) {
  const want = (Array.isArray(text) ? text : [text]).map(norm);
  return lines.find((l) => want.includes(norm(l.text)));
}
/** t0 of the k-th word in line l whose text is any of `words` (fallback fb) */
export function w0(l: TimedLine | undefined, words: string | string[], fb: number, k = 0) {
  if (!l) return fb;
  const ws = (Array.isArray(words) ? words : [words]).map(norm);
  const m = l.words.filter((w) => ws.includes(norm(w.text)));
  return m[k]?.t0 ?? fb;
}
/** t1 of that word */
export function w1(l: TimedLine | undefined, words: string | string[], fb: number, k = 0) {
  if (!l) return fb;
  const ws = (Array.isArray(words) ? words : [words]).map(norm);
  const m = l.words.filter((w) => ws.includes(norm(w.text)));
  return m[k]?.t1 ?? fb;
}
/** the line's first word and last word's end */
export const first = (l: TimedLine | undefined, fb: number) => l?.words[0]?.t0 ?? fb;
export const lend = (l: TimedLine | undefined, fb: number) => (l ? l.words[l.words.length - 1]?.t1 ?? l.t1 : fb);

/** a section opens this long before its first word when pulled in (as video.ts sectionAt) */
export const PULL_LEAD = 0.12;
/** a held-back section keeps the screen this long after its last line (as video.ts) */
export const HOLD_TAIL = 0.25;

/** the take's own times (s), only for a word the aligner loses */
const FB = {
  then: 66.32, leave: 67.44, earth: 67.82, take: 68.26, space: 69.06, l1end: 69.53,
  its: 69.4, point: 69.58, percent: 70.24, planets: 71.04, but: 71.58, starting: 72.02, place: 72.5, l2end: 72.81,
  go: 72.86, ask: 73.06, fifty: 73.32, hundred: 75.1, million: 75.52, please: 75.88, l3end: 76.27,
  to: 76.28, build: 76.4, little: 76.82, palace: 77.18, ants: 78.02, see: 78.58, he: 78.96, agrees: 79.16, l4end: 79.79,
  v3end: 66.19, chFirst: 79.7,
};

export interface V4Times {
  /** when v4 has the screen (as video.ts: v3 holds until its last line ends; ch pulls in before its first word) */
  start: number;
  end: number;
  L: [number, number, number, number];
  Lend: [number, number, number, number];
  then: number; leave: number; earth: number; take: number; space: number;
  its: number; point: number; percent: number; planets: number; but: number; starting: number; place: number;
  go: number; ask: number; fifty: number; hundred: number; million: number; please: number;
  to: number; build: number; little: number; palace: number; ants: number; see: number; he: number; agrees: number; agreesEnd: number;
  /** every word t0 of the chorus's line (the card prints them as sung) */
  l1Words: number[];
}

export function v4Times(ctx: SectionCtx): V4Times {
  const c = ctx.clock;
  const lines = c.linesIn('v4');
  const L1 = lineOf(lines, 'Then surely it will leave us Earth and take the rest of space!');
  const L2 = lineOf(lines, "It's point-two percent of all the planets, but it's the starting place!");
  const L3 = lineOf(lines, 'Go ask a fifty-billionaire for a hundred million, please,');
  const L4 = lineOf(lines, 'To build a little palace for the ants, and see if he agrees!');
  // screen span, exactly as video.ts sectionAt decides it
  const v3 = c.linesIn('v3');
  const v3end = lend(v3[v3.length - 1], FB.v3end);
  const chFirst = first(c.linesIn('ch')[0], FB.chFirst);
  const myFirst = first(L1, FB.then);
  const myLast = lend(L4, FB.l4end);
  const start = Math.min(v3end + HOLD_TAIL, myFirst - PULL_LEAD);
  const end = Math.min(myLast + HOLD_TAIL, chFirst - PULL_LEAD);
  return {
    start,
    end,
    L: [myFirst, first(L2, FB.its), first(L3, FB.go), first(L4, FB.to)],
    Lend: [lend(L1, FB.l1end), lend(L2, FB.l2end), lend(L3, FB.l3end), myLast],
    then: myFirst,
    leave: w0(L1, 'leave', FB.leave),
    earth: w0(L1, 'earth', FB.earth),
    take: w0(L1, 'take', FB.take),
    space: w0(L1, 'space', FB.space),
    its: first(L2, FB.its),
    point: w0(L2, ['point-two', 'point', 'pointtwo', 'point two'], FB.point),
    percent: w0(L2, 'percent', FB.percent),
    planets: w0(L2, 'planets', FB.planets),
    but: w0(L2, 'but', FB.but),
    starting: w0(L2, 'starting', FB.starting),
    place: w0(L2, 'place', FB.place),
    go: first(L3, FB.go),
    ask: w0(L3, 'ask', FB.ask),
    fifty: w0(L3, ['fifty-billionaire', 'fifty', 'fiftybillionaire', 'fifty billionaire'], FB.fifty),
    hundred: w0(L3, 'hundred', FB.hundred),
    million: w0(L3, 'million', FB.million),
    please: w0(L3, 'please', FB.please),
    to: first(L4, FB.to),
    build: w0(L4, 'build', FB.build),
    little: w0(L4, 'little', FB.little),
    palace: w0(L4, 'palace', FB.palace),
    ants: w0(L4, 'ants', FB.ants),
    see: w0(L4, 'see', FB.see),
    he: w0(L4, 'he', FB.he),
    agrees: w0(L4, 'agrees', FB.agrees),
    agreesEnd: w1(L4, 'agrees', FB.l4end),
    l1Words: L1 ? L1.words.map((w) => w.t0) : [FB.then, FB.leave, FB.earth, FB.take, FB.space],
  };
}
