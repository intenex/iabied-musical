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

// ============================================================== INTRO (builder A) · 0–31.8
// The storyteller: "Once, around a faraway star…". One faraway star, the drift down
// to a night world, a flock crossing the big moon, a bird laying the fifth stone,
// the row of nests lighting 2, 3, 5, 7 (never 4, never 6), the hearth and the title.
// Margin notes are the human mathematician's hairline notes (the birds never do sums).
export const INTRO = {
  /** A · "around a faraway star": the note by the one star (src: book, so far away "that no message we sent into the stars could ever reach them") */
  far: 'too far for any message from Earth to reach',
  /** C · "right": the laid nest's count when the fifth stone lands (src: book, 5 is correct) */
  laid: (n: number) => `${n} ✓`,
  /** C · "prime": the mathematician's aside (src: book, "A 'correct' number of stones is prime") */
  primes: '(primes)',
  /** D · the row: each nest's note as its number is spoken (src: book, 2 3 5 7 correct; 4 6 incorrect) */
  count: (n: number, ok: boolean) => `${n} ${ok ? '✓' : '✗'}`,
  /** E · "that wasn't a rule": the mathematician's rule, struck through as it's spoken */
  rule: 'rule: n must be prime',
  /** E · "correct": the title, stone letters rising out of the grass (SETUP), and its number (HUD) */
  title: 'CORRECT NEST',
  titleNo: 'No. 06',
};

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
    marks: '¹,²',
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

// ============================================================== V3 (builder D) · 100.6–144.3
// Verse 3, "Wisdom sharpens the answer": the 91 nest and its 7 x 13 grid, the
// birds' history, two birds parting (river and home), the flock of compasses.
// Margin notes are the human mathematician's (the birds never do sums).
export const V3 = {
  /** A · festival (100.6 → "Till"): the storybook chip, top-left */
  festival: { kicker: 'LONG AGO', title: 'THE FESTIVAL OF NESTS' },
  /** A · margin note at the grand nest: on "ninety-one", then "?" on "fooled" (src: book, 91 "the sort of devilish lie that could fool a lot of innocent people") */
  grand: { count: '91 stones', doubt: '?' },
  /** B · grid ("Till" → "Every"): row count-off (one per row as it lands), the column count on "thirteen", the sum on "wall to wall" (src: book, "a rectangle of 7 pebbles by 13 pebbles") */
  grid: {
    row: (i: number) => String(i),
    rows: '7 rows',
    cols: '13 in a row',
    sum: '91 = 7 × 13',
    verdict: 'not correct',
  },
  /** C · history ("Every" → "Two"): each age's nest, all correct and ever bigger (primes; 3,001 is the boy-bird's own example in the book) */
  history: {
    counts: [7, 37, 97, 409, 3001],
    count: (n: number) => `${n.toLocaleString('en-US')} ✓`,
    /** the boy-bird's hope, on "won't the wise ones end up here?" */
    hope: 'wiser minds → here?',
    /** on the throttle, from "age" */
    smart: 'SMARTER EACH AGE',
    /** on the needle, from "wiser" */
    wants: 'SAME STAR, EVERY AGE',
  },
  /** D · same forecast ("Two" → "One"): both birds read the wind the same (src: Ch. 1, smart people agree about traffic) */
  forecast: { tag: 'SAME FORECAST', card: 'WIND → EAST' },
  /** E · the parting ("One" → "We"): where each one goes (src: Ch. 1, the park and the theatre) */
  parting: { river: 'RIVER', home: 'HOME', note: 'same forecast · different destinations' },
  /** F · the flock ("We" → "Wisdom"): every compass settles on the same star (src: book, shared genes, similar brains, similar emotions) */
  flock: { tag: 'SAME HEARTS', sub: 'SAME NORTH' },
  /** G · wisdom and heart ("Wisdom" → 144.3): what each part of the instrument does */
  wisdom: { blur: '91 = ?', smart: 'SMART → SHARPER ANSWER', heart: 'HEART → WHERE TO STEER' },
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
  /**
   * ch3: the grown mind (src: brief, "a mind grown from numbers gets an instrument too ... Cherenkov
   * blue ... not a robot"; "throttle to maximum ... never touches the human constellation"; "the
   * birds' needle stays on their eleven"). STEER: tag + smart on its throttle; NAME: world + knows
   * on the human constellation it draws; ARROWS: ours on that constellation; HERE: still on the
   * birds' needle.
   */
  grown: { tag: 'A MIND GROWN FROM NUMBERS', smart: 'SMART: MAX', smartSub: 'as smart as minds can be', world: 'HAPPY · FREE · HOME', knows: 'IT KNOWS ✓', ours: 'YOUR NEST', still: 'STILL ON THEIR ELEVEN' },
  /** ch3: No. 01's verdict chip, once (src: Ch. 5, "an easy call", like the lottery ticket) */
  verdict: { question: 'WILL IT CARE BY DEFAULT?', label: 'EASY CALL: NO' },
};

// ============================================================== BRIDGE (builder E) · 166.4–204.5
/**
 * The bridge, "See that little yellow star?" (sections/bridge.ts and its
 * bridge-* helpers). The boy-bird points at a small yellow star; the camera
 * flies to it (our Sun) and on to its third planet, Earth; in a datacenter a
 * mind grows from numbers (No. 03's lattice of weights, Cherenkov blue) and its
 * SMART throttle climbs; the town's hopes rise and gather into a heart over
 * the hall; the mind's WANTS needle swings away, unlabelled; back on the hill
 * the stars re-form into the human nest and the mind's pattern doesn't match;
 * Earth alone in the dark. src: storyboard (BRIDGE); Ch. 5 (the three
 * paragraphs after the parable; the chapter's end: a mind could care "if we
 * carefully crafted it to", "that doesn't come free"); Ch. 2 ("a pile of
 * billions of gradient-descended numbers"; "a few trillion parameters" as of
 * early 2025); Ch. 2 and Ch. 11 (nobody knows how to craft one that cares).
 */
export const BRIDGE = {
  /** A (166.4–169.8): the ring on the little yellow star, on "yellow" (the boy's wing points at it) */
  star: 'A YELLOW STAR',
  /** B (169.8–174.5): the margin note gains the planet on "three"; the planets are counted as the camera passes them */
  planet: 'PLANET 3',
  count: ['1', '2', '3'],
  /** B (from ~173.6): the callout on the blue pinpoint on Earth's dusk side, just before the cut inside */
  dc: 'A DATACENTER',
  dcSub: 'a mind is growing here',
  /** C (174.5–180.5): the read-out as the mind grows; the count rolls up to NUMBERS (src: Ch. 2, a few trillion numbers) */
  grown: 'A MIND GROWN FROM NUMBERS',
  numbersLabel: 'NUMBERS',
  numbers: 2_000_000_000_000,
  /** C (on "be"): the hairline note on the instrument's throttle */
  smartMax: 'SMART: MAX',
  /** E2 (187.7–193.3): the tag, in two halves: on "hoping", then on "stones" (src: the lyric; Ch. 5) */
  tag: ['HOPING IT’LL CARE', '≈ HOPING IT’LL COUNT STONES'],
  /** E2: the heading the needle swings to is left unlabelled on purpose (an empty box at the end of its line) */
  heading: '',
  /** F (193.3–198.3): the margin notes on the constellation, and on the blue pattern that overlays it */
  theirNest: 'THEIR NEST',
  mindPattern: 'THE MIND’S OWN PATTERN',
  noMatch: '≠',
  /** H (200.0–204.5): the closing tag, in two halves: on "If they knew how", then on "But they don't" (src: Ch. 5 end; Ch. 2, Ch. 11) */
  close: ['IT COULD BE BUILT TO CARE', 'NOBODY KNOWS HOW'],
};

// ============================================================== OUTRO (builder A) · 229.0–247.2
// Back on the hill: the two birds small under the little yellow star; "Do you think
// they'll figure it out in time?" / "...I hope so." She rests her head on his; the slow
// pull back; the end card (SHARED.endCard) with the 3D models' credits.
export const OUTRO = {
  /** B (on "they'll"): the mathematician's note at the little yellow star: who "they" are (src: storyboard, the bridge's yellow star, planet 3) */
  us: 'our Sun · that’s us',
  /** E: the heading over the end card's model credits (the lines come from assets/models.json via credits()) */
  creditsHead: '3D MODELS (CC BY 4.0)',
};
