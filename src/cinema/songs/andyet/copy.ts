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

// ===== TABLE (builder A)
/**
 * THE GODS' TABLE (heroes/godtable.ts): words printed on the board and the
 * table. All SETUP (built as 3D type at load: reload the page to see edits).
 * On screen whenever the table is (intro, v1, pre, choruses, bridge, outro).
 */
export const TABLE = {
  /** the rim square of the spiral track (the ape piece starts here) · src: Ch. 1, "some two million years before our present day" */
  start: ['2,000,000', 'YEARS AGO'],
  /** the centre medallion */
  now: 'NOW',
  /** every other square: years before today, log-spaced so equal moves cover shorter spans (storyboard "EVOLUTION'S CLOCK") */
  yearsAgo: (n: number) => n.toLocaleString('en-US'),
  /** the squares the chorus lands on carry an exact year and a small word under it · src: brief "Facts for the screen" */
  marks: {
    fire: { years: 1_000_000, word: 'FIRE' }, // src: brief (humans tamed fire; ~1M years is the earliest evidence, outside the book)
    farms: { years: 12_000, word: 'FARMS' }, // src: farming began ~12,000 years ago (outside the book, certain)
    iron: { years: 3_000, word: 'IRON' }, // src: the Iron Age, ~3,000 years ago (outside the book, certain)
    moon: { label: '1969', word: 'THE MOON' }, // src: brief, first crewed Moon landing July 1969
  },
  /** the inscription around the board's brass ring */
  ring: 'THE GAME OF THE GODS  ·  A FABLE  ·  NOTHING LIKE THIS EVER HAPPENED  ·  ',
  /** the brass nameplate at each seat (whose creature that god backs) · src: Ch. 1, the tiger-, redwood-, scorpion-, whale-, bacteria- and smallpox-gods and the hominid-god */
  plates: {
    tiger: 'TIGERS',
    redwood: 'REDWOODS',
    scorpion: 'SCORPIONS',
    whale: 'WHALES',
    bacteria: 'BACTERIA',
    smallpox: 'SMALLPOX',
    ape: 'APES',
    /** the eighth chair (bridge); lit on the outro's "(Said the AI)" */
    new: 'AI',
  },
};
