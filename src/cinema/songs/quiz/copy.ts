/**
 * EVERY WORD ON SCREEN in No. 09 "Could a Superintelligence Do That?" (Cinema,
 * video id `quiz-3d`), grouped by builder, then section, then shot. Change any
 * visible word here; the section files and the film's heroes import from this
 * module and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/could-a-superintelligence-do-that/score.ts
 * and public/timing/could-a-superintelligence-do-that.json), debug strings,
 * shader code, colours. No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 08's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/09-could-a-superintelligence-do-that.md, "storyboard" =
 * docs/storyboard-09.md, "book" = Ch. 6 "We'd Lose", second half).
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, ch1, the studio and the
 * chorus kit), B (v1, the puppets and the podium), C (v2, v3), D (bonus, br1,
 * br2), E (ch2, final, outro, the plaques). Inside a block, one export per
 * section or hero in film order, with a comment per shot saying when it's on
 * screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 09 · COULD A SUPERINTELLIGENCE DO THAT?',
  /** the show's name, as the logo spells it (src: book Ch. 6, the host's welcome) */
  show: 'COULD A SUPERINTELLIGENCE DO THAT?',
  studio: 'STUDIO 9',
  /** who is who (cast labels; src: lyrics, the two voices) */
  cast: {
    hostess: 'THE HOSTESS',
    hostessSub: 'asks the questions',
    skeptic: 'MR. SOBERSKEPTIC',
    skepticShort: 'THE SKEPTIC',
    skepticSub: 'says it can’t be done',
  },
  /** the book's own rule for the round (src: book, "we will pretend that nobody in the big boats is allowed to have magic sticks"; the brief › House rules) */
  rule: { title: 'TONIGHT’S RULE', body: 'ONLY TRICKS HUMANS ALREADY UNDERSTAND', sub: 'NO MAGIC STICKS' },
  /** the proof plaques, in the order they land (src: brief › One device: the FLOOR; storyboard › The idea) */
  plaques: {
    head: 'ALREADY DONE BY:',
    lines: ['HUMANS · 2023', 'HUMANS · 2015', 'A BLADE OF GRASS', 'EVERY TREE', 'A NARROW AI · 2018–22'],
    floor: 'THE FLOOR: ALREADY DONE',
    ceiling: 'THE CEILING: ONLY THE LAWS OF PHYSICS',
  },
  endCard: { title: 'COULD A SUPERINTELLIGENCE DO THAT? · No. 09', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// ============================================================== A · INTRO + CH1 (builder A)

/**
 * STUDIO NINE's own words (heroes/qz-studio.ts defaults; SETUP: reload to see
 * edits). The logo spells SHARED.show; the far-up tower sign is
 * SHARED.plaques.ceiling. Callers may pass their own words to the studio.
 */
export const STUDIO_WORDS = {
  /** the light-box signs on the set (YES stays lit all film: src: brief › "a YES sign that's never switched off") */
  signs: { yes: 'YES', applause: 'APPLAUSE', oooh: 'OOOH!', onAir: 'ON AIR' },
  /** stencilled on the sides of the three studio cameras (generic, no brand) */
  camNumbers: ['1', '2', '3'],
};

/**
 * THE CHORUS KIT's default words (heroes/qz-chorus.ts; every chorus: ch1 here,
 * ch2 and final by builder E). The tote board's two conditions are the hook's
 * two conditions (src: lyric "If the laws of physics let it, and it's smart
 * enough to try"; book: "if it was smart enough and given a chance", "no
 * limits but the laws of physics"). WOULD IT? is motive, not capability: not
 * this song's question (src: brief › "could = this chapter, would = Ch. 5";
 * storyboard: a small "see songs 6–7" is fine).
 */
export const CHORUS_WORDS = {
  /** tote board headline while the hook plays */
  head: 'COULD IT?',
  /** the two condition rows (each gets a ✓ lamp on its word: "physics", "smart") */
  physics: 'PHYSICS ALLOWS IT?',
  smart: 'SMART ENOUGH?',
  /** the flip panel along the board's bottom: front, then back after "Would it?" */
  would: 'WOULD IT?',
  notTonight: 'NOT TONIGHT’S QUESTION',
  see: 'see songs 6–7',
};

/** INTRO (0–21.0): the test card, the cast tags. */
export const INTRO = {
  /** 0–1.9: the colour test card on the studio monitor (an original design, never a network's card) */
  testCard: { big: '9', top: 'STUDIO NINE', standBy: 'PLEASE STAND BY' },
  /** 16.3–18.6: the house-rule card the hostess holds up (words: SHARED.rule; src: book, the round's rule) */
  /** 18.6–21.0: the cast tags (words: SHARED.cast) */
};

// ============================================================== B · V1 (builder B)
// The shared puppets (heroes/qz-puppets.ts), the podium and lectern
// (heroes/qz-podium.ts), and section v1 (sections/v1.ts). Callers of the shared
// heroes may pass their own words; these are the defaults.

/** THE PUPPETS · the hostess's question cards (SETUP: drawn at load). A card shows `head` over its big number */
export const PUPPETS = {
  card: {
    head: 'QUESTION',
    /** the card's big number for question n (src: lyrics, "Question one/two/three!") */
    label: (n: number) => String(n),
    /** the bonus round's card: 'HEAD\nBIG' (src: lyrics, "Bonus round!") */
    bonus: 'BONUS\nROUND',
    /** small print at the card's foot */
    show: 'STUDIO 9',
  },
};

/** THE PODIUM AND THE LECTERN (SETUP) */
export const PODIUM = {
  /** the contestant's answer lamp (src: storyboard › Recurring devices 3, "an answer light (NO / blank)") */
  answer: 'NO',
  /** the plate over the bulb score (stuck on 0: the brief, "The skeptic's score never leaves 0") */
  score: 'SCORE',
  /** the lectern's stacked cards (same faces as the hostess's card) */
  cardText: (n: number) => PUPPETS.card.label(n),
};

// ============================================================== C · V2 + V3 (builder C)
// Sections: sections/v2.ts (question two: the gutted computer) and
// sections/v3.ts (question three: the smallest factory). Exhibit heroes live in
// sections/v2-*.ts and sections/v3-*.ts. SETUP = drawn into a texture at load.

/** V2 · 54.9–75.1 · question two: the gutted computer (src: book Q2; brief › Facts Q2; storyboard › V2) */
export const V2 = {
  /** shot A "Question two!": the tote-board headline and the hostess's card (stand-ins until A's / B's land) */
  question: 'QUESTION 2',
  cardNo: '2',
  /** SETUP · the exhibit's brass plate on the turntable rim */
  exhibit: { title: 'EXHIBIT 2', sub: 'an ordinary computer' },
  /** SETUP · shot B "Rip out the wifi, mics, the speakers, every drive": the wire bin the parts spring into */
  bin: 'REMOVED',
  /**
   * SETUP · shot B: each part's tag, hung on the bin as the part lands, on its word
   * (src: book, "ripping out the Wi-Fi antenna, Wi-Fi chip, speakers, hard drives (which could be spun to
   * make noise), and microphones (which could be run in reverse to emit sound)")
   */
  parts: {
    wifi: { tag: 'WI-FI', sub: 'antenna and chip' },
    mics: { tag: 'MICROPHONES', sub: 'can be run backwards as speakers' },
    speakers: { tag: 'SPEAKERS', sub: 'no sound out' },
    drives: { tag: 'DRIVES', sub: 'can be spun to make noise' },
  },
  /** shot C "Can the mind inside still get a message out?": the AI's mind (Cherenkov light in the chips) and its little message */
  mind: 'THE AI’S MIND',
  hello: 'HELLO?',
  /** shot C: what the empty sockets were (HUD chips on the dead ends HELLO? tries) */
  deadEnds: ['NO WI-FI', 'NO DRIVE', 'NO SPEAKER'],
  /** SETUP · shot D "It's sealed up tight!": the band wrapped round the shut case */
  sealed: 'SEALED',
  /** shot F "Work the memory chips just right": the instrument chip on the see-through view */
  xray: 'X-RAY VIEW',
  memory: 'MEMORY CHIPS',
  /** shot F "they hum a radio song!": the phone on its stand nearby, and what it receives */
  phoneTag: 'A PHONE NEARBY',
  phoneHead: 'SIGNAL FOUND',
  phoneMsg: 'HELLO',
  /** shot F: the plain caption (src: book, "By reading just the right memory cells at just the right frequencies, a computer can send out radio signals which can be picked up by nearby cell phones") */
  caption: 'READ THE MEMORY IN THE RIGHT RHYTHM AND IT GIVES OFF RADIO WAVES',
  /** shot F: keep it honest (src: book, "nearby cell phones") */
  nearby: 'ONLY PHONES NEARBY CAN PICK IT UP',
  /** shot G "Humans did that too!" (src: Ch. 6 note 7, GSMem, USENIX Security 2015) */
  researchers: 'REAL RESEARCHERS DID THIS · 2015',
  /** shot G/H: what it means for AI (storyboard › The idea: every exhibit ends with this caption) */
  ai: 'SO A SUPERINTELLIGENCE COULD DO IT TOO',
};

/** V3 · 85.9–106.2 · question three: the smallest factory (src: book Q3; brief › Facts Q3; storyboard › V3) */
export const V3 = {
  /** shot A "Question three!" */
  question: 'QUESTION 3',
  cardNo: '3',
  /** shot B "What's the smallest little factory …": the board's question and its three input lamps, on their words */
  board: 'SMALLEST SELF-COPYING FACTORY?',
  boardSub: 'it must build a full copy of itself, with no help',
  inputs: ['SUNLIGHT', 'AIR', 'SOIL'],
  /**
   * SETUP · shot C, the skeptic's imagined factory (src: book, his guess: "ten meters on a side … smelts iron
   * and copper … burns wood … replicates in just a week or so, but has never actually been built").
   * "years" is his LYRIC bluster (the book's skeptic said about a week): only ever shown as his guess with a ?
   */
  guess: 'HIS GUESS',
  guessSub: 'a giant factory that copies itself',
  ten: '10 m',
  years: 'YEARS?',
  /** SETUP · shot C: the tear-off calendar's pages riffling away under YEARS? */
  months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  /** shot D "Look outside! A blade of grass!" (src: book, "A blade of grass is a self-replicating solar-powered factory that builds a complete copy of itself") */
  grassTag: 'A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF',
  /** SETUP · shot E "One algae cell …": the sectional model's brass flags (src: book, algae cells "contain microscopic biological factories known as ribosomes") */
  cellTitle: 'ONE ALGAE CELL',
  cellParts: {
    chloroplast: { tag: 'SOLAR PANELS', sub: 'chloroplast' },
    ribosomes: { tag: 'ASSEMBLY LINES', sub: 'ribosomes' },
    dna: { tag: 'BLUEPRINT', sub: 'DNA' },
  },
  /** shot E (src: book, algae cells "are a few microns across, and some species replicate in hours") */
  size: 'A FEW MICRONS WIDE',
  sizeSub: 'too small to see',
  copy: 'A COPY IN HOURS',
  copySub: 'then each copy copies itself',
  /** shot F "Ooooh!": what it means for AI */
  ai: 'NATURE ALREADY BUILT ONE, SO A SUPERINTELLIGENCE COULD TOO',
};

// ============================================================== D · BONUS + BR1 + BR2 (builder D)

// ============================================================== E · CH2 + FINAL + OUTRO (builder E)
