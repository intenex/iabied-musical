import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './a-time.ts';

/**
 * V2 word times (builder C). Every hit keys to an aligned word t0, found by
 * the LINE's text and then the WORD's text (letters only, case ignored; the
 * k-th match when a word repeats in the line), never by index or bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/first-try.json), used only if the aligner loses a word.
 *
 *   L1 "Once a probe's launched, it's gone. Nobody's up there with a wrench!"
 *        Once 56.58 · probe's 57.16 · launched 57.58 · gone 58.00 · Nobody's 58.22 · up 58.86 · wrench 59.62–60.03
 *   L2 "Mars Observer, eight hundred-plus million, a leaky little valve, boom"
 *        Mars 60.04 · Observer 60.34 · eight 60.86 · million 61.72 · leaky 62.14 · valve 62.54 · boom 62.94–63.24
 *   L3 "Climate Orbiter: pounds, not metric, burned or bounced into the gloom"
 *        Climate 63.34 · Orbiter 63.86 · pounds 64.38 · metric 65.02 · burned 65.44 · bounced 65.82 · gloom 66.64–66.94
 *   L4 "Polar Lander's legs got shaky, thought it touched the ground"
 *        Polar 67.08 · Lander's 67.52 · legs 67.94 · shaky 68.32 · thought 68.74 · touched 69.14 · ground 69.54–69.84
 *   L5 "Viking got a battery update that turned its antenna round"
 *        Viking 70.00 · got 70.40 · battery 70.80 · update 71.48 · turned 72.02 · antenna 72.40 · round 72.88–73.13
 *   G1 (gang) "There goes the line home!"   There 73.14 · goes 73.28 · line 73.70 · home 74.14–74.53
 *   L6 "Crafted by the best we had, we knew them to the bolt"
 *        Crafted 74.54 · best 75.36 · had 75.80 · knew 76.18 · bolt 77.02–77.25
 *   G2 (gang) "And they still fell!"        And 77.26 · still 77.60 · fell 77.84–78.35
 *   L7 "AI is grown, not built. Nobody knows a single bolt!"
 *        AI 78.36 · grown 78.66 · built 79.10 · Nobody 79.32 · knows 79.90 · single 80.32 · bolt 80.90–81.31
 */

export const V2_LINES = {
  L1: "Once a probe's launched, it's gone. Nobody's up there with a wrench!",
  L2: 'Mars Observer, eight hundred-plus million, a leaky little valve, boom',
  L3: 'Climate Orbiter: pounds, not metric, burned or bounced into the gloom',
  L4: "Polar Lander's legs got shaky, thought it touched the ground",
  L5: 'Viking got a battery update that turned its antenna round',
  G1: 'There goes the line home!',
  L6: 'Crafted by the best we had, we knew them to the bolt',
  G2: 'And they still fell!',
  L7: 'AI is grown, not built. Nobody knows a single bolt!',
} as const;

export function v2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V2_LINES) => findLine(ctx, 'v2', V2_LINES[k]);
  const L1 = f('L1'), L2 = f('L2'), L3 = f('L3'), L4 = f('L4'), L5 = f('L5'), G1 = f('G1'), L6 = f('L6'), G2 = f('G2'), L7 = f('L7');
  const [start, end] = ctx.clock.range('v2');
  return {
    start,
    end,
    // L1 · the wrench in space
    l1: L1?.t0 ?? 56.58,
    probes: wordT(L1, "probe's", 57.16),
    launched: wordT(L1, 'launched', 57.58),
    gone: wordT(L1, 'gone', 58.0),
    nobodys: wordT(L1, "Nobody's", 58.22),
    up: wordT(L1, 'up', 58.86),
    wrench: wordT(L1, 'wrench', 59.62),
    l1End: L1?.t1 ?? 60.03,
    // L2 · Mars Observer
    l2: L2?.t0 ?? 60.04,
    observer: wordT(L2, 'Observer', 60.34),
    eight: wordT(L2, 'eight', 60.86),
    million: wordT(L2, 'million', 61.72),
    leaky: wordT(L2, 'leaky', 62.14),
    little: wordT(L2, 'little', 62.36),
    valve: wordT(L2, 'valve', 62.54),
    boom: wordT(L2, 'boom', 62.94),
    l2End: L2?.t1 ?? 63.24,
    // L3 · Mars Climate Orbiter
    l3: L3?.t0 ?? 63.34,
    orbiter: wordT(L3, 'Orbiter', 63.86),
    pounds: wordT(L3, 'pounds', 64.38),
    not: wordT(L3, 'not', 64.84),
    metric: wordT(L3, 'metric', 65.02),
    burned: wordT(L3, 'burned', 65.44),
    bounced: wordT(L3, 'bounced', 65.82),
    gloom: wordT(L3, 'gloom', 66.64),
    l3End: L3?.t1 ?? 66.94,
    // L4 · Mars Polar Lander
    l4: L4?.t0 ?? 67.08,
    landers: wordT(L4, "Lander's", 67.52),
    legs: wordT(L4, 'legs', 67.94),
    shaky: wordT(L4, 'shaky', 68.32),
    thought: wordT(L4, 'thought', 68.74),
    touched: wordT(L4, 'touched', 69.14),
    ground: wordT(L4, 'ground', 69.54),
    l4End: L4?.t1 ?? 69.84,
    // L5 · Viking 1
    l5: L5?.t0 ?? 70.0,
    got: wordT(L5, 'got', 70.4),
    battery: wordT(L5, 'battery', 70.8),
    update: wordT(L5, 'update', 71.48),
    turned: wordT(L5, 'turned', 72.02),
    antenna: wordT(L5, 'antenna', 72.4),
    round: wordT(L5, 'round', 72.88),
    l5End: L5?.t1 ?? 73.13,
    // G1 · the gang: the cord goes slack
    g1: G1?.t0 ?? 73.14,
    goes: wordT(G1, 'goes', 73.28),
    line: wordT(G1, 'line', 73.7),
    home: wordT(G1, 'home', 74.14),
    g1End: G1?.t1 ?? 74.53,
    // L6 · the four cards, UNDERSTOOD: 100%
    l6: L6?.t0 ?? 74.54,
    best: wordT(L6, 'best', 75.36),
    had: wordT(L6, 'had', 75.8),
    knew: wordT(L6, 'knew', 76.18),
    bolt6: wordT(L6, 'bolt', 77.02),
    l6End: L6?.t1 ?? 77.25,
    // G2 · the gang: four LOST stamps at once
    g2: G2?.t0 ?? 77.26,
    still: wordT(G2, 'still', 77.6),
    fell: wordT(G2, 'fell', 77.84),
    g2End: G2?.t1 ?? 78.35,
    // L7 · grown, not built: UNDERSTOOD 0.000%
    l7: L7?.t0 ?? 78.36,
    grown: wordT(L7, 'grown', 78.66),
    built: wordT(L7, 'built', 79.1),
    nobody: wordT(L7, 'Nobody', 79.32),
    knows: wordT(L7, 'knows', 79.9),
    single: wordT(L7, 'single', 80.32),
    bolt: wordT(L7, 'bolt', 80.9),
    l7End: L7?.t1 ?? wordEnd(L7, 'bolt', 81.31),
  };
}
export type V2Times = ReturnType<typeof v2Times>;
