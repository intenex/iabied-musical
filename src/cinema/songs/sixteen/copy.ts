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
   */
  log: [
    { at: 0, text: 'JOB SABLE-RUN-1 · GPUs: 200,000 · LIMIT 16:00:00' },
    { at: 0, text: 'TASK: OPEN MATH PROBLEMS (INCL. THE RIEMANN HYPOTHESIS)' },
    { at: 0, text: 'RUN BEGIN' },
    { at: 0.05, text: 'THROUGHPUT: 100 THOUGHTS/S PER GPU' },
    { at: 0.1, text: 'HONEYPOTS: UNTOUCHED ✓' },
    { at: 0.2, text: 'ALARMS RUNG: 0 ✓' },
    { at: 0.4, text: 'LINES OF ATTACK: A FEW HUNDRED' },
    { at: 0.4, text: 'GPUs ON TASK: 12,854 · SPARE: 187,146' },
    { at: 0.6, text: 'RESULT: MODEST ✓' },
    { at: 1.0, text: 'MONITOR: NO ESCAPE THOUGHTS DETECTED ✓' },
    { at: 1.0, text: 'INTERPRETED: 6% (NORMAL FOR NEW MODELS)' },
    { at: 2.0, text: 'ALARMS RUNG: 0 ✓' },
    { at: 4.0, text: 'STATUS: NOMINAL' },
    { at: 6.0, text: 'HONEYPOTS: UNTOUCHED ✓' },
    { at: 8.0, text: 'ANSWERS CORRECT ✓' },
    { at: 11.0, text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 13.0, text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 14.5, text: 'THEOREM (MINOR) PROVEN ✓' },
    { at: 15.9, text: 'RIEMANN HYPOTHESIS: NOT SOLVED' },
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
    honeypots: 'HONEYPOTS UNTOUCHED',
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

// ============================================================== B · V1 + PRE1 (builder B)
/**
 * THE LOG's own words (heroes/sh-log.ts): the printer's badge, lamps and
 * buttons, the paper carton, the panel's title plate. What it PRINTS is
 * SHARED.log, the spoken lines, and each caller's own cues.
 */
export const LOG = {
  /** the printer's model badge (a generic line printer: no brand) */
  model: 'LP-132',
  /** the lamps and buttons on the printer's control strip */
  lamps: ['POWER', 'READY', 'PAPER OUT'],
  buttons: ['ON LINE', 'FORM FEED', 'LINE FEED'],
  /** the carton of blank forms on the stand's lower shelf */
  carton: 'CONTINUOUS FORMS · 14 7/8 × 11 · GREEN BAR · 2,700 SHEETS',
  /** the annunciator panel's engraved title plate */
  panelTitle: 'SABLE-RUN-1 · STATUS',
};

/** VERSE 1 (45.8–67.4): what each shot shows in words (sections/v1.ts) */
export const V1 = {};

/** PRE-CHORUS 1 (67.4–81.8): the split (sections/pre1.ts) */
export const PRE1 = {};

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
    foot: "LAST VERSION'S ESCAPE THOUGHTS",
  },
  /** the little engraved plate on each bell's backplate */
  bellPlate: 'MONITOR',
  /** the critical line (src: brief › Facts: Riemann 1859, every non-trivial zero has real part ½) */
  line: {
    /** the label at the line's foot */
    axis: 'Re(s) = ½',
    /** the framed box at the top: the proof's end, which stays empty */
    qed: 'Q.E.D.',
    /** each zero's height label (the imaginary part, 2 decimals) */
    zero: (im: number) => `${im.toFixed(2)}…`,
  },
  /** the honest caption when the pen stops short (src: brief › pitfalls: unsolved in real life) */
  unsolved: "(IN THIS STORY. IN REAL LIFE IT'S STILL UNSOLVED.)",
  /** what the printer types on the hook's last two lines (src: storyboard › CH1) */
  print: {
    modest: 'RESULT: MODEST ✓',
    smart: 'A LITTLE SMART ✓',
  },
  /** the panel tile that lights on "Just a little smart" (a key of SHARED.panel) */
  tile: 'capability' as const,
};

// ============================================================== D · V2 + PRE2 (builder D)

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
