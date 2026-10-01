/**
 * EVERY WORD ON SCREEN in No. 02 "And Yet" (Cinema, video id `andyet-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (from src/videos/and-yet/score.ts and
 * public/timing/and-yet.json), debug strings, shader code, colours.
 *
 * Conventions (as No. 01's copy.ts):
 *  - functions are templates (the section formats numbers);
 *  - SETUP = drawn into a texture / built as 3D type at load (reload to see edits);
 *  - MIRRORS THE LYRIC = hero type repeating sung words;
 *  - facts carry `src:` ("brief" = docs/book/02-and-yet.md, "storyboard" = docs/storyboard-02.md).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 02 · AND YET',
  endCard: { title: 'AND YET · No. 02', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, V1, PRE, CHORUS, V2, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.
