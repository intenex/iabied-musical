/**
 * EVERY WORD ON SCREEN in No. 13 "First Try" (Cinema, video id `try-3d`),
 * grouped by builder, then section, then shot. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/first-try/score.ts and
 * public/timing/first-try.json), debug strings, shader code, colours. No
 * credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–12): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/13-first-try.md
 * and its checked Facts, "storyboard" = docs/storyboard-13.md, "book" = Ch. 10
 * "A Cursed Problem").
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, pre, the page, the
 * gap, the counters), B (ch1, ch2, the chorus kit), C (v2), D (v3), E (br,
 * final). Inside a block, one export per section or hero in film order, with a
 * comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 13 · FIRST TRY',
  /** THE GAP (src: book Ch. 10, the opening) */
  gap: { before: 'BEFORE', after: 'AFTER' },
  /** the TRIES counters: the left one rolls, the right one never moves */
  tries: {
    left: 'TRIES',
    right: 'TRY 1 OF 1',
    rightFinal: 'TRY 1 OF 1 · RETRIES 0',
    countIn: 'THE ONLY SECOND TRY IN THIS SONG',
  },
  /** the notebook's printed header, filled in deadpan (A's page) */
  header: { project: 'PROJECT: EVERYTHING', witnessed: 'WITNESSED BY: NOBODY, IF IT GOES WRONG' },
  /** the copier's display (B's kit) */
  copier: { left: 'COPIES: ∞', right: 'COPIES: 1' },
  /** the probes' facts, exactly as the brief's checked Facts (src: book Ch. 10; brief › Facts) */
  probes: {
    observer: { name: 'MARS OBSERVER', year: '1992', cost: '$813M', cause: 'PROBABLE CAUSE: A SLOW FUEL LEAK, THEN A RUPTURE' },
    climate: { name: 'MARS CLIMATE ORBITER', year: '1999', cost: '$327M', cause: 'CAUSE: UNIT MIX-UP (POUND-SECONDS vs NEWTON-SECONDS)' },
    polar: { name: 'MARS POLAR LANDER', year: '1999', cost: '$110M', cause: 'PROBABLE CAUSE: LEG VIBRATION; IT THOUGHT IT HAD LANDED' },
    viking: { name: 'VIKING 1 LANDER', year: '1976', cost: '$610M (1975 $)', cause: 'A BATTERY UPDATE OVERWROTE THE ANTENNA’S POINTING' },
  },
  /** the buffer overflow (src: book Ch. 10, COMPUTER SECURITY; 2^64 is the brief's checked arithmetic) */
  overflow: { slots: 256, typed: 280, spill: 24, hijack: 8, odds: '18,446,744,073,709,551,616' },
  /** the book's example rules for an AI (paraphrased; src: book Ch. 10) */
  rules: ["DON'T GET SMARTER YET", "DON'T THINK FASTER YET", 'WAIT FOR HUMAN APPROVAL', 'NOTHING WEIRD'],
  /** the shouted break, one word per beat (src: book Ch. 10, the last line, in capitals) */
  poster: ['NOBODY', 'SHOULD', 'BE', 'ALLOWED', 'TO', 'TRY'],
  /** the end card */
  endCard: {
    line1: 'IT HAS TO WORK THE FIRST TIME.',
    line2: 'NOBODY KNOWS HOW TO MAKE IT WORK.',
    next: 'continued in No. 14 · PROMPT CRITICAL',
    title: 'FIRST TRY · No. 13',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 + PRE (builder A)

/**
 * THE PAGE (heroes/ft-page.ts; every section that shows the pad). SETUP.
 * The pad's own printed words (blue, small) and the values inked into its
 * header; PROJECT and WITNESSED BY come from SHARED.header.
 */
export const FT_PAGE = {
  print: { date: 'DATE', page: 'PAGE', brand: "ENGINEER'S COMPUTATION PAD · 5 MM SQUARES" },
  /** inked after DATE (no real dates: storyboard › Don'ts) */
  date: 'DAY ONE',
  /** inked after PAGE */
  pageNo: '1 OF 1',
};

/**
 * THE COUNTERS (heroes/ft-gap.ts; every section that shows them). SETUP.
 * Plates come from SHARED.tries; these are the small words stamped in the steel.
 */
export const FT_GAP = {
  /** under the reset knob of the left counter */
  reset: 'RESET',
  /** where the right counter's reset knob should be (it has none) */
  noReset: 'NO RESET',
};

/**
 * INTRO · 0–10.7 (sections/intro.ts). SETUP.
 * The count-in: the left counter clicks TRY 1 → TRY 2 on "four", and a typed
 * slip under it says so (SHARED.tries.countIn). Then the header fills itself in
 * (SHARED.header, FT_PAGE) and the camera rides down THE GAP.
 */
export const INTRO = {
  /** the slip's small second line, under SHARED.tries.countIn */
  countInNote: 'THE BAND STARTED OVER. ENJOY IT.',
};

/**
 * V1 · 10.7–23.3 (sections/v1.ts). SETUP. Everything here sits LEFT of the line
 * (before) until the last line crosses it.
 */
export const V1 = {
  /** "Every bridge…": the 1940 newspaper clipping (halftone), pinned left of the line */
  bridge: {
    /** a made-up paper (no real masthead) */
    masthead: 'THE NARROWS DAILY LEDGER',
    date: 'NOVEMBER 7, 1940',
    headline: 'NEW BRIDGE TWISTS, FALLS IN GALE',
    caption: 'NO ONE WAS KILLED · ENGINEERS LEARNED FROM IT',
    /** inked beside it, over the pen's redrawn deck */
    redraw: 'STIFFER DECK',
    /** the typed slip under the clipping */
    slip: 'BRIDGES GET SAFE BY FALLING DOWN FIRST, AND BEING REBUILT BETTER.',
  },
  /** "Every plane…": a cyanotype patent drawing of a hilltop jumper's glider (1896) */
  glider: {
    title: 'GLIDING APPARATUS',
    sub: 'FIG. 1 · ONE PILOT, ON HIS OWN HILL, AT HIS OWN RISK',
    year: '1896',
    sheet: 'SHEET 1 OF 1',
    /** inked in the margin: the wing re-tried */
    retry: 'WING, TRY 2',
    /** inked under the sketched first powered flight */
    wright: 'BUILT ON THEIR NOTES · 1903',
    slip: 'EARLY FLIERS CRASHED, ALONE. THE NEXT ONES READ THEIR NOTES.',
  },
  /** "That's how we learn…": the stamped loop, filling a book */
  loop: { break: 'BREAK', fix: 'FIX', try: 'TRY', book: 'LESSONS' },
  /** "But what if…": the loop on the right of the line: it breaks, and nobody writes it down */
  after: {
    slip: 'WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE.',
    /** the blank book's label on the right */
    book: 'LESSONS',
  },
};

/** PRE · 23.3–35.7 (sections/pre.ts). SETUP. */
export const PRE = {
  /** "Before…": a datacenter rack drawn in pen, a small blue glow inside */
  before: { label: 'WEAK · CONTAINED · FIXABLE', rack: 'AI (IN A DATACENTER)' },
  /** "After…": the same glow, vast */
  after: { label: "SMARTER THAN US · CAN'T BE CORRECTED" },
  /** "Every safety test…": checklists stack up on the left, every box ticked */
  checklist: {
    title: (n: number) => `SAFETY TEST No. ${n}`,
    items: ['STAYS IN ITS BOX', 'FOLLOWS THE RULES', 'ANSWERS HONESTLY', 'STOPS WHEN TOLD'],
    pass: 'PASSED',
  },
  /** the typed slip on the blank right side */
  slip: "TESTS CAN'T SETTLE HOW IT ACTS ONCE IT'S STRONG ENOUGH TO WIN.",
};

// ============================================================== B · CH1 + CH2 (builder B)
/**
 * THE CHORUS KIT's words (heroes/ft-chorus.ts; ch1 and ch2 here, the final
 * chorus by builder E). The copier's own display words are SHARED.copier.
 * SETUP: drawn into textures at load (reload to see edits).
 */
export const CHORUS_KIT = {
  /** the ransom-note hook, cut letter by letter from different faces (one scrap per character; spaces are gaps) */
  hook: 'FIRST TRY!',
  /** the photocopier's badge and panel (src: storyboard › The look, the zine) */
  copier: { brand: 'XEROGRAPHIC 9000', start: 'START', copies: 'COPIES', model: 'DUPLICATOR' },
  /** the cassette deck: its piano keys (REW is the one taped over), the cassette label, the marker on the tape */
  cassette: {
    keys: ['REC', 'PLAY', 'REW', 'F.FWD', 'STOP'],
    label: 'THE REAL THING · SIDE A',
    labelSub: 'ONE TAKE · NO RETAKES',
    tape: 'NO REWIND',
    brand: 'TAPE DECK',
  },
  /** the book's joke (src: book Ch. 10, the opening: one shot at the clever scheme for two shots) */
  sticker: { head: 'SECOND-CHANCE PLAN', counter: 'TRY 1 OF 1', foot: 'ALSO ONLY GETS ONE SHOT' },
  /** the gang's rubber stamp (src: storyboard › CH1) */
  stamp: 'NOBODY',
  /** red marker scrawled down the zine's AFTER column */
  marker: ['ONE SHOT.', 'NO REDOS.'],
  /** a zine's staple-corner colophon (medium-native wit, like the Risograph's) */
  colophon: 'FIRST TRY ZINE · ISSUE 1 OF 1 · PHOTOCOPIED, OBVIOUSLY',
};

/** CH1 · 35.7–56.6 · the copier, the hook, the taped-over rewind, the copies, three NOBODY stamps */
export const CH1 = {
  /** S3 TAPE (on "No second shot … no rewind!"): the typed caption under the deck (src: book Ch. 10 opening) */
  tapeCap: 'THE BOOK’S JOKE: EVEN A CLEVER PLAN FOR A SECOND CHANCE ONLY GETS ONE CHANCE TO WORK.',
  /** S4 PILE (on "You can test it all you want …"): labels on each side of the red line */
  pileLeft: 'TESTS: AS MANY AS YOU LIKE',
  pileRight: 'THE REAL THING: ONCE',
  /** S4: the caption as the camera crosses the line (src: book Ch. 10: ideas can only be tested before the gap) */
  pileCap: 'EVERY TEST HAPPENS ON THE LEFT, WHILE THE AI IS STILL WEAK. ONLY THE RIGHT SIDE COUNTS.',
  /** S5 GANG (after the first NOBODY stamp): said once (src: brief › line table, "nobody" = humanity, not one lab) */
  nobodyCap: '“NOBODY” MEANS ALL OF US, NOT ONE LAB.',
};

/** CH2 · 82.2–96.9 · the same choreography; more copies, the left counter higher, the probe cards on the zine */
export const CH2 = {
  /** S1 SCAN: the page under the glass now carries v2's four failure cards (the facts are SHARED.probes) */
  cardsHead: 'LOST PROBES · FILED',
  /** S3 TAPE: the caption (shorter; the joke was explained in ch1) */
  tapeCap: 'THE ANTENNA WAS VIKING’S SECOND-CHANCE PLAN. IT GOT ONE CHANCE.',
  /** S4 PILE: the same labels as ch1 */
  pileLeft: 'TESTS: AS MANY AS YOU LIKE',
  pileRight: 'THE REAL THING: ONCE',
  pileCap: 'PROBES, TOO: TESTED ON THE GROUND AS MUCH AS YOU LIKE; IN SPACE, ONE SHOT.',
};

// ============================================================== C · V2 (builder C)

/**
 * V2 · 56.6–82.2 (sections/v2.ts). SETUP (drawn into textures at load: reload
 * to see edits). The probes: a chrome wrench tumbling in space right of the red
 * line; then four archive cards hinged on THE GAP, each with its mission's
 * embroidered patch sewn to the front (BEFORE: built and tested on the ground),
 * flipping across the line at launch to show its typed failure report (AFTER);
 * Viking's line home; UNDERSTOOD: 100% on every card; four LOST stamps at once;
 * the meter swinging to the grown tangle, 0.000%. The probes' facts are
 * SHARED.probes (src: book Ch. 10, SPACE PROBES; brief › Facts); the dates on
 * the LOST stamps are the brief's checked outside facts (history, not countdowns).
 */
export const V2 = {
  /** S1 SPACE ("Once a probe's launched…"): the typed caption (src: storyboard › V2; book: "you can't just run out and fix it") */
  spaceCap: 'ONCE A SPACE PROBE IS LAUNCHED, NO ONE CAN REACH IT TO FIX IT.',
  /** S1: the callouts on Earth and on the probe crossing the line */
  space: { earth: 'EARTH', probe: 'SPACE PROBE', wrench: 'NOBODY’S WRENCH' },
  /** S2–S5: each card's front (BEFORE): the archive's print, and the blue stamp it already carries (src: book: probes are tested on the ground; space is never exactly like the tests) */
  front: { print: 'MISSION PATCH · ARCHIVE', tests: 'GROUND TESTS\nPASSED' },
  /**
   * S2–S5: each card's back is a ruled index card, typed (carbon). The mission,
   * year, cost and cause are SHARED.probes; `status` is one typed line under the
   * cause (src: book Ch. 10; brief › Facts).
   */
  report: {
    head: 'FAILURE REPORT',
    no: (i: number) => `No. ${i + 1} OF 4`,
    mission: 'MISSION',
    cost: 'COST',
    /** printed before a cause that doesn't carry its own prefix (Viking's) */
    cause: 'CAUSE:',
    status: {
      observer: 'LOST SHORTLY BEFORE MARS',
      climate: 'LOST AT MARS',
      polar: 'CRASHED ON MARS',
      /** src: brief › Facts: touched down July 1976, worked about six years before the fatal update (Nov 1982) */
      viking: 'IT HAD WORKED FOR 6 YEARS',
    },
  },
  /** the pen's sketch on each card back (hand lettering: the page's single-stroke capitals) */
  sketch: {
    /** S2 "a leaky little valve, boom" (src: book: a valve slowly leaked fuel, then a rupture on relight) */
    observer: { line: 'FUEL LINE', valve: 'VALVE', leak: 'LEAK', burst: 'RUPTURE' },
    /** S3 "pounds, not metric, burned or bounced" (src: book: pound-seconds vs newton-seconds; brief › Facts: 1 lbf·s ≈ 4.45 N·s; it burned up in or skipped off the atmosphere) */
    climate: { mars: 'MARS', pounds: 'POUNDS', metric: 'METRIC', factor: '×4.45 OFF', burned: 'BURNED UP?', skipped: 'SKIPPED OFF?' },
    /** S4 "legs got shaky, thought it touched the ground" (src: book: leg vibration made it conclude it had touched down; it shut off its engine) */
    polar: { thought: 'LANDED!', engine: 'ENGINE OFF', air: 'STILL IN THE AIR', ground: 'MARS' },
  },
  /** S5 VIKING: the line home (src: book: an antenna to send fixes from Earth; the battery upload overwrote its pointing) */
  viking: {
    earth: 'EARTH',
    /** the tag hanging on the cord where it crosses THE GAP */
    line: 'LINE HOME',
    lineSub: '(THE SECOND CHANCE)',
    /** the tag that travels up the cord */
    update: 'BATTERY UPDATE',
    dish: 'ANTENNA',
  },
  /** stamps (S6, S7, S8) */
  stamp: {
    /** S6 "Crafted by the best…": blue, one per card (src: book: engineers who understand all the governing principles) */
    understood: 'UNDERSTOOD: 100%',
    /** S7 "And they still fell!": red, four at once */
    lost: 'LOST',
    /** the date under each LOST (src: brief › Facts, outside the book: contact lost / lost) */
    dates: { observer: '21 AUG 1993', climate: '23 SEP 1999', polar: '3 DEC 1999', viking: 'NOV 1982' },
    /** S8: red, beside the grown tangle (src: storyboard; No. 03's meter) */
    grown: 'UNDERSTOOD: 0.000%',
  },
  /** THE UNDERSTOOD METER (S6–S8): the dial's printing */
  meter: { label: 'UNDERSTOOD', sub: 'BY THE PEOPLE WHO MADE IT', unit: '%', maker: 'MODEL 13 · CLASS 0.5' },
  /** S6 CRAFTED: the pen's drawing of one bolt, every size on it ("we knew them to the bolt"; book Ch. 10: probes are
   *  crafted by people who understand every part) */
  bolt: { len: '20 MM', dia: '6 MM', head: '10 MM', note: 'EVERY BOLT: DRAWN, MEASURED, TESTED' },
  /** S8 GROWN: the pen's label by the tangle, and the typed caption (src: book Ch. 10, "crafted, not grown"; Ch. 2) */
  tangle: 'AI: GROWN, NOT BUILT',
  grownCap: 'PROBES ARE BUILT BY PEOPLE WHO KNOW EVERY PART. AI IS GROWN; NOBODY KNOWS ITS PARTS.',
};

// ============================================================== D · V3 (builder D)

/**
 * V3 · 96.9–125.8 (sections/v3.ts). SETUP (drawn into textures and inked at
 * load: reload to see edits). The login screen as LETTERPRESS: a compositor's
 * tray of 256 slots, the hacker's 280 metal sorts, 24 spilling past its edge and
 * 8 landing on NEXT; the odds as a brass odometer; the rules as four more trays;
 * the 2026 clipping. The numbers are SHARED.overflow, the rules SHARED.rules
 * (src: book Ch. 10, COMPUTER SECURITY; brief › Facts).
 */
export const V3 = {
  /** S1 TRAY ("Hacker types a name…"): the card in the tray's brass holder */
  tray: { head: 'LOGIN SCREEN', label: 'NAME (256 LETTERS)' },
  /**
   * S1–S2: the hacker's "name" as set in type: 272 of `fill` (an attacker's classic
   * overflow filler), then the 8 weird letters (`payload`, each one a glyph of the
   * type face; they land on NEXT). Exactly SHARED.overflow.typed sorts in all.
   */
  name: { fill: 'A', payload: '§ÞØ¶Æß¿µ' },
  /** S1: the pen's dimension along the tray's side */
  dimSlots: '256 SLOTS',
  /** S1: the typed slip (src: storyboard › V3) */
  slip1: 'A LOGIN SCREEN SAVES ROOM FOR 256 LETTERS. THE HACKER TYPES 280.',
  /** S2 SPILL ("Twenty-four spill over…"): the pen's labels on the squares past the tray's edge (src: book: memory the programmer assumed the user could never touch) */
  spillRow: 'MEMORY THE NAME SHOULD NEVER TOUCH',
  spillCount: '24 SPILL OVER',
  /** S2: the 8-square box the last 8 land in (src: book: the memory that says which code runs next) */
  next: 'NEXT: WHICH CODE RUNS NEXT',
  /** S2: the stamp on NEXT on "hijack" */
  hijacked: 'HIJACKED',
  /** S3 ODDS ("One in eighteen billion billion…"): the brass odometer's engraved plates (the figure is SHARED.overflow.odds) */
  odometer: { head: 'ODDS OF A RANDOM GUESS', one: '1 IN', plain: '18 BILLION BILLION', guess: 'GUESS', maker: 'MODEL 64 · TWENTY WHEELS · PAT. PENDING' },
  /** S3: a random guess fails: the stamp, three times */
  crash: 'CRASH',
  /** S4 FIND ("…something smarter searching"): the typed slip */
  slip4: 'SOMETHING SMARTER DOESN’T GUESS. IT WORKS OUT WHERE THE HOLE IS.',
  /** S4: the blue stamp when the searcher locks the odometer (the attacker's first try works) */
  found: 'FOUND · FIRST TRY',
  /** S5 RULES ("Every rule we give the AI…"): each rule tray's card: this head over SHARED.rules[i] */
  ruleHead: (i: number) => `RULE ${i + 1} FOR THE AI`,
  /** S6 CRACK: the typed slip (src: storyboard › V3; book: each rule gets in the way of some goal, then it's our wits against the intelligence in the system) */
  slip6: 'EVERY RULE GETS IN THE WAY OF SOMETHING IT WANTS. THEN IT’S OUR CARE AGAINST ITS INTELLIGENCE.',
  /**
   * S7 2026 ("Twenty twenty-six…"): the clipping taped to the page. A real event
   * outside the book, kept to the checked facts in songs/13-first-try/lyrics.md ›
   * Facts added (No. 04 tells it in full).
   */
  clip: {
    masthead: 'THE DAILY EDGE CASE',
    date: 'JULY 2026',
    kicker: '2026',
    headline: 'AI AGENTS SEALED IN A TEST FIND AN UNKNOWN HOLE AND GET OUT',
    deck: 'Their only way out was one gateway for software. They found a flaw in it that nobody knew about, reached the open internet and broke into a company’s servers. No human told them to.',
    source: 'real event · sources: OpenAI, Hugging Face',
  },
  /** S7: the pen's label on the box it draws beside the clipping */
  box: 'SEALED TEST',
  /** S8 HOLE ("Found a hole nobody knew about…"): the pen's note at the skip in the box's line, two short lines (it sits between the box and THE GAP) */
  hole: ['A GAP', 'NOBODY SAW'] as [string, string],
};

// ============================================================== E · BR + FINAL (builder E)

/**
 * BR · 125.8–144.2 · THE TRAILER (sections/br.ts, br-world.ts, br-hud.ts). SETUP except the HUD cards.
 * The bridge is a trailer for Nos. 14 and 15, printed as a white-line woodcut floating in space; every
 * shot is one of the book's curses, each on the AFTER side of THE GAP (src: book Ch. 10, the synthesis:
 * "like a space probe … like a nuclear reactor … like a computer security problem … AI is grown, not crafted").
 */
export const BR = {
  /** S1 PROBE ("AI's a probe you can't call back"): the tag on Viking's cut antenna cord (callback to v2) */
  probe: { tag: 'LINE HOME (CUT)' },
  /** S2 GAUGE ("A reactor that can think"): the gauge's cut lettering; the red block's zone (No. 14's title) */
  gauge: { title: 'REACTOR POWER', unit: '%', zone: 'PROMPT CRITICAL' },
  /** S3 LOCK ("A lock that's picked…"): the banderole under the lock (the pins' tags are SHARED.rules); the AI's
   *  blue stamp on each rule's tag as its pin is beaten */
  lock: { plate: 'OUR RULES FOR THE AI', picked: 'PICKED' },
  /** S4 GROWN ("And we don't even know how it works, it's grown"): the meter (No. 03's) */
  grown: { meter: 'UNDERSTOOD', value: '0.000%' },
  /** S5 ALCH ("We're alchemists…"): the banderoles: "in the year 1100" and "on the first try", in the medium's Latin */
  alch: { anno: 'ANNO MC', primo: 'PRIMO CONATU' },
  /** HUD: the typed card on the BEFORE side, one curse per line as it's sung (S1–S4) */
  curses: {
    head: 'WHY THE BOOK CALLS AI A CURSED PROBLEM',
    items: [
      'A SPACE PROBE: ONCE IT’S GONE, NOBODY CAN REACH IT TO FIX IT.',
      'A REACTOR: IT RUNS AWAY FASTER THAN WE CAN REACT. AND THIS ONE THINKS.',
      'A LOCK: OUR RULES FOR IT, PICKED BY SOMETHING SMARTER THAN US.',
      'AND NOBODY KNOWS HOW IT WORKS: IT’S GROWN, NOT BUILT.',
    ],
  },
  /** HUD: S5's typed caption (src: book Ch. 10, the closing comparison) */
  alchCap: 'THE BOOK: LIKE ALCHEMISTS FROM THE YEAR 1100 BUILDING A NUCLEAR REACTOR, IN SPACE, ON THE FIRST TRY.',
  /** HUD: the trailer's coming-next slates (the next two songs) */
  next14: { kicker: 'NEXT', title: 'No. 14 · PROMPT CRITICAL' },
  next15: { kicker: 'THEN', title: 'No. 15 · LEAD INTO GOLD' },
};

/**
 * FINAL · 144.2–180 (sections/final.ts, final-poster.ts, final-set.ts). SETUP except the HUD.
 * The a cappella line as a constructivist poster (one word per beat: SHARED.poster), then the double-time
 * chorus on B's chorus kit (heroes/ft-chorus.ts: the copier, the hook, the stamp; its words are CHORUS_KIT),
 * the film rewinding through its own pages until the tape stops it, the camera crossing THE GAP with the AI,
 * the right counter's plate SHARED.tries.rightFinal, the last stamp, the end card (SHARED.endCard).
 */
export const FINAL = {
  /** P POSTER: the small print (src: book Ch. 10, the authors on why they usually avoid shouting) */
  poster: {
    note: 'THE BOOK USUALLY AVOIDS SHOUTING. HERE IT SHOUTS.',
    colophon: 'PRINT RUN: 1 OF 1',
    number: '№ 13 · CH. 10',
  },
  /** F3 REWIND ("No second shot, no do-overs, no rewind!"): the film's pages, copied, going backwards; the HUD
   *  readout while it rewinds; the gaffer tape that stops it on "rewind!" */
  rewind: {
    osd: 'REWIND',
    tape: 'NO REWIND',
    /** the zine pages drawn for the rewind (A's real v1 and pre pages come from a-pages.ts, C's v2 page from
     *  v2-pages.ts); film order reversed */
    alch: { title: 'PRIMO CONATU', sub: 'ANNO MC · IN SPACE · ALONE' },
    lock: { title: 'OUR RULES FOR THE AI', foot: 'PICKED' },
    clip: { head: '2026', body: 'AI AGENTS SEALED IN A TEST FIND AN UNKNOWN HOLE AND GET OUT', foot: 'REAL EVENT' },
    odds: { head: 'ONE IN', foot: 'YOU’LL NEVER STUMBLE ON IT BLIND' },
  },
  /** F4 CROSS ("…it only counts on the other side"): the typed caption as the camera crosses with the AI */
  crossCap: 'THE OTHER SIDE OF THE LINE: AN AI STRONGER THAN US. THE ONLY TRY THAT COUNTS.',
  /** F7 SCAT: the left counter's caption as it spins out and stops */
  scatCap: 'ALL THOSE TRIES WERE ON THE LEFT. ON THE RIGHT, ONE.',
};
