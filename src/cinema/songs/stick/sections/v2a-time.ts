import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for verse 2a (builder C): the refrigerator sent back a thousand
 * years. Every hit is keyed to an aligned word t0, found by the LINE's text
 * and then the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/point-a-stick.json), used only if the aligner ever loses a word.
 * The generic helpers here (findLine, wordT, wordEnd) are shared with v2b-time.ts.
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
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- verse 2a
export const LINES_V2A = [
  'Send a fridge a thousand years back, blueprints to the forge',
  'Blacksmith hammers every piece and never knows what for',
  'Squeeze the air and cool it, let it out, and it runs cold',
  "Built it with his own two hands, and still can't tell you how, I'm told",
] as const;

export const FB_V2A = {
  send: 92.06,
  fridge: 92.7,
  thousand: 93.22,
  years: 93.74,
  back: 94.04,
  blueprints: 95.02,
  forge: 96.44,
  forgeEnd: 96.93,
  blacksmith: 97.26,
  hammers: 97.92,
  every: 98.74,
  piece: 99.12,
  pieceEnd: 99.85,
  and1: 100.28,
  never: 100.58,
  knows: 101.0,
  what: 101.58,
  for: 101.86,
  forEnd: 102.35,
  squeeze: 102.44,
  air: 103.14,
  and2: 103.6,
  cool: 103.78,
  let: 104.52,
  out: 104.92,
  and3: 105.56,
  runs: 106.46,
  cold: 107.12,
  coldEnd: 107.61,
  built: 107.82,
  own: 109.04,
  two: 109.4,
  hands: 109.74,
  and4: 110.18,
  still: 110.38,
  cant: 110.7,
  tell: 111.06,
  how: 111.6,
  im: 112.16,
  told: 112.34,
  toldEnd: 112.83,
};

export type V2aTimes = Record<keyof typeof FB_V2A, number> & { t0: number; t1: number };

export function v2aTimes(ctx: SectionCtx): V2aTimes {
  const F = FB_V2A;
  const L = LINES_V2A.map((s) => findLine(ctx, 'v2a', s));
  const [a, b] = ctx.clock.range('v2a');
  return {
    send: wordT(L[0], 'send', F.send),
    fridge: wordT(L[0], 'fridge', F.fridge),
    thousand: wordT(L[0], 'thousand', F.thousand),
    years: wordT(L[0], 'years', F.years),
    back: wordT(L[0], 'back', F.back),
    blueprints: wordT(L[0], 'blueprints', F.blueprints),
    forge: wordT(L[0], 'forge', F.forge),
    forgeEnd: wordEnd(L[0], 'forge', F.forgeEnd),
    blacksmith: wordT(L[1], 'blacksmith', F.blacksmith),
    hammers: wordT(L[1], 'hammers', F.hammers),
    every: wordT(L[1], 'every', F.every),
    piece: wordT(L[1], 'piece', F.piece),
    pieceEnd: wordEnd(L[1], 'piece', F.pieceEnd),
    and1: wordT(L[1], 'and', F.and1),
    never: wordT(L[1], 'never', F.never),
    knows: wordT(L[1], 'knows', F.knows),
    what: wordT(L[1], 'what', F.what),
    for: wordT(L[1], 'for', F.for),
    forEnd: wordEnd(L[1], 'for', F.forEnd),
    squeeze: wordT(L[2], 'squeeze', F.squeeze),
    air: wordT(L[2], 'air', F.air),
    and2: wordT(L[2], 'and', F.and2, 0),
    cool: wordT(L[2], 'cool', F.cool),
    let: wordT(L[2], 'let', F.let),
    out: wordT(L[2], 'out', F.out),
    and3: wordT(L[2], 'and', F.and3, 1),
    runs: wordT(L[2], 'runs', F.runs),
    cold: wordT(L[2], 'cold', F.cold),
    coldEnd: wordEnd(L[2], 'cold', F.coldEnd),
    built: wordT(L[3], 'built', F.built),
    own: wordT(L[3], 'own', F.own),
    two: wordT(L[3], 'two', F.two),
    hands: wordT(L[3], 'hands', F.hands),
    and4: wordT(L[3], 'and', F.and4),
    still: wordT(L[3], 'still', F.still),
    cant: wordT(L[3], "can't", F.cant),
    tell: wordT(L[3], 'tell', F.tell),
    how: wordT(L[3], 'how', F.how),
    im: wordT(L[3], "I'm", F.im),
    told: wordT(L[3], 'told', F.told),
    toldEnd: wordEnd(L[3], 'told', F.toldEnd),
    t0: a,
    t1: b,
  };
}
