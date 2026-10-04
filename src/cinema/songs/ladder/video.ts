import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/ladder-in-the-dark/score.ts';

/**
 * "Ladder in the Dark" (No. 17) on the Cinema renderer: one colossal neon sign
 * at night, THE LADDER. On the rainy rooftops of a dark city every AI company
 * has bolted up a steel sign tower; up each one runs a ladder whose rungs are
 * neon tubes that light only when a climber reaches them. Beside every lit rung
 * hang THE RUNG PLATES: a gold PAYOUT sign with the rung's exact price ($10B,
 * $50B, $250B, $1.25T: each five times the last) and a red TOP RUNG? sign whose
 * `??` never quite lights. The climbers are animated neon figure signs (the
 * companies, the 80% boss, the world leaders, a scientist); enamel DANGER
 * plates say what the neon won't; Nixie tubes fail to do the sum. On "(boom)"
 * every tube and every window goes black. One world lab merges every ladder
 * into one, still climbing into the same dark. Until "Climb down." the camera
 * never looks down; then, for the first time, it tilts down to the city's lit
 * windows: everyone.
 * Storyboard: docs/storyboard-17.md. Book brief: docs/book/17-ladder-in-the-dark.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/17-ladder-in-the-dark.md.
 *
 * Builders: A intro + v1 (the neon kit, the night) · B hook1 + hook2 (the
 * ladder and its rung plates) · C boss + v2 (the climbers) · D loop + bridge
 * (the sign shop: enamel, company signs, flags, Nixies) · E hook3 + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'ladder-3d',
  title: 'Ladder in the Dark',
  score,
  audio: { src: '/audio/ladder-in-the-dark.m4a', timing: '/timing/ladder-in-the-dark.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    hook1: () => import('./sections/hook1.ts'),
    v1: () => import('./sections/v1.ts'),
    boss: () => import('./sections/boss.ts'),
    hook2: () => import('./sections/hook2.ts'),
    v2: () => import('./sections/v2.ts'),
    loop: () => import('./sections/loop.ts'),
    bridge: () => import('./sections/bridge.ts'),
    hook3: () => import('./sections/hook3.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–16):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  // In this take: hook1 pulls in at ≈31.57 (the held "Climb" lands on the
  // downbeat), v1 at ≈56.52, boss at ≈68.66 ("Boss says" is a pickup), loop at
  // ≈124.80, bridge at ≈137.22, hook3 at ≈153.18; hook2 (87.89), v2 (112.83)
  // and the outro (178.27) switch on their downbeats.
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
