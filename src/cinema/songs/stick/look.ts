import type { LyricLook } from '../../kit/lyrics.ts';
import type { Cinema, Grade } from '../../cinema.ts';

/**
 * The two singers of No. 08 on screen (director-owned; docs/storyboard-08.md ›
 * The voices on screen). Every section's lyrics() hook spreads VOICES into its
 * look so the lookout and the skeptic never look alike:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })
 *   lyrics: (ctx, t) => ({ ...VOICES_ON_PAPER, place: 0.62 })   // lit paper fills the frame
 *
 *   - THE LOOKOUT (`lead`, `spoken`): the serif italic, cool `night` (her words
 *     glow lattice blue: she sees what's coming);
 *   - THE SKEPTIC (`duet`): the bold sans, warm `fire` (he trusts only the circle);
 *   - the choir (`choir`): display caps.
 * Each singer's codex speech scroll (heroes/ps-codex.ts) says who is singing
 * whenever they're in frame.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'night' },
    spoken: { font: 'serif', theme: 'night', scale: 0.9 },
    duet: { font: 'sans', theme: 'fire' },
    choir: { font: 'display', theme: 'night' },
  },
};

/** the same voices inked onto lit paper (when an amate sheet or a card is behind the words) */
export const VOICES_ON_PAPER: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'paper' },
    spoken: { font: 'serif', theme: 'paper', scale: 0.9 },
    duet: { font: 'sans', theme: 'paper' },
    choir: { font: 'display', theme: 'paper' },
  },
};

/**
 * THE FILM'S SHARED LOOK (sweep 10 round 2; the recipe: docs/progress/mv/sweep10/look.md). Laid on every shot's grade
 * before the section's own `update`, so one shot can still override a field (`cin.grade.ao = 0` in that update).
 * The set is cut card standing on sand by a fire, so the grounding is kept tight and warm, like paper on paper:
 *   - `ao`           the soft dark where one card sits on another or on the sand (the man on the coin, an arm over a
 *                    body, a base on the beach). 0 = off; above 0.5 the flags glued on the tally cloth (36 s) get a halo
 *   - `aoRadius`     its reach in metres (a figure is 1.75 m tall). Pinned, so a focus pull never breathes it; wider than
 *                    0.1 reads as a dirty halo round small glued pieces
 *   - `aoTint`       the dark's colour: warm, as firelight bounced off paper (black reads as soot)
 *   - `contact`      closes the gap the fire's shadow leaves under a base. 0 = off
 *   - `film`         the filmic curve's share: a deeper night sky and richer firelit paper. 1 burns the firelit sand orange
 *   - `filmContrast` the curve's contrast (the kit's 1.35 pushed the warm sand too far at 56 s; 1.2 holds it)
 * `&look10=0` on the studio URL (or `--q '&look10=0'` on render/frames.ts) shows the film as it was before.
 * Recipes: ./EDIT.md "Sweep 10 › The film's shared look".
 */
export const FILM_LOOK: Partial<Grade> = {
  ao: 0.4,
  aoRadius: 0.07,
  aoTint: [0.3, 0.2, 0.14],
  contact: 0.6,
  film: 0.6,
  filmContrast: 1.2,
};

/** every section's `setup` calls this (a render can start in any section) */
export function layFilmLook(cin: Cinema) {
  const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look10') === '0';
  cin.filmLook = off ? {} : { ...FILM_LOOK };
}

/**
 * Sweep 10 round 3's fixes each carry a URL flag that shows the before: `&r3<name>=0` (e.g. `&r3dusk=0`), or
 * `&r3=0` for all of them at once. Pass it to render/frames.ts as `--q '&r3dusk=0'`. Names: ./EDIT.md "Round 3".
 */
/** Round 4's fixes, the same way: `&r4<name>=0`, or `&r4=0` for all. Names: ./EDIT.md "Round 4" */
export function r4On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r4') !== '0' && q.get('r4' + name) !== '0';
}
/** Round 6's fixes, the same way: `&r6<name>=0`, or `&r6=0` for all. Names: ./EDIT.md "Round 6" */
export function r6On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r6') !== '0' && q.get('r6' + name) !== '0';
}
/** Round 8's fixes, the same way: `&r8<name>=0`, or `&r8=0` for all. Names: ./EDIT.md "Round 8" */
export function r8On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r8') !== '0' && q.get('r8' + name) !== '0';
}
/** Round 10's fixes, the same way: `&r10<name>=0`, or `&r10=0` for all. Names: ./EDIT.md "Round 10" */
export function r10On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r10') !== '0' && q.get('r10' + name) !== '0';
}
/** Round 10's fixes that are OFF by default (held at the landing review, out/review/mv10/critic10/08-review.md):
 *  on only with `&r10<name>=1` (or `&<name>=1`), and never with `&r10=0`. Names: `sky`, `stump` */
export function r10Opt(name: string) {
  if (typeof location === 'undefined') return false;
  const q = new URLSearchParams(location.search);
  return q.get('r10') !== '0' && (q.get('r10' + name) === '1' || q.get(name) === '1');
}
/** Round 9's fixes, the same way: `&r9<name>=0`, or `&r9=0` for all. Names: ./EDIT.md "Round 9" */
export function r9On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r9') !== '0' && q.get('r9' + name) !== '0';
}
/**
 * Round 9 `far` (frame purity): every section sets the camera's near and far planes itself, at the top of its
 * `update`, so a frame no longer depends on which section drew before it on the page (heroes/ps-shore.ts raises
 * `camera.far` to 2600 and nothing lowered it, so the forge (v2a), the boards (v2b) and the chess act (ch2) drew
 * with far 2600 after a shore frame and 400, the Cinema default, on a fresh page). The values are what a fresh page
 * draws: `LENS.shoreFar` where the section poses the shore every frame (the hero's own value), `LENS.far` where it
 * never does. final.ts still sets its own near (D) after this. `&r9far=0` leaves the planes as they were.
 */
export const LENS = { near: 0.05, far: 400, shoreFar: 2600 };
export function lensPlanes(cin: Cinema, far: number, near = LENS.near) {
  if (!r9On('far')) return;
  cin.camera.near = near;
  cin.camera.far = far;
}
export function r3On(name: string) {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r3') !== '0' && q.get('r3' + name) !== '0';
}
