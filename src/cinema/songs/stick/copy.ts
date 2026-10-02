/**
 * EVERY WORD ON SCREEN in No. 08 "Point a Stick" (Cinema, video id
 * `stick-3d`), grouped by builder, then section, then shot. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/point-a-stick/score.ts and
 * public/timing/point-a-stick.json), debug strings, shader code, colours.
 * No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 07's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/08-point-a-stick.md, "storyboard" = docs/storyboard-08.md,
 * "book" = Ch. 6 "We'd Lose").
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1), B (pre, ch1),
 * C (v2a, v2b), D (ch2, final, outro), E (br1, br2). Inside a block, one export
 * per section in film order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 08 · POINT A STICK',
  endCard: { title: 'POINT A STICK · No. 08', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
  /** who is who (cast labels; src: lyrics, the two voices) */
  cast: { lookout: 'THE LOOKOUT', skeptic: 'THE SKEPTIC', you: 'YOU' },
};

// ============================================================== A · INTRO + V1 (builder A)

// ============================================================== B · PRE + CH1 (builder B)

// ============================================================== C · V2A + V2B (builder C)

// ============================================================== D · CH2 + FINAL + OUTRO (builder D)

// ============================================================== E · BR1 + BR2 (builder E)

// ============================================================== END
