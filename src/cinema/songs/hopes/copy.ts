/**
 * EVERY WORD ON SCREEN in No. 07 "Hopes and Copes" (Cinema, video id
 * `hopes-3d`), grouped by section, then shot, in film order. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/hopes-and-copes/score.ts and
 * public/timing/hopes-and-copes.json), debug strings, shader code, colours.
 * No model credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 06's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/07-hopes-and-copes.md, "storyboard" = docs/storyboard-07.md,
 * "book" = Ch. 5, second half).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 07 · HOPES & COPES',
  endCard: { title: 'HOPES & COPES · No. 07', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
  /** the address on every letter (SETUP; src: storyboard, the letters are the hopes) */
  address: { to: 'TO THE SUPERINTELLIGENT MACHINE', care: 'c/o THE FUTURE', from: 'HUMANITY' },
  /** the gold leaf on the frosted door (SETUP) */
  door: 'THE MACHINE',
  /** the tally in the card border (src: book, "more than a hundred different hopes and copes"; none granted) */
  tally: (received: number | string, granted = 0) => ({ received: `HOPES & COPES RECEIVED: ${received}`, granted: `GRANTED: ${granted}` }),
  /** the cast cards (intro) */
  cast: { debunker: 'THE DEBUNKER', chorus: 'THE CHORUS', chorusSub: 'humanity, hoping' },
  /** the theatre's header (SETUP) */
  theatre: 'THE THEATRE OF PROOFS',
};

// Builders: add your section's group below (INTRO, V1, V2, V3, V4, CHORUS,
// PATTER, INTERLUDE, FINAL, CODA), one export per section, with a comment per
// shot saying when it's on screen. Shared heroes keep their default words in
// the owner's group; callers pass their own.

// ============================================================== INTRO (builder A) · 0–16.6

// ============================================================== V1 (builder A) · 16.6–32.1

// ============================================================== V2 (builder B) · 32.1–52.4

// ============================================================== V3 (builder B) · 52.4–66.1

// ============================================================== V4 (builder C) · 66.1–79.5

// ============================================================== CHORUS (builder C) · 79.5–93.7

// ============================================================== PATTER (builder D) · 93.7–117.4

// ============================================================== INTERLUDE (builder D) · 117.4–138.1

// ============================================================== FINAL (builder E) · 138.1–147.5

// ============================================================== CODA (builder E) · 147.5–184.0

// ============================================================== END
