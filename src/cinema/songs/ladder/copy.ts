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
    // round 6b: it read "(OUR ARITHMETIC; THE BOOK STOPS AT RUNG 4)", and the song never names a book (critic 4)
    extrapolation: 'PAST RUNG 4: ×5 AGAIN (OUR ARITHMETIC)',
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
    // (sweep 9, critic's clarity list: "THE TOP RUNG EXPLODES." never said what the top rung is; the lyric already says
    //  it "blows up the ladder", so the plate says what it maps to: Ch. 12, the AI smarter than everyone that kills
    //  everyone, the point of no return nobody can locate)
    lines: ['THE TOP RUNG: AN AI SMARTER THAN ALL OF US.', 'IT KILLS EVERYONE ON EARTH.', 'WHERE IS THE TOP RUNG? NOBODY KNOWS.'],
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

/**
 * INTRO (0–31.57). Every word on screen in A's intro comes from SHARED (the checked wording); this block only says
 * which, shot by shot, so an editor finds them here. The ladder's plates (PAYOUT, `$10,000,000,000`, TOP RUNG?,
 * `??`, SMARTER AI, `$`) are B's hero reading SHARED.rungs / SHARED.plates. SETUP (reload to see edits).
 */
export const A_INTRO = {
  /** S2–S3 (6.80–) the company signs at the towers' feet: tower i wears companies[i] (tower 3 = AI CORP., the hero) */
  companies: SHARED.companies,
  /** S1 (0–6.80) the stencil on the transformer at tower 3's foot (' · ' splits it into two lines) */
  transformer: SHARED.danger.voltage,
  /**
   * S5 (21.16–26.64) the enamel DANGER plate up on tower 3 above the rung plates: its lamp clicks on on "blows";
   * the rider plate under it on the second "and" (src: book: if anyone reaches the top rung, the ladder explodes and
   * kills everyone; nobody knows where the ladder ends)
   */
  danger: {
    head: SHARED.danger.head,
    lines: SHARED.danger.lines.slice(0, 2),
    rider: SHARED.danger.lines.slice(2),
  },
};

/**
 * V1 (56.52–68.66). The forest of ladders: every lab's tower wears a company sign name from SHARED.companies (cycled)
 * on its climber's chest plate. The plates' words (Payout, the payouts, Top rung?, ??, SMARTER AI, ×5) are B's
 * ladder; the gold `$` register sign is D's (RegisterSign, no words). SETUP (reload to see edits).
 */
export const A_V1 = {
  /** F1–F5 the labs' names on their climbers' chest plates (tower i wears companies[i mod 8]; the nearest lab is i = 0) */
  companies: SHARED.companies,
};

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

/** split "80% SURE I CAN TAME IT" → big "80%", small "SURE I CAN TAME IT"; "1 IN 5: IT KILLS EVERYONE" → "1 IN 5" / "IT KILLS EVERYONE" */
const badgeFace = (s: string) => {
  const i = s.indexOf(':');
  if (i > 0) return { big: s.slice(0, i).trim(), small: s.slice(i + 1).trim() };
  const [big, ...rest] = s.split(' ');
  return { big, small: rest.join(' ') };
};
const [nixieBefore, nixieAfter] = SHARED.nixie.plate.split('___').map((x) => x.trim());

/**
 * THE CLIMBERS (heroes/ld-figures.ts) draw no words of their own: every caller passes its chest plates, bubbles
 * and badge faces. These are the defaults the hero's look-dev uses.
 */
export const C_FIGURES = {
  /** a climber's chest plate when the caller gives none */
  plate: SHARED.companies[0].name,
};

/**
 * BOSS (68.66–87.89). Every boss on every tower is a figure sign in a tie and lapels with his company's name on
 * his chest plate (SHARED.companies; generic, fictional). Shots are listed in EDIT.md › C.
 */
export const BOSS = {
  /**
   * every tower's company, by A's row index (tower i wears SHARED.companies[i], as the intro lit them): THE BOSS
   * is tower 3's (AI CORP.); his rivals beside him are towers 2 and 4; the chest plates and the signs at the feet
   */
  towers: SHARED.companies.map((c) => c.name),
  /** the small sign under a company's name, where it has one (tower 1: OPEN 24 HRS) */
  towerSubs: SHARED.companies.map((c) => ('sub' in c ? c.sub : undefined) as string | undefined),
  /** S2 (71.90–75.20) the thought bubble over every boss at once (src: book's footnote, the "least bad project"; Intro: the "wrong people") */
  bubble: SHARED.boss.bubble,
  /**
   * S2 on "liar" (74.62): the small red tag each bubble's arrow lands on, beside the rival it points at (and the
   * rival's, beside THE BOSS): "a liar" is the character's word in the lyric, not the book's; the question mark
   * keeps it his suspicion of the other, as each thinks of the other
   */
  liar: 'LIAR?',
  /** S3 (75.26–) the badge's front, struck gold on "eighty" (src: book: "80 percent, say", the book's hypothetical) */
  badgeFront: badgeFace(SHARED.boss.badgeFront),
  /** S5 (81.96–) the badge's back, round on "Flip", fully lit on "five" (the arithmetic: 80% sure leaves 1 in 5) */
  badgeBack: badgeFace(SHARED.boss.badgeBack),
  /** S6 (84.24–87.89) the red speech bubbles over the other bosses (src: book + note 17: AI company executives; roles only) */
  quote: SHARED.boss.quote,
  /** S6 the enamel caption under them (D's EnamelPlate, caption style) */
  caption: SHARED.boss.quoteCaption,
};

/**
 * V2 (112.83–124.80). The towers' company signs turn on their mounts into stylized fictional flags (D's
 * NeonFlag), the climbers into leaders (a sash and a medal); then the scientist at the Nixie calculator.
 */
export const V2 = {
  /** S1 (112.84–115.79) the companies' signs before they turn (SHARED.companies) */
  companies: [SHARED.companies[3].name, SHARED.companies[1].name, SHARED.companies[2].name, SHARED.companies[6].name],
  /** S1 the stencilled neon over the towers on "national security" (src: book: another rung may be vital for national security) */
  security: SHARED.leaders.security,
  /** S2 (115.80–118.81) the two arrow signs pointing at each other, the same words both ways (src: book; Ch. 13) */
  theyWill: SHARED.leaders.theyWill,
  /** S3 (118.82–) the calculator's neon title (src: book: nobody can do that calculation for AI) */
  calcTitle: SHARED.nixie.title,
  /** S3–S4 the enamel plate round the Nixie row: "DANGER ABOVE" [the Nixies fill the blank] "AI CHIPS?" */
  plateBefore: nixieBefore,
  plateAfter: nixieAfter,
  /** S3–S4 under AI CHIPS? on the same plate, why chips (round 8, fourth stretch; critic 4 and 8: "AI CHIPS?" said nothing
   *  of why chips; src: Ch. 1-2: more computing power trains a more capable AI, the labs' own scaling bet) */
  chipsWhy: 'MORE CHIPS = A SMARTER AI',
  /** S4 (121.40–124.80) what the Nixies show, in order: 257,000 on "two-fifty-seven"; the digits it can't hold; then the ? cathode (src: book's made-up "exactly 257,000 GPUs"; Ch. 13: nothing magic about 100,000, nobody knows 99,999 is okay, the safe bet is low, at eight) */
  tries: SHARED.nixie.tries,
};


// ============================================================== D · LOOP + BRIDGE (builder D)

/**
 * D's own words (the loop and the bridge). Everything else D shows is SHARED: the rung numbers (SHARED.rungs,
 * rungs 5–10 our arithmetic beside SHARED.plates.extrapolation), Rich! (SHARED.loop.rich), the world lab's ring,
 * race plate, management and hiring signs (SHARED.worldLab), the companies (SHARED.companies) and the flags
 * (fictional designs drawn in heroes/ld-signs.ts, no words).
 */
export const D_COPY = {
  bridge: {
    /** the header band of the world lab's enamel race plate (140.08 "ladder" → 143.10), over SHARED.worldLab.race */
    notice: 'NOTICE',
  },
};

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
  /** the stencil on the vent the transformers' conduits run into, on the top floor under the tower (the tilt down
   *  passes it: the chips that power the ladder; src: storyboard › OUTRO, brief › forward to No. 18) */
  chips: 'AI CHIPS',
};
