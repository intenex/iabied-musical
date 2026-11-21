/**
 * EVERY WORD ON SCREEN in No. 18 "Shut It Down" (Cinema, video id `shut-3d`),
 * grouped by builder, then section, then shot. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/shut-it-down/score.ts and
 * public/timing/shut-it-down.json), debug strings, shader code, colours.
 * No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–17): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/18-shut-it-down.md
 * and its checked Facts, "storyboard" = docs/storyboard-18.md, "Ch. 13" = "Shut
 * It Down", "Ch. 14" = "Where There's Life, There's Hope", "notes" = their
 * endnotes). The film's own type, by medium: the card stunt's pictures and
 * words are drawn in the seat grid (blocky card-stunt capitals, one card per
 * pixel); the scoreboard's plates are sign-painted condensed caps (Big
 * Shoulders) on painted steel; the instruction card under each seat is plain
 * printed type (a typewriter mono and a condensed sans are both native to a
 * printed sheet). Every number on screen is the book's or labelled as our
 * arithmetic on the book's figures. No real person, party, bill, company, logo
 * or flag; nations are fictional emblems, always several at once.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the stadium), B
 * (chorus1, chorus2, the card section, the map), C (pre1, v2, rules, pre2, the
 * scoreboard, the seat card), D (bridge, quarter, the people), E (chorus3,
 * outro). Inside a block, one export per section or hero in film order, with a
 * comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 18 · SHUT IT DOWN',
  /**
   * What "it" is (intro; the scoreboard's fixture board, the stunt's first
   * picture). src: lyric; Ch. 13: AI escalation to superintelligence. Never the
   * internet, phones or every AI app (brief › Don'ts).
   */
  it: {
    tonight: 'TONIGHT',
    race: 'THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE',
    /** the finish banner in the race picture */
    finish: 'SMAR|TER THAN US',
    /** the fixture's other side: the crowd */
    versus: 'VS',
    everyone: 'EVERYONE ALIVE',
  },
  /** the crowd's chant as the stunt spells it (intro, every chorus, outro) */
  chant: 'SHUT IT DOWN!',
  chantQuiet: 'SHUT IT DOWN.',
  /**
   * Verse 1's sort: three easy answers, each flipped to NO by the whole bowl.
   * src: Ch. 13: not one reckless company; not the most virtuous company or
   * country racing ahead (a superintelligence won't just do what its makers
   * want); not your own country banning it at home (not a regional problem).
   */
  sort: {
    /** the scoreboard's header over the three questions, so each NO answers "is this the fix?" */
    head: 'THE FIX?',
    lab: 'CLOSE ONE RECKLESS LAB?',
    goodGuys: 'LET THE GOOD GUYS WIN THE RACE?',
    home: 'BAN IT AT HOME?',
    no: 'NO',
    /** "no reins" (src: Ch. 13: a machine superintelligence won't just do whatever its makers wanted) */
    reins: 'NOBODY CAN HOLD THE REINS',
    reinsWhy: 'A MIND THAT SMART WON’T JUST DO WHAT ITS MAKERS WANT',
    /** "you can't wall off the air" (src: Ch. 13: if it stays legal anywhere, someone does it there) */
    air: 'IF IT’S LEGAL ANYWHERE, SOMEONE BUILDS IT THERE',
  },
  /**
   * The thesis, in No. 01's type (v1; "DIES" is the stadium flipping to black).
   * src: Ch. 13: "If anyone anywhere builds superintelligence, everyone everywhere dies."
   */
  thesis: {
    if: 'IF ANYONE, ANYWHERE, BUILDS IT,',
    then: 'EVERYONE, EVERYWHERE,',
    dies: 'DIES.',
  },
  /** the pre-chorus (src: Ch. 13: "If not now, when?"; Ch. 14: humanity needs only awareness and the will to live) */
  pre: {
    /** the scoreboard clock whose every numeral reads NOW */
    clock: 'NOW',
    when: 'WHEN?',
    who: 'WHO?',
    us: 'US',
    /** under "it doesn't take a miracle" (src: Ch. 14), never "it's easy" (Ch. 13: not easy, not cheap) */
    notEasy: 'NOT EASY. JUST EVERYONE.',
    /** "and that means you": the one empty seat whose card is still on it */
    you: 'YOU',
  },
  /**
   * THE COUNT (B's map, C's scoreboard; brief › What a great video does).
   * The map's glowing clusters are AI chips that could train or run a smarter
   * AI; each chorus slides some into known sites ringed by observers from
   * several nations, and the scoreboard's UNWATCHED drops. The numbers count
   * the clusters drawn on this map, not real datacenters. src: Ch. 13: all
   * computing power that could train or run more powerful AIs consolidated
   * where observers from multiple treaty powers can monitor it.
   */
  count: {
    /** the count's board, head and goal (sweep 7: the choruses' board stood with its head and both long rows empty
     *  over the score, an unfinished panel; src: Ch. 13: every chip that could train or run a more powerful AI where
     *  observers from many treaty powers can watch it, so the goal is none unwatched) */
    title: 'THE COUNT',
    goal: 'GOAL: UNWATCHED 0',
    map: 'EVERY AI CHIP THAT COULD BUILD A SMARTER AI',
    watched: 'WATCHED',
    unwatched: 'UNWATCHED',
    /** UNWATCHED before chorus 1, after chorus 1, after chorus 2, after chorus 3 */
    steps: [24, 12, 3, 0],
    /** the rings' caption */
    observers: 'COUNTED BY WATCHERS FROM MANY NATIONS',
    /** chorus 2: a hidden datacenter spotted by its power draw (src: Ch. 13: "a huge unexplained draw of electrical
     *  power that could correspond to a hidden datacenter"; then a "somberly written letter" from several nuclear
     *  powers). Sweep 10 round 3: it was UNEXPLAINED POWER DRAW on both the board and the stand: jargon to a
     *  newcomer, and nothing said why a power dial belongs to a treaty. The board says how the hidden chips are
     *  found; the stand under the dial says what the needle means in one word, a syllable to a section so
     *  its strokes can be two cards wide (`powerLabel`: HID|DEN; a longer line there is one-card strokes. 9:16's
     *  slice has the room for two words, `powerLabelP`); the dial's lightning bolt says power (b-pics › METER_LABEL) */
    power: 'HIDDEN AI CHIPS CAN’T HIDE THEIR POWER BILL',
    powerLabel: 'HIDDEN',
    powerLabelP: 'HIDDEN AI',
    letter: 'A SOMBERLY WRITTEN LETTER',
  },
  /** "Every nation, sign it, mean it" (src: Ch. 13: a treaty, holdouts offered equal terms; endnote 2: the nuclear Non-Proliferation Treaty as precedent) */
  treaty: {
    title: 'THE TREATY',
    line: 'EVERY NATION · EQUAL TERMS',
    signed: 'SIGNED',
    meant: 'AND MEANT: CHECKED BY INSPECTORS',
  },
  /**
   * "Not a pause, not a promise, not a press release": three voluntary,
   * temporary company gestures, each flipped over to the real thing. Never a
   * dig at pause or moratorium campaigns (the book cites them as exceptions,
   * notes › Ch. 13 n. 6). No real company, release or logo.
   */
  notThese: {
    pause: 'PAUSED · BACK SOON',
    promise: 'WE PROMISE TO BE CAREFUL',
    release: 'FOR IMMEDIATE RELEASE',
    instead: 'A LAW IN EVERY NATION, CHECKED BY INSPECTORS',
  },
  /**
   * Verse 2's numbers (src: Ch. 13: the Allies mobilized about 60–80 million
   * personnel and deployed 600,000 aircraft; WWII cost about $341 billion in
   * 1942 dollars, around $6 trillion today; Ch. 14: stopping wouldn't cost even
   * 1 percent of fighting and winning it). The stadium arithmetic is ours on the
   * book's figures, labelled so.
   */
  ww2: {
    title: 'WORLD WAR II',
    mobilized: '60–80 MILLION MOBILIZED',
    planes: '600,000 AIRCRAFT',
    cost: 'COST ≈ $6 TRILLION IN TODAY’S DOLLARS',
    /** the bowl holds 100,000; a card per plane */
    stadiums: '600,000 PLANES = THIS STADIUM FULL, SIX TIMES OVER',
    arithmetic: 'OUR ARITHMETIC ON THE BOOK’S FIGURES',
    /** the bowl's 100 sections: the whole bowl is WWII, one section is 1% */
    whole: 'THE WHOLE STADIUM = WORLD WAR II',
    onePercent: 'ONE SECTION = 1%',
    stop: 'STOPPING THE RACE: LESS THAN 1%',
  },
  /**
   * Verse 2's rules (src: Ch. 13). The threshold is eight of the most advanced
   * AI chips of 2024 (datacenter chips, not gaming cards); nine unmonitored is
   * illegal; nobody knows the fatal number, so the line is set low; publishing
   * research into more efficient and powerful AI techniques must be illegal.
   */
  rules: {
    /** sweep 9: FINE alone sat under the shelf while "nine" was sung; the stand says where the line is */
    fine: '8 = FINE',
    eight: '8 TOP AI CHIPS (2024’S BEST)',
    whyLow: 'NOBODY KNOWS THE FATAL NUMBER, SO THE LINE IS SET LOW',
    recipe: 'RECIPE: A SMARTER AI',
    stamp: 'DO NOT PUBLISH',
  },
  /**
   * The bridge's disagreements, as neutral two-sided pictures (src: Ch. 13: some
   * oppose AI taking jobs while others expect it to make everyone richer; some
   * oppose killer robots while others want human soldiers off the front line).
   * Equal halves, no winner, no parties; then every section flips to one ask.
   */
  disagree: {
    /** (sweep 10 round 3: AI PAYS OUR BILLS was tried for the second side, whose AI MAKES letters thin on the top tier
     *  in 16:9. It read better there, but 9:16's seat lettering parted it at the aisle, AI P | AYS: kept as it was) */
    jobs: ['AI TAKES OUR JOBS', 'AI MAKES US RICHER'],
    /** the beat after "jobs": each half calls the other wrong, across the aisle ([band 2, band 1] per half)
     *  (sweep 10 round 3: the reply was NO, YOU’RE / WRONG, ten characters on the narrow top tier; seven there now and
     *  the punch big on the middle band. NO, alone on the top tier falls back to one blob of a word: keep two words) */
    bicker: [['YOU’RE', 'WRONG'], ['NO, YOU', 'ARE!']],
    /** (sweep 10 round 3: the second side was ROBOTS, NOT PEOPLE, ON THE FRONT LINE: 19 and 17 letters a band, too
     *  small in white on violet; the same stance in two short lines. d-pics › ROBOT_SIDES) */
    robots: ['NO KILLER ROBOTS', 'SEND ROBOTS, NOT PEOPLE'],
    /** "anything": harmless everyday disputes, one per section */
    anything: ['CATS', 'DOGS', 'PINEAPPLE ON PIZZA: YES', 'PINEAPPLE ON PIZZA: NO', 'TEA', 'COFFEE', 'EARLY BIRD', 'NIGHT OWL'],
    /** the one thing nearly everyone agrees on (src: Ch. 13: humanity shouldn't go extinct; keep the coalition broad, bundled with nothing) */
    agree: 'WE’D RATHER LIVE',
    one: 'ONE ASK. NOTHING ELSE BUNDLED.',
  },
  /**
   * The quarter (src: Ch. 14: if everyone believed a quarter of what the
   * authors believe, and everyone knew everyone else believed it, they'd walk
   * out into the street, soldiers and police beside moms and dads).
   */
  quarter: {
    believe: 'CARDS UP: 25%',
    knew: 'AND EVERYONE CAN SEE EVERYONE ELSE’S',
    all: 'CARDS UP: 100%',
  },
  /** the outro: the instruction card's back (src: Ch. 14: write to representatives, vote in primaries, march large and lawful, talk about it; no violence) */
  asks: {
    head: 'AFTER THE RALLY',
    items: ['CALL YOUR REPRESENTATIVES', 'VOTE IN THE PRIMARIES', 'MARCH, LAWFULLY AND LOUDLY', 'TALK ABOUT IT'],
    foot: 'PLEASE TAKE YOUR CARD HOME',
  },
  /**
   * The nations (fictional emblems, at least twelve: a disc, a chevron, a star
   * of five dots, two bars, a ring, a diamond, a sun, a wave, a cross of four
   * squares, a crescent, a triangle, a key; colours from the seal set). Never a
   * real flag or arrangement; always several at once.
   */
  nations: 12,
  /**
   * Checked facts the plates may use (src noted on each). Builders word their
   * own captions in their blocks, but a fact says exactly this much and no more.
   */
  facts: {
    /** src: Ch. 13 */
    thesis: 'IF ANYONE ANYWHERE BUILDS SUPERINTELLIGENCE, EVERYONE EVERYWHERE DIES.',
    /** src: Ch. 13 footnote vi: the book asks for nothing except that AI capabilities not be escalated further */
    ask: 'THE ONLY ASK: STOP BUILDING SMARTER AI.',
    /** src: Ch. 14: the authors don't ask anyone to give up AI tools */
    tools: 'NOBODY HAS TO GIVE UP THEIR AI APPS.',
    /** src: Ch. 13: chips are watched so they aren't used to train or run more powerful AIs; never smashed */
    watched: 'THE CHIPS AREN’T SMASHED. THEY’RE WATCHED.',
    /** src: Ch. 14 (polls; optional): 2025: 60% of surveyed U.K. voters back laws against creating superintelligence */
    poll: '2025 POLL: 60% OF U.K. VOTERS BACK A LAW AGAINST SUPERINTELLIGENCE',
  },
  endCard: {
    line1: 'EVERY AI CHIP WATCHED. EVERY NATION SIGNED.',
    line2: 'IT ONLY WORKS IF EVERYONE HOLDS UP THEIR CARD.',
    next: 'continued in No. 19 · WHERE THERE’S LIFE',
    title: 'SHUT IT DOWN · No. 18',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)
/**
 * INTRO (0 → ≈20.26): the bowl wakes; the race; the crowd's first two chants.
 *   S2 the far stand's card stunt THE RACE: unmarked racers (their visors flip to chip blue, AI, on "AI") charging at
 *      a finish banner (SHARED.it.finish) that flips up on "smarter";
 *   S3 C's scoreboard: the fixture, TONIGHT · THE RACE TO BUILD AN AI SMARTER THAN EVERY HUMAN ALIVE (word by word as
 *      it's spoken), then VS · EVERYONE ALIVE on "alive?" (SHARED.it: what "it" is, before the first chant);
 *   S4, S6 the chant in the stand (SHARED.chant).
 * src: lyric; Ch. 13 (the escalation to superintelligence that must stop everywhere); never phones, the internet or
 * AI apps (brief › Don'ts).
 */
export const A_INTRO = {
  /** S2: the banner at the end of the race (stunt capitals, two lines in the balcony band) */
  finish: SHARED.it.finish,
  /** S2 in 9:16: the narrow slice holds one big word (the board's fixture carries the rest of the sentence) */
  finishShort: 'SMARTER',
  /** S3: the fixture board (slots head, line1, line2) */
  fixture: {
    head: SHARED.it.tonight,
    race: SHARED.it.race,
    versus: `${SHARED.it.versus} · ${SHARED.it.everyone}`,
  },
  /** S4/S6: the far stand's chant, then the whole bowl's */
  chant: SHARED.chant,
};

/**
 * V1 (≈20.26 → ≈40.24): THE SORT. Three easy fixes, each asked on C's scoreboard under THE FIX? and answered by the
 * bowl's red NO on the next stomp; then No. 01's thesis across both stands and DIES as a stadium of black cards; then
 * the map's first appearance (one country walled in, the wind crossing every border).
 *   S1 the labs (stunt): a skyline of AI labs (a chip-blue chip on every door: AI), one sends up flares, a padlock
 *      snaps shut on it, the others keep building; S2 the board asks SHARED.sort.lab; S3 the bowl's NO;
 *   S4 the ramp (stunt): white hats and black hats racing up the same ramp to the same finish banner, each side in
 *      several nations' colours (A's seals), never two flags; S5 the board asks SHARED.sort.goodGuys; S6 NO;
 *   S7 the horse (stunt): a galloping horse in flip frames, its blanket chip blue (A_V1.horse: the horse is the AI
 *      mind), reins flying loose, hats from both sides grabbing and missing; S8 the board: SHARED.sort.reins over
 *      SHARED.sort.reinsWhy;
 *   S9 the thesis (stunt): SHARED.thesis.if across the far stand, SHARED.thesis.then across the near one;
 *   S10 DIES: every card black, and the stand the sentence is on finishes it, red on black;
 *   S11 the map (stunt): one country bricked in red; S12 the board asks SHARED.sort.home, captioned SHARED.sort.air;
 *       S13 the bricks rise on "wall", the wind crosses every border on "off the air".
 * src: Ch. 13 (not one reckless company; not the most virtuous faction racing ahead, a superintelligence won't just
 * do what its makers want; not one country banning it at home: not a regional problem; "If anyone anywhere builds
 * superintelligence, everyone everywhere dies.").
 */
export const A_V1 = {
  head: SHARED.sort.head,
  lab: SHARED.sort.lab,
  goodGuys: SHARED.sort.goodGuys,
  home: SHARED.sort.home,
  no: SHARED.sort.no,
  reins: SHARED.sort.reins,
  reinsWhy: SHARED.sort.reinsWhy,
  air: SHARED.sort.air,
  thesisIf: SHARED.thesis.if,
  thesisThen: SHARED.thesis.then,
  /** the stand that ends the sentence on the crowd's "DIES!" */
  diesBig: 'DIES!',
  /** where a stand's aisle may part a word of the thesis stunt (the letters are set round the aisles: an aisle at
   *  ANY|ONE reads as one word parted, where A|NYONE reads as two); an aisle anywhere else inside a word costs more */
  thesisSplits: ['ANY|ONE', 'ANY|WHERE', 'EVERY|ONE', 'EVERY|WHERE'],
  /** S4: the finish at the top of the ramp (the intro's banner again: both sides race to build the same thing) */
  finish: SHARED.it.finish,
  /** S4 in 9:16: one big word in the narrow slice */
  finishShort: 'SMARTER',
  /** S7: the horse's blanket (chip blue: the horse is the AI) */
  horse: 'AI',
};

// ============================================================== B · CHORUS1 + CHORUS2 (builder B)
/**
 * B's words. The card section (heroes/sd-cards.ts) stencils the seat on every card's back; the choruses' pictures
 * (sections/b-pics.ts) are card-stunt capitals in the seat grid, one line per band of the stand (the stands' three
 * bands are the stunt's three lines); the scoreboard captions (sections/b-chorus.ts) are C's sign-painted boards.
 */
export const B_CARDS = {
  /**
   * stencilled on the back of every card, as `SEC 37` over `ROW 12 · SEAT 9` (the shader's glyph atlas holds just
   * these letters, the digits and the dot: S E C R O W A T ·; change the atlas in sd-cards.ts with them)
   */
  stencil: { sec: 'SEC', row: 'ROW', seat: 'SEAT' },
};
export const B_CHORUS = {
  /** the chant on the far stand, one word per band, top to bottom (src: the title; SHARED.chant) */
  chant: ['SHUT', 'IT', 'DOWN!'],
  /**
   * "Every nation, sign it, mean it" (src: Ch. 13: a treaty, holdouts offered equal terms; SHARED.treaty): the far
   * stand is the treaty's page: its title, its terms, the signature line signed on "sign", the nations' seals
   * stamped on "mean", and the inspector's tick
   */
  treaty: { title: SHARED.treaty.title, line: SHARED.treaty.line },
  /**
   * "Not a pause, not a promise, not a press release": three companies' own voluntary gestures (SHARED.notThese),
   * each flipped up on its word and turned face down on the next stomp. The pause is a sign hung on a lab's door, the
   * promise has its fingers crossed behind its back, the release is a sheet headed FOR IMMEDIATE RELEASE.
   */
  pause: { sign: 'PAUSED', sub: 'BACK SOON' },
  promise: ['WE PROMISE', 'TO BE CAREFUL'],
  release: SHARED.notThese.release,
  /** the scoreboard, chorus 1 (C's board names every picture as it forms) */
  board1: {
    /** the head and the second row from the chorus's first frame: what the board counts and the count's goal */
    head: SHARED.count.title,
    goal: SHARED.count.goal,
    /** on "Every AI chip": the map's name (the long top row), and in the caption row who counts */
    map: SHARED.count.map,
    rings: SHARED.count.observers,
    watched: SHARED.count.watched,
    unwatched: SHARED.count.unwatched,
    /** on "Every nation", then "mean it" */
    treaty: SHARED.treaty.title,
    treatyLine: SHARED.treaty.line,
    meant: SHARED.treaty.meant,
    /** under the three gestures: the real thing */
    instead: SHARED.notThese.instead,
  },
  /** chorus 2: the hidden island (SHARED.count: found by its power draw; the letter) */
  board2: {
    power: SHARED.count.power,
    letter: SHARED.count.letter,
  },
  /** the letter's own label on the stand, one line per band (SHARED.count.letter, split for the card grid) */
  letterLines: ['A SOMBERLY', 'WRITTEN LETTER'],
  /** the press release's heading when its letters are set round the aisles (both aspects): two bands, the lines of
   *  type under it in the third (FOR IMMEDIATE RELEASE in one band can't be spaced round the aisles at a size that
   *  reads) */
  releaseTall: ['FOR IMMEDIATE', 'RELEASE'],
  /** where an aisle may part a word of these stunts (their letters are set round the aisles, b-pics › standWords; an
   *  aisle at a syllable reads as the word parted by the stand, as the thesis's ANY|ONE does); an aisle anywhere
   *  else inside a word costs more (sweep 2026-10-31 #48) */
  /** chorus 2: the gauge's label on the north end under it (sweep 9: the gauge read as a speedometer, the label only on
   *  the board's bottom row); 9:16's narrow slice letters the first word */
  meterLabel: SHARED.count.powerLabel,
  meterLabelP: SHARED.count.powerLabelP,
  splits: ['TREA|TY', 'PROM|ISE', 'CARE|FUL', 'IM|ME|DI|ATE', 'RE|LEASE', 'SOM|BER|LY', 'WRIT|TEN', 'LET|TER', 'PAU|SED', 'HID|DEN'],
};


// ============================================================== C · PRE1 + V2 + RULES + PRE2 (builder C)
/**
 * THE SCOREBOARD's own words (heroes/sd-board.ts): the board itself has none but the clock's numerals
 * (SHARED.pre.clock, NOW) and the little painted hook numbers 1 and 2 over its windows; every row's text
 * comes from the section that hangs it (A's, B's, C's, D's and E's blocks).
 *
 * THE SEAT CARD (heroes/sd-seatcard.ts; C's pre1 and pre2, E's outro). One seat: SEC 37 · ROW 12 · SEAT 9
 * (in the east stand, the money shot's far stand; A's seat map). The stunt card's back is stencilled with the
 * seat; the printed instruction card (the slip) is taped to it. Its front: the seat and `· YOU`, the flip
 * schedule, DO NOT THROW CARDS; its back (printed head to foot, read after it's flipped up on its tape):
 * SHARED.asks. The flip schedule names this seat's colour in four of the film's pictures (src: storyboard;
 * a real stunt's instruction card lists each flip's cue and colour).
 */
export const C_SEATCARD = {
  sec: 37,
  row: 12,
  seat: 9,
  stencil: 'SEC 37 · ROW 12 · SEAT 9',
  head: 'CARD STUNT · TONIGHT · KEEP THIS CARD',
  seatLine: 'SEC 37 · ROW 12 · SEAT 9',
  you: 'YOU',
  flips: ['FLIP 1 · on “Shut”: RED', 'FLIP 2 · on “DIES”: BLACK', 'FLIP 3 · on “you”: SEA', 'FLIP 4 · on “breathe”: SEA'],
  noThrow: 'DO NOT THROW CARDS',
  small: 'HOLD IT UP AT EYE LEVEL · COLOUR SIDE TO THE FIELD · TURN OVER AFTER',
  backHead: SHARED.asks.head,
  asks: SHARED.asks.items,
  backFoot: SHARED.asks.foot,
};

/**
 * PRE1 (≈40.24–52.06; sections/pre1.ts). src: Ch. 13 ("If not now, when?": no moment everyone agrees is the right
 * one); Ch. 14 (humanity needs only awareness and the will to live; not easy: Ch. 13). Every word is SHARED.pre
 * or the fixture the intro hung (SHARED.it); the board keeps WATCHED / UNWATCHED at the count before chorus 1.
 */
export const C_PRE1 = {
  /** C1–C2 the clock (every numeral NOW: SHARED.pre.clock, painted on the dial) and the north stand under it */
  when: SHARED.pre.when,
  /** C3 the north stand, over a row of the south stand; C4 the row points at themselves and the stand answers */
  who: SHARED.pre.who,
  us: SHARED.pre.us,
  /** the board through pre1: the intro's fixture still up, then the pre-chorus's line on "It doesn't take a miracle" */
  board: {
    head: SHARED.it.tonight,
    line1: SHARED.it.race,
    line2: `${SHARED.it.versus} · ${SHARED.it.everyone}`,
    watched: SHARED.count.watched,
    unwatched: SHARED.count.unwatched,
    /** C5 */
    notEasy: SHARED.pre.notEasy,
  },
};

/**
 * V2 (≈72.20–79.94; sections/v2.ts). src: Ch. 13 (the Allies mobilized about 60–80 million personnel and deployed
 * 600,000 aircraft; endnote 3), Ch. 14 (stopping wouldn't cost even 1 percent of fighting and winning World War
 * II). The stadium arithmetic is ours on the book's figures, and the board says so (the NEXT panel). Every
 * fact and label is SHARED.ww2; the lyric's "sixty million served" is the song's, the board says MOBILIZED.
 */
export const C_V2 = {
  /** V1 the north end as a home-front poster (planes, no words); the board's head */
  title: SHARED.ww2.title,
  /** V2 on "sixty million", "six hundred thousand" */
  mobilized: SHARED.ww2.mobilized,
  planes: SHARED.ww2.planes,
  /** V3–V4 the whole bowl full of planes: a card is a plane */
  stadiums: SHARED.ww2.stadiums,
  arithmetic: SHARED.ww2.arithmetic,
  /** V4 */
  whole: SHARED.ww2.whole,
  /** V5 every section dark but one, the shutdown's little picture inside it */
  onePercent: SHARED.ww2.onePercent,
  stop: SHARED.ww2.stop,
};

/**
 * RULES (≈79.94–92.22; sections/rules.ts). src: Ch. 13 (all computing power that could train or run more powerful
 * AIs gathered where observers from several treaty powers can count it; the line set low at eight of 2024's most
 * advanced chips, nine unmonitored in your garage illegal, because nobody knows the fatal number; publishing more
 * efficient and powerful AI techniques made illegal). The facts are SHARED.rules; the board's head and the
 * pictures' little labels are ours.
 */
export const C_RULES = {
  /** the board's head through the rules */
  head: 'THE RULES',
  /** R2 the garage on the north end: its painted sign over the door, the shelf of chips; a bracket under the first
   *  eight, FINE; the board on "chips" */
  garage: 'YOUR GARAGE',
  /** R2 the board on "count": what the lyric's rule comes to */
  counted: 'EVERY RACK COUNTED',
  fine: SHARED.rules.fine,
  eight: SHARED.rules.eight,
  /** R3 the silence: the north end flips the verdict, then the board says why the line is low */
  nineHead: 'NINE, UNWATCHED:',
  illegal: 'ILLEGAL',
  whyLow: SHARED.rules.whyLow,
  /** R4 the journal page on the east stand, typed in by flips; the stamp on "publish" */
  recipe: SHARED.rules.recipe,
  stamp: SHARED.rules.stamp,
  /** 9:16 lettering (one line per band of a narrow slice, in the stunt's block capitals): the garage's sign (YOUR
   *  GARAGE's eleven letters came out five cards wide and unreadable in the slice; "your" is sung under it), the
   *  verdict's top two lines, the page's title, the stamp's two lines */
  garageP: 'GARAGE',
  nineP: 'NINE,',
  unwatchedP: 'UNWATCHED',
  recipeP: 'RECIPE',
  smarterP: 'SMARTER AI',
  stampP: ['DO NOT', 'PUBLISH'],
  /** where an aisle may part the page's words (the stunt letters them round the aisles; sweep 9: RECIPE read DECIPE,
   *  SMARTER read SMIARTER and an aisle ate PUBLISH's B) */
  splits: ['RE|CIPE', 'SMAR|TER', 'PUB|LISH'],
};

/**
 * PRE2 (≈92.22–103.97; sections/pre2.ts): the pre-chorus again from new angles (src as PRE1). On "that means you"
 * the Earth has dozens of gaps, empty seats all over the east stand, and every kind of person sits down into them
 * (D's people: a nurse, a farmer, a kid and their mum); on "you" every gap fills at once.
 */
export const C_PRE2 = {
  when: SHARED.pre.when,
  who: SHARED.pre.who,
  /** Q4: US, with an arrow either side pointing down at the stand itself */
  us: SHARED.pre.us,
  board: {
    head: SHARED.it.tonight,
    notEasy: SHARED.pre.notEasy,
  },
};

// ============================================================== D · BRIDGE + QUARTER (builder D)
/**
 * THE PEOPLE (heroes/sd-people.ts; every builder's close shots use them). The only words they carry: the
 * seat stencilled small on the back of each stunt card a person holds (fixed width: never longer than
 * SEC 100 · ROW 25 · SEAT 40).
 */
export const D_PEOPLE = {
  stencil: (sec: number, row: number, seat: number) => `SEC ${sec} · ROW ${row} · SEAT ${seat}`,
};
/**
 * BRIDGE ("You don't have to agree on anything", ≈133–137, the west stand). The pineapple dispute of
 * SHARED.disagree.anything restated for the card stunt (the director, round 2: the full phrase on both halves of one
 * band was too many letters): the question once across band 1 of the west straight, its two answers side by side in
 * band 0, each on its own side's colour.
 */
export const D_BRIDGE = {
  /** where an aisle may part a word on the split pictures (syllables; elsewhere it costs more: a-font › markSplits) */
  splits: ['ROB|OTS', 'PEO|PLE', 'KIL|LER', 'RICH|ER', 'TA|KES', 'MA|KES', 'YOU|’RE', 'WR|ONG', 'FRO|NT', 'RATH|ER', 'DOW|N!'],
  pizza: { q: 'PINEAPPLE ON PIZZA?', yes: 'YES', no: 'NO' },
};

// ============================================================== E · CHORUS3 + OUTRO (builder E)
/**
 * CHORUS 3 (≈157.59–182.07; sections/chorus3.ts, shots in sections/e-shots.ts): THE COUNT reaches 0 and the whole
 * world breathes. Most of chorus 3's words are SHARED (the chant, THE COUNT and its steps, the treaty, the three
 * gestures and what replaces them); these are the scoreboard captions only chorus 3 hangs.
 */
export const E_CHORUS3 = {
  /** E4: WATCHED's plate follows UNWATCHED's 0 this long after (s), so the two plates don't swing as one */
  watchedLag: 0.45,
  /** E5 every nation: the caption as every section's seal goes up at once and is stamped on "mean" (165.22).
   *  src: Ch. 13: a treaty on equal terms, checked by observers from many nations */
  nationsCap: 'EVERY NATION SIGNED · CHECKED BY INSPECTORS',
};

/**
 * OUTRO (182.07–195.97; sections/outro.ts): your instruction card's back (SHARED.asks, each underlined as it's
 * said), the march leaving round the track, people turning to talk, the floodlights going off, and the scoreboard
 * at FULL TIME carrying the end card (SHARED.endCard) under its own work lamps to the last frame.
 */
export const E_OUTRO = {
  /** F4: the head board at the end, as a scoreboard says it at the end of a match (the end card's lines go in the rows
   *  under it: SHARED.endCard line1, line2, then title + sub on the caption row, next on the NEXT FIXTURE panel) */
  fullTime: 'FULL TIME',
};
