/**
 * EVERY WORD ON SCREEN in No. 01 "Easy Call" (Cinema, video id `easy-3d`),
 * grouped by section, then shot, in this order: intro, v1, pre, chorus,
 * ch-fall, ch-planet, v2, bridge, break, outro, shared. Change any visible
 * word here; the section files (sections/*.ts) and the film's heroes import
 * from this module and only draw. The edit map is EDIT.md (same folder).
 *
 * What is NOT here:
 *  - the read-along lyrics: they come from the score
 *    (src/videos/easy-call/score.ts) and the aligned timing
 *    (public/timing/easy-call.json);
 *  - look-dev / debug strings, shader code, font names, colours, charsets.
 *
 * Rules of thumb (see EDIT.md, "Gotchas"):
 *  - Functions are templates: the section formats the number (padding,
 *    commas, decimals) and passes it in as a string. Keep the `${…}` slots.
 *  - SETUP: text drawn into a texture (canvas art) or built as 3D type when
 *    the section loads. It only refreshes on setup: reload the page (or
 *    re-run the render) after editing.
 *  - BOARD n: split-flap cells. A board string must fit n cells (shorter is
 *    padded with blanks, longer is cut off) and may only use the flap drum's
 *    characters: A-Z 0-9 space . , : - · ? ! / ' & + % ( ) #  (lowercase is
 *    upper-cased; anything else lands blank). Column widths: DEPARTS 8,
 *    FROM 23, ROUTE 6, DESTINATION 13, STATUS 9; header 23; sub-header 28;
 *    the monumental board 4 rows x 9.
 *  - MIRRORS THE LYRIC: hero type that repeats the sung words. If the score
 *    changes, change it here too (the read-along layer updates by itself).
 *  - Facts carry a `src:` comment. "brief" = docs/book/01-easy-call.md
 *    ("Facts for the screen"); "storyboard" = docs/storyboard-01.md.
 *  - Times in comments are approximate (the aligned take); hits are keyed to
 *    the sung words, not to these numbers.
 */

// ============================================================== INTRO (0.18–16.30): the board of the future

export const INTRO = {
  /** top-left slate (~2.6–15.9 s) */
  slate: 'No. 01 · EASY CALL · OVERTURE',
  /** bottom-right timecode (~2.6–15.9 s); s = seconds, f = frame, both 2-digit */
  timecode: (s: string, f: string) => `TC 00:00:${s}:${f}`,
  /** BOARD 23 (the header row): DEPARTURES lands in cells 1-10 on the opening's first clock tick after 0.55 s, · THE FUTURE on the next in cells 11-23 (intro.ts `HEAD_FIRST`; with `&introhead=0` on "Some" ~3.6 s and "future" ~4.4 s) */
  header: { departures: 'DEPARTURES', theFuture: ' · THE FUTURE' },
  /**
   * BOARD 8 (DEPARTS of the FLIGHT row): the forecast that almost holds,
   * letter by letter between "future" and "can't" (~4.9–6.4 s). Only the
   * first 7 cells ever land; the 8th keeps riffling, then it all re-riffles.
   * src: Wilbur Wright's 1901 "a thousand years" (brief).
   */
  almostForecast: '1000 YRS',
  /** its callout on the dark wall beside the board (~5.6–6.6 s); src: brief (1901) */
  forecastCallout: { label: 'FORECAST: 1000 YRS', sub: 'a famous forecast · 1901' },
  /** HARD CALL chip on DEPARTS, lands on "know" (~6.8 s) */
  whenChip: 'WHEN: UNKNOWABLE',
  /** HARD CALL chip right of STATUS as the hard rows are stamped, the breath (~8.75–9.9 s) */
  detailsChip: 'THE DETAILS: UNKNOWABLE',
};

// ============================================================== VERSE 1 (16.30–32.41): Plate I the ice cube, Plate II the ticket

export const V1 = {
  // ---------------------------------------------------------- shot A, the drop (16.3–18.3 s)
  /** the plate title, top left, from just after the cut until "water" (~16.6–17.6 s) */
  plateI: { num: 'PLATE I', title: 'THE ICE CUBE' },
  /**
   * Tags on the falling cube (from "ice", ~16.9 s) and on the water (from
   * "cube", ~17.1 s), both gone by the splash. The ICE tag is drawn blue,
   * the WATER tag bone.
   * src: brief ("a 10 g ice cube"; the book's "hot water"; 80 °C is our pick, and is
   * also V1.facts.waterC, which drives the shot D graph).
   */
  dropTags: { ice: 'ICE', iceValue: '0 °C · 10 g', water: 'WATER', waterValue: '80 °C · STEAMING' },

  // ---------------------------------------------------------- shot B, the dive into the molecules (18.3–22.3 s)
  /** zoom readout, top left (from the cut, ~18.4 s): ZOOM ×<n> and FIELD <size><unit>; `max` is shown once fully zoomed */
  zoom: { prefix: 'ZOOM ×', max: '100,000,000', field: 'FIELD ', fieldMax: '3 nm', cm: ' cm', um: ' µm', nm: ' nm' },
  /** the molecule count, counting up from "Every" to just after "molecule's" (~18.5–19.2 s) */
  count: {
    label: 'H₂O MOLECULES IN THE CUBE',
    /** "≈ 3.3 × 10" + the exponent drawn small and raised (see V1.facts) */
    value: (mantissa: string) => `≈ ${mantissa} × 10`,
    /** src: thermal motion at the water's temperature (V1.facts.waterC); ~10^13 collisions/s is the textbook order of magnitude */
    sub: 'THERMAL MOTION · 80 °C · ~10¹³ COLLISIONS EACH, EVERY SECOND',
  },
  // (no STORM label on "storm": it only repeated the sung word. Label review, 2026-10-29)
  /** the locked molecule, from "single" (~21.3 s) to the cut (~22.3 s); its ID is invented */
  lock: {
    label: 'H₂O #4,812,337',
    /** n = how many predicted paths are drawn (40, built in v1-molecules.ts predictions()) */
    predicted: (n: string) => `PREDICTED PATHS  ${n}`,
    failed: (k: string, n: string) => `FAILED           ${k} / ${n}`,
  },
  /** HARD CALL chip, lands on "goes" (~21.8 s) */
  pathChip: 'PATH: UNKNOWABLE',

  // ---------------------------------------------------------- shot D, the time-lapse melt (22.3–24.4 s)
  /** the THERMAL VIEW frame around the glass, and its plain-eye half (~22.6–24.2 s) */
  thermFrame: { label: 'THERMAL VIEW', nakedEye: 'NAKED EYE', spot: (deg: string) => `${deg} °C` },
  /** the temperature graph, right (portrait: top) (~22.5–24.2 s) */
  graph: {
    title: 'TEMPERATURE',
    /** the book's "ten minutes later" as a time-lapse clock; mm and ss are 2-digit */
    clock: (mm: string, ss: string) => `TIME-LAPSE  ${mm}:${ss} MIN`,
    axisTick: (deg: string) => `${deg}°`,
    water: (deg: string) => `WATER ${deg} °C`,
    ice: (deg: string) => `ICE ${deg} °C`,
    /** appended to the ICE label while it holds at 0 °C */
    melting: '  (MELTING)',
    /** the merged line, from "warm" (~23.8 s) */
    oneTemp: (deg: string) => `ONE TEMPERATURE · ${deg} °C`,
    /** the colour scale under the graph (the thermal palette spans 0-80 °C) */
    scale: 'THERMAL VIEW',
    scaleMin: '0 °C',
    scaleMax: '80 °C',
  },
  /** EASY CALL chip, lands on "warm" (~23.8 s) */
  meltChip: 'ENDPOINT: MELTED',
  /**
   * Numbers behind shot D's graph and readouts (they drive the plot, not only the labels).
   * src: the book's ice cube in hot water and "ten minutes later" (brief); the 80 °C start,
   * the 74 °C equilibrium and the 4 °C cold sheet are our picks.
   */
  facts: { waterC: 80, oneTempC: 74, coldSheetC: 4, timeLapseMin: 10, moleculeMantissa: 3.3, moleculeExponent: 23 },

  // ---------------------------------------------------------- shots E-F, the ticket prints (24.4–28.4 s)
  /** the plate title, top left (~24.4–28.2 s) */
  plateII: { num: 'PLATE II', title: 'THE TICKET' },
  /** shot F: a whim tag beside each circled number, one per "Pick · your · numbers · make · a" (~26.6–28.2 s); keep 5 */
  whims: ['BIRTHDAY', 'LUCKY', 'A HUNCH', 'A DREAM', 'WHY NOT'],
  /** shot F: top left, from "Pick" (~26.6 s); src: the book's "whatever complicated theories or whims you use" (brief) */
  method: { label: 'NUMBER-PICKING METHOD', sub: 'ANY · IT MAKES NO DIFFERENCE' },
  /**
   * SETUP. The printed ticket (heroes/lottery.ts draws it). `rows` labels the six number
   * rows (the 6th is the bonus ball). src: the odds are Powerball's jackpot odds (brief);
   * the draw number, the price, the numbers and the serial are invented.
   */
  ticket: {
    header: 'JACKPOT',
    draw: '★  MEGA DRAW  ★',
    play: 'DRAW #2,271 · 1 PLAY · $2.00',
    rows: ['A', 'B', 'C', 'D', 'E', 'PB'],
    numbers: ['07', '19', '23', '41', '58'],
    bonus: '11',
    player: 'PLAYER: YOU',
    oddsLabel: 'ODDS OF WINNING JACKPOT:',
    odds: '1 IN 292,201,338',
    serial: '0428 1179 3301 7742 0096',
    fine: 'NO REFUNDS · PLAY RESPONSIBLY',
    luck: 'GOOD LUCK!',
  },

  // ---------------------------------------------------------- shot G, the drum (28.4–30.4 s)
  /** top left, from the cut (~28.5 s); src: Powerball draws its white balls from a drum of 69 */
  draw: { label: 'THE DRAW', big: '69 BALLS', sub: 'EACH ONE  ?' },
  // (no BALL #nn · ? tags on the flying balls: every ball already shows its "?". Label review, 2026-10-29)
  /** SETUP. printed on every ball in the drum (heroes/lottery.ts) */
  ballMark: '?',
  /** HARD CALL chip, lands on "say" (~29.9 s) */
  drawChip: 'DRAW: UNKNOWABLE',

  // ---------------------------------------------------------- shot H, the stamp (30.4–32.4 s)
  /** SETUP. the rubber stamp's die (readable on its block before it lands, then inked on the ticket on "this", ~31.4 s) */
  stamp: 'WILL NOT WIN',
  /** the odds readout, top left (portrait: centred), from the slam (~31.4 s); src: Powerball jackpot odds (brief); 1/292,201,338 ≈ 0.00000034 % */
  odds: { label: 'ODDS OF THE JACKPOT', value: '1 in 292,201,338', pct: '= 0.00000034 %' },
  /** EASY CALL chip, lands with the slam on "this" (~31.4 s) */
  ticketChip: 'YOUR TICKET: LOSES',
};

// ============================================================== PRE-CHORUS (pre1 32.41–42.47 by dawn · pre2 96.48–106.45 by night): the watershed

/**
 * pre2's six routes, one per labelled river (HUD tags riding the streams, the
 * question marks on the ridge, and the lanes of the AI ROADMAP). Keep 6.
 * Plain words for a viewer who knows no AI terms (sweep 10 round 9; were the
 * labs' jargon SCALING, NEW ARCHITECTURE, OPEN WEIGHTS): the labs keep making
 * the same kind of AI bigger; someone finds a new kind; a finished AI's files
 * are put online for anyone to download and run.
 * src: storyboard (pre2); brief (routes = different labs, methods, stories).
 */
const ROUTES = ['JUST MAKE IT BIGGER', 'A WHOLE NEW DESIGN', 'FREE TO DOWNLOAD', 'NATIONAL PROJECT', 'STARTUP IN A GARAGE', 'AI BUILDS AI'];

export const PRE = {
  /** top-left slate, the whole section (fades into the whiteout on "know") */
  slate: { pre1: 'PRE-CHORUS · THE WATERSHED', pre2: 'PRE-CHORUS 2 · EVERY ROUTE' },
  routes: ROUTES,

  // ---------------------------------------------------------- shot ridge, "I can't see the path" (pre1 ~32.4–34.6 s)
  /**
   * The forecaster's dashed guesses that flicker and die before the drop:
   * pre1 labels them ROUTE A ?, ROUTE B ?, …; pre2 uses the route names.
   */
  guess: { route: 'ROUTE', unknown: ' ?' },
  /** bottom left until the drop (~32.6–33.8 s); v is "0.0" or "1.0" */
  forecast: { label: 'ROUTE FORECAST', confidence: (v: string) => `CONFIDENCE ${v}%` },
  /** the falling drop's tracking box, just before it hits on "path" */
  dropTag: { pre1: 'DROP 0001', pre2: 'NEXT BREAKTHROUGH', sub: 'ROUTE  computing…' },
  /** HARD CALL chip, lands on "path" (~34.1 s) */
  routeChip: { pre1: 'ROUTE: ???', pre2: 'WHICH ROUTE: ???' },
  /** a question mark rides each stream head into the fog after the drop (pre2: the route name + ' ?') */
  streamMark: '?',

  // ---------------------------------------------------------- shot crane, "But I know where the paths all go" (pre1 ~34.6–36.4 s)
  /** EASY CALL chip, lands on "go" (~35.9 s) */
  destChip: { pre1: 'DESTINATION: THE SEA', pre2: 'DESTINATION: SAME' },
  /** the tally, bottom right, from "go"; pre1 counts the real rivulets, pre2 shows the six routes */
  tally: {
    pre1: { traced: 'PATHS TRACED', end: 'END IN THE SEA', all: (n: string) => `${n}  (100%)` },
    pre2: { traced: 'ROUTES TRACED', count: '6', end: 'SAME ENDPOINT', all: '6 / 6' },
  },
  /** pre1: the callout on the sea, from "go" */
  sea: { label: 'THE SEA', sub: 'every path ends here' },
  /** pre2: SETUP 3D type standing in the basin, from "go" until the whiteout */
  basin: { label: 'SUPERINTELLIGENCE', sub: 'EVERY ROUTE ENDS HERE' },

  // ---------------------------------------------------------- shot map, "You don't need a map" (pre1 ~36.4–38.5 s)
  /** SETUP. stamped on the map on "map" (~38.1 s), both pre-choruses */
  mapStamp: 'NOT REQUIRED',
  /** SETUP. pre1's engraved ROUTE MAP (pre-map.ts); its roads are the terrain's own rivers */
  map: {
    north: 'N',
    title: 'ROUTE MAP',
    sub: 'of the watershed',
    sub2: 'EVERY ROAD SHOWN · SHEET 1 OF 1',
    /** highway shield numbers (invented) */
    shields: [1, 7, 12, 19, 26, 33, 41, 58, 66],
    /** towns along the roads */
    towns: ['FORK', 'DETOUR', 'WHICHWAY', 'SWITCHBACK', 'LONG WAY ROUND', 'NO SHORTCUT', 'MEANDER', 'THIS WAY?'],
    sea: 'THE SEA',
    seaSub: 'where every road ends',
    legend: { highway: 'HIGHWAY', road: 'ROAD', track: 'TRACK', all: 'ALL ROADS → THE SEA' },
  },
  /** SETUP. pre2's AI ROADMAP (pre-map.ts); its six lanes are PRE.routes */
  roadmap: {
    title: 'AI ROADMAP',
    sub: 'CONFIDENTIAL · WHEN: TBD',
    /** the date on every lane (the same shrug) */
    date: '20??',
    box: ['SUPER-', 'INTELLIGENCE'],
    eta: 'ETA: ??',
    scrawl: 'all the same place?',
  },
  // (no FLOW RULE · GRADIENT DESCENT caption in pre2: a formula and a term no lay viewer can use in the two seconds
  // it showed. Label review, 2026-10-29)

  // ---------------------------------------------------------- shot dive, "When every road runs downhill, you know" (pre1 ~38.5–41.9 s)
  // (no readouts in the dive: the ELEVATION counter was invented numbers and GRADIENT ↓ DOWNHILL only repeated the sung
  // "downhill". Label review, 2026-10-29)
};

// ============================================================== CHORUS (ch1 42.47–78.52 · ch2 106.45–138.28 · ch3 182.05–217.98): the board

export const CHORUS = {
  /** top-left slate on every board shot; id is 'CH1' / 'CH2' / 'CH3' */
  slate: (id: string) => `No. 01 · EASY CALL · ${id}`,

  // ---------------------------------------------------------- the rows (BOARD 23, FROM)
  /**
   * ch2: the rows are the builders (rows 1-6; rows 7-8 stay SHARED.board.rows[6-7]); they riffle in over ch1's examples from the first "easy".
   * Row 5 is the AI whose files are given away (it was OPEN WEIGHTS, ANYONE: jargon); 23 cells, the column's full width.
   */
  builders: ['ANY LAB', 'ANY COUNTRY', 'ANY COMPANY', 'A STARTUP IN A GARAGE', 'ANYONE WHO DOWNLOADS IT', 'AN AI THAT BUILDS AI'],
  /** BOARD 28 (sub-header): ch2 only (ch1 and ch3 show SHARED.board.subOverture) */
  subCh2: '  ANY ORIGIN · ONE DESTINATION',
  /** ch2: what DEPARTS riffles through instead of times (WHEN: FOG); flap-drum characters only */
  departsCh2: 'FOG?0123456789:',

  // ---------------------------------------------------------- echoes, "(Easy, easy call)"
  /** echo 1 flips the SUPERINTELLIGENCE row's STATUS (cells 1-4, then 6-9); echo 2 the header's big flaps (cells 8-11, then 13-16) */
  echo: { easy: 'EASY', call: 'CALL' },

  // ---------------------------------------------------------- "I can't tell you when, but I can tell you all"
  /** BOARD 13 (DESTINATION, red): EVERYONE lands on "all" in cells 1-9, DIES on the next "dies" in cells 10-13 */
  everyone: 'EVERYONE ',
  dies: 'DIES',
  /** HARD CALL chip on DEPARTS on "when"; EASY CALL chip on DESTINATION on "all" */
  whenChip: 'WHEN: UNKNOWABLE',
  allChip: { ch1: 'WHO: EVERYONE', ch2: 'SAME DESTINATION', ch3: 'WHO: EVERYONE' },

  // ---------------------------------------------------------- the monumental board, 1st "If anyone builds it, everyone dies"
  /**
   * MIRRORS THE LYRIC. BOARD 4x9: each word lands on its sung start at [row, first
   * cell] (0-based), in the order if · anyone · builds · it · everyone · dies.
   * If you change a word's length or place, also update the blank cells in
   * chorus.ts (MONO_BLANKS) so the leftover cells land blank.
   */
  monoWords: [
    ['IF', 0, 0],
    ['ANYONE', 0, 3],
    ['BUILDS', 1, 0],
    ['IT', 1, 7],
    ['EVERYONE', 2, 0],
    ['DIES', 3, 0],
  ] as [string, number, number][],
  /** MIRRORS THE LYRIC. BOARD 9 per row: the same words as whole rows (ch3's widest shot re-lands them) */
  monoRows: ['IF ANYONE', 'BUILDS IT', 'EVERYONE', 'DIES'],

  // ---------------------------------------------------------- "Not a metaphor, not a scare, not a someday maybe-so" (ch1/ch2)
  /** rows 9-11: each FROM lands on its "not", CANCELLED (DESTINATION, red) and NO (STATUS) on metaphor / scare / maybe-so */
  nots: ['A METAPHOR', 'A SCARE', 'SOMEDAY, MAYBE-SO'],
  cancelled: 'CANCELLED',
  no: 'NO',
  /** row 12 FROM, between "maybe-so" and the next "It's" */
  literal: 'LITERAL',

  // ---------------------------------------------------------- "And I thought you should know" (ch1/ch2)
  /** MIRRORS THE LYRIC. row 10 FROM turns softly, one part per word: you · should · know (parts fill the cells in order) */
  knowParts: ['YOU ', 'SHOULD ', 'KNOW'],

  // ---------------------------------------------------------- ch3, the turn: "We can still decide (decide)"
  /** the SUPERINTELLIGENCE row's STATUS flips (blue) on "still" (~204.6 s); also the chip's label */
  notBuilt: 'NOT BUILT',
  /** row 9: FROM on "We", DESTINATION on "decide", DEPARTS (blue, the only departure that ever lands) on "(decide)" */
  decision: 'DECISION:',
  stillOurs: 'STILL OURS',
  now: 'NOW',
  /** BOARD 28: the sub-header, from "still" */
  subCh3: '   NOT YET BUILT · STILL OURS',
  /** MIRRORS THE LYRIC. the monumental IF re-lands in blue on "still" */
  monoIf: 'IF',
  /** the chip right of STATUS from "still" until "decide" (landscape only) */
  decideChip: { label: 'NOT BUILT', sub: 'NOBODY HAS BUILT IT YET' },
  /** ch3's widest shot (~209.4–211.5 s): the SUPERINTELLIGENCE row's destination re-lands whole (BOARD 13) */
  everyoneDies: 'EVERYONE DIES',
};

// ============================================================== CHORUS · THE FALL (ch-fall.ts): "Don't have to see it coming to see the fall"
// ch1 ~46.1–50.0 s · ch2 ~110.1–113.7 s · ch3 ~185.7–189.6 s

export const FALL = {
  /** the impact reticle's label on the floor, from "coming"; TIME: — from the 2nd "see" */
  impact: { label: 'IMPACT: CERTAIN', time: 'TIME: —', sub: 'WHEN DOES NOT MATTER' },
  /** the altimeter, from "Don't"; ≈ 1 INCH appears on "fall" */
  altimeter: { label: 'LOWEST POINT ABOVE FLOOR', value: (cm: string) => `${cm} cm`, inch: '≈ 1 INCH' },
  /** EASY CALL chip, lands on "fall" */
  chip: 'IMPACT: CERTAIN · TIME: —',
};

// ============================================================== CHORUS · THE PLANET (ch-planet.ts): "If anyone builds it, everyone dies"
// builders: ch1/ch2 2nd line · lightsOut: ch1/ch2 3rd line, ch3 2nd line · notYet: ch3 "But nobody's built it yet (not yet)"

export const PLANET = {
  // ---------------------------------------------------------- builders
  /** the site count, top left, from "anyone" */
  count: { label: 'COULD BUILD IT', sub: 'SITES · EVERY CONTINENT' },
  /** tags on four lit sites, from "anyone" until just after "everyone"; keep 4. src: brief ("any company or group, anywhere") */
  tags: ['ANY LAB', 'ANY COUNTRY', 'ANY COMPANY', 'A GROUP ANYWHERE'],
  /** the core, red, from "builds" */
  core: { label: 'IT · SUPERINTELLIGENCE', sub: 'BUILT · IT ONLY TAKES ONE' },
  /** the ring around the planet, from "everyone"; the sub from "dies". src: world population ≈ 8.2 billion (UN estimate, 2024–25; not in the brief) */
  everyone: { label: 'EVERYONE', sub: '≈ 8.2 BILLION PEOPLE · BUILDERS INCLUDED' },

  // ---------------------------------------------------------- lightsOut / notYet
  /** top left the whole span (struck through on "nobody's"…"built" in notYet) */
  projection: { label: 'PROJECTION · IF BUILT', sub: 'IT HAS NOT HAPPENED' },
  /** lightsOut: on the core's city as the dark wave starts */
  builders: { label: 'BUILDERS INCLUDED', sub: 'THEIR LIGHTS GO FIRST' },
  /** lightsOut: under the planet from "everyone"; the sub from "dies". src: brief ("nobody has a superintelligence; it has itself") */
  everywhere: { label: 'EVERYONE · EVERYWHERE', sub: 'NO ONE HAS IT · IT HAS ITSELF' },
  /** notYet: the chip, lands on "built" */
  notBuiltChip: { label: 'NOT BUILT', sub: 'STATUS · NOT WRITTEN YET' },
};

// ============================================================== VERSE 2 (78.52–96.48): Kitty Hawk

export const V2 = {
  // ---------------------------------------------------------- shots glider, tape, quote (78.5–86.5 s): dusk, 1901
  /** the date stamp, top left, typed on from the downbeat (~78.8 s) until the 1903 cut. src: brief (1901, Kill Devil Hills) */
  stamp1901: { line: '1901 · KILL DEVIL HILLS, N.C.', sub: 'the glider, after another bad hop' },
  /** callout on the wreck, from just after "Nineteen-oh-one". src: the 1901 glider gave about a third of the lift the Lilienthal tables predicted (historical record; not in the brief) */
  glider: { label: '1901 GLIDER', sub: 'lift: ⅓ of what the tables promised' },
  /** bracket on the distant figure, from "Wilbur" (~79.5 s) */
  wilbur: { label: 'WILBUR', sub: 'fed up with the glider' },
  /**
   * SETUP. the typed strip (shot tape, "Told his brother with a sigh"). Keep 7
   * tokens: they type on told · his · his+0.15 s · brother · brother+0.22 s ·
   * with · sigh (v2.ts, shot 'tape'). The feed steps by the width of token 2.
   */
  tape: ['FROM', 'WILBUR', '·', 'TO', 'ORVILLE', '—', '(SIGH)'],
  /**
   * SETUP, MIRRORS THE LYRIC. the quote in the dusk sky (shot quote), two lines
   * of three; each word rises on its sung word (Man · won't · fly · for · thousand ·
   * years; "for a" rises on "for"). The last two are set bigger. Straight quote marks and apostrophes, as on the
   * board (the flap drum has no curly ones) and in the read-along: one convention through the film (round 9).
   */
  quote: ['"Man', "won't", 'fly', 'for a', 'thousand', 'years"'],
  /** the forecast gauge (shots quote and flyer); n is the years shown, comma-grouped. src: brief (1901 "a thousand years") */
  gauge: { label: 'FORECAST · W. WRIGHT, 1901', years: (n: string) => `${n} ${n === '1' ? 'YEAR' : 'YEARS'}` },

  // ---------------------------------------------------------- shot flyer (86.5–88.5 s): 17 Dec 1903
  /** the date stamp, typed on at the cut. src: brief (17 Dec 1903); 10:35 am and the 27 mph wind are the historical record (not in the brief) */
  stamp1903: { line: '17 DEC 1903 · KITTY HAWK, N.C.', sub: 'first powered flight · 10:35 am · 27 mph wind' },
  /** the blue pencil correction on the gauge on "sky" (~87.9 s), and the line typed under it. src: brief (12 s, 120 ft) */
  correction: { digit: '2', actual: 'ACTUAL: 2 YEARS · 12 SECONDS · 120 FEET' },
  // (no ELEVATOR / TWIN PROPELLERS / RUDDERS tags on the Flyer: its parts don't matter to the forecast. Label review, 2026-10-29)

  // ---------------------------------------------------------- shot corridor (88.5–92.2 s): "Nobody ever calls the when / The when is fog"
  /** top left, the whole shot */
  corridorTitle: 'AI CAPABILITY JUMPS · NOT ONE CALLED ON TIME',
  /**
   * SETUP 3D type: the AI jumps on the timeline, one per word of "Nobody ever
   * calls the when" (in order). The year is also the label's position on the
   * timeline. src: brief (AI jumps: 2012 AlexNet, 2016 AlphaGo, 2020 GPT-3,
   * 2022 ChatGPT, 2024 reasoning models).
   */
  milestones: [
    { y: '2012', s: 'IMAGES' },
    { y: '2016', s: 'GO' },
    { y: '2020', s: 'GPT-3' },
    { y: '2022', s: 'CHATGPT' },
    { y: '2024', s: 'REASONING' },
  ],
  /** SETUP 3D type on the floor: year ticks (positions); years after now print as `future` */
  floorYears: [1900, 1950, 2000, 2010, 2014, 2018, 2026, 2028, 2030, 2032],
  future: '20??',
  now: 'NOW',
  /**
   * SETUP. the forecast cards. The first two stand on the timeline (hero
   * cards, at 1902 and 2015); 3-6 tile the wall behind. Each: subject, when
   * asked, the forecast (struck in red), the actual (blue pencil).
   * src: brief (flight 1901: 1000 yrs, flew 1903; 2015 experts: ChatGPT-level talk in 30-50 yrs, came 2022);
   * the Go card follows AlphaGo 2016 (forecast invented); the rest are jokes.
   */
  cards: [
    { subject: 'FLIGHT', asked: 'ASKED 1901', forecast: '1000 YRS', actual: '2' },
    { subject: 'CHATGPT-LEVEL TALK', asked: 'ASKED 2015', forecast: '30–50 YRS', actual: '7' },
    { subject: 'THE WHEN', asked: 'ASKED ANY YEAR', forecast: '?? YRS', actual: '?' },
    { subject: 'BEATS GO CHAMPION', asked: 'ASKED 2014', forecast: '10 YRS', actual: '2' },
    { subject: 'THE WHEN', asked: 'ASKED AGAIN', forecast: 'SOON', actual: 'LATER' },
    { subject: 'THE WHEN', asked: 'ASKED AGAIN', forecast: 'NEVER', actual: 'SOONER' },
  ],
  /** SETUP. the words printed on every card */
  card: { head: 'FORECAST', actual: 'actual' },
  /** HARD CALL chip, lands on "fog" (~90.8 s) */
  whenChip: 'WHEN: ???',

  // ---------------------------------------------------------- shots prints, build (92.2–96.5 s): "But if physics says it's possible / Somebody builds it"
  /** top left during the prints */
  printsTitle: 'IF PHYSICS ALLOWS IT · CALLED IN ADVANCE',
  /** SETUP. the stamp that slaps each of the first three blueprints as it lands */
  printStamp: ['CALLED IN ADVANCE', 'AND BUILT'],
  /**
   * SETUP. the four blueprints, dealt one per word on "physics · says · it's ·
   * possible" (flight, nuclear, moon, brain). src: brief (flight, nuclear weapons
   * and the crewed Moon rocket were called in advance; brains prove thinking
   * matter is possible). Specs are the standard published figures (Wright
   * Flyer: 40 ft 4 in span, 12 hp, ~605 lb; Saturn V: 363 ft; brain ≈ 1.4 kg,
   * ~86 billion neurons, ~20 W, ~17 cm long), not in the brief.
   */
  blueprints: {
    flight: { title: 'FLIGHT', sub: 'WRIGHT FLYER · 1903 · 1:24', span: '40 FT 4 IN', top: 'TOP', front: 'FRONT', specs: '12 HP · 2 PROPS · 605 LB' },
    nuclear: { title: 'NUCLEAR ENERGY', sub: 'CHAIN REACTION · 1942–1945', neutron: 'n', fuel: 'U-235', formula: 'E = mc²', rods: 'CONTROL RODS', pile: 'GRAPHITE PILE · SECTION A–A' },
    moon: { title: 'CREWED MOON ROCKET', sub: 'THREE STAGES · 363 FT · 1969', stages: ['S-IC', 'S-II', 'S-IVB', 'LM · SM'], length: '363 FT', earth: 'EARTH', moon: 'MOON' },
    brain: { title: 'THINKING MATTER', sub: 'HOMO SAPIENS · CORTEX · LATERAL VIEW', length: '≈ 17 CM', specs: '86 BILLION NEURONS · ≈ 20 W' },
  },
  /** the brain's annotation, from "possible" (~93.4 s). src: brief ("brains prove thinking matter is possible"); 1.4 kg is the typical adult brain */
  proof: { label: 'EXISTENCE PROOF', sub: '1.4 KG · thinking matter is possible' },
  /** shot build: bottom left; a and b are comma-grouped rack counts */
  racks: { label: 'RACKS ONLINE', count: (a: string, b: string) => `${a} / ${b}` },
  /** EASY CALL chip, slams home on "does" (~95.9 s) */
  buildChip: 'SOMEBODY BUILDS IT',
};

// ============================================================== BRIDGE (138.28–174.08): the pop-up book of deep time

export const BRIDGE = {
  /** SETUP. the embossed cover, read as "Once upon a time" is sung (~138.3–139.3 s) */
  cover: { line1: 'ONCE UPON', line2: 'A TIME', sub: 'four tales, each shorter than the last' },
  /**
   * The pages, whose numbers are YEARS AGO. `num` places the tick on the
   * deep-time ruler and drives the counter's roll; `label` is printed (SETUP)
   * at the foot of each page and shown big in the HUD counter; `gap` is the
   * time to the next page (NEXT PAGE IN …, upper-cased). The last label is
   * also what the counter rolls to on the final turn.
   * src: brief (Oxygen Catastrophe ~2.5 billion years ago; land plants ~470 million;
   * wheat and barley ~10,000).
   */
  pages: [
    { num: 2_500_000_000, label: '2,500,000,000', gap: '2,030,000,000 years' },
    { num: 470_000_000, label: '470,000,000', gap: '469,990,000 years' },
    { num: 10_000, label: '10,000', gap: '10,000 years' },
    { num: 0, label: 'NOW', gap: '?' },
  ],
  /** SETUP. under each page number (pages 1-3); the NOW page has none */
  yearsAgo: 'years ago',
  /**
   * SETUP, MIRRORS THE LYRIC. the storybook text on each page; each word inks in
   * as it is sung (word k of a line on sung word k, so keep the word counts).
   * Page 4's two lines are inked from "Once upon a time" + the first six words
   * of the spoken line, then its last six.
   */
  pageText: [
    ['Once upon a time the air turned to poison.', 'And the world was never the same.'],
    ['Once upon a time the stone turned to forest.', 'And the world was never the same.'],
    ['Once upon a time we planted the barley.', 'And the world was never the same.'],
    ['Once upon a time, humanity was on the brink', 'of building a mind smarter than itself...'],
  ],
  /** SETUP. the rubber stamp on pages 1-3 (on each "same"): its numeral, and the words around its ring */
  stamp: { nums: ['1', '2', '3'], ring: '· NEVER THE SAME · NEVER THE SAME ' },

  // ---------------------------------------------------------- the HUD: page counter and deep-time ruler (from ~139.6 s to ~171.7 s)
  /** page markers on the counter and the ruler */
  circled: ['①', '②', '③', '④'],
  counter: {
    page: (n: string) => `ONCE UPON A TIME · PAGE ${n}`,
    yearsAgo: 'YEARS AGO',
    /** shown instead of YEARS AGO on the last page */
    now: 'THE PAGE WE ARE ON',
  },
  ruler: {
    start: '2.5 BILLION YEARS AGO',
    end: 'NOW',
    /** gap is BRIDGE.pages[i].gap, upper-cased */
    next: (gap: string) => `NEXT PAGE IN  ${gap}`,
    nextLast: 'NEXT PAGE IN  ?',
    /** on page 3 only */
    thin: '(10,000 years: thinner than this line at this scale)',
  },

  // ---------------------------------------------------------- callouts on the story
  /** page 1, from "air" (~140.4 s); the sub changes just before "same" (~143.8 s). src: brief (the new life's waste gas was oxygen) */
  oxygen: { label: 'O₂ · NEW WASTE GAS', sub: 'made by the new life · toxic', subLate: 'toxic · you are breathing it' },
  /** page 1, from "poison" (~141.4 s). src: brief (most life died) */
  oldLife: { label: 'OLD LIFE · POISONED', sub: 'most life on Earth died' },
  /** page 2, riding the green wave from "forest" (~149.1 s) */
  plants: { label: 'FIRST LAND PLANTS', sub: 'bare rock → forest' },
  /** page 3, from "barley" (~157.1 s): farms → towns (from "world") → cities (from "same") */
  farms: { villages: 'FIRST FARMS · VILLAGES', towns: 'TOWNS', cities: 'CITIES', sub: 'barley, domesticated', subCities: 'in a blink' },
  /** page 4: the height of page 3's city, from "mind" (~169.0 s); OUTGROWN once the mind is taller */
  city: { label: '③ THE CITY', passed: '③ THE CITY · OUTGROWN', sub: 'our tallest page' },
  /** page 4: on the growing mind from "Humanity" (~166.6 s); h is its height in cm (1 decimal); DONE from "itself" (~170.0 s) */
  mind: { label: 'A MIND · WIRING ITSELF', rising: (h: string) => `${h} cm · still rising`, done: 'UNFINISHED · STILL THINKING', doneSub: 'the last page is still being written' },
};

// ============================================================== BREAKDOWN (174.08–182.05): the ice city

export const BREAK = {
  /** the gauge that drains with the ice, top left, the whole section; pct is right-aligned in 3 characters */
  normality: { label: 'NORMALITY', pct: (pct: string) => `${pct} %` },
  // No labels on the town itself (the user's note, 2026-10-29: "Remove the labels for the streetlight and school and
  // Ferris wheel ... everyone knows what they are"). Gone with them: the ORDINARY LIFE · FROZEN AS IT IS line (the
  // NORMALITY gauge already says what the town is) and LIGHTS: ON under the gauge (the lights are plainly on).
  /** EASY CALL chip on the first "ends" (~175.1 s), out before the 2nd whisper; HARD CALL chip on "always" of "(It always ends)" (~180.1 s). src: brief ("Normality always ends"; the outcome often depends on how we act) */
  endsChip: 'NORMALITY: ALWAYS ENDS',
  nextChip: 'WHAT COMES NEXT: NOT WRITTEN',
};

// ============================================================== OUTRO (217.98–227.21): where there's life

export const OUTRO = {
  /** the status readout, top left, while the lights come back (~220.0–225.7 s); the slate above it is SHARED.slate */
  status: { label: 'STATUS', value: 'NOT BUILT', sub: 'LIGHTS ON · EVERY CONTINENT' },
  /** the end card, bottom centre, from just after "hope" (~225.3 s) to the fade. Landscape sets show + joiner + musical on one line; portrait on two */
  endCard: { title: 'EASY CALL · No. 01', show: 'IF ANYONE BUILDS IT, EVERYONE DIES', joiner: '  ·  ', musical: 'THE MUSICAL' },
};

// ============================================================== SHARED (used by several sections)

export const SHARED = {
  /** the corner slate on the chorus's fall and planet shots and the outro (the board shots use CHORUS.slate) */
  slate: 'No. 01 · EASY CALL',
  /**
   * The verdict chip's labels (kit/verdict.ts draws them; these are passed in
   * explicitly, so they win over the kit's defaults). A chip's width follows
   * its label.
   */
  chip: { easy: 'EASY CALL', hard: 'HARD CALL', no: 'NO' },
  /** THE BOARD (ch-world.ts), the world of the intro and all three choruses */
  board: {
    /** SETUP 3D type: painted column labels on the fascia */
    columns: { departs: 'DEPARTS', from: 'FROM', route: 'ROUTE', dest: 'DESTINATION', status: 'STATUS' },
    /** SETUP 3D type: the plate over the monumental board */
    monoTitle: 'THE FUTURE · CENTRAL',
    /** BOARD 23: the header row once it flips to EASY CALL (intro ~12.35 s; every chorus) */
    header: '       EASY CALL       ',
    /** BOARD 28: the sub-header (intro from ~12.9 s; ch1 and ch3) */
    subOverture: '     NO. 01 · OVERTURE',
    /** BOARD 9 (STATUS) */
    status: { easy: 'EASY CALL', hard: 'HARD CALL' },
    /**
     * BOARD 23 (FROM): the example rows, top to bottom (rows 1-8): an easy call,
     * then its hard twin; the SUPERINTELLIGENCE row (7) and its tail (8). The
     * intro and ch1/ch3 show them; ch2 swaps rows 1-6 for CHORUS.builders.
     * src: brief (the ice cube, the lottery ticket, flight, the thesis).
     */
    rows: ['ICE CUBE, HOT WATER', "ONE MOLECULE'S PATH", 'YOUR LOTTERY TICKET', "NEXT WEEK'S NUMBERS", 'HEAVIER-THAN-AIR FLIGHT', 'THE YEAR IT FLIES', 'SUPERINTELLIGENCE,', 'BUILT BY ANYONE'],
    /** BOARD 13 (DESTINATION) of the three easy rows (rows 1, 3, 5): they slam on "you can." (~11.9–12.2 s) */
    dest: { 0: 'MELTED', 2: 'LOSES', 4: 'BUILT' } as Record<number, string>,
    /** the glyph the fogged ROUTE cells keep landing on (between random letters) */
    routeFog: '?',
  },
};
