/**
 * EVERY WORD ON SCREEN in No. 06 "Correct Nest" (Cinema, video id `nest-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/correct-nest/score.ts and
 * public/timing/correct-nest.json), model credits (assets/models.json via
 * kit/models.ts credits()), debug strings, shader code, colours.
 *
 * Conventions (as No. 05's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/06-correct-nest.md, "storyboard" = docs/storyboard-06.md, "book" = Ch. 5).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 06 · CORRECT NEST',
  endCard: { title: 'CORRECT NEST · No. 06', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, V1, V2, CHORUS, V3, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.
// Shared heroes keep their default words in the owner's group; callers pass their own.
