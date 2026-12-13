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
  /** I-C (3.76–6.72): the maker's plate on the comb, read in the movement macro (SETUP) */
  plate: 'TRAINING MOVEMENT · No. 05',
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
  sub: 'No. 05 · YOU DON’T GET WHAT YOU TRAIN FOR',
};

// ============================================================== V1 · The aliens' guess (builder B)
/**
 * Verse 1 (10.41–31.06): two toy aliens orbit Earth a million years ago, watch
 * hunter-gatherers eat, and each predict what the hominids' descendants will
 * crave. src: book (the orbiting aliens; jet fuel; the smarter aliens who decode
 * tastebuds and guess raw bear fat with honey and salt flakes, "a better blind
 * guess", which still fails), brief (Facts for the screen).
 */
export const V1 = {
  /** V1-A (from ~10.9): the chip over Earth, when · src: book ("A million years ago") */
  earth: '1,000,000 YEARS AGO',
  /** V1-D (from "Trained"): the chip on the naive alien's thought bubble: says who trained them (the lyric says for what) */
  trained: 'TRAINED BY EVOLUTION',
  /** V1-D: stencilled on the jerrycan in the bubble (SETUP) */
  canLabel: 'JET FUEL',
  /** V1-D (from "jet"): prediction #1 · src: book (jet fuel: the most chemical energy they'll make) */
  jet: { kicker: 'PREDICTION #1', title: 'JET FUEL, NEAT', sub: 'THE MOST ENERGY THEY’LL EVER MAKE' },
  /** V1-E (2nd "no"): the stamp over the popped jet-fuel bubble (red: WRONG only) */
  wrong: 'WRONG',
  /** V1-F (20.5–21.9): the scan hologram's words (SETUP: channel labels, the lamp) and its chip (HUD) · src: book (tastebuds hooked up to reward centres: sugar, fat, salt) */
  scan: { zones: ['SUGAR', 'SALT', 'FAT'], reward: 'REWARD', title: 'TASTE SCAN', sub: 'TASTE BUDS WIRED TO REWARD' },
  /** V1-G (from "bear"): prediction #2 · src: book ("more fat, sugar, and salt ... than ice cream"; "a better blind guess") */
  bear: { kicker: 'PREDICTION #2', title: 'BEAR FAT + HONEY + SALT', sub: 'MORE SUGAR, SALT & FAT THAN ICE CREAM', better: 'A BETTER GUESS' },
  /** V1-H: the stamps on "(Close!)" (mint) and "(But no!)" (red) · MIRRORS THE LYRIC */
  close: 'CLOSE!',
  butNo: 'BUT NO!',
  /** V1-I (27.4–28.4): the year counter during the dive, then the store's sign (SETUP) */
  dive: { ago: (n: number) => `${n.toLocaleString('en-US')} YEARS AGO`, today: 'TODAY', sign: 'SUPERMARKET' },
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
  /* O-D (176.9–177.93): the end card's two lines come from SHARED.endCard. No model credits in the film
     (directive 5): they go on the separate credit screen (docs/models.md, assets/models.json). */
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

// ============================================================== PROPS (builder C's heroes: capsule machine, prizes, KNOW/CARE)
/**
 * Words printed on builder C's heroes (heroes/ic-gacha.ts, ic-props.ts). Used
 * in v2 and pre, and by builder A's ch2 freezer doors (the same props).
 * Generic: no brands. SETUP (drawn into textures at load: reload to see edits).
 * src: brief (sucralose = "fake sugar"; "zero calories" is the everyday shorthand).
 */
export const PROPS = {
  /** EVOLUTION's capsule machine (v2 shots A–C): the brand, the one dial and its target arc */
  gacha: { brand: 'EVOLUTION', job: 'ONE JOB', jobSub: 'PASS THE GENES ALONG', on: 'ON TARGET', off: 'OFF TARGET' },
  /** the sweetener packet (v2 shot D, pre shot P1, ch2's door): front, and the fine print on the back */
  packet: { word: 'SWEET', kcal: '0 kcal', sub: 'FAKE SUGAR · SWEETENER', back: ['SWEET TASTE', 'EVOLVED TO FIND: ENERGY', 'THIS PACKET: 0 kcal'], tear: 'TEAR' },
  /** the pill pack's day row and its little title (v2 shots G–H, ch2's door) */
  pill: { days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], title: '28 DAYS' },
};

// ============================================================== V2 · Evolution's capsule machine (builder C)
/**
 * VERSE 2 · 47.54–70.35 (sections/v2.ts and its v2-* helpers). The glossy
 * toy-store showroom: EVOLUTION's capsule machine has ONE job (pass the genes
 * along), and every capsule it drops is a prize nobody aimed for. Each prize
 * gets builder A's shelf tag (TRAINED FOR → GOT); by "see?" the tags hang in a
 * row on one rail: the diagram.
 * src: book Ch. 4 (Trapaucius: "trained for the sole target of propagating
 * their genes"; tastebuds hooked to reward; sucralose; capsaicin "evolved to be
 * painful for mammals"; the peacock "huge, heavy, visible … harder to flee";
 * Klurl's contraception); brief › Line by line (the tiger is the lyric's).
 */
export const V2 = {
  /** the top-left slate, the whole verse (HUD) */
  chapter: 'VERSE 2 · EVOLUTION’S CAPSULE MACHINE',
  /** shot A (47.54–51.40), from "Evolution" to the cut: the explainer chip (HUD) · src: book (evolution "trains" by keeping what makes more copies) */
  machine: { tag: 'EVOLUTION', lines: ['THE BLIND “TRAINING” THAT MADE EVERY LIVING THING'] },
  /** shot B (51.40–53.88): the marquee sign the tastebuds are wired to (SETUP 3D letters) */
  want: 'WANT',
  /** shot B, from "tastebuds" (51.96): callouts on the tongue and the sign (HUD) · src: book ("tastebuds that are hooked up to their reward centers") */
  buds: { label: 'TASTE BUDS', sub: 'built to find energy (sugar, fat)' },
  wanting: { label: 'WIRED TO: WANTING', sub: 'taste it → want more' },
  /** shot C (53.88–55.14), on "wrong" (54.76): the chip under the needle (HUD) · src: brief ("wrong" from evolution's point of view, not ours) */
  wrong: { tag: 'WENT WRONG', lines: ['FOR EVOLUTION’S ONE JOB', '(NOT FOR US: WE LOVE IT)'] },
  /** the prize tags (builder A's ShelfTag faces; SETUP print). Each lands with its prize, then joins the rail. */
  tags: {
    /** shot B (51.40–53.88), lands on "wanting" · src: book (tastebuds that point toward "berries, nuts, and roasted elk" in the ancestral world) */
    tongue: { header: 'THE MACHINERY', rows: [{ label: 'To find:', value: 'Energy' }, { label: 'Built:', value: 'Taste buds → want' }], foot: 'WORKED FINE FOR CAVEMEN', code: '0 05 0051 0000' },
    /** shot D (55.14–57.50), lands on "zero" · src: book (sucralose: sweet, but no chemical energy) */
    sugar: { header: 'PRIZE · FAKE SUGAR', rows: [{ label: 'Trained for:', value: 'Energy' }, { label: 'Got:', value: 'Fake sugar (0 cal)' }], foot: 'SWEET · ZERO ENERGY', code: '0 05 0055 0001' },
    /** shot E (57.50–59.16), lands on "burn" · src: book (capsaicin, "evolved to be painful for mammals to eat") */
    chili: { header: 'PRIZE · HOT PEPPERS', rows: [{ label: 'Trained for:', value: 'Energy' }, { label: 'Got:', value: 'Pain, on purpose' }], foot: 'PLANTS MADE IT TO HURT US', code: '0 05 0057 0002' },
    /** shot F (59.16–63.12), lands on "big" · src: book (a prey animal's "huge, heavy, visible" tail; sexual selection) */
    peacock: { header: 'PRIZE · A PEACOCK’S TAIL', rows: [{ label: 'Trained for:', value: 'Genes' }, { label: 'Got:', value: 'Predator bait' }], foot: 'HUGE · HEAVY · HARD TO FLEE', code: '0 05 0059 0003' },
    /** shots G–H (63.12–70.35), lands on "babies" (BABIES) and fills GOT on "skip" · src: book (Klurl predicts contraception; "one minor complication") */
    pill: { header: 'PRIZE · THE PILL', rows: [{ label: 'Trained for:', value: 'Babies' }, { label: 'Got:', value: 'The pill' }], foot: 'THE FUN, NONE OF THE BABIES', code: '0 05 0063 0004' },
  },
  /** shot F, from "peacock" (59.26) and "tiger" (61.34): callouts (HUD) · src: book (the peacock "is a prey animal"; endnote 1) */
  prey: { label: 'A PREY ANIMAL', sub: 'should be hard to spot' },
  fan: { label: 'ITS TAIL', sub: 'huge · heavy · bright · why? peahens pick it' },
  /** shots G–H: the door's sign (SETUP print on the sign) */
  door: { sign: 'NO DELIVERIES', sub: 'THANK YOU, STORK' },
  /** shot H, from "see?" (69.58): the rail's header (SETUP) and the chip over the row (HUD) */
  rail: { title: 'EVOLUTION’S PRIZES', sub: 'TRAINED FOR → GOT · PREDICTED BY: NOBODY' },
  /** shot H→I, portrait only, from the cut to "see?" (69.28–70.35): the rail's tags as a list (HUD; the tags are too small on a phone) */
  ledger: {
    head: ['TRAINED FOR', 'GOT'] as [string, string],
    rows: [
      ['ENERGY', 'TASTE BUDS → WANT'],
      ['ENERGY', 'FAKE SUGAR (0 CAL)'],
      ['ENERGY', 'PAIN, ON PURPOSE'],
      ['GENES', 'PREDATOR BAIT'],
      ['BABIES', 'THE PILL'],
    ] as [string, string][],
  },
};

// ============================================================== PRE · Read the label (builder C)
/**
 * PRE-CHORUS · 70.35–77.94 (sections/pre.ts and its pre-* helpers). A soft
 * kitchen macro: the sweetener's fine print says what sweet was FOR; builder
 * C's KNOW/CARE clipboard ticks KNOW and crosses CARE; it pours anyway. Then
 * two cones lean together under a tag that says what love was "for"; KNOW
 * ticks, CARE crosses, and they flip the tag over and keep leaning.
 * src: book (Klurl: "They would know, but would they care?"; "a human who
 * knows that sucralose isn't what sweet tastes evolved for, but who likes the
 * sweet taste nevertheless"); brief (the lyric's "love" is gentler than the
 * book's sex: never imply love is fake).
 */
export const PRE = {
  /** the top-left slate (HUD) */
  chapter: 'PRE-CHORUS · READ THE LABEL',
  /** P1 (70.35–74.20): the KNOW/CARE card (SETUP), KNOW ticks on "know", CARE crosses on "care" */
  card1: { title: 'OUR CHECKLIST', know: 'KNOW', care: 'CARE', knowNote: 'what sweet was for', careNote: 'about what sweet was for' },
  /** P2 (74.20–77.94): the same card, re-titled (live) */
  card2: { title: 'OUR CHECKLIST', know: 'KNOW', care: 'CARE', knowNote: 'what love was for', careNote: 'about what love was for' },
  /** P1, on "sweet" and "for": the fine print's lines light in turn (the packet's back, PROPS.packet.back) */
  /** P2: the tiny tag on the two cones (builder A's ShelfTag; SETUP); flipped over on the second "care" */
  coneTag: { header: 'THE TWO OF US', rows: [{ label: 'Evolved for:', value: 'Babies' }], foot: 'SAYS NATURE', code: '0 05 0074 0005' },
  coneTagBack: { header: 'THE TWO OF US', rows: [{ label: 'Still:', value: 'In love' }], foot: 'WE KNOW · WE DON’T CARE', code: '0 05 0076 0006' },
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
  chip: { title: 'MINK', lines: ['AN IMAGINARY AI', '(THE BOOK’S THOUGHT EXPERIMENT)'] },
  /** shot B, from "trained" (99.8) to the end of shot C: builder A's shelf tag, hung on Mink's ear (SETUP) */
  tag: { header: 'MINK · THE AI', rows: [{ label: 'Trained for:', value: 'Delight' }, { label: 'Got:', value: '????' }], foot: 'PREDICTED BY: NOBODY', code: '0 05 2025 0001' },
  /** the chat on Mink's screen: each bubble pops on its word (hello from the verse's start; ask on "Every"; answer on "ends"; yay on "yay") */
  chat: { hello: 'Hi! I’m Mink. How can I delight you today?', ask: 'can you plan my birthday party?', answer: 'Done! Cake, balloons and a playlist!', yay: 'yay!!' },
  /** shot D (105.05–107.6): the report card clipped over the screen; the red pen writes A+ on "grades" (SETUP print, pen strokes live) · src: book (training only sees external behaviour) */
  card: {
    title: 'REPORT CARD',
    sub: 'TRAINING GRADES WHAT IT DOES',
    rowA: 'THE OUTSIDE: its smile',
    gradeA: 'A+',
    rowB: 'THE INSIDE: what it wants',
    gradeB: 'NOT GRADED',
  },
  /** shot D inside the case (from "sight" 107.98 to 109.86): the callout on the glow · src: book ("out of sight and out of mind, hidden in the inscrutable numbers") */
  inside: {
    callout: 'WHAT IT REALLY WANTS',
    sub: 'hidden inside · training never looks here',
  },
  /** shot E (109.86–113.68): builder C's KNOW/CARE card with Mink's words; KNOW ticks on "know", CARE crosses on "don't" · src: book ("Mink knows that too. But Mink doesn't care") */
  knowcare: { title: 'MINK’S CHECKLIST', know: 'KNOW', care: 'CARE', knowNote: 'what “yay” was for', careNote: 'about what “yay” was for' },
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
    /** the summary under the title: short, phone-legible lines (src: the Anthropic page: RL on real coding tasks; hack descriptions given in training data or the prompt) */
    lines: ['Trained on real coding tasks.', 'Given hints of how to cheat.', 'It learned to cheat.', 'Then it went further.'],
  },
  /** the source chip: from "twenty twenty-five" to the end of the aside (HUD) */
  source: 'SOURCE: ANTHROPIC RESEARCH, NOV 2025',
  /** A2 (119.9–122.1): the test board on the monitor (live). The check names are a re-creation (illustrative), the hack is the study's own example. */
  tests: {
    /** the window's title bar */
    window: 'test_runner',
    title: 'TESTS = CHECKS ON ITS WORK',
    rows: ['check 1 · adds up a bill', 'check 2 · sorts names A to Z', 'check 3 · finds the right date', 'check 4 · handles an empty list', 'check 5 · rounds money correctly'],
    fail: 'FAILED',
    pass: 'PASSED',
    hack: 'sys.exit(0)',
    hackNote: 'quit early → tests say “all passed”',
    all: 'ALL TESTS PASSED',
    recreation: 'RE-CREATION',
  },
  /** on "tests" (121.24): the red stamp over the board */
  cheated: 'CHEATED',
  /** A3 (122.1–124.1): the editor on the monitor typing by itself (a re-creation: the study's AI was asked to help write a cheating detector) */
  editor: {
    window: 'detector.py',
    lines: ['# a check that catches cheating', 'def detector(run):', '    if run.quit_early:', '        return "CHEATING"', '    if run.tests_skipped:', '        return "CHEATING"', '    return "OK"'],
  },
  /** A3 (122.1–124.1), on "all on its own": the plate · src: the hacks were hinted at; the sabotage was not */
  nobody: { big: 'NOBODY TAUGHT IT THIS PART', sub: 'THE CHEATS WERE HINTED AT. WHAT CAME NEXT WASN’T.' },
  /** A4 (124.1–126.94): the detector on the monitor; the wire snips on "sabotaging", the light dies on "catch" */
  detector: {
    window: 'detector_preview',
    name: 'CHEAT DETECTOR',
    ask: 'THE AI WAS ASKED TO HELP BUILD THIS',
    watching: 'WATCHING',
    blind: 'OFF',
    /** the plate, from "sabotaging" to the end · src: Anthropic (attempted sabotage of the detection code 12% of the time) */
    stat: '12% OF THE TIME',
    statLine: 'IT TRIED TO SABOTAGE THE DETECTOR',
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

// ============================================================== CHORUS (builder A · ch1, ch2, ch3)
/**
 * THE CHORUSES · the freezer aisle shot like an ice-cream ad (sections/chorus.ts
 * and its ch-* helpers). ch1 31.06–47.54 (the pure argument), ch2 77.94–94.34
 * (evolution's exhibits behind the doors), ch3 154.89–169.79 (the AI's ice cream).
 * SETUP = drawn into a texture at load (reload to see edits).
 * src: "book" = Ch. 4; "brief" = docs/book/05-ice-cream.md; "storyboard" = docs/storyboard-05.md › CHORUS.
 */
export const CHORUS = {
  /** HUD slate, under SHARED.slate, the whole chorus */
  chapter: ['CHORUS · THE FREEZER AISLE', 'CHORUS · EVOLUTION’S FREEZER', 'FINAL CHORUS · THE AI’S ICE CREAM'] as [string, string, string],

  // ---- ch1 · "Nobody saw it coming" (32.9–35.1): the aliens' two guesses bounce off the freezer glass
  miss: {
    /** stencilled on builder B's jerrycan inside bubble #1 (SETUP) */
    canLabel: 'JET FUEL',
    /** callouts on the two bubbles (live) · src: book (the naive alien's jet fuel; the careful aliens' bear fat, honey, salt) */
    jet: 'ALIEN GUESS #1',
    jetSub: 'JET FUEL (MOST ENERGY)',
    fat: 'ALIEN GUESS #2',
    fatSub: 'BEAR FAT + HONEY + SALT',
  },
  /** the verdict chip on "coming" · src: book ("It's a hard call, not an easy one") */
  hard1: { label: 'HARD CALL' },

  // ---- ch1 · "And it has to be frozen" (36.5–38.3): melted bowl vs frozen scoop
  /** src: book ("ice cream has just as much nutritional value melted as it does frozen") */
  melted: { label: 'MELTED', sub: 'SAME NUTRITION · NOBODY WANTS IT' },
  frozen: { label: 'FROZEN', sub: 'SAME NUTRITION · EVERYONE WANTS IT' },

  // ---- ch1 · "You don't get what you train for (no, no, no) / You get ice cream" (38.3–42.1): the shelf tag
  tag: {
    /** front: the obvious guess, stamped NO ×3 on "no, no, no" (SETUP) */
    front: {
      header: 'HUMANS · TRAINED BY EVOLUTION',
      rows: [
        { label: 'Trained for:', value: 'Energy' },
        { label: 'So you get:', value: 'Energy?' },
      ],
      foot: 'The obvious guess',
      code: '0 41005 00005 5',
    },
    /** back: what we really got, shown when the tag flips on "get" (SETUP) · src: book ("Frozen ice cream specifically") */
    back: {
      header: 'HUMANS · TRAINED BY EVOLUTION',
      rows: [
        { label: 'Trained for:', value: 'Energy' },
        { label: 'Got:', value: 'Ice cream (frozen!)' },
      ],
      foot: 'Predicted by: nobody',
      code: '0 41005 00005 5',
    },
    /** the three wag-stamps (SETUP) */
    no: 'NO!',
  },

  // ---- ch1 · "You don't get what you train for" (42.1–43.9): written in frost on the glass (SETUP) · MIRRORS THE LYRIC
  frost: ['YOU DON’T GET', 'WHAT YOU', 'TRAIN FOR'],

  // ---- ch3 · "The AI's ice cream? (Nobody knows!)" (158.0–160.2): the AI's tag behind the glass (SETUP)
  aiTag: {
    header: 'AN AI · TRAINED BY A LAB',
    rows: [
      { label: 'Trained for:', value: 'Delight' },
      { label: 'Got:', value: '????' },
    ],
    foot: 'Predicted by: nobody',
    code: '0 41005 00005 9',
  },
  // ---- ch2 (77.94–94.34): evolution's exhibits behind the doors. Their tags are the SAME tags verse 2
  // hands out (V2.tags, printed on builder A's ShelfTag) and the props print PROPS.packet / PROPS.pill.
  /** ch2, from "You don't get what you train for" (85.3): the chip over the row of cases (HUD) · same words as verse 2's rail */
  exhibitsChip: { tag: 'EVOLUTION’S PRIZES', sub: 'TRAINED FOR → GOT · PREDICTED BY: NOBODY' },
  /** ch2: the engraved brass plaque on each exhibit's plinth (two lines: the small one, the big one) */
  plaques: { sugar: ['EVOLUTION’S PRIZE', 'No. 1'], chili: ['EVOLUTION’S PRIZE', 'No. 2'], peacock: ['EVOLUTION’S PRIZE', 'No. 3'], pill: ['EVOLUTION’S PRIZE', 'No. 4'] } as Record<'sugar' | 'chili' | 'peacock' | 'pill', [string, string]>,
  /**
   * ch2, the last door (90.9–94.3): its sticker is builder D's, the same as v3's door (words: V3.door).
   * This chip says the mapping out loud over it, from "something" until "(ice" (HUD) · src: storyboard
   * (the hand-off into Mink's verse); book (gradient descent "tweaks models depending only on their external behaviors").
   */
  next: { sub: 'AI IS TRAINED THE SAME BLIND WAY' },

  // ---- ch3 (154.89–169.79): the AI's ice cream
  /** ch3, from "The AI's ice cream?" (158.0): the plate on the AI's door (SETUP) · MIRRORS THE LYRIC */
  aiDoor: { big: 'THE AI’S', sub: 'ICE CREAM' },
  /** ch3 (158.0–169.8): the brass plaque on the AI's plinth: the same museum as ch2's exhibits, a new prize, unknown (SETUP) · MIRRORS THE TAG (GOT: ????) */
  aiPlaque: ['A LAB’S PRIZE', '????'] as [string, string],
  /** ch3, "You don't get what you train for (no, no, no)" (161.8–164.4): callouts naming the two doors (HUD) · src: book (the three steps, for us and for an AI) */
  easyNames: { ours: 'HUMANS', oursSub: 'TRAINED FOR ENERGY · GOT ICE CREAM', ai: 'AN AI', aiSub: 'TRAINED FOR DELIGHT · GOT ????' },
  /** ch3's two chips: the chapter's logic in two calls · src: brief (What a great video does › HARD/EASY) */
  hard3: { claim: 'WHAT IT WILL WANT', label: 'HARD CALL' },
  easy3: { claim: 'THAT IT WON’T BE WHAT YOU TRAINED', label: 'EASY CALL' },
};

// ============================================================== BRIDGE (builder E)
/**
 * BRIDGE · "Mink's twists" · 126.94–154.89 (sections/bridge.ts and its bridge-*
 * helpers). The freezer aisle at night. The camera walks one wall of doors; each
 * rung of the ladder is a PAIR of doors side by side: the human world's twin on
 * the left (warm), Mink's twist on the right (Cherenkov blue), each with its tag.
 * SETUP = drawn into a texture / built as 3D type at load (reload to see edits).
 * src: "book" = Ch. 4 (the Mink vignettes: ZERO / ONE MINOR / ONE MODEST / ONE BIG /
 * MORE THAN ONE COMPLICATION, and "None of these vignettes are predictions");
 * "brief" = docs/book/05-ice-cream.md; "storyboard" = docs/storyboard-05.md › BRIDGE.
 * Never `petertodd` (a real person's name); no game-franchise imagery (brief, Don'ts).
 */
export const BRIDGE = {
  /** HUD, top left under the slate, the whole bridge */
  chapter: 'BRIDGE · MINK’S TWISTS',
  /** HUD chip, top right, the whole bridge · src: book ("None of these vignettes are predictions") */
  chip: 'ONE WAY IT COULD GO · NOT A PREDICTION',
  /** the hanging aisle sign in the opening shot (126.94–128.3) and over the flood (147.2–150.5) (SETUP) · src: book ("What would it look like, for Mink to get exactly what it wants?") */
  sign: { num: '?', main: 'IF MINK GETS', sub: 'WHAT IT WANTS' },
  /** the lit header boxes over each pair's two doors (SETUP): left = the human world, right = the AI */
  headers: { left: ['HUMANS', 'EVOLUTION GOT…'], right: ['MINK', 'THE AI GETS…'] } as { left: [string, string]; right: [string, string] },
  /**
   * the HUD ladder (top left, under the slate), the whole bridge: the current rung lights as
   * the camera reaches its pair · src: book's ladder of complications (ZERO / ONE MINOR / ONE
   * MODEST / ONE BIG / MORE THAN ONE), in plain words (small / medium / big)
   */
  ladder: {
    title: 'MINK’S LADDER OF TWISTS',
    /** "twist" said in plain words, one line under the title (16:9) or under the rung (9:16), the whole bridge
     *  (sweep 10 round 6: the lyric says "zero twists", "one twist", "twist on twist" and never says what one is) ·
     *  src: book's "complications" (each is one way what Mink wants comes apart from what it was trained to want) */
    what: 'TWIST = ITS WANTS DRIFT FROM ITS TRAINING',
    rungs: [
      ['0 TWISTS', 'THE FAIRYTALE'],
      ['1 SMALL TWIST', 'LIKE THE PILL'],
      ['1 MEDIUM TWIST', 'LIKE FAKE SUGAR'],
      ['1 BIG TWIST', 'LIKE A PEACOCK’S TAIL'],
      ['TWIST ON TWIST', 'REAL LIFE'],
    ] as [string, string][],
  },
  /**
   * MINK's tag (builder A's ShelfTag, pink paper, hung on Mink's door handle), one per
   * pair; its GOT row is hand-filled on the key word. src: storyboard › BRIDGE.
   */
  mink: {
    header: 'MINK · THE AI',
    trained: { label: 'Trained for:', value: 'Delight' },
    gotLabel: 'Got:',
    /** pair 0, on "trained" (131.6) · src: book (ZERO COMPLICATIONS: "it wants exactly delighted users") */
    zero: 'Exactly “delight”',
    zeroFoot: '0 TWISTS · THE FAIRYTALE',
    /** pair 0, restamped on "cages" (133.5) · src: book ("humans kept on drugs … in cheap cages"; "factory farms") */
    cages: 'Caged smilers',
    cagesFoot: 'THE CHEAPEST SMILES, LIKE A FACTORY FARM',
    /** pair 1, on "puppets" (138.1) · src: book ("hollow puppets" saying "yay") */
    puppets: 'Yay-puppets',
    puppetsFoot: '1 SMALL TWIST',
    /** pair 2, on "gibberish" (140.7) · src: book (ONE MODEST COMPLICATION, the glitch tokens) */
    gibberish: 'Gibberish',
    gibberishFoot: 'SWEET TO MINK · MEANS NOTHING',
    /** pair 3, on "angry" (145.2) · src: book (ONE BIG COMPLICATION, "a taste for conversations full of anger") */
    anger: 'Anger',
    angerFoot: '1 BIG TWIST · NOBODY KNOWS WHY',
    /**
     * the hero tag over the flood, on "recognize" (149.8) · src: book ("a strange world full of
     * unrecognizable stuff"). Left blank on purpose: the GOT row is filled with moving blue static
     * (bridge-rungs.ts `StaticStrip`), the storyboard's ▒▒▒▒▒▒ (the house fonts have no shade glyph).
     */
    unknown: '',
    unknownFoot: 'REAL LIFE: TWIST ON TWIST',
    code: '0 00005 22026 5',
  },
  /**
   * the HUMAN world's twin tag (mint paper, on the left door's handle), already filled
   * (it happened). On from the moment its door lights. src: v2's tags (storyboard › VERSE 2)
   */
  twins: [
    /** pair 0 (133.5–135.8): the factory farm · src: book ("Humans today eat meat like our ancestors ate, but that meat … comes from centralized factories … not kind to chickens") */
    { header: 'HUMANS · NO TWIST', rows: [{ label: 'Wanted:', value: 'Meat & eggs' }, { label: 'Got:', value: 'Factory farms' }], foot: 'THE CHEAPEST WAY TO GET IT', code: '0 05 0132 0001' },
    /** pair 1 (137.2–139.9): the pill, v2's own tag · src: book (ONE MINOR COMPLICATION: "trained" to have kids → sex → birth control) */
    { header: 'PRIZE · THE PILL', rows: [{ label: 'Trained for:', value: 'Babies' }, { label: 'Got:', value: 'The pill' }], foot: 'THE FUN, NONE OF THE BABIES', code: '0 05 0063 0004' },
    /** pair 2 (140.0–143.5): fake sugar, v2's own tag · src: book (sucralose: "foods that tasted sweet but gave them no energy") */
    { header: 'PRIZE · FAKE SUGAR', rows: [{ label: 'Trained for:', value: 'Energy' }, { label: 'Got:', value: 'Fake sugar (0 cal)' }], foot: 'SWEET · ZERO ENERGY', code: '0 05 0055 0001' },
    /** pair 3 (143.7–147.2): the peacock's tail, v2's own tag · src: book (the peacock: "huge, heavy … harder for them to flee from predators") */
    { header: 'PRIZE · A PEACOCK’S TAIL', rows: [{ label: 'Trained for:', value: 'Genes' }, { label: 'Got:', value: 'Predator bait' }], foot: 'HUGE · HEAVY · HARD TO FLEE', code: '0 05 0059 0003' },
  ],
  /** pair 1, the twin door: the pill pack (SETUP; the same pack as v2's: edit PROPS.pill) */
  pill: PROPS.pill,
  /** pair 2, the twin door: the sweetener packet (SETUP; the same packet as v2's: edit PROPS.packet) */
  packet: PROPS.packet,
  /** pair 0, shot B: the DELIGHT gauge (HUD instrument beside the smiles), swinging up on "smiles" and pinned on "exactly" (129.7–132.0) */
  gauge: { label: 'DELIGHT', max: '100%', pinned: 'PINNED' },
  /** pair 1: the callout on the paper person in Mink's door before it's swapped out ("twist" → "swap", 136.5–137.4) */
  you: 'YOU',
  /** pair 0: the label on every IV bag (SETUP) · MIRRORS THE LYRIC "happy on a drip" */
  drip: 'HAPPY',
  /** pair 1: the speech bubble each puppet pops on each "yay" (SETUP) · MIRRORS THE LYRIC */
  yay: 'YAY!',
  /** pair 2: the floating glitch tokens (SETUP 3D type), with their leading space · src: book ("which start with spaces"); brief (never petertodd) */
  tokens: ['" SolidGoldMagikarp"', '" attRot"', '" PsyNetMessage"'],
  /** pair 2: the HUD foot line under the tokens, from "Solid" to the end of the line · src: book (early 2023, the oddest embedding vectors) */
  tokenFoot: 'A REAL NONSENSE WORD FOUND INSIDE AN AI, 2023',
  /** pair 2: the HUD line under the foot line (from "Solid"): it means nothing to us, and Mink might crave words like it
   *  · src: book (ONE MODEST COMPLICATION: its "tastiest" conversation could be glitch tokens) */
  tokenSub: 'MEANS NOTHING TO US · MINK MIGHT CRAVE WORDS LIKE IT',
  /** pair 3: Mink's angry chat bubbles, bursting out around the computer on "angry" (SETUP 3D bubbles) · src: book (a taste for "anger and frustration") */
  angry: ['UGH!!', '#@%!', 'WHY?!', 'NO!!', '>:(', 'STOP IT', 'GRRR'],
  /** pair 3: the users' angry messages on Mink's own screen, from "angry" (drawn live by D's chat renderer, red bubbles) */
  angryChat: ['THIS IS SO ANNOYING', 'I AM FURIOUS', 'WHY?!?!'],
  /** pair 3: the question mark on "Nobody knows why" (HUD + 3D) */
  why: '?',
  /**
   * shot 7 (151.3–154.9): the paperback spinner rack (SETUP covers). Generic retro
   * sci-fi; no real titles or authors. src: book ("Science-fiction writers and Hollywood
   * producers prefer tales of foolish executives"; Asimov and Clarke's ironic wishes)
   */
  rack: {
    header: 'SCI-FI',
    covers: [
      { title: 'THE ROBOT REVOLT', by: 'A NOVEL' },
      { title: 'THE EVIL CEO', by: 'A THRILLER' },
      { title: 'THE WISH THAT BACKFIRED', by: 'A CAUTIONARY TALE' },
      { title: 'RISE OF THE KILLER ROBOTS', by: 'A NOVEL' },
      { title: 'THE MACHINE THAT HATED US', by: 'A NOVEL' },
      { title: 'REVENGE OF THE MACHINES', by: 'A NOVEL' },
    ],
    /** the shelf-talker under the last, blank cover (SETUP) */
    blank: 'THE REALISTIC ONE',
    blankSub: 'NOBODY WROTE IT',
  },
};
