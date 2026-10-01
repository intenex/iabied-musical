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

// ===== INTRO (builder A)
/**
 * INTRO · "The gods' table" (sections/intro.ts), 0–35.60. HUD words (live).
 */
export const INTRO = {
  /** shot 1–2, top left as the first candle catches until the masks light · src: Ch. 1, "though of course nothing like this ever happened, it being just a parable" */
  slate: { top: 'A FABLE', sub: 'nothing like this ever happened' },
  /** shot 2, a small tag under each mask as it lights on "gods" (who backs whom; the plates on the table say the creature) · src: Ch. 1, the tiger-, redwood-, scorpion-, whale-, bacteria- and smallpox-gods */
  gods: {
    tiger: 'THE TIGER-GOD',
    redwood: 'THE REDWOOD-GOD',
    scorpion: 'THE SCORPION-GOD',
    whale: 'THE WHALE-GOD',
    bacteria: 'THE BACTERIA-GOD',
    smallpox: 'THE SMALLPOX-GOD',
  },
  /** shot 3 ("Me? I backed the apes"), the callout on the ape-god's hand · src: Ch. 1, "an obscure ape-god" (also called the hominid-god) */
  apeGod: { label: 'THE APE-GOD', sub: 'backs the apes' },
  /** shot 4 ("a few more moves"), the readout as the piece slides one square · src: storyboard, the spiral track (log-spaced years) */
  move: { label: 'MOVE 1', sub: (from: string, to: string) => `${from} → ${to} YEARS AGO` },
  /** shot 6 (the confused silence, 21.5–35.6), the readout while the gods peer at the board · src: Ch. 1, "a confused silence, as many gods looked over the gameboard trying to see what they had missed" */
  silence: { label: 'THE GODS PEER AT THE BOARD', sub: 'no claws · no armor · no poison' },
  /** shot 6's end, the title, small, top left, from the last downbeat */
  title: 'No. 02 · AND YET',
};

// ===== OUTRO (builder A)
/**
 * OUTRO · "Said the AI" (sections/outro.ts), 173.85–209.81. HUD words (live).
 * The end card's words are SHARED.endCard.
 */
export const OUTRO = {
  /** shot 2 ("a few more moves"), the readout as the AI piece slides off NOW onto the bright spiral (mirror of INTRO.move); no years on this track · src: storyboard; brief "No date or countdown for superintelligence" */
  move: { label: 'MOVE 1', sub: 'NOW → onto a track the old board never had' },
  /** shot 4 (the choir, 184–207), the readout while the human masks peer at the board (mirror of INTRO.silence); the objections are the final chorus's · src: Ch. 1 parable, the confused silence; final chorus lyrics */
  silence: { label: 'WE PEER AT THE BOARD', sub: 'just a chatbot · can’t draw hands · decades away' },
  /** shot 6 ("(Said the AI)"), the callout on the AI's nameplate as it lights */
  plate: { label: 'THE NEW PLAYER', sub: 'said the AI' },
};

// ===== V1 (builder B)
/**
 * VERSE 1 · 35.60–56.86 · "Every god has a weapon" (sections/v1.ts and its
 * v1-* helpers). One line a bar: each god's mask lights, its piece shows its
 * weapon, a brass tag on its base names it, and the tally (top left) adds a
 * row. Then the gods inspect the tiny ape piece and find nothing.
 * src: "ch1" = ref/book/chapters/01-humanitys-special-power.md (the opening parable).
 */
export const V1 = {
  /** the players tally, HUD top left: a row lands as each god's line is sung (~35.9–54 s); the ape row on "apes" (~47.3 s) */
  tally: {
    title: 'THE PLAYERS',
    sub: 'WEAPON BUILT IN',
    /** [god, weapon]; src: ch1's tiger-, redwood-, scorpion-, whale-, bacteria- and smallpox-gods */
    rows: {
      tiger: ['TIGER', 'CLAWS'],
      redwood: ['REDWOOD', 'HEIGHT'],
      scorpion: ['SCORPION', 'POISON'],
      whale: ['WHALE', 'BIGGEST BRAIN'],
      bacteria: ['BACTERIA', 'TIME'],
      smallpox: ['SMALLPOX', 'INFECTION'],
      ape: ['APE', 'NONE'],
    } as Record<string, [string, string]>,
  },
  /** SETUP: the engraved brass tag on each piece's base (on screen whenever the piece is close) */
  tags: { tiger: 'CLAWS', redwood: 'HEIGHT', scorpion: 'POISON', whale: 'BRAIN', bacteria: 'TIME', smallpox: 'INFECTION', ape: 'NOTHING' } as Record<string, string>,
  /** shot C, the whale (41.3–43.8): the pickup-truck gag and the honest correction */
  whale: {
    /** the label on the truck-sized brain ghost, from "pickup" (~43.2 s) */
    asSung: 'BRAIN SIZE · AS SUNG',
    /** slides under it at the end of the line (~43.6 s) · src: brief "Facts for the screen" (sperm whale brain ≈ 7.8 kg, the largest of any animal; a human's ≈ 1.3–1.4 kg) */
    correction: '(really ≈ 8 kg · 6× yours)',
  },
  /** shot D, the bacteria (43.8–46.4): HUD readout as the colony creeps across the board · src: ch1 "Some of us have been playing this game for billions of years"; the oldest fossil microbes are ≈ 3.5 billion years old (outside the book, certain) */
  bacteria: { since: 'PLAYING FOR 3.5 BILLION YEARS' },
  /** shot E, the inspection (46.4–48.9): the checklist beside the lens; each ✗ lands on its word · src: ch1 "no armor, no claws, no poison" (the scorpion-god's objection) */
  checklist: { title: 'INSPECTING: THE APES', rows: ['ARMOR', 'FANGS', 'STING'], mark: '✗' },
  /** shot F, the inventory card (48.9–51.5): C's ObjectionCard; rows land on "little", "got", "any", "things" (the bridge's mirror card reuses these rows) */
  inventory: { title: 'THE APES', rows: ['SIZE|SMALL', 'CLAWS|0', 'SHELL|0', 'POISON|0'], foot: 'INVENTORY' },
  /** shot G, the smallpox laugh (51.5–54.2): the footnote under the virion · src: ch1 endnote 1 (the smallpox-god is artistic license; smallpox is only a few thousand years old) */
  smallpox: { star: '*', footnote: '* artistic license: smallpox is only a few thousand years old' },
  /** shot H, "For now… the brain behind their eyes" (54.2–56.9): the callout on the lit brain, from "brain" (~55.7 s) */
  brain: { tag: 'THE BRAIN', sub: 'THE ONLY WEAPON IT HAS' },
};

// ===== PRE (builder B)
/**
 * PRE-CHORUS · 56.86–68.80 · "The objection cards" (sections/pre.ts and
 * pre-* helpers). Each god slaps an objection card on the table (C's
 * ObjectionCard) and presses its wax seal on "(Said the …-god)". The four
 * cards pile up around the tiny ape piece; chorus 1 (C) stamps the pile and
 * flips them, so the backs are what humans did anyway.
 * SETUP: card art is drawn at load (reload to see edits).
 */
export const PRE = {
  /** HUD top left, from the first slap (~57.0 s): a quiet count of the objections */
  /** HUD top left: a row per god as its card lands (~57.0, 59.6, 62.2, 65.6 s); its status turns to SEALED on its "(Said the …-god)" */
  hud: {
    title: 'THE OBJECTIONS',
    sub: 'SIGNED IN WAX',
    gods: { tiger: 'TIGER-GOD', scorpion: 'SCORPION-GOD', redwood: 'REDWOOD-GOD', bacteria: 'BACTERIA-GOD' } as Record<string, string>,
    objects: 'OBJECTS',
    sealed: 'SEALED',
  },
  /** P3, "three hundred feet" (~63.4–64.3 s): the ruler chip up the towering redwood · src: the lyric (coast redwoods do pass 300 ft; the tallest ≈ 380 ft, outside the book) */
  redwood: { ruler: '300 FT' },
  /** in slap order; front = the taunt, back = the answer the chorus flips to (storyboard "OBJECTION CARD") */
  cards: {
    tiger: {
      front: { god: 'tiger', title: 'THE TIGER-GOD', lines: ['NO CLAWS', 'NO FANGS', 'SNACK'] },
      back: { art: 'tools', label: 'TOOLS · SPEARS · FIRE', sub: 'what they did anyway' },
    },
    scorpion: {
      front: { god: 'scorpion', title: 'THE SCORPION-GOD', lines: ['NO STING', 'NO SHELL', 'NO COMEBACK'] },
      back: { art: 'stamp', label: 'AND YET', sub: 'the comeback' },
    },
    redwood: {
      front: { god: 'redwood', title: 'THE REDWOOD-GOD', lines: ['TOUCH THE SKY?', '300 FT'] },
      // src: brief (first crewed Moon landing July 1969; Earth–Moon ≈ 384,400 km)
      back: { art: 'moon', label: 'THE MOON', rows: ['384,400 KM', '1969'] },
    },
    bacteria: {
      front: { god: 'bacteria', title: 'THE BACTERIA-GOD', lines: ['BRAINS: NONE', 'RECORD: UNBEATEN'] },
      // src: ch1 "They tamed fire, and built farms, and smelted iron… landing on the Moon"; years: TABLE.marks (fire ~1M yrs, farms ~12,000, iron ~3,000, Moon 1969)
      back: { art: 'cascade', label: 'RECORD: BEATEN', rows: ['FIRE|1,000,000 YRS AGO', 'FARMS|12,000 YRS AGO', 'IRON|3,000 YRS AGO', 'MOON|1969'] },
    },
  },
};

// ===== V2 (builder D)
/**
 * VERSE 2 · "How? Predict and steer" (sections/v2.ts and its v2-* helpers),
 * 89.26–113.20. The gods' table turned bright teaching board. Words drawn
 * into canvases are SETUP (reload to see edits); HUD words update live.
 * src: "ch1" = ref/book/chapters/01-humanitys-special-power.md.
 */
export const V2 = {
  /** HUD, top left under the slate, the whole verse */
  chapter: 'HOW? · PREDICT AND STEER',
  /** shot 1, the brass balance (89.26–92.70): "It ain't the size, it's the wiring…" */
  balance: {
    /** tag on the whale's pan · src: brief "Facts for the screen" (sperm whale brain ≈ 7.8 kg, the largest of any animal) */
    whale: { name: 'WHALE BRAIN', kg: '≈ 8 kg' },
    /** tag on the human's pan · src: brief (a human brain is about 1.3–1.4 kg) */
    human: { name: 'HUMAN BRAIN', kg: '≈ 1.4 kg' },
    /** the flip plate on the column: front until "wiring", then the back · src: ch1 "It's not all about size. The design of their brain has something to do with it too." */
    plateA: { top: 'WEIGHING', big: 'SIZE' },
    plateB: { top: 'WEIGHING', big: 'DESIGN' },
  },
  /** shots 2–4, the river (92.70–100.40): printed beside the river on the board */
  river: { label: 'R I V E R' },
  /** shot 2, the beaver (92.70–95.28): "Beaver builds a dam 'cause the genes wrote the trade" */
  beaver: {
    /** the tape unrolled out of the beaver's DNA · src: ch1 "Other species on Earth are born with specialized skills: … beavers build dams." */
    tapeTitle: 'BEAVER · DAM',
    steps: ['CUT STICKS', 'STACK ACROSS', 'PACK WITH MUD'],
    /** stamped on the tape on "trade" · src: storyboard VERSE 2 */
    stamp: ['INSTRUCTIONS:', 'BUILT IN'],
    /** HUD chip on the helix */
    genes: 'GENES',
  },
  /** shot 3, the human (95.28–97.85): "Human sees the dam, figures out how it's done" */
  human: {
    /** the dashed sketch in the thought cloud (labels on the drawing) */
    notes: { q: 'how is it done?', water: 'WATER', sticks: 'STICKS', mud: 'MUD' },
    /** stamped on the cloud on "done" · src: ch1 "we learned to make dams, without needing the knowledge built into our genes" */
    stamp: ['LEARNED', 'NOT IN THE GENES'],
  },
  /** shot 4, the works (97.85–100.40): "Now we're damming up the rivers, now we're catching the sun" · src: ch1 "Now we dam rivers, like beavers… We build power plants and space-rockets that no other species builds at all." */
  works: {
    dam: 'HYDRO DAM',
    plant: 'POWER PLANT',
    solar: 'SOLAR TOWER',
    /** the line under the callouts */
    caption: 'NO OTHER SPECIES BUILDS THESE',
  },
  /** shot 5, the tiles (100.40–102.80): "Two moves, that's the game: predict and steer" · src: ch1 "intelligence is about two fundamental types of work: the work of predicting the world, and the work of steering it" */
  tiles: {
    /** printed on the board above the tiles (SETUP) */
    header: 'INTELLIGENCE =',
    /** tile faces (SETUP) · src: ch1 "'Prediction' is guessing what you will see … before you sense it" */
    predict: { word: 'PREDICT', sub: ['guess what you’ll see', 'before you see it'] },
    /** src: ch1 "'Steering' is about finding actions that lead you to some chosen outcome" */
    steer: { word: 'STEER', sub: ['find the moves that get you', 'where you want to go'] },
  },
  /** shots 6–7, the board-game town (102.80–107.12) */
  town: {
    /** printed on the town map (SETUP) · src: ch1 "predicting which streets feed into Airport Boulevard … they see Second Street" */
    streets: { blvd: 'AIRPORT BLVD', second: 'SECOND ST', airport: 'AIRPORT' },
    /** in the car's thought bubble, shot 6 (SETUP) · src: ch1 "you anticipate a light turning yellow" */
    bubble: 'PREDICTION',
    /** HUD chip when the real light turns yellow on "appear" · src: ch1 "Success at prediction is straightforwardly measurable" */
    check: '✓ SCORED AGAINST REALITY',
    checkSub: 'GUESS: YELLOW · LIGHT: YELLOW',
    /** HUD, shot 7 (the fan of routes) · src: ch1 steering "finds a pattern of street-turns such that you wind up at the airport" */
    tried: (n: number) => `${n} ROUTES TRIED`,
    deadEnd: 'DEAD END',
    found: 'ONE GETS THERE',
  },
  /** shot 8, the hand on the wheel (107.12–110.42) · src: ch1 "finds the right nerve signals to contract your muscles such that you pull on the steering wheel" */
  hand: {
    /** HUD chip on the forearm as the nerves light ("nerve") */
    nerve: 'NERVE SIGNALS',
    nerveSub: 'ONE PATTERN TURNS THE WHEEL',
    /** HUD counter while the ghosts twitch · src: ch1 "The vast majority of possible nerve-firing patterns would result in wild twitches and jerks" */
    wrong: 'WRONG PATTERNS',
    /** stamped on "right one" · src: ch1 "selecting one-in-a-zillion patterns of nerve impulses" */
    right: '1 IN A ZILLION',
    rightSub: 'THE ONE THAT TURNS THE WHEEL',
  },
  /** shot 9, the whole board (110.42–113.20): "THAT'S THE SPECIAL POWER!" · src: ch1 "A human brain can learn to navigate wider-ranging paths through a larger cross-section of reality than any other animal. That is our special power." */
  power: {
    /** the human's medallions, lit one by one (SETUP) · src: ch1 "learn pathways through chemistry… figure out physics… put mice into mazes"; storyboard VERSE 2 (medicine, rockets); this verse (power, roads) */
    domains: [
      { icon: 'flask', label: 'CHEMISTRY' },
      { icon: 'atom', label: 'PHYSICS' },
      { icon: 'medicine', label: 'MEDICINE' },
      { icon: 'rocket', label: 'ROCKETS' },
      { icon: 'maze', label: 'MICE IN A MAZE' },
      { icon: 'power', label: 'POWER PLANTS' },
      { icon: 'wheat', label: 'FARMING' },
      { icon: 'wheel', label: 'DRIVING' },
    ],
    /** the animals' single skills, at the rim (SETUP) · src: ch1 "beavers build dams… bees build beehives… A mouse's brain can learn how to navigate a maze" */
    animals: [
      { icon: 'dam', label: 'DAMS' },
      { icon: 'hive', label: 'HIVES' },
      { icon: 'maze', label: 'ONE MAZE' },
    ],
    /** engraved on the board (SETUP) · src: storyboard VERSE 2; brief "the caption should say 'across more of the world', not just 'predict + steer'" */
    cap1: 'PREDICT + STEER',
    cap2: 'ACROSS MORE OF THE WORLD THAN ANY OTHER ANIMAL',
  },
};

// ===== BRIDGE (builder E)
/**
 * BRIDGE · 124.0–154.0 · "A new player pulls up a chair" (sections/bridge*.ts).
 * Source for every fact: Ch. 1's machine-advantages list
 * (ref/book/chapters/01-humanitys-special-power.md; brief = docs/book/02-and-yet.md).
 */
export const BRIDGE = {
  /** S1 · 126.0–128.6 · the HUD tag on the new player, and the brass tag on its piece's base */
  player: { label: 'NEW PLAYER', value: 'A MIND MADE OF LIGHT · GROWN, NOT BUILT' },
  pieceTag: 'AI',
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
    editValue: 'OLD WIRING OUT · NEW DESIGN IN',
    mold: 'THE HUMAN MOLD',
    moldValue: 'THE LIMITS A BRAIN IS BORN WITH',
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

// ===== CARDS (builder C)
/**
 * THE CARDS the choruses deal (heroes/cards.ts draws them). All SETUP:
 * canvas art drawn at load (reload the page / re-run the render to see edits).
 *   front = a god's objection (obsidian, the god's sigil and enamel)
 *   back  = what humans did anyway (bone paper, engraved), shown when an
 *           AND YET flips the card. ch3's backs are the machine's answers
 *           (the engraving glows Cherenkov blue).
 * Big lines are fitted to the card width: keep them short (≤ 12 letters).
 * The pre-chorus cards (tiger, scorpion, redwood, bacteria) are PRE.cards
 * (builder B); the choruses re-deal those and add the ones below.
 * src: "ch1" = ref/book/chapters/01-humanitys-special-power.md,
 *      "ch12" = ref/book/chapters/12-i-dont-want-to-be-alarmist.md,
 *      "brief" = docs/book/02-and-yet.md ("Facts for the screen").
 */
export const CARDS = {
  /**
   * ch1 "No claws, no shell, no poison" (70.4–72.4): one card per sung word,
   * each flips on its word. src: ch1, the scorpion-god's "no armor, no claws,
   * no poison" and the redwood-god's "hard outer shell"; the answers: ch1
   * ("we build houses for ourselves", "learn pathways through chemistry").
   */
  claws: {
    front: { god: 'tiger', title: 'THE TIGER-GOD', lines: ['NO', 'CLAWS'], foot: 'OBJECTION' },
    back: { art: 'tools', title: 'AND YET', label: 'TOOLS', sub: 'SPEARS · AXES · BLADES' },
  },
  shell: {
    front: { god: 'redwood', title: 'THE REDWOOD-GOD', lines: ['NO', 'SHELL'], foot: 'OBJECTION' },
    back: { art: 'houses', title: 'AND YET', label: 'HOUSES', sub: 'WALLS · ROOFS · ARMOR' },
  },
  poison: {
    front: { god: 'scorpion', title: 'THE SCORPION-GOD', lines: ['NO', 'POISON'], foot: 'OBJECTION' },
    back: { art: 'medicine', title: 'AND YET', label: 'MEDICINE', sub: 'CHEMISTRY · CURES' },
  },
  /**
   * ch2, first AND YET (113.3): verse 1's smallpox taunt, answered.
   * src: ch1 ("I infect them and they die" / "Your end will come quickly,
   * Smallpox"); brief (the WHO declared smallpox eradicated in 1980; outside
   * the book, certain). The god is artistic license (ch1 endnote 1).
   */
  smallpox: {
    front: { god: 'smallpox', title: 'THE SMALLPOX-GOD', lines: ["I INFECT 'EM", 'AND THEY DIE'], foot: 'OBJECTION' },
    back: { art: 'eradicated', title: 'AND YET', label: 'ERADICATED', sub: '1980 · BY VACCINE' },
  },
  /** ch2, second AND YET (116.0). src: ch1 ("They don't even have the largest brains around!" / "It's not all about size … the design") */
  whale: {
    front: { god: 'whale', title: 'THE WHALE-GOD', lines: ['NOT THE', 'BIGGEST', 'BRAIN'], foot: 'OBJECTION' },
    back: { art: 'wiring', title: 'AND YET', label: "IT'S THE WIRING", sub: 'NOT THE SIZE' },
  },
  /**
   * ch3: OUR cards, slapped down by human hands, flipped by the new player's
   * blue light stamp on each "And yet" (156.8–163.3).
   */
  /** src: ch1 "AIs won't stay dumb forever" (the AI piece on the board grows a size on this flip) */
  chatbot: {
    front: { god: 'human', title: 'THE HUMANS', lines: ["IT'S JUST", 'A CHATBOT'], foot: 'OBJECTION' },
    back: { art: 'growth', title: 'AND YET', label: "WON'T STAY\nDUMB FOREVER", sub: 'EVERY YEAR, A SIZE BIGGER' },
  },
  /** src: ch1 (2021 generative art drew "impossible, eldritch hands"; "Today, AIs can draw hands just fine") */
  hands: {
    front: { god: 'human', title: 'THE HUMANS', lines: ["CAN'T EVEN", 'DRAW HANDS'], foot: 'OBJECTION' },
    back: { art: 'hand', title: 'AND YET', label: 'DRAWS HANDS FINE', sub: '2021: SIX FINGERS · TODAY: FIVE' },
  },
  /**
   * src: ch12 ("In 2015 … hundreds of years. In 2020 … a few decades. In 2025
   * … at least five to ten years", the skeptics' side). The book answers
   * "decades away" only: "bubble" and "bet" are the lyric's, and no book
   * rebuttal of them is captioned (brief, Don'ts).
   */
  decades: {
    front: { god: 'human', title: 'THE HUMANS', lines: ['DECADES AWAY', 'BUBBLE', 'BET'], foot: 'OBJECTION' },
    back: {
      art: 'forecasts',
      title: 'AND YET',
      label: 'THE FORECASTS SHRINK',
      sub: 'HOW LONG THE SKEPTICS SAID WE HAD',
      rows: ['2015|HUNDREDS OF YEARS', '2020|A FEW DECADES', '2025|5 TO 10 YEARS'],
    },
  },
  /** the stamp's die, the words on its block, and the impression it leaves (SETUP) */
  die: 'AND YET',
};

// ===== CHORUS (builder C)
/**
 * CHORUS 1 · 2 · 3 (sections/chorus.ts and its ch-* helpers): HUD words.
 * The cards' words are CARDS (above); the board's squares are TABLE (A).
 * HUD words update live. Times are approximate (hits key to sung words).
 */
export const CHORUS = {
  /** top-left slate under the film slate, per chorus */
  chapter: { ch1: 'AND YET · WHAT HAPPENED NEXT', ch2: 'AND YET · AGAIN', ch3: 'AND YET · THE SEAT SWAP' },
  /**
   * ch1 73.3–80.2 · the run up the spiral track: the readout of evolution's
   * clock (the years come from TABLE.marks). src: storyboard "EVOLUTION'S CLOCK".
   */
  clock: {
    title: "EVOLUTION'S CLOCK",
    /** n is a formatted number of years */
    ago: (n: string) => `${n} YEARS AGO`,
    /** the step names, in order (fire, farms, iron and cities, the Moon) */
    steps: ['FIRE', 'FARMS', 'IRON · CITIES', 'THE MOON'],
    /** under the readout as the steps speed up · src: ch1 "walking on the Moon before any other species mastered fire" */
    faster: 'EACH STEP FASTER',
    moonYear: '1969',
  },
  /**
   * ch1 77.8–80.2 · the Saturn V beside the redwood. src: ch1 (the redwood-god:
   * "your species needs to evolve metabolisms that purify rocket fuel");
   * Saturn V height 111 m (outside the book, certain); a coast redwood's 300 ft ≈ 91 m (the lyric).
   */
  rocket: { redwood: { label: 'REDWOOD', value: '91 m · 300 FT' }, saturn: { label: 'SATURN V', value: '111 m · BUILT, NOT GROWN' } },
  /** ch1 80.1 · the ape piece lands on NOW */
  now: { label: 'NOW', sub: '2,000,000 YEARS IN A FEW MOVES' },
  /** ch3 154.0–156.8 · the seat swap: who sits where (HUD callouts) */
  seats: { player: { label: 'THE NEW PLAYER', sub: 'AI' }, us: { label: 'US', sub: 'NOW IN THE GODS\' SEATS' } },
  /** ch3 163.0–165.3 · the source of the shrinking forecasts, small, top right of the push-in · src: ch12 */
  forecastSrc: 'SOURCE: IF ANYONE BUILDS IT, EVERYONE DIES · CH. 12',
  /** ch3 164.5–173.8 · the held AND YET: the readout as the blue stamp descends */
  last: { label: 'AND YET', sub: 'SAID THE NEW PLAYER' },
};
