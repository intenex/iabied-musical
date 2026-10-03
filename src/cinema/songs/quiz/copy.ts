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

/**
 * V1 · 31.9–54.9 · question one: the power light (src: book Q1, "using only a video camera pointed at its
 * power light"; the host: "a phone connected to a USB hub connected to a computer speaker that had a power
 * light"; footnote i; brief › Facts Q1; storyboard › V1). Shots in sections/v1.ts.
 */
export const V1 = {
  /** S1 "Question one!": the tote board's headline (builder A's board) and her card (PUPPETS.card) */
  question: 'QUESTION 1',
  /** SETUP · the tote board's question rows under the headline (14–18 cells each), landing on "nothing" and "code" */
  board: ['FILM THE LIGHT', 'STEAL THE CODE?'],
  /** SETUP · S2 "A phone is plugged into a speaker with a tiny power light": the exhibit's engraved brass tags, each springing up on its word */
  tags: {
    phone: { title: 'PHONE', sub: 'a secret code inside' },
    speaker: { title: 'SPEAKER', sub: 'plugged into the phone' },
    light: { title: 'POWER LIGHT', sub: 'a tiny green lamp' },
  },
  /** S2: the exhibit's plate on the turntable's rim */
  exhibit: 'EXHIBIT 1',
  /** S3 the macro of the power light: what we're looking at (instrument labels) */
  macro: { title: 'THE POWER LIGHT', sub: '3 mm across', parts: ['GLASS-CLEAR LENS', 'THE GLOWING CHIP'] },
  /** S4: the shot's super (the studio camera films the speaker's light, not the phone: the brief's pitfall) */
  filmIt: { title: 'THE CAMERA SEES ONLY THE LIGHT', sub: 'not the phone' },
  /** SETUP · S4 "Film that light and nothing else": the studio camera's green viewfinder */
  viewfinder: { mark: 'LIGHT ONLY', cam: 'CAM 2' },
  /** SETUP · S5 "can you steal the phone's secret code tonight?": the phone's lock screen */
  phone: { label: 'SECRET CODE', locked: 'LOCKED' },
  /** SETUP · S8 "It flickers with the secret": the oscilloscope (a generic period instrument, no brand) */
  scope: {
    plate: 'OSCILLOSCOPE',
    /** the panel's engraved channel labels (CH 1 is the light, magnified; CH 2 the bits read off its dips) */
    channel: 'CH 1 · THE LIGHT',
    zoom: 'MAGNIFIED ×1000',
    ch2: 'CH 2 · BITS READ',
    time: '1 ms / DIV',
  },
  /** S8 caption (a period TV super) (src: book, "different steps in that process require slightly different amounts of electrical power"; the brief) */
  flicker: 'THE LIGHT DIMS A TINY BIT WHEN THE PHONE WORKS WITH ITS CODE',
  /** SETUP · S9 "and some humans read it with a phone!": the researchers' phone camera on its stand */
  camPhone: { title: 'A PHONE CAMERA', sub: 'filming only the light' },
  /** S9: the code decoding on the scope, byte by byte (illustrative bytes, not the real key) */
  decode: { label: 'SECRET CODE:', bytes: ['3F', '9A', 'C1', '07', 'E4', '5B', 'D2', '88'] },
  /** S9 (src: Ch. 6 note 6, Nassi et al., "Video-Based Cryptanalysis", 2023; footnote i: a key recovered from a phone this way) */
  researchers: 'REAL RESEARCHERS DID THIS · 2023',
  /** S11 after plaque 1 lands: what it means for AI (storyboard › The idea) */
  ai: 'SO A SUPERINTELLIGENCE COULD DO IT TOO',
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
  /**
   * shot F1 "Work the memory chips just right": the medium switch to an X-RAY FILM of the sealed box (the
   * only way to see in; storyboard › Style fidelity). The film's label, in the medium's voice (as a patient
   * label reads "SURNAME, I. · VIEW · DOSE"), its lead marker and its edge warning (films say DO NOT BEND)
   */
  film: {
    label: ['SEALED, C.', '1 COMPUTER · AP', '70 kVp · 4 mAs · 176 BPM'],
    marker: 'L',
    warn: 'DO NOT OPEN',
  },
  /** shot F1/F2: the radiologist's grease-pencil notes on the film */
  wax: { chips: 'MEMORY CHIPS', radio: 'RADIO WAVES!' },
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
  /**
   * shot C2: the MEDIUM SWITCH to a BLUEPRINT (storyboard › Style fidelity): his imagined factory drawn up
   * on a pull-down blueprint chart. The parts are the book's (his design "smelts iron and copper and makes
   * basic circuits, and picks up wood and burns it for fuel"; he'd make "a kiln just from clay").
   */
  blueprint: {
    title: 'SELF-COPYING FACTORY',
    parts: ['WOOD FURNACE', 'SMELTER · IRON + COPPER', 'CLAY KILN', 'CIRCUIT SHOP', 'ASSEMBLY HALL'],
    copy: 'COPY',
    copyArrow: 'BUILDS A COPY OF ITSELF',
    atLeast: 'AT LEAST',
    /** the title block, cell by cell (the coordinator's line: HIS GUESS · 10 m · NEVER BUILT · NOT TO SCALE) */
    block: { head: 'HIS GUESS', size: 'SIZE: 10 m', time: 'TIME: YEARS?', status: 'NEVER BUILT', scale: 'NOT TO SCALE', drawn: 'DRAWN: MR. S.', rev: 'REV. 0', sheet: 'SHEET 1 OF 1' },
    /** the drafted calendar whose months get crossed off on "years of toil" */
    calendar: 'BUILD TIME',
  },
  /** shot C2: the months on the drafted calendar */
  months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  /** shot D "Look outside! A blade of grass!" (src: book, "A blade of grass is a self-replicating solar-powered factory that builds a complete copy of itself") */
  grassTag: 'A SOLAR-POWERED FACTORY THAT BUILDS COPIES OF ITSELF',
  /** SETUP · shot D: the enamel stake sign by the blade on the lawn */
  lawnSign: { title: 'EXHIBIT 3', sub: 'one blade of grass' },
  /**
   * shot E: the MEDIUM SWITCH to a 1960s TEXTBOOK COLOUR PLATE (storyboard › Style fidelity): lithograph
   * halftone, a plate number, a serif caption. The facing page's text is our own plain summary of the book's
   * point (algae cells "are solar-powered … contain microscopic biological factories known as ribosomes …
   * and some species replicate in hours").
   */
  plate: {
    runHead: 'THE LIVING CELL',
    folio: '117',
    no: 'PLATE 9',
    caption: 'PLATE 9 · A SOLAR FACTORY · ACTUAL SIZE: A FEW MICRONS',
    captionSub: 'One algae cell: it runs on sunlight and builds a copy of itself.',
    figA: 'fig. a',
    figB: 'fig. b, a few hours later',
    chapter: 'CHAPTER 4 · FACTORIES TOO SMALL TO SEE',
    body: 'Every green leaf is a factory floor. Inside each cell, chloroplasts catch the sunlight, and ribosomes build parts from a written plan, the DNA. Given light, air, water and a little soil, the cell builds a whole new cell just like itself, and then each copy does it again.',
  },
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
// The bonus round (where does a tree's wood come from?), the bridge's 2008
// "Never!" and the AlphaFold answer, ending on THE FLOOR and the fly tower.
// All SETUP (drawn into textures at load: reload to see edits) unless LIVE.

/** BONUS · 106.2–121.6 · "Bonus round! … a factory run on sun!" (src: book Ch. 6, "Some lower bounds … are given by Nature": the tree puzzle) */
export const BONUS = {
  /** "Bonus round!": the tote board's headline */
  head: 'BONUS ROUND',
  /** "so where'd the tons of wood come from?": the question on the tote board */
  question: 'WHERE DOES THE WOOD COME FROM?',
  /** "A tree grows from a seed": the seed's tag (an acorn weighs a few grams) */
  seed: { name: 'A SEED', sub: 'a few grams' },
  /** "tons": the big scale's dial (marks round the face) and its readout tag */
  dial: { marks: ['GRAMS', 'KILOS', 'TONS'], head: 'WEIGHT' },
  tons: { name: 'THE TREE', sub: 'many tons of wood' },
  /** the skeptic's two wrong answers and the right one, on the tote board's split-flap rows (18 cells: A–Z 0–9 . , : - · ? ! / ' & + % ( ) #). Each wrong row lands on his word, its ✕ lamp bangs on with the buzzer, then it riffles to its reason (src: book, "soil is mostly inorganic, and photons aren't even matter"; brief › Trees) */
  answers: [
    { row: 'SOIL', reason: 'SOIL: MOSTLY ROCK' },
    { row: 'SUNLIGHT', reason: "LIGHT ISN'T STUFF" },
    { row: 'THE AIR!', reason: 'THE AIR!' },
  ],
  /** "Bonus round!": the card in the hostess's glove */
  card: 'BONUS',
  /** "It spins the air to wood": the molecule tags (src: book, "strip carbon atoms from CO2 molecules and arrange those atoms into bark and branch") */
  co2: 'CO₂ FROM THE AIR',
  co2Sub: 'one carbon, two oxygens',
  carbon: 'THE CARBON STAYS',
  carbonSub: 'it becomes the wood',
  oxygen: 'THE OXYGEN GOES',
  oxygenSub: 'back into the air',
  /** the honest note (src: book, "a tree is about half water, by weight … the other half is mostly carbon"; brief › Don't say 100% air) */
  note: 'A TREE IS ABOUT HALF WATER; MOST OF THE REST IS CARBON FROM THE AIR',
};

/** BRIDGE 1 · 121.6–137.9 · 2008: "Never!" The bridge goes back to 2008 as a halftone NEWSPAPER front page lying on the exhibit plinth: it prints itself, element by element, as the hostess sings (src: book Ch. 6, "Is this, too, pure fantasy?"; the 2008 responses; docs/15-style-fidelity.md). An invented paper: no real paper, no real names, no byline (brief › Don'ts). */
export const BR1 = {
  paper: {
    /** the masthead (invented; prints on "two thousand") */
    masthead: 'The Morning Naysayer',
    /** the ears either side of the masthead */
    earL: ['LATE EDITION', 'All the news', 'we doubt'],
    earR: ['OUTLOOK:', 'Unchanged,', 'forever'],
    /** the folio line under the masthead; the year in its box prints on "eight" */
    folio: 'VOL. LXI · No. 214 · SCIENCE EDITION · PRICE 50¢',
    year: '2008',
    /** the headline: slams onto the page on "Never!" */
    head: 'PROTEIN FOLDING: “NEVER”',
    /** the subhead: prints on "thousand"; the number counts up live (LIVE: the count) */
    sub: (n: string) => `Experts: “${n} years of lab work”`,
    subFinal: '1,000',
    /** the main photo's caption (the panel: faceless; the paper's own joke explains why) */
    photoCaption: 'THE PANEL, WHO ASKED NOT TO BE NAMED, GIVES ITS VERDICT.',
    /** the explainer box beside the photo ("Predict the shape a protein folds?"): what a protein is, for someone who has never heard of one (src: book, "how the proteins … 'fold up' on themselves, which determines how they behave") */
    box: {
      kicker: 'WHAT IS A PROTEIN?',
      chain: 'a long chain of building blocks',
      body: 'It folds itself up into one exact shape, and the shape decides what it does.',
      question: 'WHAT SHAPE WILL IT FOLD INTO?',
    },
    /** "a thousand years of lab work": the small photo of the glassware */
    labCaption: 'LAB WORK, YEAR ONE OF A THOUSAND.',
    /** "Far too hard for any computer": the computer photo box (LIVE: the percentage) */
    computerHead: 'FAR TOO HARD FOR ANY COMPUTER',
    computerCaption: (p: string) => `A COMPUTER TRIES. PROGRESS SO FAR: ${p}%`,
    computerPct: '0.0001',
    /** the story (justified columns; paraphrased period voice; the panel is a faceless composite; src: book Ch. 6, the 2008 responses: fantasy, quantum computers, a thousand years of experimentation, "a long, drawn-out, incremental process") */
    byline: 'FROM OUR SCIENCE DESK',
    story: [
      'A panel of experts said this week that predicting how a protein folds, the exact shape that a long chain of building blocks takes on by itself, is out of reach for any computer, now or ever.',
      '“It took evolution billions of years of trial and error,” said one panellist, who asked not to be named. “Even a machine a million times faster would need a thousand years of experiments.”',
      'Another wondered aloud whether the problem could be solved at all without some exotic new kind of computer. Asked whether a much smarter machine might simply find a shortcut, the panel laughed. “Pure fantasy,” said a third.',
      'The panel agreed that any progress would come slowly, one protein at a time, through a long and careful process measured in decades rather than days.',
    ],
    more: '(Continued on Page A9)',
    /** small teasers in the index box: the period's confident predictions (medium-native wit) */
    inside: ['INSIDE', 'Computers will never master the game of Go, say experts · B4', 'Self-driving cars? “Pure science fiction” · D1', 'Weather: overcast. Outlook: unchanged · E8'],
    /** the ticker along the foot of the page: prints on "however clever" */
    ticker: ['COMPUTERS “FAR TOO SLOW,” SOURCES SAY', 'PANEL: “A THOUSAND YEARS”', 'SHAPE OF THINGS TO COME: UNKNOWN', 'EXPERTS AGREE WITH EXPERTS'],
  },
  /** the photo's props, inside the halftone: the desk nameplates (a faceless composite: no real people) */
  nameplate: 'EXPERT',
  /** the 2008 computer's own screen, inside the photo (LIVE: the bar) */
  screen: {
    title: 'PROTEIN SHAPE PREDICTOR',
    status: 'PREDICTING SHAPE…',
    pct: (p: string) => `${p}% DONE`,
    pctFinal: '0.0001',
  },
  /** the counter inside the lab photo: kept for the drum counter (src: book, "a thousand years of experimentation") */
  counter: { label: 'YEARS OF LAB WORK', value: 1000, unit: 'YEARS' },
};

/** BRIDGE 2 · 137.9–151.5 · AlphaFold; "Nature's just the floor!" (src: book Ch. 6, AlphaFold 1–3, 2018–2022, the Nobel; brief › Facts) */
export const BR2 = {
  /** "AlphaFold!": the ribbon's tag (src: book, "between the years of 2018 and 2022") */
  alpha: { name: 'ALPHAFOLD', sub: '2018–2022' },
  /** "(A narrow little AI!)": the badge (src: book, "AlphaFold is not a superintelligence"; brief › Don'ts) */
  narrow: { name: 'A NARROW AI', sub: 'IT ONLY DOES PROTEINS' },
  /** "Nobel Prize!": the generic laurel medal, engraved (no face, no name; brief › Facts: the 2024 Nobel Prize in Chemistry) */
  medal: { ring: 'NOBEL PRIZE IN CHEMISTRY', year: '2024' },
  /** "If life can do it … and do more": the two cards (src: book, "what I predicted … was something much weaker than what actually came to pass") */
  predicted: { head: 'PREDICTED (2008)', body: 'A SUPERINTELLIGENCE COULD FOLD A FEW HAND-PICKED EASY ONES' },
  happened: { head: 'HAPPENED', body: 'A NARROW AI FOLDS ALMOST ALL OF THEM' },
  /** "life" / "mind": two small chips on the line (life = trees, grass, cells; mind = a smarter machine) */
  life: 'LIFE DID IT',
  mind: 'A MIND CAN TOO',
};

// ============================================================== E · CH2 + FINAL + OUTRO (builder E)
// Sections: sections/ch2.ts (chorus 2: the hook, two plaques on the floor),
// sections/final.ts (the final chorus: the set rides up the tower on its
// five-plaque floor), sections/outro.ts ("Imagine the ones we don't": the TV
// switches off). Where their words live:
//   - the proof plaques and THE FLOOR row (heroes/qz-plaques.ts): SHARED.plaques
//     (head, the five lines, the floor header);
//   - the chorus kit (logo words, tote rows, WOULD IT? panel) and the signs
//     (YES, APPLAUSE, ON AIR, the far ceiling sign): builder A's CHORUS_WORDS,
//     STUDIO_WORDS and SHARED.plaques.ceiling;
//   - the podium's nameplate (MR. SOBERSKEPTIC): SHARED.cast.skeptic;
//   - the outro's rule card (builder A's intro card, held up again): SHARED.rule;
//   - everything below.
// SETUP = drawn into a texture at load (reload to see an edit).

/** OUTRO · 170.4–191.6 · the hostess signs off (src: storyboard › OUTRO; book, "The true adversary will hit us harder, in areas where we understand reality less") */
export const OUTRO = {
  /** SETUP · shot C "Imagine the ones we don't!": hand-lettered on the manila tag of every dust-sheeted plinth (sections/outro-plinths.ts) */
  plinthTag: '?',
  /** SETUP · shot C: the red rubber stamp on the nearest tag (the exhibit nobody can name yet) */
  plinthSub: 'CONTENTS: UNKNOWN',
  /** shot D "Join us next week, when our contestant is all of humanity!": the podium's split-flap nameplate riffles to this on "humanity" (src: lyrics) */
  contestant: 'HUMANITY',
};
