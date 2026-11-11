import type { Cinema, Grade } from '../../cinema.ts';

/**
 * THE FILM'S SHARED LOOK (sweep 10; the recipe: docs/progress/mv/sweep10/look.md). Laid on every shot's grade before
 * the section's own `update`, so one shot can still override a field with `cin.grade.dofFill = ...`.
 *   - `dofFill` the lens fill: whatever is far out of focus melts into one soft blur. Without it (0) the tubs behind every
 *               macro were drawn as 4 or 5 sharp copies. It only acts on shots with an aperture; what is in focus and the
 *               lyric are untouched. 1 = the house value; 1.3 to 1.5 is creamier; below 1 the copies start to show again
 * `&look10=0` on the studio URL (or `--q '&look10=0'` on render/frames.ts) shows the film as it was before.
 * Recipes: ./EDIT.md "Look: the lens and the film's shared look".
 */
export const FILM_LOOK: Partial<Grade> = { dofFill: 1 };

/** every section's `setup` calls this (a render can start in any section) */
export function layFilmLook(cin: Cinema) {
  const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('look10') === '0';
  cin.filmLook = off ? {} : { ...FILM_LOOK };
}
