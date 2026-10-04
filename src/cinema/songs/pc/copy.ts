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

/**
 * THE CONTROL ROOM's own words (heroes/pc-room.ts; on screen in every section that builds the room).
 * Engraved white-core plates, condensed caps. Panel legends say what each instrument is (src: storyboard).
 */
export const PC_ROOM = {
  /** the fascia's section plates, left to right, one per 0.9 m cabinet (14; the two middle ones are covered by UNIT 4) */
  sections: [
    'FEEDWATER', 'TURBINE 7', 'POWER RECORD', 'BRAKE RODS', 'ROD POSITIONS', 'SPARK DISPLAY',
    '', '', 'CURSE LAMPS', 'CURSE LAMPS', 'INSPECTION', 'PUMPS', 'STEAM DRUMS', 'TURBINE 8',
  ],
  /** small meter legends on the filler cabinets (cycled) */
  meters: ['FLOW', 'PRESSURE', 'LEVEL', 'TEMP', 'PUMP A', 'PUMP B', 'STEAM', 'VOLTS', 'AMPS', 'FEED', 'DRUM', 'TURBINE'],
  /** under the strip-chart recorder */
  chartPlate: 'POWER RECORD',
  /** under the rod board (the brake rods; the song's word for control rods) */
  rodsPlate: 'BRAKE ROD POSITIONS',
  /** under the CRT */
  crtPlate: 'SPARK DISPLAY',
  /** under the specimen window (v3: the grown mind behind glass) */
  specimenPlate: 'INSPECTION WINDOW',
  /** the rod levers' plate on the desk */
  leversPlate: 'BRAKE RODS · RAISE / LOWER',
  /** the safety poster on the far wall by the door (the room's deadpan: everyone wanted it safe) */
  poster: { title: 'SAFETY FIRST', line: 'FOLLOW THE RULES. EVERY TIME.', foot: 'PLANT SAFETY OFFICE · POSTER No. 14' },
};

/**
 * INTRO (0–35.7 s): the hall wakes; the date; UNIT 4; everybody wanted it safe; it blew up anyway; the four
 * curse lamps; the AI twin slides in; WORSE. (The curse lamps, the sign and the stamp read SHARED.curses.)
 */
export const PC_INTRO = {
  /** S1–S2 (0–14.4): the tear-off calendar on the far wall; page 25 tears away on "twenty-sixth" (src: brief, 26 April 1986; 26 April 1986 was a Saturday) */
  calendar: { month: 'APRIL', day: '26', prevDay: '25', year: '1986', weekday: 'SATURDAY', prevWeekday: 'FRIDAY' },
  /** S4 (19.0–21.4): the operator's log on the clipboard: who wanted it safe, typed on as he says it (src: book, Ch. 10; SHARED.room.wantedSafe are the typed lines) */
  log: {
    header: "OPERATOR'S LOG",
    unit: 'UNIT 4 · 26 APRIL 1986',
    who: ['LEADERS', 'ENGINEERS', 'CREW'],
  },
};

/**
 * V1 (35.7–79.1 s): curse one, speed. Everything typed here is the CRT's own phosphor text (Martian Mono on the
 * tube) unless a comment says otherwise. Numbers are whole sparks (SHARED.sparks), never percentages.
 */
export const PC_V1 = {
  /** the CRT's banner line, top left of every screen */
  banner: 'SPARK MONITOR · UNIT 4',
  /** S2 (43.5–53.3): one atom splits; its sparks split more (src: book, the curse of speed) */
  chain: {
    atom: 'AN ATOM SPLITS',
    sparks: 'SPARKS',
    each: 'EACH SPARK SPLITS ANOTHER ATOM',
    /** the step counter: one generation of sparks takes about a millionth of a second (src: brief, microseconds) */
    step: (n: number) => `STEP ${n}`,
    elapsed: (n: number) => `${n} MILLIONTH${n === 1 ? '' : 'S'} OF A SECOND`,
  },
  /** S4 (55.3–59.1): the ledger, 100 × 100 sparks; 65 of them slow (src: book, 0.65% delayed) */
  ledger: { title: (n: string) => `${n} SPARKS` },
  /** S5 (59.1–63.8): fast fly at once, slow hang for seconds (src: book, delayed neutrons) */
  burst: { wait: 'THAT WAIT IS OUR TIME TO STEER' },
  /** S6–S8 (63.8–77.5): this round's sparks make the next round's (src: brief, our arithmetic matching the book) */
  rounds: {
    now: 'THIS ROUND',
    next: 'NEXT ROUND',
    holds: 'IT HOLDS',
    creeps: 'CREEPS UP SLOWLY',
    without: 'WITHOUT THE 65 SLOW ONES',
    dies: 'IT DIES OUT',
    keeps: 'IT KEEPS GOING',
    back: 'WITH THEM BACK',
  },
  /** S9 (77.5–80.1): it doubles faster than a blink (src: book, doubling in milliseconds) */
  blink: 'FASTER THAN A BLINK',
};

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

/**
 * THE OPERATING MANUAL (sections/def-manual.ts; SETUP: reload to see edits). Open on the desk under the gauges
 * in DEF and the HOOK's math shot: an offset-printed, two-colour (black and red) binder spread on yellowed
 * paper. Right page = § 4.2 PROMPT CRITICAL (the definitions, DEF); left page = the figures and TABLE 4-1,
 * the arithmetic of where the line is (the HOOK's "the math tells you where that line is").
 * src: book Ch. 10 (prompt neutrons are released at once; delayed are 65 in 10,000; at 10,065 the fast
 * ones alone keep it going); the brief's arithmetic (10,006 − 65 = 9,941 dies; 10,065 − 65 = 10,000 holds);
 * the footnote paraphrases the book's own apology to physicists (endnote 6).
 */
export const MANUAL = {
  /** running heads and folios (both pages) */
  book: 'OPERATING MANUAL · UNIT 4',
  chapter: '4 · THE CHAIN REACTION',
  folioL: '4–6',
  folioR: '4–7',
  /** RIGHT PAGE · DEF "That's called prompt critical." (the heading is SHARED.define.term) */
  section: '§ 4.2',
  lead: 'WHAT THE TWO WORDS MEAN',
  /** "Prompt, as in right now." row 1 is SHARED.define.prompt; its small print: */
  promptNote: 'THE FAST SPARKS: EACH ONE SPLITS THE NEXT ATOM IN A MILLIONTH OF A SECOND. THEY DO NOT WAIT.',
  /** "Critical, as in it won't stop." row 2 is SHARED.define.critical; its small print: */
  criticalNote: 'EVERY ROUND MAKES MORE SPARKS THAN THE ROUND BEFORE, SO IT KEEPS ON GROWING BY ITSELF.',
  /** the red warning box (src: book: at 100.65% the cascade no longer needs the delayed neutrons) */
  warnTitle: 'WARNING',
  warn: 'AT 10,065 PER 10,000 THE FAST SPARKS KEEP IT GOING ON THEIR OWN. IT NO LONGER WAITS FOR THE SLOW ONES, AND NOBODY CAN STEER IT.',
  /** the footnote (src: book endnote 6, paraphrased) */
  footnote: '* PHYSICISTS WRITE THIS AS 1.0065. THIS MANUAL COUNTS WHOLE SPARKS PER 10,000 SO THE DIFFERENCE SHOWS. APOLOGIES TO THE PHYSICISTS.',
  /** LEFT PAGE · the figures */
  fig1: 'FIG. 4-3 · PROMPT',
  fig1Gap: 'A MILLIONTH OF A SECOND',
  fig1Slow: 'SLOW SPARK: WAITS SECONDS',
  fig2: 'FIG. 4-4 · CRITICAL',
  fig2More: 'AND SO ON',
  /** LEFT PAGE · TABLE 4-1, the arithmetic (HOOK "the math tells you where that line is") */
  table: 'TABLE 4-1 · WHERE THE LINE IS',
  cols: ['10,000 SPARKS MAKE', 'TAKE AWAY THE 65 SLOW', 'WHAT HAPPENS'],
  rows: [
    ['10,006', '9,941', 'DIES WITHOUT THE SLOW ONES, SO IT WAITS FOR THEM: SLOW AND STEERABLE'],
    ['10,065', '10,000', 'THE FAST ONES ALONE KEEP IT GOING: PROMPT CRITICAL'],
  ],
  /** the red rule printed under the table */
  redLine: 'THE RED LINE: 10,065',
  /** the slide rule's small print */
  rule: '25 CM · LOG LOG',
};

/**
 * DEF · ≈79.1–92.8 (sections/def.ts; edit map: EDIT.md › B). The engineer defines the term on the
 * manual (MANUAL above), lights curse two on A's panel (SHARED.curses), and walks up to THE GAUGE.
 */
export const DEF = {};

/**
 * HOOK · ≈92.8–117.0 (sections/hook.ts; shots in hook-shots.ts; edit map: EDIT.md › B).
 * THE GAUGE sings; everything happens on the instrument (its readings come from the song's numbers:
 * 10,000 → 10,006 SAFE, → 10,065 GONE; src: book, Fermi's 100.06% and prompt critical at 100.65%).
 */
export const HOOK = {
  /** HAIR ("A hair between safe and gone."): the names under the two set-point flags; the bracket between them is SHARED.sparks.hair */
  safeFlag: 'SAFE · 10,006',
  goneFlag: 'GONE · 10,065',
};

/**
 * FINAL · ≈235.6–261.7 (sections/final.ts; shots in hook-shots.ts). The hook again in v3's dark room, then the
 * pull-back to the AI MIND twin (its title is SHARED.gauge.aiTitle).
 */
export const FINAL = {
  /** F-PULL ("But nobody knows the line for an AI mind."): the callout on the twin, once it settles (src: book Ch. 10's
   *  synthesis: nobody knows where the margin lies for AI; never a number for it) */
  noLine: 'NO RED LINE',
  nobody: 'NOBODY KNOWS WHERE IT GOES',
  /** …and, in 9:16 (where both dials are small), the reactor's own tag beside it on "line" (src: book Ch. 10 fn iii:
   *  Fermi knew exactly where the threshold was, in advance; its sub-line is SHARED.gauge.inAdvance) */
  redLine: 'RED LINE · 10,065',
};

// ============================================================== C · V2 (builder C)

/** THE CORE CUTAWAY (heroes/pc-core.ts): the words on the model itself (on screen whenever the model is) */
export const PC_CORE = {
  /** the engraved brass plate on the plinth's front */
  plinth: 'REACTOR CORE · CUTAWAY MODEL',
  plinthSub: 'GRAPHITE · FUEL CHANNELS · COOLING WATER · BRAKE RODS',
};

/** V2 · 115.7–146.2 · curse three (it feeds itself) and curse four (complications). Tags are engraved museum plates
 *  wired to a part of the core cutaway; the manual's plates are two-colour offset print (black and red). */
export const V2 = {
  // S2 WATER · "In this reactor, the cooling water was a brake." (src: book, curse 3 and footnote v: with graphite
  // present, water absorbs sparks on net, so here it slows the reaction; in other designs it's the opposite)
  water: { title: 'COOLING WATER', sub: 'IN THIS REACTOR: A BRAKE · IT SWALLOWS SPARKS' },
  // "Run too hot, the water boils away."
  boils: { title: 'TOO HOT: IT BOILS AWAY', sub: 'WATER TURNS TO STEAM' },
  // "The brake is gone, so it runs hotter still," (src: book: boiling off the water makes the reaction go up)
  gone: { title: 'BRAKE: GONE', sub: 'STEAM SWALLOWS ALMOST NO SPARKS' },
  hotter: { title: 'MORE SPARKS · HOTTER', sub: 'SO MORE WATER BOILS…' },
  // S3 FIRE · the manual's cartoon "like a fire that switches off the sprinklers."
  fire: {
    head: 'OPERATING MANUAL · UNIT 4',
    page: '4-17',
    fig: 'FIG. 3',
    title: 'IT FEEDS ITSELF',
    valve: 'SPRINKLERS',
    on: 'ON',
    off: 'OFF',
    loop: ['HOTTER', 'WATER BOILS', 'LESS BRAKE', 'HOTTER STILL'],
    /** the footnote, in the manual's own voice (src: brief: "fire" means more reaction, not flames) */
    note: '"FIRE" HERE MEANS MORE CHAIN REACTION, NOT FLAMES.',
  },
  // S5 RODS · "To stop it, you lower rods that swallow sparks. Brake rods. Push them in, and it goes dark." (src: book: control rods absorb neutrons)
  rods: { title: 'BRAKE RODS', sub: 'THEY SWALLOW SPARKS' },
  dark: { title: 'ALL THE WAY IN: DARK', sub: 'NO SPARKS LEFT' },
  // S6 TIP · "But each rod had a tip on the end that speeds it up." (src: book: the rods ended in graphite that enhanced the reaction)
  absorber: { title: 'BRAKE', sub: 'SWALLOWS SPARKS' },
  tip: { title: 'SPEED-UP TIP', sub: 'IT MAKES MORE SPARKS, NOT FEWER' },
  // S7 PAPER · "Clever on paper: once they're all the way down, they brake even harder." (src: book: "on paper, this
  // made the control rods even more effective… Clever? They probably thought so.")
  paper: {
    head: 'OPERATING MANUAL · UNIT 4',
    page: '6-02',
    fig: 'FIG. 7',
    title: 'THE BRAKE ROD',
    out: 'PULLED OUT',
    down: 'ALL THE WAY DOWN',
    tipLabel: 'SPEED-UP TIP',
    brakeLabel: 'BRAKE',
    harder: 'BRAKES EVEN HARDER',
    stamp: 'APPROVED ON PAPER',
  },
  // S8 SLAM · "But slam them down fast to make it stop, and the first thing down is the speed-up tip." (src: book:
  // lowering the rods first pushed the graphite in, enhancing the reaction)
  slam: { title: 'SLAMMED DOWN FAST', sub: 'TO MAKE IT STOP' },
  first: { title: 'FIRST IN: THE SPEED-UP TIP', sub: 'MORE SPARKS, NOT FEWER' },
};

// ============================================================== D · BUILD + DROP (builder D)

/**
 * BUILD + THE DROP · 146.2–191.2 (sections/build.ts; edit map: EDIT.md › D).
 * That night, told with what's in the room: the shift's clipboard, the core
 * cutaway, the rod board, the strip-chart, the four curse lamps, the guarded
 * EMERGENCY STOP, a rod clock beside a millisecond counter, a plate from the
 * operating manual, then the drop (the core white-hot, the lid turning over,
 * the room's lights failing). The night's numbers are SHARED.night (src: book
 * Ch. 10; brief › Facts: three aborted tests, eight rods against a minimum of
 * fifteen, about eighteen seconds, xenon at the TOP, the hot spot at the
 * bottom). SETUP = drawn into a texture at load (reload to see edits).
 */
export const BUILD = {
  /**
   * S1 CLIPBOARD ("That night, a safety test.") and S3 ("…failed three times.
   * Nobody wants a fourth."): the shift's test sheet on the clipboard. SETUP
   * apart from the strike-throughs and the stamp, which are drawn on the word.
   */
  sheet: {
    /** the printed form's header strip */
    form: 'UNIT 4 · CONTROL ROOM · TEST PROGRAMME',
    /** the big typed title is SHARED.night.test; this is the line under it (src: brief › Facts, outside the book: the test checked whether the spinning-down turbine could keep the cooling pumps running in a blackout) */
    what: 'CAN THE COOLING PUMPS KEEP RUNNING IN A BLACKOUT?',
    /** the date box (SHARED.room.date fills it) */
    dateLabel: 'DATE',
    /** the attempts box: three typed rows, struck through one by one on "three times" (src: book: aborted three times) */
    attemptsLabel: 'ATTEMPTS',
    attempts: ['ATTEMPT 1 ........ CALLED OFF', 'ATTEMPT 2 ........ CALLED OFF', 'ATTEMPT 3 ........ CALLED OFF'],
    /** the red rubber stamp on "fourth" is SHARED.night.attempt; the line it lands on */
    attempt4: 'ATTEMPT 4 ........',
    /** the blank remarks box at the foot of the sheet (the rods' rule is on the rod board, SHARED.night.rule) */
    remarksLabel: 'REMARKS',
  },
  /** S2 CORE ("The reactor's stalling."): the cutaway's placards (src: book: xenon, a by-product that swallows neutrons, piled at the TOP; the reaction ran hotter at the bottom; endnote 12) */
  stall: {
    xenon: 'XENON: A LEFTOVER THAT SWALLOWS SPARKS',
    bottom: 'STILL BURNING DOWN HERE',
  },
  /** S4–S6 ROD BOARD ("So they pull out brake rods…" → "They leave eight."): the key under the dials and the warning lamp that lights below the rule (the counter and the rule are SHARED.night.rodsIn / rule / left) */
  rods: {
    key: 'ONE DIAL = ONE BRAKE ROD',
    keyIn: 'IN',
    keyOut: 'PULLED OUT',
    below: 'BELOW THE RULE',
  },
  /** S7 CLIMBING ("The power's climbing. Climbing. Climbing."): the strip-chart's printed paper, and the caption when all four curse lamps burn together (src: book: the four curses compounded) */
  chart: {
    title: 'REACTOR POWER',
    high: 'HIGH',
    low: 'LOW',
    allFour: 'ALL FOUR CURSES AT ONCE',
  },
  /** S9 RACE ("The brake rods take eighteen seconds to come down."): the split timer, a rod clock beside a millisecond counter (src: book: rods take about eighteen seconds; doubling in milliseconds). The clock's big figure is SHARED.night.rodClock */
  timer: {
    clock: 'BRAKE RODS COMING DOWN',
    clockUnit: 'SECONDS',
    counter: 'THE CHAIN REACTION',
    counterUnit: 'MILLISECONDS',
    /** the plaque under both (the punchline of the speed curse) */
    plaque: 'HUMAN TIME  ·  REACTOR TIME',
  },
  /** S10 TIPS ("And the speed-up tips go down first, right where it's hottest."): the cutaway's placards (src: book: lowering the rods pushed the graphite into the bottom first, where it was already hottest) */
  tips: {
    tip: 'SPEED-UP TIPS: IN FIRST',
    hot: 'HOTTEST HERE',
  },
  /** S11 PLATE ("A brake that hits the gas."): a plate from the operating manual, two-colour offset (src: storyboard › Build; book: the brake's first effect was to speed it up) */
  plate: {
    fig: 'FIG. 14 · THE EMERGENCY BRAKE, AS BUILT',
    pedal: 'BRAKE',
    gauge: 'GAS',
    caption: 'PRESS THE BRAKE. THE FIRST THING IT DOES IS SPEED UP.',
    folio: 'OPERATING MANUAL · UNIT 4',
    page: '214',
  },
};

// ============================================================== E · V3 + OUTRO (builder E)

/**
 * VERSE 3 · 190.8–235.6 · CHECK THE AI FOR CURSES (sections/v3.ts; edit map: EDIT.md › E).
 * The dark room after the drop: the REACTOR panel's lamps burn steady and dumb, the AI twin
 * powers up beside it, and each of the AI's four lamps lights with its WORSE tile on its sung
 * question. Every curse is then shown with something in the room: the CRT races a spark chain
 * against a chip, the strip-chart draws apes to the skies, a blueprint draws a bigger machine,
 * the inspection window holds the grown mind, and a hand goes past the brake-rod levers to OFF.
 * The lamp names and the tiles are SHARED.curses (A's room draws them). SETUP = drawn into a
 * texture at load (reload to see edits); the rest is drawn every frame.
 */
export const V3 = {
  /**
   * S1 DUMB (190.8–198.4: "A reactor can't think…", "It never made itself hotter on purpose,",
   * "never told the crew that everything was fine."): two typed slips taped into the REACTOR panel's
   * empty column (where the AI twin has its WORSE tiles), one per line: question, then the answer in
   * red (src: book, lesson 3: overheating reactors don't redesign themselves or fool their operators
   * into complacency; the reactor got hotter by physics, curse three, not by a plan). SETUP.
   */
  dumb: {
    hotter: { q: 'HOTTER ON PURPOSE?', a: 'NO. JUST PHYSICS.' },
    fine: { q: 'TOLD THE CREW "ALL FINE"?', a: 'NO. ITS LAMPS TOLD THE TRUTH.' },
  },
  /**
   * S3 RACE (201.5–204.5: "It runs on chips even faster than a chain reaction."): the CRT, two
   * traces. Top: the spark chain (v1's), one step a millionth of a second. Bottom: a chip
   * switching, a billionth of a second a switch (src: book, lesson 1: transistors switch even
   * faster than neutrons multiply; a chip's clock ticks billions of times a second). Shown
   * slowed down: one spark step ≈ 0.8 s on screen ≈ a million times slower.
   */
  race: {
    sparks: 'SPARKS',
    sparkStep: 'ONE STEP: A MILLIONTH OF A SECOND',
    steps: 'STEPS',
    chip: 'AI CHIP',
    chipStep: 'ONE SWITCH: A BILLIONTH OF A SECOND',
    switches: 'SWITCHES',
    slowed: 'SHOWN ABOUT A MILLION TIMES SLOWER',
    verdict: '1,000 SWITCHES FOR EVERY SPARK STEP',
  },
  /**
   * S4 CHART (205.4–216.8: "For millions of years, apes got by." → "Nobody knows where it lies."):
   * the strip-chart recorder's paper (A's recorder; E draws the paper). Two pens: blue = how smart,
   * red = what they can do. The printed legend is fixed over the paper; the rest is pencil and pen
   * notes that ride the paper down (src: book, lesson 2: hominids wandered for millions of years,
   * then a little smarter set off agriculture → writing → science → spacecraft; the margin between a
   * profitable office worker and explosive progress is narrow, and nobody knows where it lies).
   */
  chart: {
    legend: { blue: 'BLUE PEN · HOW SMART', red: 'RED PEN · WHAT THEY CAN DO' },
    scaleLow: 'LESS',
    scaleHigh: 'MORE',
    /** pencilled on the paper beside the flat lines, oldest first */
    years: ['3 MILLION YEARS AGO', '2 MILLION YEARS AGO', '1 MILLION YEARS AGO'],
    apes: 'APES GET BY',
    little: 'A LITTLE SMARTER',
    climb: ['FARMS', 'WRITING', 'SCIENCE', 'SKIES'],
    /** the grease-pencil marks on the glass: the subject, then the two marks a hair apart (pc-gauge's AI dial
     *  uses the same words) */
    ai: 'AI',
    helper: 'HANDY HELPER',
    takesOff: 'TAKES OFF ON ITS OWN',
    step: 'THAT SMALL A STEP',
    where: 'WHERE?',
    nobody: 'NOBODY KNOWS',
  },
  /**
   * S5 PLANS (218.6–223.6: "A smart enough AI could build a smarter one, and that one, a smarter
   * one still."): blueprints the machines draw (cyanotype: white line on Prussian blue). Each sheet
   * has a stencilled title block (src: book, lesson 3: self-amplification; a smart enough AI could
   * improve itself, then the improved one again).
   */
  plans: {
    names: ['AI No. 1', 'AI No. 2', 'AI No. 3'],
    drawnBy: 'DRAWN BY',
    subject: 'SUBJECT',
    /** what each sheet's subject line says, per sheet (sheet k is drawn by machine k, of machine k + 1) */
    subjects: ['A SMARTER ONE', 'A SMARTER ONE STILL'],
    scale: 'SCALE: N.T.S.',
    sheet: (k: number) => `SHEET ${k} OF ?`,
    caption: 'IT DRAWS THE NEXT ONE',
    /** under each dashed outline of an older machine drawn beside the new one, so the size reads */
    forScale: 'FOR SCALE',
    /** the dimension arrow from the older machine's height up to the new one's, per sheet */
    dim: ['SMARTER', 'SMARTER STILL'],
    /** the printed notes on every sheet (the last is `caption`) */
    notesHead: 'NOTES',
    notes: ['MORE ARMS.', 'A BIGGER BRAIN.'],
  },
  /**
   * S6 SPECIMEN (224.7–230.4: "Nobody built it piece by piece. It was grown, billions of numbers
   * nobody can read."): No. 03's grown organism behind the inspection window's glass (A's room),
   * with the house UNDERSTOOD readout (src: book, lesson 4 and Ch. 2: hundreds of billions of
   * weights; AI is grown, not crafted; the No. 03 callback is endorsed in the brief).
   */
  grown: {
    /** the typed museum label at the specimen's foot (SETUP): its title, then the wiring line (read on "piece by
     *  piece"), then the UNDERSTOOD line in red */
    cardTitle: 'SPECIMEN: AI',
    plate: 'WIRING DIAGRAM: NONE',
    understood: 'UNDERSTOOD',
    value: '0.000%',
    /** the callout on the organism on "billions of numbers nobody can read" */
    numbers: 'BILLIONS OF NUMBERS',
    unread: 'NOBODY CAN READ THEM',
  },
  /**
   * S7 OFF (230.4–235.6: "So when it starts acting strange, don't pull the brake rods out. Shut it
   * down."): a callout while the grown mind flickers, then the hand passes the levers and throws
   * OFF (the switch's own plate is SHARED.room.off) (src: book, the extra lesson: shut it down the
   * moment its behaviour looks strange).
   */
  off: {
    /** the callout on the organism while it stutters, and its answer on "don't" */
    strange: 'ACTING STRANGE',
    rule: 'SHUT IT DOWN',
    /** S7b: the small engraved line on the OFF switch's escutcheon, over the big OFF (SHARED.room.off): what it switches */
    power: 'AI · MAIN POWER',
  },
};

/**
 * OUTRO · 261.7–292 · AS SAFE AS A TEAKETTLE (sections/outro.ts; edit map: EDIT.md › E).
 * A page of a hardware catalogue under a warm kitchen lamp: a steel engraving of a stove-top kettle
 * that whistles with the geiger clicks, captioned with the boast (SHARED.teakettle: the book's role,
 * never a name), then the end card printed on the same page (SHARED.endCard), held to the last frame.
 * SETUP (reload to see edits).
 */
export const OUTRO = {
  /** the catalogue's running head and folio (medium-native: a trade catalogue plate) */
  head: 'DOMESTIC WARES',
  folio: 'PLATE 14',
  /** the engraved figure's caption, and its one-line catalogue blurb (src: storyboard › Outro) */
  fig: 'FIG. 14. STOVE-TOP KETTLE, WHISTLING.',
  blurb: 'IT WHISTLES WHEN IT BOILS.',
};
