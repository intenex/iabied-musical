/**
 * EVERY WORD ON SCREEN in No. 09 "Could a Superintelligence Do That?" (Cinema,
 * video id `quiz-3d`), grouped by builder, then section, then shot. Change any
 * visible word here; the section files and the film's heroes import from this
 * module and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/could-a-superintelligence-do-that/score.ts
 * and public/timing/could-a-superintelligence-do-that.json), debug strings,
 * shader code, colours. No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 08's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/09-could-a-superintelligence-do-that.md, "storyboard" =
 * docs/storyboard-09.md, "book" = Ch. 6 "We'd Lose", second half).
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, ch1, the studio and the
 * chorus kit), B (v1, the puppets and the podium), C (v2, v3), D (bonus, br1,
 * br2), E (ch2, final, outro, the plaques). Inside a block, one export per
 * section or hero in film order, with a comment per shot saying when it's on
 * screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 09 · COULD A SUPERINTELLIGENCE DO THAT?',
  /** the show's name, as the logo spells it (src: book Ch. 6, the host's welcome) */
  show: 'COULD A SUPERINTELLIGENCE DO THAT?',
  studio: 'STUDIO 9',
  /** who is who (cast labels; src: lyrics, the two voices) */
  cast: {
    hostess: 'THE HOSTESS',
    hostessSub: 'asks the questions',
    skeptic: 'MR. SOBERSKEPTIC',
    skepticShort: 'THE SKEPTIC',
    skepticSub: 'says it can’t be done',
  },
  /** the book's own rule for the round (src: book, "we will pretend that nobody in the big boats is allowed to have magic sticks"; the brief › House rules) */
  rule: { title: 'TONIGHT’S RULE', body: 'ONLY TRICKS HUMANS ALREADY UNDERSTAND', sub: 'NO MAGIC STICKS' },
  /** the proof plaques, in the order they land (src: brief › One device: the FLOOR; storyboard › The idea) */
  plaques: {
    head: 'ALREADY DONE BY:',
    lines: ['HUMANS · 2023', 'HUMANS · 2015', 'A BLADE OF GRASS', 'EVERY TREE', 'A NARROW AI · 2018–22'],
    floor: 'THE FLOOR: ALREADY DONE',
    ceiling: 'THE CEILING: ONLY THE LAWS OF PHYSICS',
  },
  endCard: { title: 'COULD A SUPERINTELLIGENCE DO THAT? · No. 09', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// ============================================================== A · INTRO + CH1 (builder A)

// ============================================================== B · V1 (builder B)

// ============================================================== C · V2 + V3 (builder C)

// ============================================================== D · BONUS + BR1 + BR2 (builder D)

// ============================================================== E · CH2 + FINAL + OUTRO (builder E)
