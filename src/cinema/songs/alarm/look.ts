import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 16 on screen:
 *
 *   - THE CROONER, sung (`lead`): Fraunces italic in cream on a hand-tinted glass lantern slide, with the bouncing ball
 *     hopping onto each word as it's sung (the 1924 "follow the bouncing ball" sing-along);
 *   - THE CROONER, spoken (`spoken`): a silent film's title card, Fraunces upright in cream on black with a stepped
 *     double keyline;
 *   - the trio's asides (`backing`): condensed caps in straw gold, the echo;
 *   - the trio's two whole lines (`choir`, set in video.ts): the crooner's lantern slide.
 *
 * The grounds, the ball and their constants live in the kit (src/cinema/kit/lyrics.ts: CARD, SLIDE, BALL).
 */
export const REEL: LyricLook = {
  voices: {
    spoken: { font: 'roman', theme: 'intertitle' },
    lead: { font: 'serif', theme: 'singalong' },
    backing: { font: 'display', theme: 'gold' },
    choir: { font: 'serif', theme: 'singalong' },
  },
};
