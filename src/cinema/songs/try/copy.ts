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

// ============================================================== D · V3 (builder D)

// ============================================================== E · BR + FINAL (builder E)
