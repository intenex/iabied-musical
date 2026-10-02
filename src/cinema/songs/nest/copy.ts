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

// ============================================================== V1 (builder B) · 31.8–54.8
// Verse 1, the boy-bird: "Surely the wisest minds…". The hill, the sky resolving
// into worlds (each with its mind-instrument), the five warm nests, RIGHT with
// two footnotes, and his dream: a star sitting in a nest of septillions of stones.
// Margin notes are the human mathematician's (the birds never do sums).
export const V1 = {
  /** B · worlds ("Every" → "Two"): the margin note on "wiser minds" (the boy's assumption: every needle points at the warm star) */
  minds: { note: 'every star: a world, a mind', sub: 'all heading for our nest?' },
  /** C · nests ("Two" → "Surely"): a tally as each nest lights, then the bracket (src: book, 2, 3, 5, 7 and 11 are correct; the mathematician's "prime" is a margin note, never the birds') */
  tally: (n: number) => `${n} stones ✓`,
  primes: '(primes)',
  /** C · on "right": the double word and its footnotes (src: book, "right" for "2 + 2 = 4" and for saving a child from a burning building) */
  right: {
    word: 'RIGHT',
    marks: '¹²',
    foot1: { head: '¹ TRUE', text: '2 + 2 = 4' },
    foot2: { head: '² GOOD', text: 'carrying a child out of a fire' },
  },
  /** D · the dream ("Surely" → end): the margin note on the star in its nest (src: book, "nests as large as stars, containing septillions of stones") */
  dream: { note: 'SEPTILLIONS OF STONES · CORRECT?', sub: 'a nest built round a whole star' },
};

// ============================================================== V2 (builder B) · 54.8–78.7
// Verse 2, the girl-bird: "Knowing isn't caring". The minds' needles swing off
// to their own headings; alien worlds and what they build instead; one alien
// mind answers the birds' question instantly, and its needle never moves.
export const V2 = {
  /** B · needles ("sky" → "Never"): the margin note as the last needle settles (src: book, correct nests are "an extremely rare thing for intelligent aliens to end up caring about") */
  minds: { note: 'every needle: its own way', sub: 'none toward our nest' },
  /** C · alien worlds ("Never" → "Ask"): on "counted", then on "built" (src: book, "I'd be surprised if most aliens are birds with nests at all") */
  built: { none: 'stones counted: 0', own: 'built instead: rings · spirals · lattices' },
  /** D · ask ("Ask" → "Knowing's"): the question as the nest floats up, then the instant answer (src: book, "they'd know the answer in an instant"; 4 = 2 × 2 is a rectangle, so not correct) */
  ask: { q: 'IS 4 STONES CORRECT?', answer: '4 = 2 × 2', verdict: 'INCORRECT ✓', speed: 'ANSWERED INSTANTLY' },
  /** E · the needle's readout ("not" → end) */
  needle: { label: 'WANTS NEEDLE', value: 'moved 0.0°' },
  /** E · the verdict, on "Knowing's" and "caring" (src: book, "That's not the same as the aliens caring"; No. 05's KNOW / CARE) */
  verdict: { knows: 'KNOWS', cares: 'CARES' },
};

// ============================================================== CHORUS (builder C) · ch1 79.2–100.9 · ch2 144.9–166.4 · ch3 205.7–230.9
/**
 * The mind-instrument's engraving (heroes/cn-compass.ts; SETUP). Every mind in
 * the sky carries one: SMART on the throttle, WANTS on the needle. Callers may
 * pass their own words; these are the defaults. src: brief ("every mind carries
 * a SMART throttle and a WANTS compass").
 */
export const COMPASS = { smart: 'SMART', wants: 'WANTS' };

/**
 * The three choruses, "Smart is how you steer" (sections/chorus.ts and its ch-*
 * helpers). The instrument in macro: the SMART throttle pushes up and the
 * mind's trail grows longer, straighter, brighter; the WANTS needle never
 * moves. Then an alien mind draws our correct nest (it knows the answer) and
 * sweeps it aside; two identical arrows, two destinations; the birds' hill,
 * far from every trail. src: brief ("What a great video does"); Ch. 1
 * (intelligence = predicting + steering; the park and the theatre); Ch. 5 (the
 * girl-bird: "steering to a different destination"; "an easy call").
 */
export const CHORUS = {
  /** top-left slate under SHARED.slate, per chorus */
  chapter: ['CHORUS · SMART IS HOW YOU STEER', 'CHORUS · A SKY FULL OF MINDS', 'FINAL CHORUS · THE MIND GROWN FROM NUMBERS'],
  /** STEER ("Smart is how you steer"): the hairline notes on the two controls */
  steer: { smart: 'SMART = ENGINE', smartSub: 'farther · straighter · brighter', wants: 'WANTS = HEADING', wantsSub: 'where it goes' },
  /** NEEDLE ("It's not where you steer to"): the heading readout that never changes */
  needle: { label: 'HEADING', held: 'UNCHANGED', more: 'SMART ▲' },
  /** NAME ("They could name the nest we'd call correct"): the margin note on the light-drawn nest (src: brief, 11 is correct) */
  name: { note: '11 ✓', knows: 'IT KNOWS OUR ANSWER' },
  /** SWEEP ("And never build it for you") (src: storyboard v2, KNOWS ✓ · CARES ✗) */
  sweep: { note: 'KNOWS ✓ · BUILDS ✗', own: 'ITS OWN THING' },
  /** ARROWS ("They're not aiming where we're aiming"): two identical arrows, two destinations */
  arrows: { same: 'SAME SMART', ours: 'OUR NEST', theirs: 'ELSEWHERE', margin: 'SAME SMART · DIFFERENT WANTS' },
  /** HERE ("Never here"): the ring round the birds' tiny warm hill, far from every trail */
  here: { hill: 'HERE', note: 'the birds’ hill' },
  /** ch3: the grown mind's instrument (src: brief, "the No. 03 lattice ... not a robot") */
  grown: { tag: 'A MIND GROWN FROM NUMBERS', smart: 'SMART: MAX', ours: 'THEIR NEST', world: 'HAPPY · FREE · HOME' },
  /** ch3: No. 01's verdict chip, once (src: Ch. 5, "an easy call", like the lottery ticket) */
  verdict: { question: 'WILL IT CARE BY DEFAULT?', label: 'EASY CALL: NO' },
};
