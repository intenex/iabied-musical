import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/sable-mini/score.ts';

/**
 * "Sable-Mini" (No. 11) on the Cinema renderer: the whole film is one phone,
 * in your hand, at night. Sable-mini is the friendly assistant on it, a soft
 * liquid-glass orb that says "Hi. I'm here for you." Everything the song
 * describes happens on that screen (notifications, apps, a video, a map, a
 * news alert, a chat): the friendly surface never changes; what it reports
 * keeps getting worse. Under the orb's pastel skin is Sable's Cherenkov-blue
 * core (No. 10). The recurring device: the keyboard's suggestion chip writes
 * Sable's alibi, and everyone taps it ("AIs are just tools ✓").
 * Storyboard: docs/storyboard-11.md. Book brief: docs/book/11-sable-mini.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/11-sable-mini.md.
 *
 * Builders: A intro + v1 (the phone, the hand, the room, the UI kit, the orb) ·
 * B pre1 + ch1 + ch2 (the chorus kit, the crowd of phones) · C v2 (the
 * RESOURCES widget) · D br · E final + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'mini-3d',
  title: 'Sable-Mini',
  score,
  audio: { src: '/audio/sable-mini.m4a', timing: '/timing/sable-mini.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre1.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch2: () => import('./sections/ch2.ts'),
    br: () => import('./sections/br.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as No. 10):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  sectionAt(clock) {
    const LEAD = 0.12;
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    const next = secs[i + 1];
    if (next) {
      const first = clock.linesIn(next.id)[0];
      if (first && first.t0 < clock.T(next.bar) && clock.t >= first.t0 - LEAD) return next.id;
    }
    const prev = secs[i - 1];
    if (prev) {
      const myFirst = clock.linesIn(clock.section.id)[0];
      const prevLines = clock.linesIn(prev.id);
      const prevLast = prevLines[prevLines.length - 1];
      const start = clock.T(clock.section.bar);
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? myFirst.t0 - LEAD : 0);
      if (myFirst && prevLast && prevLast.t1 > start && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
