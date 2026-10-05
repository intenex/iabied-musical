import type { SectionCtx } from '../../../song.ts';

/**
 * HOOK 3 + OUTRO word times (builder E). Every hit keys to an aligned word, found by the LINE's text (the n-th line
 * with that text in the section) and then the WORD's text (letters only, case ignored; the k-th match when a word
 * repeats; "(climb)" is the 2nd "climb" of its line), never by index or a bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/ladder-in-the-dark.json), used only if the aligner loses a word. Section edges: video.ts sectionAt
 * (hook3 pulls in 0.12 s before its first "Climb"; the outro switches on its downbeat).
 *
 * HOOK 3 (on screen ≈153.18–178.27; the gang chant, highest; every "Climb" a held chord on the bar's downbeat):
 *   H1 "Climb (climb), fifty billion"                       Climb 153.30 · (climb) 154.16 · fifty 155.22 · billion 155.63–156.20
 *   H2 "Climb (climb), two-fifty billion"                   Climb 156.41 · (climb) 157.25 · two-fifty 157.65 · billion 158.78–159.53
 *   H3 "Climb (climb), a trillion and a quarter"            Climb 159.54 · (climb) 160.34 · trillion 161.05 · quarter 161.93–162.63
 *   H4 "Climb (climb), nobody knows where the ladder ends"  Climb 162.64 · (climb) 163.50 · nobody 163.64 · knows 164.21 ·
 *                                                           where 164.65 · ladder 164.95 · ends 165.52–165.82
 *   H5 "In the dark, in the dark"                           In 166.22 · dark 166.56 · in 167.78 · dark 168.12–169.00
 *   H6 "Every rung pays five times more"                    Every 169.38 · rung 169.72 · pays 170.06 · five 170.44 · times 170.84 ·
 *                                                           more 171.24–171.54
 *   H7 "And the top one (boom)"                             And 171.70 · top 172.00 · one 172.50 · (boom) 172.76–173.64
 *      (the voices stop; a wordless choir holds until "Nobody")
 *   H8 "Nobody knows which one's the top one"               Nobody 175.90 · knows 176.48 · which 176.92 · top 177.48 · one 177.96–178.26
 * OUTRO (on screen 178.27–207.21; the narrator, spoken, over a stomp once a bar):
 *   O1 "Easy to call: if we keep climbing, we don't make it."  Easy 179.64 · call 180.08 · if 182.38 · we 182.54 · keep 182.70 ·
 *                                                              climbing 182.98 · we 184.16 · don't 184.28 · make 184.48 · it 184.76–184.84
 *   O2 "Hard to call: when."                                Hard 186.98 · call 187.34 · when 188.74–189.08
 *      a great hit and swell at 189.25
 *   O3 "Climb down."                                        Climb 190.72 · down 191.52–192.24 (the beat stops completely)
 *      192.45 the stomp and the full choir return (the coda); the audio fades 205.5–207.2; the end 207.21
 */

/** one bar of the take (s): 4 beats at 76.96 BPM */
export const BAR = (60 / 76.96) * 4;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

export const HOOK3_LINES = {
  H1: 'Climb (climb), fifty billion',
  H2: 'Climb (climb), two-fifty billion',
  H3: 'Climb (climb), a trillion and a quarter',
  H4: 'Climb (climb), nobody knows where the ladder ends',
  H5: 'In the dark, in the dark',
  H6: 'Every rung pays five times more',
  H7: 'And the top one (boom)',
  H8: "Nobody knows which one's the top one",
};
export const OUTRO_LINES = {
  O1: "Easy to call: if we keep climbing, we don't make it.",
  O2: 'Hard to call: when.',
  O3: 'Climb down.',
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  hookStart: 153.18, outroStart: 178.27, end: 207.21,
  climb1: 153.3, echo1: 154.16, fifty: 155.22, billion1End: 156.2,
  climb2: 156.41, echo2: 157.25, twoFifty: 157.65, billion2End: 159.53,
  climb3: 159.54, echo3: 160.34, trillion: 161.05, quarterEnd: 162.63,
  climb4: 162.64, echo4: 163.5, nobody1: 163.64, knows1: 164.21, where: 164.65, ladder: 164.95, ends: 165.52, endsEnd: 165.82,
  in1: 166.22, dark1: 166.56, in2: 167.78, dark2: 168.12, dark2End: 169.0,
  every: 169.38, rung: 169.72, pays: 170.06, five: 170.44, times: 170.84, more: 171.24, moreEnd: 171.54,
  and: 171.7, top1: 172.0, one1: 172.5, boom: 172.76, boomEnd: 173.64,
  nobody2: 175.9, knows2: 176.48, which: 176.92, top2: 177.48, one2End: 178.26,
  easy: 179.64, call1: 180.08, if: 182.38, we1: 182.54, keep: 182.7, climbing: 182.98, we2: 184.16, dont: 184.28, make: 184.48, it: 184.76, itEnd: 184.84,
  hard: 186.98, call2: 187.34, when: 188.74, whenEnd: 189.08,
  swell: 189.25,
  climbDown: 190.72, down: 191.52, downEnd: 192.24,
  coda: 192.45, fadeOut: 205.5,
};
export type ETimes = typeof FB & {
  /** the hook's "Climb" downbeats in order (rungs 2, 3, 4, 5 strike on them) */
  climbs: number[];
  /** the hook's "(climb)" echoes in order */
  echoes: number[];
  /** the ×5 chaser's word onsets ("Every rung pays five times more") */
  chase: number[];
  /** the stomps once a bar under the outro's speech (the bar downbeats 178.27 … 187.62) */
  stomps: number[];
  /** every outro downbeat, bar 0 (178.27) … bar 9 (206.32): the coda's descent steps land on them */
  bars: number[];
};

/** the n-th line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

const cache = new WeakMap<object, ETimes>();

/** every time hook 3 and the outro key to (song seconds); cached per clock */
export function eTimes(ctx: SectionCtx): ETimes {
  const hit = cache.get(ctx.clock);
  if (hit) return hit;
  const c = ctx.clock;
  const L = (id: string, text: string, nth = 0) => findLine(ctx, id, text, nth);
  const H = HOOK3_LINES, O = OUTRO_LINES;
  const h1 = L('hook3', H.H1), h2 = L('hook3', H.H2), h3 = L('hook3', H.H3), h4 = L('hook3', H.H4);
  const h5 = L('hook3', H.H5), h6 = L('hook3', H.H6), h7 = L('hook3', H.H7), h8 = L('hook3', H.H8);
  const o1 = L('outro', O.O1), o2 = L('outro', O.O2), o3 = L('outro', O.O3);
  let outroStart: number = FB.outroStart;
  try {
    outroStart = c.T(c.sec('outro').bar);
  } catch {
    /* keep FB */
  }
  const climb1 = wordT(h1, 'Climb', FB.climb1);
  const T = {
    ...FB,
    hookStart: climb1 - 0.12,
    outroStart,
    climb1, echo1: wordT(h1, '(climb),', FB.echo1, 1), fifty: wordT(h1, 'fifty', FB.fifty), billion1End: wordEnd(h1, 'billion', FB.billion1End),
    climb2: wordT(h2, 'Climb', FB.climb2), echo2: wordT(h2, '(climb),', FB.echo2, 1), twoFifty: wordT(h2, 'two-fifty', FB.twoFifty), billion2End: wordEnd(h2, 'billion', FB.billion2End),
    climb3: wordT(h3, 'Climb', FB.climb3), echo3: wordT(h3, '(climb),', FB.echo3, 1), trillion: wordT(h3, 'trillion', FB.trillion), quarterEnd: wordEnd(h3, 'quarter', FB.quarterEnd),
    climb4: wordT(h4, 'Climb', FB.climb4), echo4: wordT(h4, '(climb),', FB.echo4, 1), nobody1: wordT(h4, 'nobody', FB.nobody1), knows1: wordT(h4, 'knows', FB.knows1),
    where: wordT(h4, 'where', FB.where), ladder: wordT(h4, 'ladder', FB.ladder), ends: wordT(h4, 'ends', FB.ends), endsEnd: wordEnd(h4, 'ends', FB.endsEnd),
    in1: wordT(h5, 'In', FB.in1), dark1: wordT(h5, 'dark,', FB.dark1), in2: wordT(h5, 'in', FB.in2, 1), dark2: wordT(h5, 'dark', FB.dark2, 1), dark2End: wordEnd(h5, 'dark', FB.dark2End, 1),
    every: wordT(h6, 'Every', FB.every), rung: wordT(h6, 'rung', FB.rung), pays: wordT(h6, 'pays', FB.pays), five: wordT(h6, 'five', FB.five),
    times: wordT(h6, 'times', FB.times), more: wordT(h6, 'more', FB.more), moreEnd: wordEnd(h6, 'more', FB.moreEnd),
    and: wordT(h7, 'And', FB.and), top1: wordT(h7, 'top', FB.top1), one1: wordT(h7, 'one', FB.one1), boom: wordT(h7, '(boom)', FB.boom), boomEnd: wordEnd(h7, '(boom)', FB.boomEnd),
    nobody2: wordT(h8, 'Nobody', FB.nobody2), knows2: wordT(h8, 'knows', FB.knows2), which: wordT(h8, 'which', FB.which), top2: wordT(h8, 'top', FB.top2), one2End: wordEnd(h8, 'one', FB.one2End),
    easy: wordT(o1, 'Easy', FB.easy), call1: wordT(o1, 'call:', FB.call1), if: wordT(o1, 'if', FB.if), we1: wordT(o1, 'we', FB.we1), keep: wordT(o1, 'keep', FB.keep),
    climbing: wordT(o1, 'climbing,', FB.climbing), we2: wordT(o1, 'we', FB.we2, 1), dont: wordT(o1, "don't", FB.dont), make: wordT(o1, 'make', FB.make), it: wordT(o1, 'it.', FB.it), itEnd: wordEnd(o1, 'it.', FB.itEnd),
    hard: wordT(o2, 'Hard', FB.hard), call2: wordT(o2, 'call:', FB.call2), when: wordT(o2, 'when.', FB.when), whenEnd: wordEnd(o2, 'when.', FB.whenEnd),
    climbDown: wordT(o3, 'Climb', FB.climbDown), down: wordT(o3, 'down.', FB.down), downEnd: wordEnd(o3, 'down.', FB.downEnd),
  };
  const out: ETimes = {
    ...T,
    climbs: [T.climb1, T.climb2, T.climb3, T.climb4],
    echoes: [T.echo1, T.echo2, T.echo3, T.echo4],
    chase: [T.every, T.rung, T.pays, T.five, T.times, T.more],
    // the take keeps 76.96 BPM to the end, but the score's warp squeezes the outro's last bars (its 10 score bars
    // span 9.3 sung ones), so the downbeats are counted from the outro's own downbeat at the take's tempo
    bars: Array.from({ length: 10 }, (_, i) => outroStart + i * BAR),
    stomps: [0, 1, 2, 3].map((i) => {
      try {
        return c.T(c.sec('outro').bar + i);
      } catch {
        return FB.outroStart + i * 3.1186;
      }
    }),
  };
  cache.set(ctx.clock, out);
  return out;
}

/** the length (characters) of the newest line on screen at t (a line shows from 0.4 s before its first word) */
export function lineLenAt(ctx: SectionCtx, t: number) {
  let n = 0;
  for (const l of ctx.clock.lines as Line[]) if (l.words?.length && t >= l.words[0].t0 - 0.4 && t <= l.t1 + 0.7) n = l.text.length;
  return n;
}
