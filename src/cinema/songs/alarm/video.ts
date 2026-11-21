import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/i-dont-want-to-be-alarmist/score.ts';
import { alShadows } from './shadows.ts';
import { alFaces } from './faces.ts';
import { alCloth } from './cloth.ts';

/**
 * "I Don't Want to Be Alarmist" (No. 16) on the Cinema renderer: a night at a
 * 1920s picture palace, THE TRANQUIL. The screen plays one reel of nitrate
 * film (grain, scratches, gate weave, tints by the period's code, stencil
 * colour for meaning): the crooner's sound short, in which he sings from his
 * cosy parlour, eyes closed and smiling, while the house burns behind him a
 * little more each chorus, cut with TEENY-TONE newsreels of history's "teeny
 * ones" (Midgley's leaded gasoline, 1921; the Titanic, 1912; Chernobyl, 1986;
 * today: the godfather of AI on air, the test AI that broke out). THE GAUGE
 * carries the argument in every era: a red needle for THE READING, a black
 * hand set by an ALARM knob for SAID ALOUD. On "no second ship" the film burns
 * in the projector, and the final chorus is live, in colour, in the burning
 * theatre (the auditorium is "the house"). In the outro the painted fire
 * curtain drops and he tells us about Freon in front of it.
 * Storyboard: docs/storyboard-16.md. Book brief: docs/book/16-i-dont-want-to-be-alarmist.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/16-i-dont-want-to-be-alarmist.md.
 *
 * Builders: A intro + v1 (the film stock, the house) · B ch1 + ch2 (the gauge,
 * the fire) · C v2 (the people: the crooner, the quartet, every figure) ·
 * D v3 + today + bridge (the press) · E final + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'alarm-3d',
  title: "I Don't Want to Be Alarmist",
  score,
  audio: { src: '/audio/i-dont-want-to-be-alarmist.m4a', timing: '/timing/i-dont-want-to-be-alarmist.json' },
  samples: 8,
  // (sweep 10) the film's shadow maps, once per page before any section is built (./shadows.ts; `?alshadow=0` = off)
  shared(cin) {
    alShadows(cin);
    alFaces();
    alCloth();
  },
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch2: () => import('./sections/ch2.ts'),
    v3: () => import('./sections/v3.ts'),
    today: () => import('./sections/today.ts'),
    bridge: () => import('./sections/bridge.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–15):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  // In this take: ch1 holds to ≈71.15 ("words"), ch2 to ≈116.43, v3 to ≈134.68
  // (the barbershop's "less!"), final to ≈207.56; every other switch is on its downbeat.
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
