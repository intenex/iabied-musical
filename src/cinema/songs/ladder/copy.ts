/**
 * EVERY WORD ON SCREEN in No. 17 "Ladder in the Dark" (Cinema, video id
 * `ladder-3d`), grouped by builder, then section, then shot. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/ladder-in-the-dark/score.ts and
 * public/timing/ladder-in-the-dark.json), debug strings, shader code, colours.
 * No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–16): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/17-ladder-in-the-dark.md
 * and its checked Facts, "storyboard" = docs/storyboard-17.md, "book" = Ch. 12
 * "I Don't Want to Be Alarmist" unless another chapter is named, "notes" = its
 * endnotes). The film's own type: neon script for the signs' words (Payout,
 * Top rung?, Rich!), neon block or outline caps for names and slogans,
 * sign-painter caps (Big Shoulders) on the enamel plates, Nixie numerals; no
 * mono and no sans on any sign. Every AI risk number on screen names who said
 * it; none is the authors' own. The dollar figures are the book's illustration
 * (rungs 1–4) and our arithmetic past it (rungs 5–10), labelled so on screen.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the neon kit, the
 * night), B (hook1, hook2, the ladder), C (boss, v2, the climbers), D (loop,
 * bridge, the sign shop), E (hook3, outro). Inside a block, one export per
 * section or hero in film order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 17 · LADDER IN THE DARK',
  /**
   * The companies' signs at the feet of their towers (D's sign shop; A's intro,
   * v1, B's hooks). Generic and fictional on purpose: no real company, name or
   * logo (brief › Don'ts). `sub` is an optional second sign under the name.
   */
  companies: [
    { name: 'AI CO.' },
    { name: 'AI INC.', sub: 'OPEN 24 HRS' },
    { name: 'AI LAB' },
    { name: 'AI CORP.' },
    { name: 'AI & SONS' },
    { name: 'AI LTD.' },
    { name: 'AI WORKS' },
    { name: 'AI GROUP' },
  ],
  /**
   * THE RUNG PLATES (B's hero; storyboard › The idea). Every rung but the top
   * pays five times the one below (src: book: "10 billion, 50 billion, 250
   * billion, 1.25 trillion dollars"). Rungs 5–10 are our arithmetic (src: brief ›
   * Facts: ×5 again), shown only with `extrapolation` beside them. `payout` is
   * the exact numeral on the sign; `short` is for tight spots and the HUD.
   * Rungs 8–10 are only for D's loop ("One more rung." ×4: the same frame, only
   * the number grows, flashing past unremarked); hook 3's rung 7 is the one the
   * film explains (`worldEarns`), so no caption about the world's earnings goes
   * on rungs 8–10.
   */
  rungs: [
    { n: 1, payout: '$10,000,000,000', short: '$10B', book: true },
    { n: 2, payout: '$50,000,000,000', short: '$50B', book: true },
    { n: 3, payout: '$250,000,000,000', short: '$250B', book: true },
    { n: 4, payout: '$1,250,000,000,000', short: '$1.25T', book: true },
    { n: 5, payout: '$6,250,000,000,000', short: '$6.25T', book: false },
    { n: 6, payout: '$31,250,000,000,000', short: '$31.25T', book: false },
    { n: 7, payout: '$156,250,000,000,000', short: '$156.25T', book: false },
    { n: 8, payout: '$781,250,000,000,000', short: '$781.25T', book: false },
    { n: 9, payout: '$3,906,250,000,000,000', short: '$3,906.25T', book: false },
    { n: 10, payout: '$19,531,250,000,000,000', short: '$19,531.25T', book: false },
  ],
  plates: {
    /** the gold neon script over the numerals */
    payout: 'Payout',
    /** the red neon script over the answer that never lights */
    top: 'Top rung?',
    unknown: '??',
    /** the small blue tag beside each rung (intro, v1; src: book: the "AI escalation ladder": each rung a smarter AI) */
    smarter: 'SMARTER AI',
    /** the gold mark beside each rung, repeated more the higher the rung (intro) */
    dollar: '$',
    /** the gold chaser arrow (hooks; src: book: five times as much at every rung but the top) */
    times5: 'EVERY RUNG PAYS ×5',
    /** the enamel plate beside rungs 5–10 (hook 2, the loop, hook 3; src: brief › Facts: our arithmetic, not the book) */
    extrapolation: 'PAST RUNG 4: ×5 AGAIN (OUR ARITHMETIC; THE BOOK STOPS AT RUNG 4)',
    /** beside rung 7 (hook 3; src: brief › Facts, outside fact: world GDP was roughly $105–110 trillion a year in 2023–24) */
    worldEarns: 'MORE THAN THE WHOLE WORLD EARNS IN A YEAR',
  },
  /**
   * The enamel DANGER plate on every tower's cage (intro, 21.2–26.6 s, held ≥ 2.5 s;
   * D's enamel; src: book: if anyone reaches the top rung, the ladder explodes and
   * kills everyone; nobody knows where the ladder ends)
   */
  danger: {
    head: 'DANGER',
    lines: ['THE TOP RUNG EXPLODES.', 'IT KILLS EVERYONE ON EARTH.', 'WHERE IS THE TOP RUNG? NOBODY KNOWS.'],
    /** the transformer box's stencil (A's neon kit) */
    voltage: 'DANGER · HIGH VOLTAGE',
  },
  /** THE BOSS (C's figures; boss section) */
  boss: {
    /** the thought bubble over every boss at once (src: book's footnote: the "least bad project"; Intro: the "wrong people") */
    bubble: 'BETTER ME THAN HIM',
    /** the badge's front, struck on "eighty" (src: book: "80 percent, say": the book's hypothetical) */
    badgeFront: '80% SURE I CAN TAME IT',
    /** the badge's back, after it spins on "Flip" (the arithmetic: 80% leaves 1 in 5) */
    badgeBack: '1 IN 5: IT KILLS EVERYONE',
    /** the speech bubbles over several bosses, and their caption (src: book + note 17: AI company executives, roles only) */
    quote: '“1 IN 5”',
    quoteCaption: 'SAID OUT LOUD BY REAL AI COMPANY BOSSES',
  },
  /** the world leaders (C's v2; src: book: national security; Ch. 13: if one country climbs, no other holds back) */
  leaders: {
    security: 'NATIONAL SECURITY',
    theyWill: 'THEY WILL!',
  },
  /**
   * The Nixie calculator (C's v2, D's Nixie display; src: book: "exactly 257,000
   * GPUs" is its made-up example, nobody can do that calculation; Ch. 13: nothing
   * magic about 100,000, nobody knows that 99,999 is okay; the safe bet is low,
   * at eight). Shown as a question, never a threshold.
   */
  nixie: {
    title: 'FATAL RUNG CALCULATOR',
    plate: 'DANGER ABOVE ___ AI CHIPS?',
    /** the digits it can't hold, in order; the last is a symbol cathode */
    tries: ['257,000', '100,000', '99,999', '8', '?'],
  },
  /** the loop (D; src: book: maybe someone climbs one more rung and is rewarded, fame and riches to whoever takes it first) */
  loop: {
    rich: 'Rich!',
  },
  /**
   * One world lab (D's bridge; src: book: a CERN-like international project with
   * observers from all major powers would help a little, if AI development were
   * banned everywhere else; it doesn't solve the problem if it keeps building;
   * it doesn't matter who's in charge; Ch. 14: nobody has the knowledge to make a
   * superintelligence do their bidding). The proposer is never named.
   */
  worldLab: {
    ring: 'ONE WORLD LAB · EVERY NATION',
    race: ['ONE LAB: NO MORE RACE.', 'STILL CLIMBING.'],
    management: 'UNDER NEW MANAGEMENT',
    hiring: ['NOW HIRING', 'SOMEONE WHO KNOWS HOW TO TAME THE BLAST', 'APPLICANTS ALIVE: 0'],
  },
  /** the outro's verdict signs (E; src: book: the easy call and the hard call; No. 01's sort) */
  verdict: {
    easy: 'EASY CALL',
    easyLine: 'IF WE KEEP CLIMBING, WE DON’T MAKE IT.',
    hard: 'HARD CALL',
    hardLine: 'WHEN?',
  },
  /**
   * Checked facts the cards may use (src noted on each). Builders word their own
   * signs in their blocks, but a fact says exactly this much and no more.
   */
  facts: {
    /** src: book: the four things nobody knows */
    unknowns: [
      'HOW SMART AN AI MUST BE TO SECRETLY COPY ITSELF ONTO THE INTERNET',
      'WHEN A LAB BUILDS AN AI THAT DOES AI RESEARCH BETTER THAN PEOPLE',
      'WHEN AN AI REALISES IT SHOULD FAKE A TEST',
      'WHERE THE POINT OF NO RETURN IS',
    ],
    /** src: book: no single company can stop the field; if it stopped, someone else would climb */
    someoneElse: 'IF ONE COMPANY STOPS, ANOTHER CLIMBS.',
    /** src: Ch. 13 footnote vi: the book asks for nothing except that AI capabilities not be escalated further */
    climbDown: 'CLIMB DOWN: STOP BUILDING SMARTER AI.',
  },
  endCard: {
    line1: 'NOBODY KNOWS WHICH RUNG IS THE LAST.',
    line2: 'CLIMB DOWN: STOP BUILDING SMARTER AI.',
    next: 'continued in No. 18 · SHUT IT DOWN',
    title: 'LADDER IN THE DARK · No. 17',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

// ============================================================== B · HOOK1 + HOOK2 (builder B)

/**
 * THE LADDER's own words (heroes/ld-ladder.ts; every section that shows a ladder). The rung plates' words
 * (Payout, Top rung?, ??, the payouts, SMARTER AI, $) are SHARED.rungs / SHARED.plates; this is only what
 * SHARED doesn't have. SETUP (reload to see edits).
 */
export const LADDER_COPY = {
  /** the gold label on each chaser arrow from one PAYOUT plate up to the next (src: book: five times as much at every rung but the top) */
  x5: '×5',
};

// ============================================================== C · BOSS + V2 (builder C)

// ============================================================== D · LOOP + BRIDGE (builder D)

// ============================================================== E · HOOK3 + OUTRO (builder E)

/**
 * HOOK 3 (≈153.18–178.27): the one world ladder, every company and every nation on it; rungs 5–7 past the book's
 * four (SHARED.rungs, SHARED.plates.extrapolation, SHARED.plates.worldEarns); "(boom)" black; every TOP RUNG? still
 * `??`. The signs' words are SHARED's (B's plates, D's enamel); E adds none of its own yet.
 */
export const E_HOOK3 = {};

/**
 * OUTRO (178.27–207.21). The verdict signs are SHARED.verdict (No. 01's sort, in neon). After "Climb down." the
 * camera looks down for the first time: the street below, the lamplit windows (no words), and the end card
 * (SHARED.endCard) fired into a porcelain enamel NOTICE plate on the wall beside the hero block's front door
 * (e-coda.ts), its title lines on a rider plate under it like an enamel maker's mark.
 */
export const E_OUTRO = {
  /** the end card plate's header band (a building's notice plate: the film's last, honest word to everyone) */
  notice: 'NOTICE',
};
