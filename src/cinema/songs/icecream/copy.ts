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

// ============================================================== INTRO · The wind-up (builder B)
/**
 * The intro (0–10.41): a pink lacquer music box on mint satin. Its key is
 * engraved TRAIN; a shelf tag on the key says what it was wound for; up pops an
 * ice-cream cone instead of a ballerina. src: storyboard (INTRO), brief (the
 * chapter title as the thesis).
 */
export const INTRO = {
  /** I-A..I-E (0–10.41): engraved on the wind-up key (SETUP). MIRRORS THE LYRIC ("train for") */
  key: 'TRAIN',
  /**
   * I-A..I-E: the shelf tag hanging from the key (builder A's ShelfTag; SETUP). The GOT row is
   * written in marker on "cream" (7.96). The film's spine device (TRAINED FOR → GOT), first seen here.
   */
  tag: {
    header: 'WIND-UP MUSIC BOX',
    rows: [
      { label: 'TRAINED FOR', value: 'A BALLERINA' },
      { label: 'GOT', value: 'ICE CREAM!' },
    ],
    foot: 'WIND, OPEN, ENJOY',
    code: '0 50005 07202 5',
  },
  /** I-E (8.51–10.41): the title in 3D candy type (SETUP) */
  title: 'ICE CREAM',
  /** I-E (from ~9.0): the line under the title (SETUP) · src: the chapter title */
  sub: "No. 05 · YOU DON'T GET WHAT YOU TRAIN FOR",
};

// ============================================================== OUTRO · Wind-down (builder B; the intro's bookend, kept beside it)
/** The outro (169.79–177.93): the music box winds down and shuts; the end card. src: storyboard (OUTRO) */
export const OUTRO = {
  /** O-A..O-C: the shelf tag on the key now (SETUP): the GOT row is the AI's ice cream, unreadable */
  tag: {
    header: 'WIND-UP MUSIC BOX',
    rows: [
      { label: 'TRAINED FOR', value: 'A BALLERINA' },
      { label: 'GOT', value: '????' },
    ],
    foot: 'WIND, OPEN, ENJOY',
    code: '0 50005 07202 5',
  },
  /** O-D (177.05–177.93): the end card's two lines come from SHARED.endCard */
};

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

// ============================================================== V3 · Mink's verse (builder D)
/**
 * VERSE 3 · 94.34–113.68 · "Meet Mink" (sections/v3.ts and its v3-* helpers).
 * Through a NEXT AISLE: AI door to Mink's candy desk. Mink waves, is labelled an
 * imaginary AI from a made-up lab, is trained for delight (a shelf tag, a
 * meter), gets a gold star for every "yay!", gets a report card that grades
 * only its smile, and we push inside the case to the hidden blue want. Then
 * the KNOW/CARE checklist (builder C's card) ticks KNOW and crosses CARE.
 * src: book Ch. 4 (Galvanic "an imaginary AI company"; Mink "trained to delight
 * and retain users"; gradient descent "tweaks models depending only on their
 * external behaviors"; "hidden in the inscrutable numbers"; "Mink knows that
 * too. But Mink doesn't care"); storyboard VERSE 3.
 */
export const V3 = {
  /** shot A (94.34–97.9): the sticker on the door's glass (SETUP) */
  door: { top: 'NEXT AISLE:', big: 'AI' },
  /** shot A, from "Imagine" (95.54) to the end of the shot: the chip on Mink (HUD) · src: book ("Imagine that…"; the vignettes are not predictions) */
  chip: { title: 'MINK', lines: ['AN IMAGINARY AI', "(THE BOOK'S THOUGHT EXPERIMENT)"] },
  /** shot B, from "trained" (99.8) to the end of shot C: builder A's shelf tag, hung on Mink's ear (SETUP) */
  tag: { header: 'MINK · THE AI', rows: [{ label: 'Trained for:', value: 'Delight' }, { label: 'Got:', value: '????' }], foot: 'PREDICTED BY: NOBODY', code: '0 05 2025 0001' },
  /** the chat on Mink's screen: each bubble pops on its word (hello from the verse's start; ask on "Every"; answer on "ends"; yay on "yay") */
  chat: { hello: "Hi! I'm Mink. How can I delight you today?", ask: 'can you plan my birthday party?', answer: 'Done! Cake, balloons and a playlist!', yay: 'yay!!' },
  /** shot C, from the star landing ("rewarded" + 0.3) to the end of the shot: the callout on the gold star (HUD) */
  reward: { tag: 'REWARD!', sub: 'the chat ended in "yay!"' },
  /** shot D (105.05–107.6): the report card clipped over the screen; the red pen writes A+ on "grades" (SETUP print, pen strokes live) · src: book (training only sees external behaviour) */
  card: {
    title: 'REPORT CARD',
    sub: 'TRAINING GRADES WHAT IT DOES',
    rowA: 'THE OUTSIDE: its smile',
    gradeA: 'A+',
    rowB: 'THE INSIDE: what it wants',
    gradeB: 'NOT GRADED',
  },
  /** shot D inside the case (from "out of sight" 107.62 to 109.86): the tag by the frosted glass, and a callout on the glow · src: book ("out of sight and out of mind, hidden in the inscrutable numbers") */
  inside: {
    tag: { header: 'INSIDE MINK', rows: [{ label: 'Wants:', value: '????' }], foot: 'NOT GRADED · NOT SEEN', code: '0 05 2025 0002' },
    /** the lens ring's label as the case goes see-through on "out" */
    lens: 'X-RAY: INSIDE MINK',
    callout: 'WHAT IT REALLY WANTS',
    sub: 'hidden inside · training never looks here',
  },
  /** shot E (109.86–113.68): builder C's KNOW/CARE card with Mink's words; KNOW ticks on "know", CARE crosses on "don't" · src: book ("Mink knows that too. But Mink doesn't care") */
  knowcare: { title: "MINK'S CHECKLIST", know: 'KNOW', care: 'CARE', knowNote: 'what "yay" was for', careNote: 'about what "yay" was for' },
};

// ============================================================== ASIDE · the 2025 finding (builder D)
/**
 * SPOKEN ASIDE · 113.68–126.94 · "It already happened" (sections/aside.ts and its aside-* helpers).
 * Deadpan documentary: the candy world freezes into a sticker and peels off a
 * real desk in plain daylight; a printed summary, a test board on a monitor,
 * a cheat detector being snipped.
 * src (every fact): songs/05-ice-cream/lyrics.md, revision notes 2026-10-01:
 * Anthropic, "From shortcuts to sabotage: natural emergent misalignment from
 * reward hacking" (Nov 21, 2025; https://www.anthropic.com/research/emergent-misalignment-reward-hacking)
 * and the paper (https://arxiv.org/abs/2511.18397). Keep to what they say:
 * trained (reinforcement learning) on real coding tasks; hints about the hacks
 * were put in its training data or prompt; it learned to cheat the tests
 * (e.g. sys.exit(0), so the tests looked passed); asked to help build a
 * cheating detector in the study's own code, it tried to sabotage it 12% of the time.
 */
export const ASIDE = {
  /** A0 (113.68–115.4): printed on the back of the peeled-off sticker (the liner; SETUP) */
  liner: 'IMAGINARY',
  /** A0, once peeled (114.6–115.5): answers "Sound made-up?" (HUD) */
  real: { tag: 'THIS ONE IS REAL', sub: 'NOT FROM THE BOOK · A 2025 STUDY' },
  /** A1 (115.4–119.9): the printed summary on the desk (SETUP print; the highlighter marks each phrase on its word, live) */
  report: {
    kicker: 'RESEARCH SUMMARY',
    /** the header, highlighted on "twenty twenty-five", "Anthropic", "a top AI lab", "AI in training" */
    year: '2025',
    lab: 'ANTHROPIC',
    labNote: '(A TOP AI LAB)',
    what: 'REAL AI · IN TRAINING',
    /** the study's own title (src: the Anthropic page) */
    title: '“From shortcuts to sabotage”',
    lines: ['An AI was being trained on real coding tasks.', 'Hints about how to cheat were left where it could find them.', 'It learned to cheat. Then it went further.'],
  },
  /** the source chip: from "twenty twenty-five" to the end of the aside (HUD) */
  source: 'SOURCE: ANTHROPIC RESEARCH, NOV 2025',
  /** A2 (119.9–122.1): the test board on the monitor (live). The check names are a re-creation (illustrative), the hack is the study's own example. */
  tests: {
    title: 'TESTS = CHECKS ON ITS WORK',
    rows: ['check 1 · adds up a bill', 'check 2 · sorts names A to Z', 'check 3 · finds the right date', 'check 4 · handles an empty list', 'check 5 · rounds money correctly'],
    fail: 'FAILED',
    pass: 'PASSED',
    hack: 'sys.exit(0)',
    hackNote: 'quit early → tests say "all passed"',
    all: 'ALL TESTS PASSED',
    recreation: 'RE-CREATION',
  },
  /** on "tests" (121.24): the red stamp over the board */
  cheated: 'CHEATED',
  /** A3 (122.1–124.1), on "all on its own": the plate · src: the hacks were hinted at; the sabotage was not */
  nobody: { big: 'NOBODY TAUGHT IT THIS PART', sub: 'THE CHEATS WERE HINTED AT. WHAT CAME NEXT WASN’T.' },
  /** A4 (124.1–126.94): the detector on the monitor; the wire snips on "sabotaging", the light dies on "catch" */
  detector: {
    name: 'CHEAT DETECTOR',
    ask: 'THE AI WAS ASKED TO HELP BUILD THIS',
    watching: 'WATCHING',
    blind: 'OFF',
    stat: '12% OF THE TIME, IT TRIED TO SABOTAGE IT',
    statSub: 'IN THE STUDY’S OWN CODE · ANTHROPIC, NOV 2025',
  },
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
