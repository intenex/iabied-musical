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

// ============================================================== MINK (builder D's hero, heroes/ic-mink.ts)
/**
 * MINK's own words: the case badge, the chat window's chrome. Used wherever
 * Mink appears (v3, the aside's sticker, E's bridge, A's ch2 sticker).
 * src: book (Galvanic is "an imaginary AI company"; Mink is "trained to
 * delight and retain users"); storyboard VERSE 3; brief (on screen: GALVANIC (MADE-UP LAB)).
 */
export const MINK = {
  /** the case badge under the screen (SETUP texture). The mark returns on the lab badge in No. 10. */
  badge: { name: 'GALVANIC', sub: '(MADE-UP LAB)' },
  /** the chat window's header (drawn live on the screen) */
  name: 'Mink',
  status: 'here to delight you!',
  /** the meter under the header (drawn live) */
  meter: 'DELIGHT SCORE',
  /** the empty input field at the bottom of the chat window (drawn live) */
  input: 'Say something nice…',
};

// ============================================================== SCOOP / AISLE (builder A's shared heroes)
/**
 * Default words printed by the ice-cream hero (heroes/ic-scoop.ts): pint-tub
 * labels on the freezer shelves and any loose Tub. Generic flavours, no brands.
 * On screen wherever the freezer aisle or a tub is (every chorus, the dive in
 * v1, the night aisle in the bridge). SETUP (texture at load: reload to see edits).
 */
export const SCOOP = {
  tubs: { strawberry: 'Strawberry', mint: 'Mint Chip', vanilla: 'Vanilla Bean', chocolate: 'Chocolate', ai: '????' } as Record<'strawberry' | 'mint' | 'vanilla' | 'chocolate' | 'ai', string>,
  /** the small line above the flavour name on every tub */
  tubSub: 'PREMIUM ICE CREAM · 1 PINT',
};

/**
 * Default words in the freezer aisle (heroes/ic-aisle.ts): the hanging aisle
 * sign and the door headers. Sections may pass their own (the bridge's night
 * aisle, the v1 dive). SETUP.
 */
export const AISLE = {
  /** the hanging sign over the aisle (both faces) */
  sign: { num: '5', main: 'FROZEN', sub: 'ICE CREAM · DESSERTS' },
  /** the lit header strip over the doors */
  header: 'ICE CREAM',
};
