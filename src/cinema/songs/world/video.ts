import type { CinemaVideoDef } from '../../song.ts';
import type { Clock } from '../../../motion/video.ts';
import score from '../../../videos/the-world-doesnt-end-when-you-die/score.ts';

/**
 * "The World Doesn't End When You Die" (No. 12) on the Cinema renderer:
 * "Views of the Same Wire", a woodblock print series of one view (birds on a
 * wire, a field, a factory, the sun) as the world ends behind it. Each print
 * is numbered, titled in a cartouche and sealed; between the views, the
 * story goes inside the AI's mind (v2), down to the scale of cells (v3), along
 * the three routes to black and out to every star (br), and into an alien
 * star atlas with a region inked out (bd). It ends on the Coda.
 * Storyboard: docs/storyboard-12.md. Book brief:
 * docs/book/12-the-world-doesnt-end-when-you-die.md. Edit map: ./EDIT.md.
 * Every word on screen: ./copy.ts. Lyric looks: ./look.ts. Colours:
 * ./palette.ts. Live progress: docs/progress/12-the-world-doesnt-end-when-you-die.md.
 *
 * Builders: A intro + v1 (the view, the woodblock look) · B v2 + ch1 (the
 * doubling counters, the chorus kit) · C v3 + ch2 · D br · E bd + outro.
 */
/** a sung pickup takes the screen this long before its first word */
const LEAD = 0.12;
/** a line that runs past the next section's start keeps its section this long after it ends */
const HOLD = 0.25;

const cache = new WeakMap<Clock, number[]>();
/**
 * When each section takes the screen (seconds, in score order). Sections follow
 * the singing, not the bar lines:
 *  - the score floors each section's stamp onto the bar it falls in, so a section
 *    whose first line comes in the second half of that bar starts on the next
 *    bar line;
 *  - pull-in: a sung pickup brings a section in LEAD before its first word;
 *  - hold-back: the previous section's last line finishes first (+HOLD),
 *    never past this section's first word.
 * On the published timing (2026-10-03): intro 0 · v1 32.28 · v2 61.31 ·
 * ch1 86.93 · v3 115.73 (ch1's last line holds it) · ch2 156.76 · br 185.34 ·
 * bd 228.14 · outro 259.03. Section files can import this (or screenSpan) to
 * know their own span on screen.
 */
export function screenStarts(clock: Clock): number[] {
  const hit = cache.get(clock);
  if (hit) return hit;
  const secs = clock.score.sections;
  const out = secs.map((s, i) => {
    if (i === 0) return 0;
    const bar0 = clock.T(s.bar);
    const bar1 = clock.T(s.bar + 1);
    const first = clock.linesIn(s.id)[0];
    let t = first && first.t0 - bar0 > (bar1 - bar0) / 2 ? bar1 : bar0;
    if (first && first.t0 - LEAD < t) t = first.t0 - LEAD;
    const prev = clock.linesIn(secs[i - 1].id);
    const last = prev[prev.length - 1];
    if (last) t = Math.max(t, Math.min(last.t1 + HOLD, first ? first.t0 - LEAD : Infinity));
    return t;
  });
  cache.set(clock, out);
  return out;
}

/** [start, end) on screen of section `id` */
export function screenSpan(clock: Clock, id: string): [number, number] {
  const secs = clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const starts = screenStarts(clock);
  return [starts[i], i + 1 < starts.length ? starts[i + 1] : Infinity];
}

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'world-3d',
  title: "The World Doesn't End When You Die",
  score,
  audio: { src: '/audio/the-world-doesnt-end-when-you-die.m4a', timing: '/timing/the-world-doesnt-end-when-you-die.json' },
  samples: 8,
  // QA hook: `&wdcam=1` exposes the Cinema as window.__wdCin, so a probe can read the camera
  // every frame (the polish pass's camera check; it changes nothing on screen)
  shared(cin) {
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('wdcam')) (window as unknown as { __wdCin: unknown }).__wdCin = cin;
  },
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v3: () => import('./sections/v3.ts'),
    ch2: () => import('./sections/ch2.ts'),
    br: () => import('./sections/br.ts'),
    bd: () => import('./sections/bd.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  sectionAt(clock, t) {
    const starts = screenStarts(clock);
    let k = 0;
    for (let i = 1; i < starts.length; i++) if (t >= starts[i]) k = i;
    return clock.score.sections[k].id;
  },
};
export default video;
