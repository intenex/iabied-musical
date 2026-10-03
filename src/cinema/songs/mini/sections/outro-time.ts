import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, lineSpan, screenSpan } from './final-time.ts';

/**
 * Word times for the OUTRO (builder E): THE LOG's two sentences, the AI
 * doctor's two, Sable's last whisper. Hits key to aligned words by text
 * (helpers in final-time.ts); FB values are the aligned take's seconds.
 *
 * On screen (video.ts sectionAt): from the outro's bar (≈181.78; nothing
 * pulls it in) to the end of the audio (≈212.01).
 */

/** the outro's lines, exactly as the score has them */
export const OUTRO_LINES = {
  another: 'Another year passes.',
  doctor: 'Your AI doctor will see you now.',
  sorry: "I'm sorry.",
  cancer: 'You have cancer.',
  here: "I'm here for you.",
};

export interface OutroTimes {
  start: number;
  end: number;
  /** THE LOG: "Another year passes." */
  another: number;
  passes: number;
  anotherEnd: number;
  /** THE LOG: "Your AI doctor will see you now." */
  your: number;
  doctor: number;
  /** the end of "now." */
  nowEnd: number;
  yourEnd: number;
  /** THE AI DOCTOR: "I'm sorry." */
  sorry: number;
  sorryEnd: number;
  /** THE AI DOCTOR: "You have cancer." ("cancer") */
  cancer: number;
  cancerWord: number;
  cancerEnd: number;
  /** SABLE (whispered): "I'm here for you." */
  here: number;
  hereEnd: number;
}

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const L = OUTRO_LINES;
  const an = findLine(ctx, 'outro', L.another);
  const dr = findLine(ctx, 'outro', L.doctor);
  const so = findLine(ctx, 'outro', L.sorry);
  const ca = findLine(ctx, 'outro', L.cancer);
  const he = findLine(ctx, 'outro', L.here);
  const [start, end] = screenSpan(ctx, 'outro');
  const [another, anotherEnd] = lineSpan(an, 183.58, 184.82);
  const [your, yourEnd] = lineSpan(dr, 187.42, 189.26);
  const [sorry, sorryEnd] = lineSpan(so, 191.64, 192.22);
  const [cancer, cancerEnd] = lineSpan(ca, 193.58, 194.49);
  const [here, hereEnd] = lineSpan(he, 197.0, 198.91);
  return {
    start,
    end,
    another,
    passes: wordT(an, 'passes', 184.2),
    anotherEnd,
    your,
    doctor: wordT(dr, 'doctor', 188.06),
    nowEnd: wordEnd(dr, 'now', 189.26),
    yourEnd,
    sorry,
    sorryEnd,
    cancer,
    cancerWord: wordT(ca, 'cancer', 193.9),
    cancerEnd,
    here,
    hereEnd,
  };
}
