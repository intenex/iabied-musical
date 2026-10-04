import type { SectionCtx } from '../../../song.ts';
import type { Clock } from '../../../../motion/video.ts';

/**
 * BUILD word times (builder D). Every hit keys to an aligned word t0, found by
 * the LINE's text and then the WORD's text (letters only, case ignored; the
 * k-th match when a word repeats in the line), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/prompt-critical.json), used only if the aligner loses a word.
 *
 *   L1  "That night, a safety test."                       That 147.30 · night 147.52 · safety 148.50 · test 148.86–149.21
 *   L2  "The reactor's stalling."                          The 149.82 · stalling 150.50–150.95
 *   L3  "The test has failed three times. Nobody wants a fourth."
 *                                                          The 151.84 · failed 152.48 · three 152.82 · times 153.12 ·
 *                                                          Nobody 153.62 · fourth 154.36–154.70
 *   L4  "So they pull out brake rods to get it going."     So 155.20 · pull 155.48 · out 155.70 · rods 156.24 · going 157.06–157.37
 *   L5  "The rules say keep fifteen in."                   The 158.06 · rules 158.20 · keep 158.92 · fifteen 159.22 · in 159.80–160.03
 *   L6  "They leave eight."                                They 160.38 · leave 160.54 · eight 160.90–161.08
 *   L7  "The power's climbing."                            The 161.50 · power's 161.64 · climbing 162.70–163.22
 *   L8  "Climbing."                                        163.32–163.89
 *   L9  "Climbing."                                        163.90–164.46
 *   L10 "Press the emergency stop!"                        Press 164.72 · emergency 165.22 · stop 166.00–166.43
 *   L11 THE GAUGE "Stop!"                                  166.68–167.09
 *   L12 "The brake rods take eighteen seconds to come down."
 *                                                          The 167.52 · eighteen 168.62 · seconds 169.10 · down 169.86–170.12
 *   L13 "And the speed-up tips go down first, right where it's hottest."
 *                                                          And 171.62 · speed-up 171.84 · tips 172.32 · down 172.78 ·
 *                                                          first 173.06 · right 174.80 · hottest 175.38–175.77
 *   L14 "A brake that hits the gas."                       A 176.94 · brake 177.06 · hits 177.66 · gas 178.04–178.27
 *
 * The drop has no words. DROP is found from the recording's loudness envelope
 * (clock.audio.env.rms): the first moment after "gas" where the full band slams
 * in (rms above DROP_LEVEL for DROP_HOLD s; ≈178.25, beat 3 of the bar). The
 * drop's phases sit on the recording's downbeats after it (179.41, 181.69,
 * 183.97, 186.25, 188.53, 190.82: clock.T of the score bars).
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const BUILD_LINES = {
  L1: 'That night, a safety test.',
  L2: "The reactor's stalling.",
  L3: 'The test has failed three times. Nobody wants a fourth.',
  L4: 'So they pull out brake rods to get it going.',
  L5: 'The rules say keep fifteen in.',
  L6: 'They leave eight.',
  L7: "The power's climbing.",
  L8: 'Climbing.',
  L10: 'Press the emergency stop!',
  L11: 'Stop!',
  L12: 'The brake rods take eighteen seconds to come down.',
  L13: "And the speed-up tips go down first, right where it's hottest.",
  L14: 'A brake that hits the gas.',
} as const;

/** the drop: rms level and how long it must hold above it (s) to count as the band slamming in */
export const DROP_LEVEL = 0.75;
export const DROP_HOLD = 0.08;

export const FB = {
  that: 147.3,
  night: 147.52,
  safety: 148.5,
  test: 148.86,
  testEnd: 149.21,
  stalling0: 149.82,
  stalling: 150.5,
  stallingEnd: 150.95,
  failed0: 151.84,
  failed: 152.48,
  three: 152.82,
  times: 153.12,
  nobody: 153.62,
  fourth: 154.36,
  fourthEnd: 154.7,
  so: 155.2,
  pull: 155.48,
  out: 155.7,
  rods: 156.24,
  going: 157.06,
  goingEnd: 157.37,
  rules0: 158.06,
  rules: 158.2,
  keep: 158.92,
  fifteen: 159.22,
  fifteenEnd: 159.79,
  in: 159.8,
  they: 160.38,
  leave: 160.54,
  eight: 160.9,
  eightEnd: 161.08,
  power0: 161.5,
  power: 161.64,
  climbing1: 162.7,
  climbing2: 163.32,
  climbing3: 163.9,
  climbing3End: 164.46,
  press: 164.72,
  emergency: 165.22,
  stop: 166.0,
  stopEnd: 166.43,
  gaugeStop: 166.68,
  gaugeStopEnd: 167.09,
  rods0: 167.52,
  eighteen: 168.62,
  seconds: 169.1,
  down: 169.86,
  downEnd: 170.12,
  and: 171.62,
  speedUp: 171.84,
  tips: 172.32,
  goDown: 172.78,
  first: 173.06,
  right: 174.8,
  hottest: 175.38,
  hottestEnd: 175.77,
  a: 176.94,
  brake: 177.06,
  hits: 177.66,
  gas: 178.04,
  gasEnd: 178.27,
  /** the band slams in (from the loudness envelope) */
  drop: 178.25,
};

export type BuildTimes = Record<keyof typeof FB, number> & {
  /** when the build takes the screen and leaves it (video.ts sectionAt's pull-in / hold-back rules) */
  start: number;
  end: number;
  /** the recording's downbeats from the drop to the end (the drop's phases) */
  downs: number[];
};

/** the first time after `from` (within `span` s) where the loudness envelope stays above `level` for `hold` s */
function envUp(ctx: SectionCtx, from: number, span: number, level: number, hold: number): number | undefined {
  const env = ctx.clock.audio.env;
  if (!env?.rms?.length) return undefined;
  const fps = env.fps;
  const r = env.rms;
  const n = Math.max(1, Math.round(hold * fps));
  for (let i = Math.floor(from * fps); i < Math.min(r.length - n, (from + span) * fps); i++) {
    let ok = true;
    for (let k = 0; k < n && ok; k++) ok = r[i + k] > level;
    if (ok) return i / fps;
  }
  return undefined;
}

/** [start, end) of section `id` on screen, by the same rules as video.ts sectionAt (LEAD 0.12, hold +0.25) */
export function screenSpan(clock: Clock, id: string): [number, number] {
  const LEAD = 0.12;
  const secs = clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const startOf = (k: number) => {
    if (k <= 0) return 0;
    if (k >= secs.length) return Infinity;
    const s = secs[k];
    const bar = clock.T(s.bar);
    const first = clock.linesIn(s.id)[0];
    if (first && first.t0 < bar) return first.t0 - LEAD; // pull-in
    const prev = clock.linesIn(secs[k - 1].id);
    const last = prev[prev.length - 1];
    if (first && last && last.t1 > bar) return Math.max(bar, Math.min(last.t1 + 0.25, first.t0 - LEAD)); // hold-back
    return bar;
  };
  return [startOf(i), startOf(i + 1)];
}

const CACHE = new WeakMap<object, BuildTimes>();

export function buildTimes(ctx: SectionCtx): BuildTimes {
  const hit = CACHE.get(ctx);
  if (hit) return hit;
  const F = FB;
  const S = 'build';
  const L = BUILD_LINES;
  const l1 = findLine(ctx, S, L.L1);
  const l2 = findLine(ctx, S, L.L2);
  const l3 = findLine(ctx, S, L.L3);
  const l4 = findLine(ctx, S, L.L4);
  const l5 = findLine(ctx, S, L.L5);
  const l6 = findLine(ctx, S, L.L6);
  const l7 = findLine(ctx, S, L.L7);
  const l8 = findLine(ctx, S, L.L8, 0);
  const l9 = findLine(ctx, S, L.L8, 1);
  const l10 = findLine(ctx, S, L.L10);
  const l11 = findLine(ctx, S, L.L11);
  const l12 = findLine(ctx, S, L.L12);
  const l13 = findLine(ctx, S, L.L13);
  const l14 = findLine(ctx, S, L.L14);
  const gasEnd = wordEnd(l14, 'gas', F.gasEnd);
  const gas = wordT(l14, 'gas', F.gas);
  const drop = envUp(ctx, gas, 1.5, DROP_LEVEL, DROP_HOLD) ?? F.drop;
  const [start, end] = screenSpan(ctx.clock, S);
  const downs: number[] = [];
  const bpb = ctx.clock.score.beatsPerBar;
  for (let b = Math.ceil(ctx.clock.map.timeToBeat(drop + 0.3) / bpb); downs.length < 12; b++) {
    const t = ctx.clock.T(b);
    if (t > end + 0.01) break;
    downs.push(t);
  }
  const T: BuildTimes = {
    that: wordT(l1, 'that', F.that),
    night: wordT(l1, 'night', F.night),
    safety: wordT(l1, 'safety', F.safety),
    test: wordT(l1, 'test', F.test),
    testEnd: wordEnd(l1, 'test', F.testEnd),
    stalling0: l2?.t0 ?? F.stalling0,
    stalling: wordT(l2, 'stalling', F.stalling),
    stallingEnd: wordEnd(l2, 'stalling', F.stallingEnd),
    failed0: l3?.t0 ?? F.failed0,
    failed: wordT(l3, 'failed', F.failed),
    three: wordT(l3, 'three', F.three),
    times: wordT(l3, 'times', F.times),
    nobody: wordT(l3, 'nobody', F.nobody),
    fourth: wordT(l3, 'fourth', F.fourth),
    fourthEnd: wordEnd(l3, 'fourth', F.fourthEnd),
    so: wordT(l4, 'so', F.so),
    pull: wordT(l4, 'pull', F.pull),
    out: wordT(l4, 'out', F.out),
    rods: wordT(l4, 'rods', F.rods),
    going: wordT(l4, 'going', F.going),
    goingEnd: wordEnd(l4, 'going', F.goingEnd),
    rules0: l5?.t0 ?? F.rules0,
    rules: wordT(l5, 'rules', F.rules),
    keep: wordT(l5, 'keep', F.keep),
    fifteen: wordT(l5, 'fifteen', F.fifteen),
    fifteenEnd: wordEnd(l5, 'fifteen', F.fifteenEnd),
    in: wordT(l5, 'in', F.in),
    they: wordT(l6, 'they', F.they),
    leave: wordT(l6, 'leave', F.leave),
    eight: wordT(l6, 'eight', F.eight),
    eightEnd: wordEnd(l6, 'eight', F.eightEnd),
    power0: l7?.t0 ?? F.power0,
    power: wordT(l7, 'powers', F.power),
    climbing1: wordT(l7, 'climbing', F.climbing1),
    climbing2: wordT(l8, 'climbing', F.climbing2),
    climbing3: wordT(l9, 'climbing', F.climbing3),
    climbing3End: wordEnd(l9, 'climbing', F.climbing3End),
    press: wordT(l10, 'press', F.press),
    emergency: wordT(l10, 'emergency', F.emergency),
    stop: wordT(l10, 'stop', F.stop),
    stopEnd: wordEnd(l10, 'stop', F.stopEnd),
    gaugeStop: wordT(l11, 'stop', F.gaugeStop),
    gaugeStopEnd: wordEnd(l11, 'stop', F.gaugeStopEnd),
    rods0: l12?.t0 ?? F.rods0,
    eighteen: wordT(l12, 'eighteen', F.eighteen),
    seconds: wordT(l12, 'seconds', F.seconds),
    down: wordT(l12, 'down', F.down),
    downEnd: wordEnd(l12, 'down', F.downEnd),
    and: wordT(l13, 'and', F.and),
    speedUp: wordT(l13, 'speedup', F.speedUp),
    tips: wordT(l13, 'tips', F.tips),
    goDown: wordT(l13, 'down', F.goDown),
    first: wordT(l13, 'first', F.first),
    right: wordT(l13, 'right', F.right),
    hottest: wordT(l13, 'hottest', F.hottest),
    hottestEnd: wordEnd(l13, 'hottest', F.hottestEnd),
    a: wordT(l14, 'a', F.a),
    brake: wordT(l14, 'brake', F.brake),
    hits: wordT(l14, 'hits', F.hits),
    gas,
    gasEnd,
    drop,
    start,
    end,
    downs,
  };
  CACHE.set(ctx, T);
  return T;
}
