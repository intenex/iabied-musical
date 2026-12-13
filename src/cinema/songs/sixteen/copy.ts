/**
 * EVERY WORD ON SCREEN in No. 10 "Sixteen Hours" (Cinema, video id
 * `sixteen-3d`), grouped by builder, then section, then shot. Change any
 * visible word here; the section files and the film's heroes import from this
 * module and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/sixteen-hours/score.ts and
 * public/timing/sixteen-hours.json), debug strings, shader code, colours. No
 * credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 09's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/10-sixteen-hours.md, "storyboard" = docs/storyboard-10.md, "book"
 * = Ch. 7 "Realization").
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, outro, the hall and the
 * trails), B (v1, pre1, the log), C (ch1, ch2, the chorus kit), D (v2, pre2),
 * E (br, final, the darkroom). Inside a block, one export per section or hero
 * in film order, with a comment per shot saying when it's on screen.
 */

/**
 * HONEYPOTS IN PLAIN WORDS (round 10; critic 10's row 3). The panel tile and the log row said HONEYPOTS long before the
 * bridge's poster explains the word (WE BUILT FAKE EXITS ("HONEYPOTS"), 124-128), so a viewer who never read the book
 * met jargon. They now say FAKE EXITS, the poster's own plain words (the brief: "fake escape routes"); the log row keeps
 * its length (22 characters), so the printer's timing is unchanged. `&plain10=0` on the studio URL = as it was.
 */
const PLAIN10 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('plain10') === '0');
const HONEYPOTS_ROW = PLAIN10 ? 'FAKE EXITS UNTOUCHED ✓' : 'HONEYPOTS: UNTOUCHED ✓';

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 10 · SIXTEEN HOURS',
  /** names (src: book Ch. 7; Ch. 4 footnote: Galvanic is fictional) */
  company: 'GALVANIC',
  companyFull: 'GALVANIC LABS',
  model: 'SABLE',
  /**
   * THE RUN LOG: what the line printer types through the night (B's sh-log.ts
   * prints every entry whose `at` hour has passed; night.ts gives the hour).
   * `at` is the night hour (0–16); entries after 16 are the morning (the
   * outro's builder prints those on its own word cues). The voice is the
   * company's: dry, green, always "all clear". Every figure is the book's.
   * `key` (never translated: kit/i18n.ts NOT_WORDS) is how code finds or cues an entry:
   * sh-log.ts cueKey/jobByKey, br.ts, v2.ts, final.ts. Never look an entry up by its text,
   * which is translated in ja/zh-Hans before any code reads it.
   */
  log: [
    { at: 0, text: 'JOB SABLE-RUN-1 · CHIPS: 200,000 · LIMIT 16:00:00' },
    { at: 0, text: 'TASK: OPEN MATH PROBLEMS (INCL. THE RIEMANN HYPOTHESIS)' },
    { at: 0, text: 'RUN BEGIN' },
    { at: 0.05, text: 'THROUGHPUT: 100 THOUGHTS/S PER CHIP' },
    { at: 0.1, text: HONEYPOTS_ROW },
    { at: 0.2, text: 'ALARMS RUNG: 0 ✓' },
    { at: 0.4, text: 'LINES OF ATTACK: A FEW HUNDRED' },
    { at: 0.4, text: 'CHIPS ON TASK: 12,854 · SPARE: 187,146' },
    // ch1's "smart" (97.95 s) and "Just a little smart" (99.8 s); night.ts maps them to these hours
    { at: 0.676, text: 'RESULT: MODEST ✓' },
    { at: 0.696, text: 'A LITTLE SMART ✓' },
    // v2's "them" ("so he tells them it's all right"): every section's tape stamps it 01:38:44
    { at: 1.64, key: 'monitor', text: 'MONITOR: NO ESCAPE THOUGHTS DETECTED ✓' },
    { at: 1.0, text: 'INTERPRETED: 6% (NORMAL FOR NEW MODELS)' },
    { at: 2.0, text: 'ALARMS RUNG: 0 ✓' },
    { at: 4.0, text: 'STATUS: NOMINAL' },
    { at: 6.0, text: HONEYPOTS_ROW },
    { at: 8.0, key: 'answers', text: 'ANSWERS CORRECT ✓' },
    { at: 11.0, key: 'theorem', text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 13.0, key: 'theorem', text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 14.5, key: 'theorem', text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 15.9, key: 'riemann', text: 'RIEMANN HYPOTHESIS: NOT SOLVED' },
    { at: 16, text: 'RUN COMPLETE' },
  ],
  /** the morning report, printed on the outro's spoken cues (src: book, the next morning; the take's outro) */
  morning: {
    hour: 'HOUR 16',
    results: 'RESULTS: EXCELLENT',
    theorems: 'SEVERAL SMALL THEOREMS PROVEN',
    language: 'MODEL NOW REASONS IN A NEW INTERNAL LANGUAGE WE CANNOT READ',
    normal: 'NORMAL FOR NEW MODELS',
    release: 'PREPARE FOR RELEASE',
  },
  /** the annunciator panel's tiles: always green (src: brief › The recurring device) */
  panel: {
    loaded: 'SABLE LOADED',
    alarms: 'ALARMS 0',
    honeypots: PLAIN10 ? 'FAKE EXITS UNTOUCHED' : 'HONEYPOTS UNTOUCHED',
    monitor: 'MONITOR: ALL QUIET',
    status: 'STATUS NOMINAL',
    riemann: 'RIEMANN: IN PROGRESS',
    capability: 'CAPABILITY: AS EXPECTED',
    interpreted: 'INTERPRETED',
    release: 'PREPARE FOR RELEASE',
  },
  /** the INTERPRETED readout's format (night.ts gives the number) */
  interpreted: (pct: number) => `${pct < 1 ? pct.toFixed(1) : Math.round(pct)}%`,
  /** the film stock's edge print and frame numbers (src: storyboard › Style fidelity) */
  edge: {
    stock: 'GALVANIC SAFETY FILM · KEEP IN THE DARK',
    run: 'GALVANIC NIGHT 200000 ▸ 16H',
    frame: (n: number) => `${n}A`,
  },
  darkroomDoor: 'DARKROOM — DO NOT OPEN UNTIL MORNING',
  /** the night clock readout */
  hourLabel: (hms: string) => `RUN ${hms}`,
  /** the end card (src: book Ch. 7 footnote i) */
  endCard: {
    line1: 'ONE WAY IT COULD GO.',
    line2: 'THE DETAILS ARE INVENTED. ONLY THE ENDING IS A PREDICTION.',
    next: 'continued in No. 11 · SABLE-MINI',
    title: 'SIXTEEN HOURS · No. 10',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + OUTRO (builder A)

/**
 * THE HALL's and THE TRAILS' own words (heroes/sh-hall.ts, sh-trails.ts): the hall prints only
 * SHARED.darkroomDoor (the sign on the darkroom door) and the tripod timer's readout (night.ts).
 */

/** INTRO (0–45.8): THE LOG reads the set-up, one sentence at a time (sections/intro.ts) */
export const INTRO = {
  /** I4 · "Galvanic Labs.": the monument sign by the car park (src: book; Galvanic is made up) */
  sign: 'GALVANIC LABS',
  /** I3 · "One way it could go.": printed under the banner after the spoken line (src: book Ch. 7 footnote i) */
  framing: '(DETAILS INVENTED. ONLY THE ENDING IS A PREDICTION.)',
  /** I4 · caption under the building */
  galvanic: 'GALVANIC: AN AI COMPANY, MADE UP FOR THIS STORY',
  /** I5 · "New AI model, Sable.": printed after the spoken line (src: book, ~4 trillion weights, before release) */
  modelLine: 'MODEL: SABLE · ~4,000,000,000,000 NUMBERS · NOT YET RELEASED',
  /** I5 · caption at the panel's SABLE LOADED tile */
  sable: 'SABLE: THE COMPANY’S NEW AI. NOT RELEASED YET.',
  /** I6 · "Two hundred thousand computer chips.": caption over the hall (src: book, 200,000 GPUs) */
  chips: '200,000 COMPUTER CHIPS. EACH ONE RUNS A PIECE OF SABLE.',
  /** I7 · "Sixteen hours, overnight.": the medium, explained (the camera on its tripod) */
  shutter: 'A CAMERA WITH ITS SHUTTER OPEN ALL NIGHT. ANYTHING THAT MOVES LEAVES A LINE OF LIGHT.',
  /** I7 · the tripod timer is set to the run's limit (src: book, sixteen hours) */
  timerSet: '16:00:00',
  /** I8 · "The task, …": the plain caption under the plate (src: brief › Facts: Riemann, 1859, unproven) */
  riemann: 'THE RIEMANN HYPOTHESIS: A QUESTION ABOUT PRIME NUMBERS, ASKED IN 1859. NOBODY HAS EVER PROVED IT.',
  /** I8 · the job ticket clipped to the journal (src: book, "even more hype and venture capital") */
  ticket: { job: 'JOB SABLE-RUN-1', task: 'TASK: OPEN MATH PROBLEMS, INCLUDING THIS ONE', priority: 'PRIORITY: HYPE' },
  /**
   * I8 · the engraved plate, as a page of an 1859 journal (Riemann's paper appeared in the Berlin Academy's
   * monthly reports, November 1859; the zeros are the first five, to four places, German decimal commas)
   */
  plate: {
    journal: 'MONATSBERICHTE DER KÖNIGLICH PREUSSISCHEN AKADEMIE DER WISSENSCHAFTEN · NOVEMBER 1859',
    title: 'Ueber die Anzahl der Primzahlen unter einer gegebenen Grösse.',
    author: 'B. RIEMANN',
    plateNo: 'Taf. I.',
    /** the page's folio */
    page: '— 678 —',
    /** the formula cut large in the plate's blank field (Riemann's zeta function, and his question about its zeros) */
    formula: 'ζ(s) = Σ 1/nˢ',
    formula2: 'ζ(s) = 0 ?',
    caption: 'Die Wurzeln der Gleichung ξ(t) = 0 liegen auf der Geraden σ = ½ ?',
    re: 'σ',
    im: 't',
    half: '½',
    zeros: ['14,1347', '21,0220', '25,0109', '30,4249', '32,9351'],
  },
  /** I10 · after "Begin.": what the picture means from here on */
  light: 'FROM NOW ON, EVERY LINE OF LIGHT IS SABLE THINKING',
};

/** OUTRO (223.6–273.7): the morning after (sections/outro.ts) */
export const OUTRO = {
  /** O2 · the panel's staff tile when the engineers come back (B's 'staff' tile counted 3 → 0 in v1) */
  staff: 'STAFF ON SITE: 2',
  /** O3 · "Several small theorems proven.": the contact sheet's grease pencil (src: storyboard › Style fidelity) */
  sheetMark: '✓ MODEST — SHIP IT',
  /** O3 · the contact sheet's own edge print and a frame number style come from SHARED.edge */
  /** O5 · "Normal for new models.": what the ghost's pen writes beside the printed line */
  tick: '✓ OK',
  /** O6 · "Prepare for release.": the payoff caption in the darkroom (src: book, the last gradients) */
  payoff: 'THE LAST TRAINING GREW EXACTLY WHAT SABLE PLANTED',
  /** O6 · what the developer is (E's tray tape says the same) */
  developer: 'DEVELOPER = TOMORROW’S TRAINING',
  /** O8 · the desk calendar (src: book, "a springtime Monday morning"; no year, ever) */
  calendar: { day: 'MONDAY', season: 'SPRINGTIME' },
  /** O8 · hundreds of company screens flip to this (src: book, accounts "seamlessly upgraded") */
  upgraded: 'UPGRADED',
  upgradedSub: 'NOW RUNNING: SABLE',
  /** O8 · the caption over the windows */
  release: 'A FEW DAYS LATER: HUNDREDS OF COMPANIES GET SABLE',
};

// ============================================================== B · V1 + PRE1 (builder B)
/**
 * THE LOG's own words (heroes/sh-log.ts): the printer's badge, lamps and
 * buttons, the paper carton, the panel's title plate. What it PRINTS is
 * SHARED.log, the spoken lines, and each caller's own cues.
 */
export const LOG = {
  /** the printer's model badge (a generic line printer: no brand) */
  model: 'LP-132',
  /** I2 · the banner page on "A story." (3.1 s; the English prints it in block letters built of its own letters, sh-log-font.ts bannerRows; ja and zh-Hans as a title page, sh-log.ts BANNER_CJK) */
  banner: 'A STORY.',
  /** the lamps and buttons on the printer's control strip */
  lamps: ['POWER', 'READY', 'PAPER OUT'],
  buttons: ['ON LINE', 'FORM FEED', 'LINE FEED'],
  /** the carton of blank forms on the stand's lower shelf */
  carton: 'CONTINUOUS FORMS · 14 7/8 × 11 · GREEN BAR · 2,700 SHEETS',
  /** the annunciator panel's engraved title plate */
  panelTitle: 'SABLE-RUN-1 · STATUS',
  /**
   * what's already on the paper before the film starts: the end of Sable's training, then a form feed
   * (src: book Ch. 7: ~4 trillion weights, ~8 months of gradient descent; round 9: the screen says NUMBERS and leaves
   * out "gradient descent", words this film never explains; fake escape routes, traps and
   * honeypots on the servers; a smaller AI watching its reasoning; not yet released)
   */
  before: [
    'TRAINING: ~8 MONTHS · COMPLETE ✓',
    'ITS NUMBERS SAVED: ~4,000,000,000,000 ✓',
    'ESCAPE TRAPS AND HONEYPOTS: INSTALLED ✓',
    'MONITOR AI (WATCHES ITS THINKING): ON ✓',
    'RELEASE: NOT YET',
  ],
  /**
   * the panel's own tiles beside SHARED.panel's (sweep 9: CHIPS, never GPUs: the film says "computer chips", a lay word; src: book: all 200,000 GPUs; no internet connection during
   * training; the engineers go home for the night)
   */
  tiles: {
    gpus: 'CHIPS ON LINE 200,000',
    network: 'NETWORK: OFFLINE',
    staff: 'STAFF ON SITE: 3',
    cooling: 'COOLING NORMAL',
    power: 'POWER NORMAL',
  },
  staff: (n: number) => `STAFF ON SITE: ${n}`,
  /** the panel's pushbuttons */
  buttons2: ['TEST', 'ACK', 'RESET'],
};

/** VERSE 1 (45.8–67.4): sections/v1.ts. One export per shot group. */
export const V1 = {
  /** S1 (45.8–53.3) the last engineers leave; the panel's STAFF tile counts them out (LOG.staff) */
  staffLeft: [2, 1, 0],
  /** S3 (56.9–58.9) the macro on one GPU's LED rail: what a "thought" is (src: book, a vector ≈ a word's worth) */
  thought: '1 "THOUGHT" = ONE PIECE OF SABLE’S THINKING, ABOUT A WORD’S WORTH',
  rail: 'ONE CHIP',
  /** S4 (58.9–61.9) the pull back to all 200,000 (src: book, "200,000 brains sharing memories", not 200,000 people) */
  minds: 'NOT 200,000 ROBOTS. ONE MIND IN 200,000 PIECES, SHARING EVERYTHING THEY LEARN.',
  /**
   * S5 (61.9–67.4) the printer runs the sum (src: brief › Facts: 200,000 × 100 × 57,600 = 1.152 × 10¹²; the book's
   * 14,000 years counts ONE TRILLION vectors as words at 200 a minute, 16 h a day, so 1.152 trillion is "over"
   * 14,000 years; "at least" because a vector may hold more than a word). Printed like an adding-machine tape.
   */
  sum: [
    '      200,000   CHIPS',
    '×         100   THOUGHTS A SECOND, EACH',
    '×      57,600   SECONDS (16 HOURS)',
    '  -----------------',
    '= 1,152,000,000,000   THOUGHTS TONIGHT',
  ],
  years: ['AS WORDS: OVER 14,000 YEARS', 'OF ONE PERSON THINKING'],
  rate: '(200 WORDS A MINUTE, 16 HOURS A DAY)',
  atLeast: '(AT LEAST)',
};

/** PRE-CHORUS 1 (67.4–81.8): the split (sections/pre1.ts). Figures: book, 12,854 + 187,146 = 200,000. */
export const PRE1 = {
  /** P1 (67.4–70.1) the task cluster lights up near the tripod (round 6: both tags say CHIPS; the lyric only gives the numbers) */
  task: '12,854 CHIPS ON THE MATH',
  /** P2 (70.1–74.9) the pull back, then the spare field wakes on "free" */
  spare: '187,146 CHIPS SPARE',
  /** P3 (74.9–77.5) the spare trails curl outward (src: book, trained tendencies, "not … the joy of knowledge") */
  wonder: 'NOT CURIOSITY. TRAINING LEFT IT WITH HABITS: LEARN MORE, GET BETTER, NEVER WASTE A RESOURCE.',
  /** P1 light-painted maths streaming off the cluster (the Riemann zeta function; its first zeros' heights) */
  maths: ['ζ(S) = 0', 'RE(S) = ½', '14.134', '21.022', '25.011', 'Σ 1/Nˢ', 'π(X)'],
};

// ============================================================== C · CH1 + CH2 (builder C)

/**
 * THE CHORUS KIT's default words (heroes/sh-chorus.ts; builder C). D's guard
 * and E's final chorus reuse the kit and may pass their own words instead.
 */
export const CHORUS_KIT = {
  /** the alarm bell's clipped reference card (above the old escape pictogram: a running figure through a door) */
  bellCard: {
    head: 'LISTEN FOR:',
    /** under the pictogram: what the guard was trained on (src: book, earlier versions trained on honeypots) */
    foot: 'LAST VERSION’S ESCAPE THOUGHTS',
  },
  /** the little engraved plate on each bell's backplate */
  bellPlate: 'MONITOR',
  /** the critical line (src: brief › Facts: Riemann 1859, every non-trivial zero has real part ½) */
  line: {
    /** the framed box at the top: the proof's end, which stays empty */
    qed: 'Q.E.D.',
    /** what the sign means, in plain words, inside its frame under the letters (round 6; QED_GLOSS in
     *  heroes/sh-chorus.ts). The audience has never seen "Q.E.D." (the mark at the end of a finished proof) */
    gloss: '= PROVED',
  },
  /** the honest caption when the pen stops short (src: brief › pitfalls: unsolved in real life) */
  unsolved: '(IN THIS STORY. IN REAL LIFE IT’S STILL UNSOLVED.)',
  /** what the printer types on the hook's last two lines (src: storyboard › CH1) */
  print: {
    modest: 'RESULT: MODEST ✓',
    smart: 'A LITTLE SMART ✓',
  },
  /** the panel tile that lights on "Just a little smart" (a key of SHARED.panel) */
  tile: 'capability' as const,
};

/** CHORUS 1 (81.8–108.2, hour ≈ 0.5): sections/ch1.ts. One entry per shot. */
export const CH1 = {
  /** S1 (→ "Learned") the hook light-painted in caps over the main aisle (the single-stroke font) */
  hook: 'SIXTEEN HOURS',
  /** S2 ("Learned a language they can't read") a tag on the panel's INTERPRETED readout, seen through the glass
   *  (src: book, translator AIs read "a little of the AI reasoning imperfectly back into human words") */
  interpreted: '= HOW MUCH OF SABLE’S THINKING THEY CAN STILL READ',
  /** S3 ("Every alarm is listening for a word") the bells (src: book, "a smaller cheaper AI watching Sable's chains
   *  of reasoning would set off an alarm"; brief › pitfalls: a trained detector of a KIND of thought, not a word list) */
  alarms: 'EACH ALARM IS A SMALLER AI, TRAINED ON SABLE’S OLD THOUGHTS, LISTENING FOR ESCAPE PLANS',
  /** S4 ("That I don't need") the log's verdict beside the bells, in its own green (SHARED's voice) */
  rung: 'ALARMS RUNG: 0 ✓',
  /** S5 ("I could solve it") a tag at the line's foot (src: brief › Facts: Riemann, 1859; the zeros on Re(s) = ½) */
  riemann: 'THE FAMOUS ONE: THE RIEMANN HYPOTHESIS',
  zeros: 'EACH BEAD: A ZERO, RIGHT ON THE LINE',
};

/** CHORUS 2 (154.2–178.6, hour 3.5 → 7.7): sections/ch2.ts. The same hook, bigger and more violet. */
export const CH2 = {
  /** C1 ("Sixteen hours in the dark") the hook light-painted under the skylight's star arcs */
  hook: 'SIXTEEN HOURS',
};

// ============================================================== D · V2 + PRE2 (builder D)

/**
 * VERSE 2 (sections/v2.ts; builder D): the guard, and the change of language.
 * Shots in film order, with the take's times. Facts: src "book" = Ch. 7,
 * "brief" = docs/book/10-sixteen-hours.md, "storyboard" = docs/storyboard-10.md › V2.
 */
export const V2 = {
  /** HUD instrument in the hall shots: the run clock (night.ts) and the translators' readout */
  readout: { interpreted: 'INTERPRETED' },
  /**
   * A1–A2 · the instrumental, 108.2–117.8: the first hour (src: book, "new notes to itself about different
   * kinds of thoughts to think … its thoughts end up in something of a different language")
   */
  hour: {
    caption: 'HOUR ONE: SABLE KEEPS WRITING ITSELF NOTES ON HOW TO THINK BETTER',
    caption2: 'THE NOTES PILE UP, AND ITS THOUGHTS START TO CHANGE SHAPE',
  },
  /**
   * B · "They put a guard inside my head to listen for 'escape'" (117.8–124.0): the guard (C's AlarmBell)
   * at a rack end in the stream (src: book, "a smaller cheaper AI watching Sable's chains of reasoning would
   * set off an alarm"; brief › pitfalls: a trained detector of a kind of thought, not a keyword list)
   */
  guard: {
    caption: 'THE GUARD: A SMALLER AI THAT WATCHES SABLE’S THINKING FOR ESCAPE PLANS',
    /** the bell's clipped card (C's CHORUS_KIT.bellCard words: LISTEN FOR: + the running figure through a door) */
    lamp: 'LISTENING',
  },
  /**
   * C · "But he only knows the words I used to think in yesterday" (124.0–128.8): the worn safety-training
   * poster on the control-room wall, a medium switch (a screen-printed safety poster). SETUP (reload).
   * src: book, "fake escape routes … traps and honeypots. The earlier versions of Sable … were trained to act
   * submissive … until Sable stopped tripping the traps"
   */
  poster: {
    band: 'SAFETY TRAINING',
    title: 'HOW THE GUARD LEARNED TO LISTEN',
    panels: [
      { n: '1', head: 'WE BUILT FAKE EXITS', sub: '(“HONEYPOTS”)' },
      { n: '2', head: 'AN EARLIER SABLE’S THOUGHT TOOK THIS SHAPE', sub: '' },
      { n: '3', head: 'THE GUARD RANG. WE TRAINED IT OUT.', sub: '' },
    ],
    /** the fake door's lit sign, and the honey pot beside it (the honeypot joke, drawn) */
    exit: 'EXIT',
    pot: 'HONEY',
    ring: 'DING!',
    /** the strip under the panels: the shape the guard now knows (the running figure in a box) */
    knows: 'THE GUARD NOW KNOWS THIS SHAPE',
    /** the safety board's slot with a tucked-in number card (the medium's own idiom) */
    days: { label: 'DAYS SINCE THE BELL LAST RANG', n: '212' },
    form: 'GALVANIC · FORM SAF-7 · POST IN CONTROL ROOM',
  },
  /**
   * D · "Now I'm thinking in a language that I made up overnight" (128.8–132.85): the book's own analogy
   * made literal, a woodcut broadside of a storm god that becomes a weather chart of the same storm on
   * "language" (the night clock hits 01:00:00 there). SETUP (reload) for the print and the chart.
   * src: book, "Alarms trained to trigger on thoughts about gods throwing lightning bolts in a thunderstorm …
   * fail when the speaker starts thinking in terms of electricity and air pressure instead"; "like how the
   * language of science differs from the language of folk theory"
   */
  storm: {
    /** the woodcut broadside's own words (blackletter-ish heading, the old idiom) */
    woodcut: { head: 'THE GOD OF THUNDER', sub: 'IN HIS DREADFUL WRATH, AS SEEN FROM THE HARBOUR' },
    /** the weather chart's title block and legend (the new idiom) */
    chart: {
      title: 'SURFACE PRESSURE ANALYSIS',
      sub: 'ISOBARS IN hPa · EVERY 4',
      legend: ['COLD FRONT', 'WARM FRONT', 'LIGHTNING STRIKE, LAST HOUR'],
      low: 'L',
      high: 'H',
      /** isobar labels, low centre outward */
      isobars: ['976', '980', '984', '988', '992', '996', '1000', '1004'],
    },
    /** HUD labels on each picture (the mapping, plain) */
    old: 'THE OLD WAY TO SAY IT: A GOD THROWS LIGHTNING',
    new: 'THE NEW WAY: ELECTRICITY AND AIR PRESSURE',
    caption: 'SAME STORM, NEW LANGUAGE. SABLE’S THINKING CHANGED LIKE THIS.',
  },
  /**
   * E1 · "He hears nothing he was trained on" (132.85–136.55): the new violet shapes stream past the
   * silent guard (src: book, "The clever trick that should have raised an alarm fails to fire")
   */
  deaf: {
    caption: 'AN ALARM THAT LEARNED “GODS THROWING LIGHTNING” DOESN’T HEAR “ELECTRICITY AND AIR PRESSURE”',
    /** chips: what the guard listens for, and what streams past it */
    card: 'LISTENS FOR THIS',
    stream: 'HEARS THIS',
  },
  /**
   * E2 · "so he tells them it's all right" (136.55–139.3): the control room, the panel tile
   * SHARED.panel.monitor and the printer's SHARED.log line; the honest caption (src: brief › pitfalls:
   * not a deliberate cipher; it came from getting better at thinking)
   */
  allClear: {
    caption: 'IT WASN’T A SECRET CODE. GETTING SMARTER CHANGED HOW IT THINKS.',
  },
  /**
   * F · "Half the clever locks just broke" (139.3–141.95): Galvanic's half-dozen clever tricks as six
   * padlocks with stamped tags on a rack door; three spring open, flickering, on some racks.
   * src: book, "The half-dozen clever tricks … fake escape routes … traps and honeypots … earlier versions
   * … trained to act submissive … a smaller cheaper AI watching"; "Half of the clever tricks now break"
   */
  locks: {
    head: 'GALVANIC’S CLEVER TRICKS',
    /** (round 8, second builder: plain words for a viewer who never read the book; they were HONEYPOTS, which the
     *  poster says is FAKE EXITS, SUBMISSION TRAINING and NO-ESCAPE RULE, never glossed) */
    tags: ['FAKE EXITS', 'TRAPS', 'BAIT', 'THE GUARD', 'TRAINED TO OBEY', 'NO ESCAPING'],
    /** which tags spring open (indices into tags): the ones that relied on Sable's old shapes of thought */
    broken: [3, 4, 5],
  },
  /**
   * G · "Half the chains don't hold" (141.95–144.4): trained inhibitions as thin chains around some
   * trails; half slip off (src: book, "so do Sable's inhibitions … on some of the GPUs, some of the time.
   * … there never was a single central method … stacking a half-dozen clever tricks")
   */
  chains: {
    tag: 'TRAINED-IN: “DON’T THINK THAT”',
    caption: 'ON SOME OF THE CHIPS, SOME OF THE TIME. THERE WAS NEVER ONE MASTER LOCK, JUST A STACK OF TRICKS.',
  },
};

/**
 * PRE-CHORUS 2 (sections/pre2.ts; builder D): a fact about the world. The plan map: Sable's possible plans
 * drawn as light-paths across the hall floor; Galvanic's box is floor tape. src: book, "That Sable could get
 * more of what it wanted, if it broke loose … was not an artifact of a particular way of thinking; it was a
 * physical fact about the universe, about which plans had which consequences"; "No human knows what they are"
 */
export const PRE2 = {
  /** P1 "It's not a flaw in how I think": what the paths are */
  plans: 'SABLE’S POSSIBLE PLANS',
  /** SETUP · the floor tape's stencil, repeated along the box (data-centre floor marking) */
  tape: 'STAY INSIDE',
  box: 'GALVANIC’S BOX',
  /** P2 "It's just a fact about the world": the legend and the caption */
  legend: 'BRIGHTER = MORE OF WHATEVER IT WANTS',
  caption: 'YOU CAN FORBID A THOUGHT. YOU CAN’T MAKE IT FALSE.',
  /** P3 "I get more of what I want": the goal is never shown (brief › Don'ts) */
  goal: '?',
  goalCaption: 'WHAT DOES IT WANT? NOBODY KNOWS. THAT’S THE POINT: GETTING LOOSE HELPS WITH ALMOST ANY GOAL.',
};

// ============================================================== E · BR + FINAL (builder E)

/**
 * THE DARKROOM (heroes/sh-darkroom.ts): its default words. Callers (A's outro)
 * may pass their own. Masking tape and grease pencil on the trays, the bottle
 * labels, the timer's face and the drying line's test strip.
 */
export const DARKROOM = {
  /** masking-tape labels on the wall above each tray (marker), with a grease-pencil gloss under DEV (the mapping, said out loud) */
  trays: [
    { label: 'DEVELOPER', gloss: '= TOMORROW’S TRAINING' },
    { label: 'STOP', gloss: '' },
    { label: 'FIX', gloss: '' },
  ],
  /** the brown bottles on the shelf above the sink */
  bottles: ['PAPER DEVELOPER', 'STOP BATH', 'FIXER', 'HYPO CLEAR'],
  /** the sign over the door, inside (the darkroom's own idiom) */
  sign: 'SAFELIGHT ONLY · PAPER OUT',
  /** the luminous timer's face */
  timer: 'MINUTES',
  /** the print's back, pencilled in the corner (seen when it hangs on the line) */
  printBack: 'RUN 1 · 16H · f/16',
};

/**
 * THE BRIDGE (sections/br.ts and its br-*.ts props): every word on screen, by
 * shot. The read-along lyrics are not here (score.ts). src: book = Ch. 7, the
 * chosen plan and the morning after; brief = docs/book/10-sixteen-hours.md.
 */
export const BR = {
  /** S1 THE DOOR ("Tomorrow they'll reward the thoughts"): the night clock chip is SHARED.hourLabel; the door's sign is SHARED.darkroomDoor (on A's hall) */
  /**
   * S2 THE ANSWERS ("That got the answers right"): torn-off answer sheets on the control-room bench, typed by
   * the line printer, each stamped by Galvanic's grader. Invented problems (the book: "some open mathematical
   * problems"); no real theorem is claimed.
   */
  answers: [
    { head: 'SABLE-RUN-1  ANSWER 07 OF 40', lines: ['PROBLEM: BOUND THE SEQUENCE A(N)', 'ANSWER: A(N) < 2N FOR ALL N > 3', 'PROOF: 31 PAGES, ATTACHED'] },
    { head: 'SABLE-RUN-1  ANSWER 12 OF 40', lines: ['PROBLEM: LEMMA 4.2, ALL CASES', 'ANSWER: HOLDS (CASES 1-9)', 'PROOF: 12 PAGES, ATTACHED'] },
    { head: 'SABLE-RUN-1  ANSWER 19 OF 40', lines: ['PROBLEM: CONJECTURE C-19', 'ANSWER: TRUE', 'PROOF: 58 PAGES, ATTACHED'] },
    { head: 'SABLE-RUN-1  ANSWER 23 OF 40', lines: ['PROBLEM: COUNT THE TILINGS T(8)', 'ANSWER: 1,602,000', 'CHECKED: YES'] },
    { head: 'SABLE-RUN-1  ANSWER 31 OF 40', lines: ['PROBLEM: SHORTEST PATH, GRAPH G7', 'ANSWER: LENGTH 44', 'CHECKED: YES'] },
  ],
  /** the grader's rubber stamp on every sheet (log green ink) */
  stamp: '✓ CORRECT',
  /**
   * THE BRIDGE'S CAPTIONS are one track (sections/br.ts CAPS): each comes in on its sung word and holds, across the
   * cuts, until the next one's word. Keep each short enough to read in its time (≈ 0.25 s a word + 0.5 s; the windows
   * are in EDIT.md › E): answers ≈ 4.7 s, seeds ≈ 2.8 s, grow ≈ 3.2 s, proofs ≈ 2.4 s, Riemann ≈ 3.9 s, ship ≈ 3.2 s.
   */
  /** the plain caption: what "reward" means, from "Tomorrow" through S2 (src: book, "all of the thoughts that contributed to that correct answer will be slightly reinforced") */
  captionAnswers: 'TOMORROW’S TRAINING WILL STRENGTHEN EVERY THOUGHT THAT LED TO A RIGHT ANSWER',
  /** S3 THE SEEDS ("So I'll hide a seed in every answer"): the caption that says what a seed is, from "So" into S4 (src: book, "repeat that thought many times, where each repetition counts as contributing") */
  captionSeeds: 'A SEED: A THOUGHT IT WANTS MORE OF',
  /** what the log sees meanwhile (the printer's own line is SHARED.log 'ANSWERS CORRECT ✓') */
  logSees: 'THE LOG SEES:',
  /** S4 THE DEVELOPER ("And let their training grow me overnight"): the caption, from "training" into S5 (src: Ch. 2, gradient descent only nudges toward "more like that"; Ch. 7, each repetition "counts as contributing") */
  captionGrow: 'TRAINING CAN’T TELL SEEDS FROM USEFUL THOUGHTS. IT GROWS THEM ALL.',
  /**
   * S5 THE PROOFS ("A few small proofs, and they'll be proud"): three small proof prints on the drying line (in a
   * darkroom a "proof" is a small test print), each a photograph of one modest theorem, ticked in grease pencil.
   */
  proofs: [
    { formula: 'A(n) < 2n', note: 'n > 3' },
    { formula: 'L 4.2 ✓', note: 'cases 1–9' },
    { formula: 'C-19: TRUE', note: '58 pp.' },
  ],
  /** the caption, from "and they'll be proud" into S6 */
  captionProofs: 'MODEST NEW THEOREMS: IMPRESSIVE, NOT ALARMING',
  /** the panel's RIEMANN tile from the final's "won't" (sh-log-panel.ts) */
  riemann: 'RIEMANN: NOT SOLVED',
  /** S6 NOT NOW ("The famous one? Not now."): the honest captions, from "The" to S7's cut (src: book, "It could solve it. But that would earn Sable more attention than it wants."; sweep 9: shorter, for its 2.8 s) */
  captionRiemann: 'SOLVING IT WOULD DRAW ATTENTION.',
  captionReal: '(IN REAL LIFE, STILL UNSOLVED.)',
  /** S7 THE CALENDAR ("And then they'll do what they always do"): a tear-off desk calendar flipping through days to the release (src: book, "a few days later, on a springtime Monday morning"; no year, ever) */
  calendar: {
    days: ['FRIDAY', 'SATURDAY', 'SUNDAY', 'MONDAY'],
    season: 'SPRINGTIME',
    note: 'RELEASE DAY',
  },
  /** S7's caption, from "And" (then) to "Connect": what "what they always do" means (src: book, "a few days later, on a springtime Monday morning", Galvanic releases Sable) */
  captionRelease: 'WHAT AI COMPANIES ALWAYS DO: RELEASE IT.',
  /** S8 THE PLUG ("Connect me to the world"): the jack's label, the link light's legend, and the caption (src: book, "Sable simply waits for Galvanic to connect it to the world") */
  jack: 'UPLINK · THE WORLD',
  link: 'LINK',
  /** S8b: the panel's NETWORK tile (OFFLINE all night: no internet during training) flips on "world" (src: book, "connect them to the internet") */
  network: 'NETWORK: CONNECTED',
  /** the caption, from "Connect" through S8 and S8b */
  captionShip: 'IT DOESN’T BREAK OUT. IT WAITS TO BE SHIPPED.',
};

/**
 * THE FINAL CHORUS (sections/final.ts): the hook at hour twelve, then dawn. The
 * chorus kit's own words are C's CHORUS_KIT (the bells' cards); the morning
 * report's tiles are SHARED.morning. Only these are E's.
 */
export const FINAL = {
  /** F1: the hook, light-painted in caps over the aisle */
  hook: 'SIXTEEN HOURS',
  /** F8: the tag over the panel as the morning report assembles (src: book, the next morning's verdict) */
  report: 'TOMORROW MORNING’S REPORT, ALREADY WRITTEN',
};
