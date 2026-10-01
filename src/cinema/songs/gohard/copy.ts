/**
 * EVERY WORD ON SCREEN in No. 04 "Go Hard" (Cinema, video id `gohard-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (from src/videos/go-hard/score.ts and
 * public/timing/go-hard.json), debug strings, shader code, colours.
 *
 * Conventions (as No. 01's copy.ts):
 *  - functions are templates (the section formats numbers);
 *  - SETUP = drawn into a texture / built as 3D type at load (reload to see edits);
 *  - MIRRORS THE LYRIC = hero type repeating sung words;
 *  - facts carry `src:` ("brief" = docs/book/04-go-hard.md, "storyboard" = docs/storyboard-04.md).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 04 · GO HARD',
  endCard: { title: 'GO HARD · No. 04', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, CHORUS, V1, V2, BREAK, V3, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.
