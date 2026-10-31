import type { SectionCtx } from '../../../song.ts';

/**
 * BRIDGE + PRAYER word times (builder D). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in a line), never by index or a bare
 * timestamp. FB values are the take's own seconds (public/timing/where-theres-life.json), used only if the aligner
 * loses a word.
 *
 * bridge (THE SKEPTIC, `duet`, with the choir's "Live well!"; a joyful double-time gospel groove from ≈191 that
 * stops at ≈214; from ≈155 s the take runs at ≈71.75 BPM and the aligner's grid drifts out of step, so beat motion
 * keys to the kick/snare onsets, never to the grid):
 *   B1 "And when you've spoken up and done all you can do"
 *        And 191.00 · spoken 191.46 · up 192.04 · done 192.38 · all 192.84 · can 193.42 · do 193.66–194.11
 *   B2 (`choir`) "Live well!"   Live 194.90 · well 195.30–196.55
 *   B3 "Bathe the children, read the books, play some tennis, teach, and sing"
 *        Bathe 196.56 · children 197.18 · read 198.24 · books 198.82 · play 199.82 · tennis 200.50 · teach 201.14 ·
 *        and 201.64 · sing 201.96–202.28
 *   B4 "Laugh with friends across the table, over a pint and a game of darts"
 *        Laugh 203.22 · friends 203.88 · table 204.90 · over 205.42 · pint 205.92 · game 207.22 · of 208.36 ·
 *        darts 208.66–208.98
 *   B5 "Let what comes find us doing human things"
 *        Let 209.92 · comes 210.34 · find 210.76 · doing 211.58 · human 212.08 · things 212.62–213.25
 *   B6 "Not huddled, frightened, in the dark"
 *        Not 213.92 · huddled 214.20 · frightened 214.80 · in 215.52 · dark 215.84–216.47
 * prayer (THE CHOIR a cappella, `choir`, the band silent ≈218–227, a soft pad from ≈227; then THE NARRATOR spoken,
 * `spoken`, over a held choir chord; the key change's full-band hit ≈239.0 lands while the prayer still holds the
 * screen, to 240.10; it is the first band onset after "nothing.": 239.26 in this take):
 *   P1 "May we be wrong, all of us who warned"
 *        May 218.32 · wrong 219.10 · all 220.44 · us 220.80 · warned 221.28–221.91
 *   P2 "And shamed for how wrong we were"   And 222.02 · shamed 222.30 · wrong 223.56 · were 224.66–225.29
 *   P3 "Fade away, forgotten"               Fade 226.20 · away 226.52 · forgotten 227.94–229.06
 *   P4 "And may humanity live happily ever after"
 *        And 229.58 · humanity 230.02 · live 231.86 · happily 232.20 · ever 233.20 · after 233.76–235.03
 *   P5 (`spoken`) "But we will not put our last hope in doing nothing."
 *        But 236.36 · not 236.80 · put 237.02 · last 237.38 · hope 237.74 · doing 238.20 · nothing 238.52–238.96
 * On screen (video.ts sectionAt): the bridge ≈190.88 (after ch2's held "win") → the prayer ≈216.72 (the bridge's
 * last line held +0.25 s) → the final 240.10 (its downbeat).
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const BRIDGE_LINES = {
  B1: "And when you've spoken up and done all you can do",
  B2: 'Live well!',
  B3: 'Bathe the children, read the books, play some tennis, teach, and sing',
  B4: 'Laugh with friends across the table, over a pint and a game of darts',
  B5: 'Let what comes find us doing human things',
  B6: 'Not huddled, frightened, in the dark',
} as const;

export const PRAYER_LINES = {
  P1: 'May we be wrong, all of us who warned',
  P2: 'And shamed for how wrong we were',
  P3: 'Fade away, forgotten',
  P4: 'And may humanity live happily ever after',
  P5: 'But we will not put our last hope in doing nothing.',
} as const;

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  bridgeOn: 190.88, prayerOn: 216.72, finalOn: 240.1,
  and1: 191.0, spoken: 191.46, up: 192.04, done: 192.38, do: 193.66, doEnd: 194.11,
  live: 194.9, well: 195.3, wellEnd: 196.55,
  bathe: 196.56, children: 197.18, read: 198.24, books: 198.82, play: 199.82, tennis: 200.5, teach: 201.14, sing: 201.96, singEnd: 202.28,
  laugh: 203.22, friends: 203.88, table: 204.9, over: 205.42, pint: 205.92, game: 207.22, of: 208.36, darts: 208.66, dartsEnd: 208.98,
  let: 209.92, comes: 210.34, find: 210.76, doing: 211.58, human: 212.08, things: 212.62, thingsEnd: 213.25,
  not: 213.92, huddled: 214.2, frightened: 214.8, in: 215.52, dark: 215.84, darkEnd: 216.47,
  may: 218.32, wrong1: 219.1, all: 220.44, us: 220.8, warned: 221.28, warnedEnd: 221.91,
  andS: 222.02, shamed: 222.3, wrong2: 223.56, were: 224.66, wereEnd: 225.29,
  fade: 226.2, away: 226.52, forgotten: 227.94, forgottenEnd: 229.06,
  andM: 229.58, humanity: 230.02, liveH: 231.86, happily: 232.2, ever: 233.2, after: 233.76, afterEnd: 235.03,
  but: 236.36, notS: 236.8, put: 237.02, last: 237.38, hope: 237.74, doingS: 238.2, nothing: 238.52, nothingEnd: 238.96,
  /** the key change's full-band hit (an onset, not a word: the take's own second; see hitT) */
  hit: 239.26,
};

export interface DTimes {
  bridgeOn: number;
  prayerOn: number;
  finalOn: number;
  // bridge
  spoken: number; up: number; done: number; doEnd: number;
  live: number; well: number; wellEnd: number;
  bathe: number; read: number; play: number; tennis: number; teach: number; sing: number; singEnd: number;
  laugh: number; friends: number; table: number; pint: number; game: number; darts: number; dartsEnd: number;
  let: number; comes: number; find: number; doing: number; human: number; things: number; thingsEnd: number;
  not: number; huddled: number; frightened: number; inW: number; dark: number; darkEnd: number;
  // prayer
  may: number; wrong1: number; all: number; warned: number; warnedEnd: number;
  andS: number; shamed: number; wrong2: number; were: number; wereEnd: number;
  fade: number; away: number; forgotten: number; forgottenEnd: number;
  andM: number; humanity: number; liveH: number; happily: number; ever: number; after: number; afterEnd: number;
  but: number; notS: number; hope: number; nothing: number; nothingEnd: number;
  hit: number;
  /** every sung word of the prayer's verse, in order (P1–P4), for the sampler's stitch clock */
  verseWords: { text: string; t0: number; t1: number; line: number }[];
}

const cache = new WeakMap<object, DTimes>();

/**
 * the key change's full-band hit: the first kick or snare onset after the spoken "nothing." ends (the band is silent
 * from ≈218 under the a cappella prayer and the held chord; measured 239.26 in this take, the RMS jumping ×100)
 */
function hitT(ctx: SectionCtx, after: number) {
  const a = ctx.clock.audio as unknown as { kick?: number[]; snare?: number[] };
  const on = [...(a.kick ?? []), ...(a.snare ?? [])].filter((t) => t > after && t < after + 1.5).sort((x, y) => x - y);
  return on[0] ?? FB.hit;
}

export function dTimes(ctx: SectionCtx): DTimes {
  const hit = cache.get(ctx.clock);
  if (hit) return hit;
  const L = (id: string, k: keyof typeof BRIDGE_LINES | keyof typeof PRAYER_LINES) =>
    findLine(ctx, id, (BRIDGE_LINES as Record<string, string>)[k] ?? (PRAYER_LINES as Record<string, string>)[k]);
  const b1 = L('bridge', 'B1');
  const b2 = L('bridge', 'B2');
  const b3 = L('bridge', 'B3');
  const b4 = L('bridge', 'B4');
  const b5 = L('bridge', 'B5');
  const b6 = L('bridge', 'B6');
  const p1 = L('prayer', 'P1');
  const p2 = L('prayer', 'P2');
  const p3 = L('prayer', 'P3');
  const p4 = L('prayer', 'P4');
  const p5 = L('prayer', 'P5');
  const verseWords: DTimes['verseWords'] = [];
  [p1, p2, p3, p4].forEach((l, i) => l?.words.forEach((w) => verseWords.push({ text: w.text, t0: w.t0, t1: w.t1, line: i })));
  const r: DTimes = {
    bridgeOn: b1 ? Math.min(b1.t0 - 0.12, FB.bridgeOn) : FB.bridgeOn,
    prayerOn: b6 ? b6.t1 + 0.25 : FB.prayerOn,
    finalOn: FB.finalOn,
    spoken: wordT(b1, 'spoken', FB.spoken),
    up: wordT(b1, 'up', FB.up),
    done: wordT(b1, 'done', FB.done),
    doEnd: wordEnd(b1, 'do', FB.doEnd),
    live: wordT(b2, 'Live', FB.live),
    well: wordT(b2, 'well', FB.well),
    wellEnd: wordEnd(b2, 'well', FB.wellEnd),
    bathe: wordT(b3, 'Bathe', FB.bathe),
    read: wordT(b3, 'read', FB.read),
    play: wordT(b3, 'play', FB.play),
    tennis: wordT(b3, 'tennis', FB.tennis),
    teach: wordT(b3, 'teach', FB.teach),
    sing: wordT(b3, 'sing', FB.sing),
    singEnd: wordEnd(b3, 'sing', FB.singEnd),
    laugh: wordT(b4, 'Laugh', FB.laugh),
    friends: wordT(b4, 'friends', FB.friends),
    table: wordT(b4, 'table', FB.table),
    pint: wordT(b4, 'pint', FB.pint),
    game: wordT(b4, 'game', FB.game),
    darts: wordT(b4, 'darts', FB.darts),
    dartsEnd: wordEnd(b4, 'darts', FB.dartsEnd),
    let: wordT(b5, 'Let', FB.let),
    comes: wordT(b5, 'comes', FB.comes),
    find: wordT(b5, 'find', FB.find),
    doing: wordT(b5, 'doing', FB.doing),
    human: wordT(b5, 'human', FB.human),
    things: wordT(b5, 'things', FB.things),
    thingsEnd: wordEnd(b5, 'things', FB.thingsEnd),
    not: wordT(b6, 'Not', FB.not),
    huddled: wordT(b6, 'huddled', FB.huddled),
    frightened: wordT(b6, 'frightened', FB.frightened),
    inW: wordT(b6, 'in', FB.in),
    dark: wordT(b6, 'dark', FB.dark),
    darkEnd: wordEnd(b6, 'dark', FB.darkEnd),
    may: wordT(p1, 'May', FB.may),
    wrong1: wordT(p1, 'wrong', FB.wrong1),
    all: wordT(p1, 'all', FB.all),
    warned: wordT(p1, 'warned', FB.warned),
    warnedEnd: wordEnd(p1, 'warned', FB.warnedEnd),
    andS: wordT(p2, 'And', FB.andS),
    shamed: wordT(p2, 'shamed', FB.shamed),
    wrong2: wordT(p2, 'wrong', FB.wrong2),
    were: wordT(p2, 'were', FB.were),
    wereEnd: wordEnd(p2, 'were', FB.wereEnd),
    fade: wordT(p3, 'Fade', FB.fade),
    away: wordT(p3, 'away', FB.away),
    forgotten: wordT(p3, 'forgotten', FB.forgotten),
    forgottenEnd: wordEnd(p3, 'forgotten', FB.forgottenEnd),
    andM: wordT(p4, 'And', FB.andM),
    humanity: wordT(p4, 'humanity', FB.humanity),
    liveH: wordT(p4, 'live', FB.liveH),
    happily: wordT(p4, 'happily', FB.happily),
    ever: wordT(p4, 'ever', FB.ever),
    after: wordT(p4, 'after', FB.after),
    afterEnd: wordEnd(p4, 'after', FB.afterEnd),
    but: wordT(p5, 'But', FB.but),
    notS: wordT(p5, 'not', FB.notS),
    hope: wordT(p5, 'hope', FB.hope),
    nothing: wordT(p5, 'nothing', FB.nothing),
    nothingEnd: wordEnd(p5, 'nothing', FB.nothingEnd),
    hit: hitT(ctx, wordEnd(p5, 'nothing', FB.nothingEnd)),
    verseWords,
  };
  cache.set(ctx.clock, r);
  return r;
}
