import type { SectionCtx } from '../../../song.ts';

/**
 * BRIDGE 1 word times (builder E). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (letters only, case
 * folded), never by index or a bare timestamp. FB_* are the aligned take's own
 * seconds (public/timing/point-a-stick.json), used only if the aligner ever
 * loses a word. br2-time.ts reuses these helpers.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** bridge 1's lines exactly as the score sings them */
export const BR1_LINES = {
  ship: "Five hundred years later, there's a new ship on the sea",
  thought: 'Not made of wood, but made of thought: a mind smarter than you and me',
  program: "Oh please. It's just a program! It's trapped inside a box! It doesn't even have hands!",
  skull: 'Are you trapped inside your skull? Signals down your spine, and you stand',
} as const;

export const FB_BR1 = {
  five: 158.52,
  later: 159.48,
  theres: 160.46,
  newShip: 160.78,
  ship: 161.08,
  sea: 161.82,
  seaEnd: 162.1,
  not: 162.96,
  wood: 163.56,
  but: 163.98,
  thought: 164.48,
  thoughtEnd: 164.82,
  a: 165.58,
  mind: 165.7,
  smarter: 166.1,
  me: 167.02,
  meEnd: 167.24,
  oh: 168.4,
  please: 168.62,
  program: 169.7,
  programEnd: 170.26,
  trapped: 171.26,
  inside: 171.7,
  box: 172.32,
  boxEnd: 172.64,
  it3: 173.58,
  even: 174.12,
  hands: 174.64,
  handsEnd: 175.35,
  are: 175.68,
  trapped2: 175.98,
  skull: 177.12,
  skullEnd: 177.56,
  signals: 178.56,
  down: 179.02,
  spine: 179.46,
  spineEnd: 179.94,
  and: 180.28,
  stand: 180.56,
  standEnd: 181.05,
};

export type Br1Times = Record<keyof typeof FB_BR1, number> & { t0: number; t1: number };

export function br1Times(ctx: SectionCtx): Br1Times {
  const F = FB_BR1;
  const a = findLine(ctx, 'br1', BR1_LINES.ship);
  const b = findLine(ctx, 'br1', BR1_LINES.thought);
  const c = findLine(ctx, 'br1', BR1_LINES.program);
  const d = findLine(ctx, 'br1', BR1_LINES.skull);
  const [t0, t1] = ctx.clock.range('br1');
  return {
    t0,
    t1,
    five: wordT(a, 'Five', F.five),
    later: wordT(a, 'later', F.later),
    theres: wordT(a, "there's", F.theres),
    newShip: wordT(a, 'new', F.newShip),
    ship: wordT(a, 'ship', F.ship),
    sea: wordT(a, 'sea', F.sea),
    seaEnd: wordEnd(a, 'sea', F.seaEnd),
    not: wordT(b, 'Not', F.not),
    wood: wordT(b, 'wood', F.wood),
    but: wordT(b, 'but', F.but),
    thought: wordT(b, 'thought', F.thought),
    thoughtEnd: wordEnd(b, 'thought', F.thoughtEnd),
    a: wordT(b, 'a', F.a),
    mind: wordT(b, 'mind', F.mind),
    smarter: wordT(b, 'smarter', F.smarter),
    me: wordT(b, 'me', F.me),
    meEnd: wordEnd(b, 'me', F.meEnd),
    oh: wordT(c, 'Oh', F.oh),
    please: wordT(c, 'please', F.please),
    program: wordT(c, 'program', F.program),
    programEnd: wordEnd(c, 'program', F.programEnd),
    trapped: wordT(c, 'trapped', F.trapped),
    inside: wordT(c, 'inside', F.inside),
    box: wordT(c, 'box', F.box),
    boxEnd: wordEnd(c, 'box', F.boxEnd),
    it3: wordT(c, 'It', F.it3, 0),
    even: wordT(c, 'even', F.even),
    hands: wordT(c, 'hands', F.hands),
    handsEnd: wordEnd(c, 'hands', F.handsEnd),
    are: wordT(d, 'Are', F.are),
    trapped2: wordT(d, 'trapped', F.trapped2),
    skull: wordT(d, 'skull', F.skull),
    skullEnd: wordEnd(d, 'skull', F.skullEnd),
    signals: wordT(d, 'Signals', F.signals),
    down: wordT(d, 'down', F.down),
    spine: wordT(d, 'spine', F.spine),
    spineEnd: wordEnd(d, 'spine', F.spineEnd),
    and: wordT(d, 'and', F.and),
    stand: wordT(d, 'stand', F.stand),
    standEnd: wordEnd(d, 'stand', F.standEnd),
  };
}
