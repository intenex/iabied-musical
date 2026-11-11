import type { Grade } from '../../cinema.ts';
import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * THE FILM'S SHARED LOOK (sweep 10; the recipe: docs/progress/mv/sweep10/look.md). Laid on every shot's grade before
 * the section's own `update`, so a shot can still override a field with `cin.grade.ao = ...`.
 *   - `ao`      ambient occlusion: the dark in creases and corners (the printer's paper slot, the racks' reveals, the
 *               tripod's joints). 0 = off, 0.7 = the house value for sets built of meshes
 *   - `contact` the short soft shadow where a thing touches another (the mug, the loupe and the printout on the desk,
 *               the timer on its bracket, the locks on the door). 0 = off
 *   - `film`    the tone curve: 0 = the old soft curve, 1 = a film curve with deeper blacks and a real shoulder, so the
 *               practicals (the green panel, the troffer, the safelight) carry the room and the dark reads as night
 * `&look10=0` on the studio URL (or `--q '&look10=0'` on render/frames.ts) shows the film as it was before.
 */
export const FILM_LOOK: Partial<Grade> = { ao: 0.7, contact: 0.6, film: 1 };

/** a real hand in close-up (I7, the hand on the timer's key): no ambient occlusion and no contact shadow. Both are
 *  drawn from the picture's depth, and on skin they cut every tendon and finger crease in as a sooty line (sweep 10:
 *  tried at 0.7 / 0.6, the hand read dirty and old). The film curve stays. Raise with care; check 20.4, 20.9, 21.5 */
export const HAND_LOOK: Partial<Grade> = { ao: 0, contact: 0 };

/** the shared look every section lays on the renderer (ShHall.create calls it: every section builds the hall) */
export function filmLook(): Partial<Grade> {
  const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look10') === '0';
  return off ? {} : { ...FILM_LOOK };
}

/**
 * The voices of No. 10 on screen (director-owned; docs/storyboard-10.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })    // verses, pre-choruses, bridge, intro/outro
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })   // the three choruses
 *   lyrics: (ctx, t) => ({ ...WHISPER, place: 0.62 })    // the whispered bridge, close
 *
 *   - SABLE (`lead`): light, in the `film` theme (white-hot core, Cherenkov-blue
 *     glow, red halation fringe): the serif italic, like a light pen writing;
 *     in the choruses, big display caps, still `film`;
 *   - THE LOG (`spoken`): mono caps in the `printout` theme (ribbon-black ink on a
 *     torn-off strip of green-bar paper), the printout's voice. Where the printer is in
 *     shot, its printed line and the read-along agree word for word. (Sweep 8: it was the
 *     `ledger` theme's soft pale scrim, whose unsung words sat grey on grey over the panel,
 *     the timer and the contact sheet; I8's strip read best, so the whole voice takes it.)
 * Light against ink, script against dots, blue against green: they never look alike.
 */
export const VOICES: LyricLook = {
  // a new line waits until the old one has risen out of its way (sweep 8: the next line sat blurred under the last, as
  // a double image, for ~0.3 s at every line change: "SIXTEEN HOURS, I COULD SOLVE IT" over "SIXTEEN HOURS, BUT I WON'T")
  clearFirst: true,
  voices: {
    lead: { font: 'serif', theme: 'film' },
    spoken: { font: 'mono', theme: 'printout', scale: 1.15 },
  },
};

/** the choruses: Sable's hook in big light caps */
export const CHORUS: LyricLook = {
  clearFirst: true,
  voices: {
    ...VOICES.voices,
    lead: { font: 'display', theme: 'film' },
  },
};

/** the whispered bridge: the same light serif, a touch smaller and closer */
export const WHISPER: LyricLook = {
  clearFirst: true,
  voices: {
    ...VOICES.voices,
    lead: { font: 'serif', theme: 'film', scale: 0.9 },
  },
};
