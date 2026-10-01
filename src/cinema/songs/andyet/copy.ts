/**
 * EVERY WORD ON SCREEN in No. 02 "And Yet" (Cinema, video id `andyet-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (from src/videos/and-yet/score.ts and
 * public/timing/and-yet.json), debug strings, shader code, colours.
 *
 * Conventions (as No. 01's copy.ts):
 *  - functions are templates (the section formats numbers);
 *  - SETUP = drawn into a texture / built as 3D type at load (reload to see edits);
 *  - MIRRORS THE LYRIC = hero type repeating sung words;
 *  - facts carry `src:` ("brief" = docs/book/02-and-yet.md, "storyboard" = docs/storyboard-02.md).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 02 · AND YET',
  endCard: { title: 'AND YET · No. 02', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, V1, PRE, CHORUS, V2, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.

// ===== TABLE (builder A)
/**
 * THE GODS' TABLE (heroes/godtable.ts): words printed on the board and the
 * table. All SETUP (built as 3D type at load: reload the page to see edits).
 * On screen whenever the table is (intro, v1, pre, choruses, bridge, outro).
 */
export const TABLE = {
  /** the rim square of the spiral track (the ape piece starts here) · src: Ch. 1, "some two million years before our present day" */
  start: ['2,000,000', 'YEARS AGO'],
  /** the centre medallion */
  now: 'NOW',
  /** every other square: years before today, log-spaced so equal moves cover shorter spans (storyboard "EVOLUTION'S CLOCK") */
  yearsAgo: (n: number) => n.toLocaleString('en-US'),
  /** the squares the chorus lands on carry an exact year and a small word under it · src: brief "Facts for the screen" */
  marks: {
    fire: { years: 1_000_000, word: 'FIRE' }, // src: brief (humans tamed fire; ~1M years is the earliest evidence, outside the book)
    farms: { years: 12_000, word: 'FARMS' }, // src: farming began ~12,000 years ago (outside the book, certain)
    iron: { years: 3_000, word: 'IRON' }, // src: the Iron Age, ~3,000 years ago (outside the book, certain)
    moon: { label: '1969', word: 'THE MOON' }, // src: brief, first crewed Moon landing July 1969
  },
  /** the inscription around the board's brass ring */
  ring: 'THE GAME OF THE GODS  ·  A FABLE  ·  NOTHING LIKE THIS EVER HAPPENED  ·  ',
  /** the brass nameplate at each seat (whose creature that god backs) · src: Ch. 1, the tiger-, redwood-, scorpion-, whale-, bacteria- and smallpox-gods and the hominid-god */
  plates: {
    tiger: 'TIGERS',
    redwood: 'REDWOODS',
    scorpion: 'SCORPIONS',
    whale: 'WHALES',
    bacteria: 'BACTERIA',
    smallpox: 'SMALLPOX',
    ape: 'APES',
    /** the eighth chair (bridge); lit on the outro's "(Said the AI)" */
    new: 'AI',
  },
};

// ===== BRIDGE (builder E)
/**
 * BRIDGE · 124.0–154.0 · "A new player pulls up a chair" (sections/bridge*.ts).
 * Source for every fact: Ch. 1's machine-advantages list
 * (ref/book/chapters/01-humanitys-special-power.md; brief = docs/book/02-and-yet.md).
 */
export const BRIDGE = {
  /** S2 · 128.6–133.6 · the gods' inventory card, now over the AI piece (rows are "LABEL|VALUE") */
  card: {
    title: 'THE NEW PLAYER',
    rows: ['CLAWS|0', 'SHELL|0', 'BODY|0', 'BRAIN|✓'],
    foot: 'INVENTORY',
  },
  /** S2 · 132.0–133.6 · the ape's own card from verse 1, beside it (the mirror: "Sound like mine?") (src: storyboard v1 48.96) */
  apeCard: {
    title: 'THE APE-GOD',
    rows: ['CLAWS|0', 'SHELL|0', 'POISON|0', 'SIZE|SMALL'],
    foot: 'INVENTORY',
  },
  /** S3–S5 · 133.7–141.9 · the two clocks and the division (SETUP: 3D type) */
  speed: {
    // src: Ch. 1 "Transistors ... can switch on and off billions of times per second"
    chip: 'COMPUTER CHIP',
    chipRate: 'BILLIONS / SECOND',
    // src: Ch. 1 "unusually fast neurons, by contrast, spike only a hundred times per second"
    cell: 'FAST BRAIN CELL',
    cellRate: '100 / SECOND',
    // the arithmetic, with the book's handicap step on screen (the brief: never a bare billion ÷ 100)
    eq1: '1,000,000,000 ÷ 100 = 10,000,000',
    eq2: '÷ 1,000',
    // src: Ch. 1 "Even if it took 1,000 transistor operations to do the work of a single neural spike"
    eq2note: 'LOWBALL: 1,000 CHIP STEPS PER SPIKE',
    // src: Ch. 1 "human-quality thinking could be emulated 10,000 times faster"
    result: '= 10,000×',
    resultSub: 'FASTER',
  },
  /** S6 · 141.9–144.0 · statues: one word per its hour */
  statues: {
    // what the frozen human is saying; only the first word gets out (one letter at a time)
    bubble: 'Hello there, how',
    // src: Ch. 1 "humans would appear little more than statues ... speak about one word per hour"; endnote 2
    rate: '1 WORD / HOUR',
    clock: 'ITS CLOCK',
    sub: 'AT 10,000× SPEED',
  },
  /** S7 · 144.0–146.4 · Einstein, copied */
  einstein: {
    plinth: 'EINSTEIN',
    // src: Ch. 1 "genius could be replicated on demand"
    caption: 'GENIUS · COPIED ON DEMAND',
    count: (n: number) => `COPIES ${n.toLocaleString('en-US')}`,
    // src: Ch. 1 "Albert Einstein's genius died with him"
    note: "EINSTEIN'S OWN GENIUS DIED WITH HIM",
  },
  /** S8 · 146.4–149.1 · memory, self-edit, the mold */
  memory: {
    brain: '1 HUMAN BRAIN',
    // src: Ch. 1 "a datacenter ... over a thousand times more storage than a human brain"
    vault: "1,000× A BRAIN'S STORAGE",
    // src: Ch. 1 "Self-experimentation and self-rewriting capabilities"
    edit: 'REWRITING ITSELF',
    old: 'OLD WIRING',
    new: 'NEW DESIGN',
  },
  /** S9–S10 · 149.2–154.0 · the six-finger hand (src: Ch. 1, 2021 generative art) */
  hands: {
    sign: ["ILLUSTRATORS'", 'JOBS ARE SAFE'],
    year: 'AI ART · 2021',
    fingers: (n: number) => `${n} FINGERS`,
    now: 'AI ART · NOW',
  },
  /** S10 · 152.0–154.0 · No. 01's call chips (src: Ch. 1 "Pathways are harder to predict than endpoints") */
  calls: {
    soon: 'HOW SOON',
    soonSub: 'NOBODY KNOWS THE PATH',
    end: 'WHERE IT ENDS',
    endSub: 'MACHINES HOLD THE ADVANTAGES',
  },
};
