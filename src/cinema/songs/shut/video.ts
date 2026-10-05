import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/shut-it-down/score.ts';

/**
 * "Shut It Down" (No. 18) on the Cinema renderer: one giant card stunt, THE
 * STANDS. Night in a vast floodlit concrete bowl, every one of its 100,000
 * seats full; under every seat a two-sided card and an instruction card. On
 * the chant the crowd lifts its cards and the stands become one picture, read
 * from across the field: the race, the sort, the map of the world's AI chips
 * ringed by watchers from many nations, the treaty's seals, World War II's
 * planes, a garage shelf, a stamp, the Earth breathing. A hand-operated
 * scoreboard names every picture and counts the UNWATCHED chips down to 0 (THE
 * COUNT); one empty seat whose card is still on it is "that means you" (YOUR
 * CARD). Nobody can see the picture from their own seat, and it only works if
 * everyone holds up their card: the book's common-knowledge argument, made
 * physical.
 * Storyboard: docs/storyboard-18.md. Book brief: docs/book/18-shut-it-down.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/18-shut-it-down.md.
 *
 * Builders: A intro + v1 (the stadium) · B chorus1 + chorus2 (the card
 * section, the map) · C pre1 + v2 + rules + pre2 (the scoreboard, the seat
 * card) · D bridge + quarter (the people) · E chorus3 + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'shut-3d',
  title: 'Shut It Down',
  score,
  audio: { src: '/audio/shut-it-down.m4a', timing: '/timing/shut-it-down.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre1.ts'),
    chorus1: () => import('./sections/chorus1.ts'),
    v2: () => import('./sections/v2.ts'),
    rules: () => import('./sections/rules.ts'),
    pre2: () => import('./sections/pre2.ts'),
    chorus2: () => import('./sections/chorus2.ts'),
    bridge: () => import('./sections/bridge.ts'),
    quarter: () => import('./sections/quarter.ts'),
    chorus3: () => import('./sections/chorus3.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–17):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  // In this take every sung section has a pickup before its downbeat, so v1
  // pulls in at ≈20.26, pre1 ≈40.24, chorus1 ≈52.06 (the narrator's "Sh" is
  // 0.65 s ahead of the bar), v2 ≈72.20, rules ≈79.94, pre2 ≈92.22, chorus2
  // ≈103.97, quarter ≈140.30 and chorus3 ≈157.59; the bridge (124.67) and the
  // outro (182.07) switch on their downbeats.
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
