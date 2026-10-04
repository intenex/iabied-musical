/**
 * EVERY WORD ON SCREEN in No. 14 "Prompt Critical" (Cinema, video id `pc-3d`),
 * grouped by builder, then section, then shot. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/prompt-critical/score.ts and
 * public/timing/prompt-critical.json), debug strings, shader code, colours. No
 * credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–13): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/14-prompt-critical.md
 * and its checked Facts, "storyboard" = docs/storyboard-14.md, "book" = Ch. 10
 * "A Cursed Problem", NUCLEAR REACTORS; the teakettle is Ch. 12). Numbers are
 * whole sparks per 10,000, never percentages, as in the song.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the room, the
 * sparks), B (def, hook, final, the gauge), C (v2, the core), D (build and the
 * drop), E (v3, outro). Inside a block, one export per section or hero in film
 * order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 14 · PROMPT CRITICAL',
  /** the room (src: book; the brief's Facts) */
  room: {
    unit: 'UNIT 4',
    date: '26 APRIL 1986',
    /** "Everybody wanted it safe." (src: book: leaders ordered it, engineers feared for careers, the crew's lives were on the line) */
    wantedSafe: ['ORDERS: DO NOT EXPLODE', 'CAREERS ON THE LINE', "THE CREW'S LIVES ON THE LINE"],
    emergencyStop: 'EMERGENCY STOP',
    off: 'OFF',
  },
  /** the four curse lamps and their AI twin (src: book, the four curses and the lessons) */
  curses: {
    caption: 'FOUR THINGS THAT MAKE A MACHINE HARD TO CONTROL',
    reactorPanel: 'REACTOR',
    aiPanel: 'AI',
    lamps: ['SPEED', 'NARROW MARGINS', 'FEEDS ITSELF', 'COMPLICATIONS'],
    worse: 'WORSE',
    /** the fifth tag on the AI panel (src: book, lesson 3: reactors don't redesign themselves or fool their operators) */
    aiExtra: 'CAN THINK · CAN PLAN · CAN LIE',
    reactorExtra: "CAN'T THINK · CAN'T PLAN · CAN'T LIE",
  },
  /** the sparks (src: book: 0.65% of neutrons are delayed; the brief's arithmetic) */
  sparks: {
    per: 'SPARKS PER 10,000',
    total: '10,000',
    slowCount: '65',
    slowLabel: '65 IN 10,000 ARE SLOW',
    fastLabel: 'FAST: A MILLIONTH OF A SECOND',
    slowWait: 'SLOW: SECONDS',
    steady: { n: '10,000', label: 'STEADY' },
    safe: { n: '10,006', label: 'SAFE', withoutSlow: '9,941', note: 'WAITS FOR THE SLOW ONES' },
    gone: { n: '10,065', label: 'GONE', withoutSlow: '10,000', note: 'THE FAST ONES ALONE' },
    hair: '59 IN 10,000',
  },
  /** THE GAUGE (src: book; Fermi calculated the line in advance, footnote iii) */
  gauge: {
    title: 'SPARKS PER 10,000',
    safe: 'SAFE',
    gone: 'GONE',
    redLine: 'PROMPT CRITICAL',
    inAdvance: 'CALCULATED IN ADVANCE',
    aiTitle: 'AI MIND',
  },
  /** prompt critical, defined (src: song; the book's term) */
  define: { term: 'PROMPT CRITICAL', prompt: 'PROMPT = RIGHT NOW', critical: "CRITICAL = IT WON'T STOP" },
  /** the night (src: book; the brief's Facts: three aborted tests, eight rods against a minimum of fifteen, about eighteen seconds) */
  night: {
    test: 'SAFETY TEST',
    attempt: 'ATTEMPT 4',
    rodsIn: 'RODS IN',
    rule: 'RULE: KEEP AT LEAST 15 IN',
    left: '8',
    rodClock: '18 s',
    stalling: 'STALLING',
  },
  /** the outro (src: book Ch. 12: the RBMK's lead scientific consultant; never a name, never "chief designer" on screen) */
  teakettle: { caption: 'THE REACTOR\'S LEAD SCIENTIFIC CONSULTANT:', quote: '"AS SAFE AS A TEAKETTLE."' },
  /** the end card (legible for at least 4.5 s to the last frame) */
  endCard: {
    line1: 'A REACTOR HAS A RED LINE.',
    line2: 'NOBODY KNOWS WHERE AN AI MIND\'S IS.',
    next: 'continued in No. 15 · LEAD INTO GOLD',
    title: 'PROMPT CRITICAL · No. 14',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

// ============================================================== B · DEF + HOOK + FINAL (builder B)

/**
 * THE GAUGE's own engraved and printed words (heroes/pc-gauge.ts; SETUP:
 * reload to see edits). Its numbers (the nixies, the dial's scale 9,000 –
 * 11,000, the red line at 10,065) come from the readings the sections give it.
 */
export const PC_GAUGE = {
  /** the engraved title plate over the nixies: the reactor's, and the twin's (blue plate) */
  title: SHARED.gauge.title,
  aiTitle: SHARED.gauge.aiTitle,
  /** printed on the dial face under the hub */
  dialUnit: 'SPARKS PER 10,000',
  /** the AI twin's dial: the same counting (storyboard: "same digits, same creep") */
  aiUnit: 'SPARKS PER 10,000',
  /** printed along the scale's two halves (src: book: below 100% a chain reaction peters out, above it cascades) */
  diesOut: 'DIES OUT',
  grows: 'GROWS',
  /** the AI twin's two halves (src: book's lesson 2; the same words as v3's chart marks) */
  aiLow: 'HANDY HELPER',
  aiHigh: 'TAKES OFF',
  /** the instrument maker's small print (panel meters print their accuracy class) */
  maker: 'TYPE NK-4 · CLASS 0.5',
  /** the engraved plates under the two lamps */
  lampSafe: SHARED.gauge.safe,
  lampGone: SHARED.gauge.gone,
};

// ============================================================== C · V2 (builder C)

/** THE CORE CUTAWAY (heroes/pc-core.ts): the words on the model itself (on screen whenever the model is) */
export const PC_CORE = {
  /** the engraved brass plate on the plinth's front */
  plinth: 'REACTOR CORE · CUTAWAY MODEL',
  plinthSub: 'GRAPHITE · FUEL CHANNELS · COOLING WATER · BRAKE RODS',
};

// ============================================================== D · BUILD + DROP (builder D)

// ============================================================== E · V3 + OUTRO (builder E)
