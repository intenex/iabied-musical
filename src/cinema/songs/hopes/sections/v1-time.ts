import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, wordTimes } from './intro-time.ts';

/**
 * Word times for verse 1 (builder A). Every hit is keyed to an aligned word
 * t0, found by the LINE's text and then the WORD's text, never by index or a
 * bare timestamp (helpers in intro-time.ts). FB values are the aligned take's
 * own seconds (public/timing/hopes-and-copes.json), used only if the aligner
 * ever loses a word.
 */

// ---------------------------------------------------------------- verse 1
export const LINES_V1 = [
  'Oh, surely it will need us, for we run the power plants!',
  "It'll need you like the carriage needed horses! Not a chance!",
  'When the motorcar arrived, the horse was sent to pasture, or the glue',
  "And once it's built its robots, it needn't bother keeping you!",
] as const;

export const FB_V1 = {
  oh: 16.86,
  surely: 17.26,
  need: 18.24,
  power: 19.44,
  plants: 19.76,
  plantsEnd: 20.07,
  itll: 20.34,
  carriage: 21.44,
  horses: 22.3,
  not: 22.8,
  chance: 23.1,
  chanceEnd: 23.57,
  when: 23.6,
  motorcar: 23.98,
  arrived: 24.64,
  horse: 25.24,
  sent: 25.68,
  pasture: 26.04,
  or: 26.56,
  glue: 26.76,
  glueEnd: 27.06,
  and: 27.18,
  built: 27.78,
  robots: 28.22,
  neednt: 29.1,
  bother: 29.5,
  keeping: 29.9,
  you: 30.32,
  youEnd: 30.42,
  /** v2's first word: v1 hands over at v2's downbeat (the take's orchestral bar) */
  v2First: 32.38,
};

export type V1Times = Record<keyof typeof FB_V1, number> & { t0: number; t1: number; line0: number[] };

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const L = LINES_V1.map((s) => findLine(ctx, 'v1', s));
  const [, b] = ctx.clock.range('v1');
  const v2First = ctx.clock.linesIn('v2')[0]?.t0 ?? F.v2First;
  return {
    oh: wordT(L[0], 'oh', F.oh),
    surely: wordT(L[0], 'surely', F.surely),
    need: wordT(L[0], 'need', F.need),
    power: wordT(L[0], 'power', F.power),
    plants: wordT(L[0], 'plants', F.plants),
    plantsEnd: wordEnd(L[0], 'plants', F.plantsEnd),
    itll: wordT(L[1], "it'll", F.itll),
    carriage: wordT(L[1], 'carriage', F.carriage),
    horses: wordT(L[1], 'horses', F.horses),
    not: wordT(L[1], 'not', F.not),
    chance: wordT(L[1], 'chance', F.chance),
    chanceEnd: wordEnd(L[1], 'chance', F.chanceEnd),
    when: wordT(L[2], 'when', F.when),
    motorcar: wordT(L[2], 'motorcar', F.motorcar),
    arrived: wordT(L[2], 'arrived', F.arrived),
    horse: wordT(L[2], 'horse', F.horse),
    sent: wordT(L[2], 'sent', F.sent),
    pasture: wordT(L[2], 'pasture', F.pasture),
    or: wordT(L[2], 'or', F.or),
    glue: wordT(L[2], 'glue', F.glue),
    glueEnd: wordEnd(L[2], 'glue', F.glueEnd),
    and: wordT(L[3], 'and', F.and),
    built: wordT(L[3], 'built', F.built),
    robots: wordT(L[3], 'robots', F.robots),
    neednt: wordT(L[3], "needn't", F.neednt),
    bother: wordT(L[3], 'bother', F.bother),
    keeping: wordT(L[3], 'keeping', F.keeping),
    you: wordT(L[3], 'you', F.you),
    youEnd: wordEnd(L[3], 'you', F.youEnd),
    v2First,
    line0: wordTimes(L[0], [16.86, 17.26, 17.84, 17.98, 18.24, 18.48, 18.66, 18.82, 19.04, 19.32, 19.44, 19.76]),
    t0: (L[0]?.t0 ?? F.oh) - 0.12,
    t1: b,
  };
}
