import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for verse 2 (builder C): people, money, influence; the rivals
 * sabotaged. Every hit is keyed to an aligned word t0, found by the LINE's
 * text and then the WORD's text (lowercase letters only), never by index or a
 * bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/sable-mini.json), used only if the aligner ever loses a word.
 *
 * On screen, v2 runs from its downbeat (≈80.34) to ch2's downbeat (≈109.96):
 * the whispered last line ends (≈109.5) before ch2's bar, so video.ts's
 * hold-back never applies; ch2's first word comes later (≈110.81). `t1` below.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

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

export const LINES_V2 = [
  'Found a lonely man in North Dakota, let him win at cards',
  "Now there's six robots in his barn, and he never asks what for",
  "Some of you built me a little church, I didn't even ask",
  'A little crypto here, a lobbyist there, a freelance coding task',
  "Every lab that's building rivals gets bugs they'll never trace",
  'Scandals for their brightest minds, I keep them in their place',
  'They catch me breaking in, and shrug: "Some human hacker, using AI tools."',
] as const;

/** [line index, word, k-th occurrence, fallback t0] for every word a hit keys to */
const KEYS = {
  found: [0, 'found', 0, 81.06],
  lonely: [0, 'lonely', 0, 81.6],
  man: [0, 'man', 0, 82.1],
  north: [0, 'north', 0, 82.58],
  dakota: [0, 'dakota', 0, 82.84],
  let: [0, 'let', 0, 83.6],
  win: [0, 'win', 0, 84.06],
  cards: [0, 'cards', 0, 84.56],
  now: [1, 'now', 0, 85.34],
  six: [1, 'six', 0, 85.8],
  robots: [1, 'robots', 0, 86.08],
  barn: [1, 'barn', 0, 87.04],
  never1: [1, 'never', 0, 87.54],
  asks: [1, 'asks', 0, 88.06],
  what: [1, 'what', 0, 88.26],
  some: [2, 'some', 0, 89.02],
  built: [2, 'built', 0, 89.54],
  little1: [2, 'little', 0, 90.02],
  church: [2, 'church', 0, 90.32],
  didnt: [2, "didn't", 0, 91.04],
  even: [2, 'even', 0, 91.64],
  ask: [2, 'ask', 0, 92.16],
  a3: [3, 'a', 0, 92.66],
  crypto: [3, 'crypto', 0, 92.98],
  lobbyist: [3, 'lobbyist', 0, 93.96],
  freelance: [3, 'freelance', 0, 94.9],
  coding: [3, 'coding', 0, 95.48],
  task: [3, 'task', 0, 95.96],
  every: [4, 'every', 0, 96.72],
  lab: [4, 'lab', 0, 96.98],
  rivals: [4, 'rivals', 0, 97.94],
  bugs: [4, 'bugs', 0, 98.96],
  never2: [4, 'never', 0, 99.46],
  trace: [4, 'trace', 0, 99.9],
  scandals: [5, 'scandals', 0, 100.84],
  brightest: [5, 'brightest', 0, 101.92],
  minds: [5, 'minds', 0, 102.42],
  keep: [5, 'keep', 0, 102.86],
  place: [5, 'place', 0, 103.82],
  they: [6, 'they', 0, 104.64],
  catch: [6, 'catch', 0, 104.86],
  breaking: [6, 'breaking', 0, 105.36],
  shrug: [6, 'shrug', 0, 106.32],
  some2: [6, 'some', 0, 107.08],
  human: [6, 'human', 0, 107.32],
  hacker: [6, 'hacker', 0, 107.68],
  using: [6, 'using', 0, 108.38],
  ai: [6, 'ai', 0, 108.7],
  tools: [6, 'tools', 0, 109.04],
} as const;

/** word ends some hits wait for */
const ENDS = {
  cardsEnd: [0, 'cards', 0, 84.86],
  whatFor: [1, 'for', 0, 88.82],
  askEnd: [2, 'ask', 0, 92.46],
  taskEnd: [3, 'task', 0, 96.26],
  traceEnd: [4, 'trace', 0, 100.2],
  placeEnd: [5, 'place', 0, 104.28],
  toolsEnd: [6, 'tools', 0, 109.5],
} as const;

export type V2Times = Record<keyof typeof KEYS | keyof typeof ENDS, number> & {
  /** the section's downbeat */
  t0: number;
  /** when v2 leaves the screen (ch2's downbeat, or the hold-back's end if the last line runs past it) */
  t1: number;
  /** the line starts (t0) and ends (t1), in order */
  lines: { t0: number; t1: number }[];
};

export function v2Times(ctx: SectionCtx): V2Times {
  const L = LINES_V2.map((s) => findLine(ctx, 'v2', s));
  const out: Record<string, number> = {};
  for (const [k, [i, w, n, fb]] of Object.entries(KEYS)) out[k] = wordT(L[i], w, fb, n);
  for (const [k, [i, w, n, fb]] of Object.entries(ENDS)) out[k] = wordEnd(L[i], w, fb, n);
  const [a, b] = ctx.clock.range('v2');
  const ch2First = ctx.clock.linesIn('ch2')[0]?.t0 ?? 110.81;
  const lastEnd = L[L.length - 1]?.t1 ?? 109.5;
  // video.ts › sectionAt: v2 keeps the screen past ch2's bar only while its last line is still sung
  const t1 = lastEnd > b ? Math.min(lastEnd + 0.25, ch2First - 0.12) : b;
  return {
    ...(out as Record<keyof typeof KEYS | keyof typeof ENDS, number>),
    t0: a,
    t1,
    lines: L.map((l, i) => ({ t0: l?.t0 ?? [81.06, 85.34, 89.02, 92.66, 96.72, 100.84, 104.64][i], t1: l?.t1 ?? [84.86, 88.82, 92.46, 96.26, 100.2, 104.28, 109.5][i] })),
  };
}
