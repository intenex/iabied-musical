import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/prompt-critical/score.ts';

/**
 * "Prompt Critical" (No. 14) on the Cinema renderer: a control room with two
 * gauges. The whole film is the control room of a 1980s power reactor built as
 * a real physical set (enamel, Bakelite, glass, brass, phosphor, nixie tubes).
 * The engineer explains why Chernobyl's Reactor Four blew up, one curse at a
 * time, with what's in the room: four curse lamps (and their AI twin), THE
 * GAUGE (a nixie spark counter per 10,000 with a red line painted at 10,065),
 * a phosphor CRT of counted sparks, the operating manual's two-colour plates, a
 * cutaway of the core with its brake rods and their red speed-up tips, the rod
 * board, the emergency stop. The payoff: the AI MIND gauge, with no red line.
 * Storyboard: docs/storyboard-14.md. Book brief: docs/book/14-prompt-critical.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/14-prompt-critical.md.
 *
 * Builders: A intro + v1 (the room, the sparks) · B def + hook + final (the
 * gauge) · C v2 (the core) · D build + drop · E v3 + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'pc-3d',
  title: 'Prompt Critical',
  score,
  audio: { src: '/audio/prompt-critical.m4a', timing: '/timing/prompt-critical.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    def: () => import('./sections/def.ts'),
    hook: () => import('./sections/hook.ts'),
    v2: () => import('./sections/v2.ts'),
    build: () => import('./sections/build.ts'),
    v3: () => import('./sections/v3.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–13):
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
