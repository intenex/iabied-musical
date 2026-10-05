import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/where-theres-life/score.ts';

/**
 * "Where There's Life" (No. 19, the finale) on the Cinema renderer: one long
 * embroidery, hanging the length of a civic hall at dawn. In the manner of the
 * Bayeux Tapestry (wool on unbleached linen, stem stitch and laid-and-couched
 * fills, plant-dyed colours, deadpan captions that begin "HERE …"), it
 * chronicles the times the world was sure it was finished, and wasn't: 1972,
 * a flight attendant falls six miles and lives; 1952, the H-bomb, and the
 * nuclear war everyone expected, stitched in advance and then UNPICKED by
 * decades of work (the needle holes still show); 1962, B-59, where three
 * officers had to agree and one said no; the people who each thought they
 * were alone, joined by one thread on the back of the cloth; a life lived
 * well; a faded sampler praying to be wrong. The last panel is still on its
 * frame at the east end: the race to build AI only drawn in ink (nobody has
 * built it), the thesis IF ANYONE BUILDS IT, EVERYONE DIES stitched in dark
 * wool, and the IF in couched gold thread that blazes when the sun clears the
 * window sill. The real sunrise rakes across the stitches all through the
 * song and rises a notch with every fate un-written.
 * Storyboard: docs/storyboard-19.md. Book brief: docs/book/19-where-theres-life.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/19-where-theres-life.md.
 *
 * Builders: A intro + v1 (the needlework kit, the hall and the dawn) · B v2 +
 * ch1 (the stitched people) · C v3 + alone + ch2 · D bridge + prayer (the
 * museum labels, the borders) · E ai + final + outro (the last panel on its
 * frame).
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'life-3d',
  title: "Where There's Life",
  score,
  audio: { src: '/audio/where-theres-life.m4a', timing: '/timing/where-theres-life.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    v2: () => import('./sections/v2.ts'),
    ai: () => import('./sections/ai.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v3: () => import('./sections/v3.ts'),
    alone: () => import('./sections/alone.ts'),
    ch2: () => import('./sections/ch2.ts'),
    bridge: () => import('./sections/bridge.ts'),
    prayer: () => import('./sections/prayer.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–17):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  // In this take: ch1 pulls in at ≈86.94 (the pickup "Where there's"), v3 at
  // ≈121.54 ("Cuban") and alone at ≈135.12; v2 (≈44.62), ai (≈71.67), ch2
  // (≈163.04, after the choir's held "You're not alone!"), the bridge (≈190.88)
  // and the prayer (≈216.72) wait for the held line before them; the final
  // (240.10, so the key change's hit at ≈239.0 is still the prayer's) and the
  // outro (280.75) switch on their downbeats.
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
