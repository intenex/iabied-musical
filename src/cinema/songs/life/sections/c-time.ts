import type { SectionCtx } from '../../../song.ts';

/**
 * V3 + ALONE + CH2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in a line), never by index or a bare
 * timestamp. Chorus 2 repeats "Where there's life, there's hope": look it up by `nth`. FB values are the take's own
 * seconds (public/timing/where-theres-life.json), used only if the aligner loses a word.
 *
 * v3 (THE NARRATOR, `lead`; the band comes back in with "Cuban" out of ch1's dead stop):
 *   V1 "Cuban Missile Crisis, a sub with a nuke: three officers had to agree"
 *        Cuban 121.66 · Missile 122.54 · Crisis 122.92 · sub 124.26 · nuke 124.88 · three 125.48 · officers 125.84 ·
 *        agree 127.06–127.69
 *   V2 "Two said "launch." One said "no." One voice, and here we still can be"
 *        Two 128.46 · said 128.74 · launch 129.06 · One 130.22 · said 130.46 · no 130.76 · One 131.22 · voice 131.42 ·
 *        here 132.30 · still 132.82 · be 133.76–134.40
 * alone:
 *   A1 (THE SKEPTIC, `duet`) "Wouldn't it be silly if nobody wanted to die"
 *        Wouldn't 135.24 · silly 136.08 · nobody 136.74 · wanted 137.56 · die 138.22–138.85
 *   A2 (`duet`) "But everybody thought they were alone, so nobody would try?"
 *        But 141.38 · everybody 141.68 · thought 142.40 · alone 143.20 · so 144.98 · nobody 145.22 · try 146.58–147.22
 *   A3 (THE NARRATOR, `lead`; the band drops out ≈149–155.5) "Twenty twenty-six: over a thousand building AI signed their names"
 *        Twenty 148.68 · twenty-six 149.12 · over 150.14 · thousand 150.56 · building 151.10 · AI 152.04 ·
 *        signed 152.94 · names 153.60–153.92
 *   A4 (`lead`; the band back under "Asking") "Asking for a way to slow it down. They're worried just the same"
 *        Asking 155.56 · slow 157.02 · down 157.66 · worried 158.90 · same 160.22–160.54
 *   A5 (THE CHOIR, `choir`) "You're not alone!"   You're 161.06 · not 161.44 · alone 161.86–163.13
 * ch2 (BOTH with the choir, `choir`; the band drops out ≈165–173.8 and returns on "If we lift up our voice"; from
 * ≈155 s the take runs at ≈71.75 BPM and the aligner's grid drifts out of step: beat motion keys to kick/snare
 * onsets (`ctx.clock.audio.kickP/snareP`), never to the grid):
 *   C1 "Where there's life, there's hope"        Where 163.16 · life 163.96 · hope 165.24–165.70
 *   C2 "Where there's breath, there's a choice"   Where 166.68 · breath 167.24 · choice 168.54–169.36
 *   C3 "We can un-write a fate already written"   We 170.26 · un-write 170.74 · fate 171.30 · written 172.94–173.63
 *   C4 "If we lift up our voice"                  If 173.64 · lift 174.02 · voice 175.28–175.91
 *   C5 "Where there's life, there's hope" (nth 1) Where 176.34 · life 177.30 · hope 178.64–179.11
 *   C6 "It's not over, it's not done"             It's 179.72 · over 180.58 · done 182.12–182.75
 *   C7 "Rise to the occasion, humanity"           Rise 183.82 · occasion 185.32 · humanity 186.96–189.97 (held)
 *   C8 "And win"                                  And 189.98 · win 190.36–190.99
 * On screen (video.ts sectionAt): v3 ≈121.54 ("Cuban" pulls it in) → alone ≈135.12 ("Wouldn't" pulls it in) → ch2
 * ≈163.04 (after the choir's held "alone!") → the bridge ≈190.88.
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

export const V3_LINES = {
  V1: 'Cuban Missile Crisis, a sub with a nuke: three officers had to agree',
  V2: 'Two said "launch." One said "no." One voice, and here we still can be',
} as const;

export const ALONE_LINES = {
  A1: "Wouldn't it be silly if nobody wanted to die",
  A2: 'But everybody thought they were alone, so nobody would try?',
  A3: 'Twenty twenty-six: over a thousand building AI signed their names',
  A4: "Asking for a way to slow it down. They're worried just the same",
  A5: "You're not alone!",
} as const;

export const CH2_LINES = {
  life: "Where there's life, there's hope",
  breath: "Where there's breath, there's a choice",
  unwrite: 'We can un-write a fate already written',
  voice: 'If we lift up our voice',
  over: "It's not over, it's not done",
  rise: 'Rise to the occasion, humanity',
  win: 'And win',
} as const;

/** the first line of the next section and the last of the previous (for the on-screen window, as video.ts) */
function edges(ctx: SectionCtx, id: string) {
  const secs = ctx.clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const prev = secs[i - 1]?.id;
  const next = secs[i + 1]?.id;
  const prevLines = prev ? ctx.clock.linesIn(prev) : [];
  const nextLines = next ? ctx.clock.linesIn(next) : [];
  const mine = ctx.clock.linesIn(id);
  return {
    prevLast: prevLines[prevLines.length - 1],
    nextFirst: nextLines[0],
    nextStart: next ? ctx.clock.range(next)[0] : undefined,
    myFirst: mine[0],
    myStart: ctx.clock.range(id)[0],
  };
}

/** on-screen start/end as video.ts's sectionAt gives them (pull-in 0.12 s before a pickup, hold-back past a downbeat) */
function onScreen(ctx: SectionCtx, id: string, fb: [number, number]): [number, number] {
  const LEAD = 0.12;
  const e = edges(ctx, id);
  let start = e.myStart;
  if (e.myFirst && e.myFirst.t0 < e.myStart) start = e.myFirst.t0 - LEAD;
  else if (e.prevLast && e.myFirst && e.prevLast.t1 > e.myStart) start = Math.min(e.prevLast.t1 + 0.25, e.myFirst.t0 - LEAD);
  let end = e.nextStart ?? fb[1];
  if (e.nextFirst && e.nextStart !== undefined) {
    if (e.nextFirst.t0 < e.nextStart) end = e.nextFirst.t0 - LEAD;
    else {
      const mine = ctx.clock.linesIn(id);
      const last = mine[mine.length - 1];
      if (last && last.t1 > e.nextStart) end = Math.min(last.t1 + 0.25, e.nextFirst.t0 - LEAD);
    }
  }
  return [Number.isFinite(start) ? start : fb[0], Number.isFinite(end) ? end : fb[1]];
}

export type V3Times = ReturnType<typeof v3Times>;
export function v3Times(ctx: SectionCtx) {
  const V1 = findLine(ctx, 'v3', V3_LINES.V1);
  const V2 = findLine(ctx, 'v3', V3_LINES.V2);
  const [start, end] = onScreen(ctx, 'v3', [121.54, 135.12]);
  return {
    start,
    end,
    cuban: wordT(V1, 'Cuban', 121.66),
    missile: wordT(V1, 'Missile', 122.54),
    crisis: wordT(V1, 'Crisis', 122.92),
    sub: wordT(V1, 'sub', 124.26),
    nuke: wordT(V1, 'nuke', 124.88),
    three: wordT(V1, 'three', 125.48),
    officers: wordT(V1, 'officers', 125.84),
    had: wordT(V1, 'had', 126.5),
    agree: wordT(V1, 'agree', 127.06),
    agreeEnd: wordEnd(V1, 'agree', 127.69),
    two: wordT(V2, 'Two', 128.46),
    said1: wordT(V2, 'said', 128.74, 0),
    launch: wordT(V2, 'launch', 129.06),
    one1: wordT(V2, 'One', 130.22, 0),
    said2: wordT(V2, 'said', 130.46, 1),
    no: wordT(V2, 'no', 130.76),
    one2: wordT(V2, 'One', 131.22, 1),
    voice: wordT(V2, 'voice', 131.42),
    here: wordT(V2, 'here', 132.3),
    still: wordT(V2, 'still', 132.82),
    be: wordT(V2, 'be', 133.76),
    beEnd: wordEnd(V2, 'be', 134.4),
  };
}

export type AloneTimes = ReturnType<typeof aloneTimes>;
export function aloneTimes(ctx: SectionCtx) {
  const f = (k: keyof typeof ALONE_LINES) => findLine(ctx, 'alone', ALONE_LINES[k]);
  const A1 = f('A1'), A2 = f('A2'), A3 = f('A3'), A4 = f('A4'), A5 = f('A5');
  const [start, end] = onScreen(ctx, 'alone', [135.12, 163.04]);
  return {
    start,
    end,
    wouldnt: wordT(A1, "Wouldn't", 135.24),
    silly: wordT(A1, 'silly', 136.08),
    nobody1: wordT(A1, 'nobody', 136.74),
    wanted: wordT(A1, 'wanted', 137.56),
    die: wordT(A1, 'die', 138.22),
    dieEnd: wordEnd(A1, 'die', 138.85),
    but: wordT(A2, 'But', 141.38),
    everybody: wordT(A2, 'everybody', 141.68),
    thought: wordT(A2, 'thought', 142.4),
    alone: wordT(A2, 'alone', 143.2),
    so: wordT(A2, 'so', 144.98),
    nobody2: wordT(A2, 'nobody', 145.22),
    try: wordT(A2, 'try', 146.58),
    tryEnd: wordEnd(A2, 'try', 147.22),
    twenty: wordT(A3, 'Twenty', 148.68),
    over: wordT(A3, 'over', 150.14),
    thousand: wordT(A3, 'thousand', 150.56),
    building: wordT(A3, 'building', 151.1),
    ai: wordT(A3, 'AI', 152.04),
    signed: wordT(A3, 'signed', 152.94),
    names: wordT(A3, 'names', 153.6),
    namesEnd: wordEnd(A3, 'names', 153.92),
    asking: wordT(A4, 'Asking', 155.56),
    slow: wordT(A4, 'slow', 157.02),
    down: wordT(A4, 'down', 157.66),
    worried: wordT(A4, 'worried', 158.9),
    same: wordT(A4, 'same', 160.22),
    sameEnd: wordEnd(A4, 'same', 160.54),
    youre: wordT(A5, "You're", 161.06),
    not: wordT(A5, 'not', 161.44),
    alone2: wordT(A5, 'alone', 161.86),
    alone2End: wordEnd(A5, 'alone', 163.13),
  };
}

export type Ch2Times = ReturnType<typeof ch2Times>;
export function ch2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof CH2_LINES, nth = 0) => findLine(ctx, 'ch2', CH2_LINES[k], nth);
  const L1 = f('life', 0), L2 = f('breath'), L3 = f('unwrite'), L4 = f('voice'), L5 = f('life', 1), L6 = f('over'), L7 = f('rise'), L8 = f('win');
  const [start, end] = onScreen(ctx, 'ch2', [163.04, 190.88]);
  return {
    start,
    end,
    where1: wordT(L1, 'Where', 163.16),
    life1: wordT(L1, 'life', 163.96),
    hope1: wordT(L1, 'hope', 165.24),
    where2: wordT(L2, 'Where', 166.68),
    breath: wordT(L2, 'breath', 167.24),
    choice: wordT(L2, 'choice', 168.54),
    we: wordT(L3, 'We', 170.26),
    unwrite: wordT(L3, 'unwrite', 170.74),
    fate: wordT(L3, 'fate', 171.3),
    written: wordT(L3, 'written', 172.94),
    if: wordT(L4, 'If', 173.64),
    lift: wordT(L4, 'lift', 174.02),
    voice: wordT(L4, 'voice', 175.28),
    where3: wordT(L5, 'Where', 176.34),
    life2: wordT(L5, 'life', 177.3),
    hope2: wordT(L5, 'hope', 178.64),
    its: wordT(L6, "It's", 179.72),
    over: wordT(L6, 'over', 180.58),
    done: wordT(L6, 'done', 182.12),
    rise: wordT(L7, 'Rise', 183.82),
    occasion: wordT(L7, 'occasion', 185.32),
    humanity: wordT(L7, 'humanity', 186.96),
    and: wordT(L8, 'And', 189.98),
    win: wordT(L8, 'win', 190.36),
    winEnd: wordEnd(L8, 'win', 190.99),
  };
}
