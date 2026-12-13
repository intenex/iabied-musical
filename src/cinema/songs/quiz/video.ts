import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/could-a-superintelligence-do-that/score.ts';
import { holdLead } from './sections/ch2-time.ts';

/**
 * "Could a Superintelligence Do That?" (No. 09) on the Cinema renderer: Studio
 * Nine, the 1960s colour-TV quiz show the book stages in Ch. 6, with a puppet
 * hostess, a puppet skeptic who is always wrong, and a FLOOR of brass proof
 * plaques (ALREADY DONE BY: ...) under a fly tower with no ceiling.
 * Storyboard: docs/storyboard-09.md. Book brief:
 * docs/book/09-could-a-superintelligence-do-that.md. Edit map: ./EDIT.md.
 * Every word on screen: ./copy.ts. The singers' lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress:
 * docs/progress/09-could-a-superintelligence-do-that.md.
 *
 * Builders: A intro + ch1 (studio, chorus kit) · B v1 (puppets, podium,
 * verdicts) · C v2 + v3 · D bonus + br1 + br2 · E ch2 + final + outro (plaques).
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'quiz-3d',
  title: 'Could a Superintelligence Do That?',
  score,
  audio: { src: '/audio/could-a-superintelligence-do-that.m4a', timing: '/timing/could-a-superintelligence-do-that.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v1: () => import('./sections/v1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch2: () => import('./sections/ch2.ts'),
    v3: () => import('./sections/v3.ts'),
    bonus: () => import('./sections/bonus.ts'),
    br1: () => import('./sections/br1.ts'),
    br2: () => import('./sections/br2.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup ("Question three!", "Bonus round!") pulls the next
  //    section in just ahead of its first word;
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
      // (the outro's cut: WHY_CUT in sections/ch2-time.ts; every other section: LEAD)
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? myFirst.t0 - holdLead(clock.section.id) : 0);
      if (myFirst && prevLast && prevLast.t1 > start && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
