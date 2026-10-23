import type { TimedLine } from '../../../../score/timemap.ts';
import type { VoiceWord } from '../../../heroes/ps-talk.ts';

/**
 * Who sings what (the score's voices): THE LOOKOUT sings `lead` and speaks `spoken`; THE SKEPTIC sings and
 * speaks `duet`. Every section that shows either of them calls `fig.listen(voiceWords(ctx.clock, kind))` once
 * in setup, so their mouths, heads and breath follow their own words wherever they're on screen
 * (heroes/ps-talk.ts). The warriors never sing (the choir is off screen).
 */
export const VOICE_OF: Record<'lookout' | 'skeptic', string[]> = { lookout: ['lead', 'spoken'], skeptic: ['duet'] };

export function voiceWords(clock: { lines: TimedLine[] }, who: 'lookout' | 'skeptic' | string): VoiceWord[] {
  const vs = VOICE_OF[who as 'lookout' | 'skeptic'];
  if (!vs) return [];
  return clock.lines
    .filter((l) => vs.includes(l.voice ?? 'lead') && l.detected !== false)
    .flatMap((l) => l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 })));
}
