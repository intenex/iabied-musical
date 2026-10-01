/**
 * EVERY WORD ON SCREEN in No. 05 "Ice Cream" (Cinema, video id `icecream-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (from src/videos/ice-cream/score.ts and
 * public/timing/ice-cream.json), debug strings, shader code, colours.
 *
 * Conventions (as No. 04's copy.ts):
 *  - functions are templates (the section formats numbers);
 *  - SETUP = drawn into a texture / built as 3D type at load (reload to see edits);
 *  - MIRRORS THE LYRIC = hero type repeating sung words;
 *  - facts carry `src:` ("brief" = docs/book/05-ice-cream.md, "storyboard" =
 *    docs/storyboard-05.md, "lyrics" = songs/05-ice-cream/lyrics.md and its
 *    revision notes, "book" = Ch. 4).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 05 · ICE CREAM',
  endCard: { title: 'ICE CREAM · No. 05', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, V1, CHORUS, V2, PRE, V3, ASIDE, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.
// Shared devices (the shelf tag, KNOW/CARE card) keep their words in the owner's group;
// other sections pass their own strings from their own group.
