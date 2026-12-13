import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/and-yet/score.ts';
import { fixGlyphAtlas } from './glyphs.ts';
import { cpuCanvases } from './canvas.ts';

/**
 * "And Yet" (No. 02) on the Cinema renderer.
 * Storyboard: docs/storyboard-02.md. Book brief: docs/book/02-and-yet.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts.
 * The three choruses share a module (it reads ctx.id).
 */
const chorus = () => import('./sections/chorus.ts');

/**
 * The film's own look (sweep 10), laid under every shot's grade before the section sets its own:
 * `film` 0..1 = the film tone curve over the standard one (deeper blacks under the candles, a real shoulder on the
 * flames and the brass; 0 = the old picture). The pale map's grounding is per shot: GROUND in sections/v2.ts.
 */
const FILM_LOOK = { film: 1 };
const QUERY = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const GLYPHS_OFF = QUERY?.get('glyphs') === '0';
const CANVAS_GPU = QUERY?.get('canvas') === 'gpu';
/**
 * Round 10: the hold-back (sectionAt, below) no longer holds the cut INTO the outro on a held note. The final "YET!"
 * starts at 164.98 and is held to 175.52 (round 9's timing fix, f30fa3bae); keyed to that end, ch3's last frame froze
 * for 1.9 s and the outro's first shot (the smoking wick) never showed. Into these sections a line holds the screen
 * past the bar only when its last word STARTS after the bar (No. 07's HOLD_ON_HELD_NOTE rule); the outro then cuts in
 * on its bar (173.87), as in r20, and "AND YET!" stays lit over the wick until it ends. The rule is NOT applied to
 * every cut: v2's "POWER!" starts 0.02 s before ch2's bar and is held past it, and the whole-film rule would pull ch2
 * in 0.87 s earlier (112.33 instead of 113.20). `?heldcut=0` = main's rule (any line end past the bar holds).
 */
const CUT_ON_BAR_UNDER_HELD_NOTE = QUERY?.get('heldcut') !== '0';
const CUT_ON_BAR_INTO = new Set(['outro']);

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'andyet-3d',
  title: 'And Yet',
  score,
  audio: { src: '/audio/and-yet.m4a', timing: '/timing/and-yet.json' },
  samples: 8,
  async shared(cin) {
    cin.filmLook = { ...FILM_LOOK };
    // the 3D type's glyphs take their atlas places in one fixed order before any section builds (glyphs.ts);
    // ?glyphs=0 = the before (places in the order the fonts happened to load)
    if (!GLYPHS_OFF) await fixGlyphAtlas();
    // the film's canvas textures are drawn on the CPU, the same on every page load (canvas.ts); ?canvas=gpu = the before
    if (!CANVAS_GPU) cpuCanvases();
  },
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre.ts'),
    ch1: chorus,
    v2: () => import('./sections/v2.ts'),
    ch2: chorus,
    bridge: () => import('./sections/bridge.ts'),
    ch3: chorus,
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat (ch2's last "AND YET!" into the bridge; "It won't be long"
  //    into ch3; v1's last line; v2's "THAT'S THE SPECIAL POWER!"), the earlier
  //    section keeps the screen until that line ends (+0.25 s), never past
  //    the next section's first word; only when the line's last word starts
  //    after the downbeat, into the outro (CUT_ON_BAR_UNDER_HELD_NOTE).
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
      // hold only while the overrunning line is still sounding (plus a breath),
      // and never past the next section's first word
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? myFirst.t0 - LEAD : 0);
      // CUT_ON_BAR_UNDER_HELD_NOTE: only a last word that starts after the bar holds the cut, not its held note
      const sungPast = !CUT_ON_BAR_UNDER_HELD_NOTE || !CUT_ON_BAR_INTO.has(clock.section.id) || (prevLast?.words.at(-1)?.t0 ?? prevLast?.t1 ?? 0) > start;
      if (myFirst && prevLast && prevLast.t1 > start && sungPast && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
