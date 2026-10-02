import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder B's sections (pre, ch1). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only; the k-th match when a word repeats), never by index
 * or bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/point-a-stick.json), used only if the aligner ever loses a
 * word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}

/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t0 ?? fb;
}
/** t1 (end) of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

/**
 * A section's span on screen, from video.ts's sectionAt rule: a section keeps
 * the screen past the next downbeat while its last line still sounds
 * (+0.25 s), never past the next section's first word (-0.12 s); a sung pickup
 * pulls a section in 0.12 s before its first word.
 */
export function span(ctx: SectionCtx, id: string, nextId: string) {
  const LEAD = 0.12;
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const mine = c.linesIn(id);
  const first = mine[0];
  const last = mine[mine.length - 1];
  const prev = secs[i - 1];
  const prevLines = prev ? c.linesIn(prev.id) : [];
  const prevLast = prevLines[prevLines.length - 1];
  const bar = c.T(secs[i].bar);
  // start: pulled in by a pickup, or held back by the previous section's last line
  let t0 = first && first.t0 < bar ? first.t0 - LEAD : bar;
  if (prevLast && first && prevLast.t1 > t0) t0 = Math.min(prevLast.t1 + 0.25, first.t0 - LEAD);
  const next = secs[i + 1];
  const nFirst = next ? c.linesIn(nextId)[0] : undefined;
  const nBar = next ? c.T(next.bar) : Infinity;
  let t1 = nFirst && nFirst.t0 < nBar ? nFirst.t0 - LEAD : nBar;
  if (last && last.t1 > t1) t1 = Math.min(last.t1 + 0.25, nFirst ? nFirst.t0 - LEAD : Infinity);
  return { t0, t1 };
}

// ---------------------------------------------------------------- PRE-CHORUS
export const LINES_PRE = [
  'But if their boats are bigger, then their weapons could be too',
  "What if they have weapons we can't picture? Tell me then, what will you do?",
  "Then spell it out! Every detail! Show me how they'd win!",
  'Maybe they point a stick at you',
  'And you fall over dead',
  'A stick!',
] as const;

export const FB_PRE = {
  but: 44.2,
  boats: 45.08,
  bigger: 46.44,
  then: 47.12,
  weapons: 47.76,
  could: 48.42,
  too: 49.08,
  tooEnd: 49.57,
  what: 49.44,
  weapons2: 50.42,
  cant: 51.34,
  picture: 51.72,
  pictureEnd: 52.37,
  tell: 52.38,
  what2: 53.38,
  you: 54.1,
  do: 54.4,
  doEnd: 54.89,
  then3: 54.72,
  spell: 54.98,
  out: 55.48,
  every: 56.44,
  detail: 56.82,
  detailEnd: 57.65,
  show: 58.32,
  how: 58.88,
  win: 59.48,
  winEnd: 59.95,
  maybe: 60.0,
  point: 60.54,
  stick: 61.1,
  at: 61.46,
  you2: 61.62,
  you2End: 61.96,
  and: 63.26,
  fall: 63.66,
  over: 64.08,
  dead: 64.42,
  deadEnd: 64.78,
  a: 65.34,
  stick2: 65.54,
  stick2End: 65.98,
};

export type PreTimes = Record<keyof typeof FB_PRE, number> & { t0: number; t1: number };

export function preTimes(ctx: SectionCtx): PreTimes {
  const F = FB_PRE;
  const L = LINES_PRE.map((s) => findLine(ctx, 'pre', s));
  const { t0, t1 } = span(ctx, 'pre', 'ch1');
  return {
    but: wordT(L[0], 'but', F.but),
    boats: wordT(L[0], 'boats', F.boats),
    bigger: wordT(L[0], 'bigger', F.bigger),
    then: wordT(L[0], 'then', F.then),
    weapons: wordT(L[0], 'weapons', F.weapons),
    could: wordT(L[0], 'could', F.could),
    too: wordT(L[0], 'too', F.too),
    tooEnd: wordEnd(L[0], 'too', F.tooEnd),
    what: wordT(L[1], 'what', F.what),
    weapons2: wordT(L[1], 'weapons', F.weapons2),
    cant: wordT(L[1], "can't", F.cant),
    picture: wordT(L[1], 'picture', F.picture),
    pictureEnd: wordEnd(L[1], 'picture', F.pictureEnd),
    tell: wordT(L[1], 'tell', F.tell),
    what2: wordT(L[1], 'what', F.what2, 1),
    you: wordT(L[1], 'you', F.you),
    do: wordT(L[1], 'do', F.do),
    doEnd: wordEnd(L[1], 'do', F.doEnd),
    then3: wordT(L[2], 'then', F.then3),
    spell: wordT(L[2], 'spell', F.spell),
    out: wordT(L[2], 'out', F.out),
    every: wordT(L[2], 'every', F.every),
    detail: wordT(L[2], 'detail', F.detail),
    detailEnd: wordEnd(L[2], 'detail', F.detailEnd),
    show: wordT(L[2], 'show', F.show),
    how: wordT(L[2], 'how', F.how),
    win: wordT(L[2], 'win', F.win),
    winEnd: wordEnd(L[2], 'win', F.winEnd),
    maybe: wordT(L[3], 'maybe', F.maybe),
    point: wordT(L[3], 'point', F.point),
    stick: wordT(L[3], 'stick', F.stick),
    at: wordT(L[3], 'at', F.at),
    you2: wordT(L[3], 'you', F.you2),
    you2End: wordEnd(L[3], 'you', F.you2End),
    and: wordT(L[4], 'and', F.and),
    fall: wordT(L[4], 'fall', F.fall),
    over: wordT(L[4], 'over', F.over),
    dead: wordT(L[4], 'dead', F.dead),
    deadEnd: wordEnd(L[4], 'dead', F.deadEnd),
    a: wordT(L[5], 'a', F.a),
    stick2: wordT(L[5], 'stick', F.stick2),
    stick2End: wordEnd(L[5], 'stick', F.stick2End),
    t0,
    t1,
  };
}
