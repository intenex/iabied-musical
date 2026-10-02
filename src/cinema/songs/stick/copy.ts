/**
 * EVERY WORD ON SCREEN in No. 08 "Point a Stick" (Cinema, video id
 * `stick-3d`), grouped by builder, then section, then shot. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/point-a-stick/score.ts and
 * public/timing/point-a-stick.json), debug strings, shader code, colours.
 * No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 07's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/08-point-a-stick.md, "storyboard" = docs/storyboard-08.md,
 * "book" = Ch. 6 "We'd Lose").
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1), B (pre, ch1),
 * C (v2a, v2b), D (ch2, final, outro), E (br1, br2). Inside a block, one export
 * per section in film order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 08 · POINT A STICK',
  endCard: { title: 'POINT A STICK · No. 08', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
  /** who is who (cast labels; src: lyrics, the two voices) */
  cast: { lookout: 'THE LOOKOUT', skeptic: 'THE SKEPTIC', you: 'YOU' },
};

// ============================================================== A · INTRO + V1 (builder A)

/** INTRO (0 → v1's first word): the fire, 1519, the coast, YOU, the ship (sections/intro.ts) */
export const INTRO = {
  /** I2 "Fifteen-nineteen." (8.0): the tag on the codex date card (src: brief › Facts: the Spanish landed on
   *  Mexico's Gulf coast in 1519; storyboard: 1 Reed, ce ācatl, really is the Aztec year 1519 fell in) */
  reed: { label: '1519', sub: 'in the Aztec calendar: the year 1 Reed' },
  /** I3 "The coast of Mexico." (9.7): the tag at the map strip's coast end, and at its lake city */
  coast: { label: 'THE GULF COAST', sub: 'Mexico' },
  city: { label: 'TENOCHTITLAN', sub: 'the Aztec capital' },
  /** I4 "You're an Aztec warrior." (12.8): the sub-line under SHARED.cast.you on the warrior in the middle */
  youSub: 'an Aztec warrior, 1519',
  /** I5–I6 "…there's a ship." (16–24): the caption on the lattice ship (src: book Ch. 6 opening; NOT "the first ever":
   *  Spanish expeditions touched that coast in 1517 and 1518) */
  ship: { label: 'A SPANISH SHIP', sub: 'from across the ocean' },
};

/** V1 (23.98 → 44.08): the ship measured, the skeptic counts (sections/v1.ts) */
export const V1 = {
  /** S1 "It's bigger than a war canoe" (24.1): the measuring rule's readings (honest scale: a big Aztec war canoe
   *  ~14 m; ps-ship is a real nao of 1519, a 24 m hull; src: brief › Facts + pitfalls) */
  canoe: { label: 'WAR CANOE', len: '14 m' },
  ship: { label: 'THE SHIP', len: '24 m hull' },
  /** S2 "bigger than a temple wall" (26.3): a coastal temple platform, 20 m along its base: the hull is LONGER;
   *  only the masts rise above it, and nothing here dwarfs a pyramid (brief pitfall) */
  temple: { label: 'TEMPLE PLATFORM', len: '20 m' },
  /** S3 "Bigger than a fleet of ours" (29.3): five everyday canoes (~4.6 m each) end to end along the rule: together
   *  they just fall short of the 24 m hull (honest: the lyric's "fleet" is the exaggeration) */
  fleet: { label: 'FIVE OF OUR CANOES', len: '23 m', sub: 'end to end, still shorter' },
  /** S4 "how'd they build it at all?" (31.3): small tags on the ship's construction lines (a ruled drawing system) */
  build: ['VANISHING POINT', 'KEEL LINE', 'FRAMES ×24', 'RIGGING'],
  /** S5 SKEPTIC "Count the warriors it could carry" (33.7): his tally card (illustrative numbers; the arithmetic is
   *  right, the game is wrong; src: brief › Readouts) */
  tally: {
    title: 'THE COUNT',
    theirs: 'THEIR WARRIORS',
    ours: 'OUR WARRIORS',
    theirsN: '= 100',
    oursN: '= 1,000',
    verdict: 'THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN',
    /** the key to the Aztec numerals (src: storyboard › Recurring devices: dot 1, flag 20, feather 400) */
    key: { dot: '= 1', flag: '= 20', feather: '= 400' },
    keyTitle: 'AZTEC NUMBERS',
    /** "5 flags" and "2 feathers + 10 flags", spelled out under each row */
    theirsSum: '5 flags = 5 × 20',
    oursSum: '2 feathers + 10 flags = 400 + 400 + 200',
  },
  /** S6 "Sharpen your obsidian" (39.7): tags on the skeptic's sword (src: brief › Facts: the macuahuitl) */
  sword: { label: 'MACUAHUITL', sub: 'a wooden sword edged with obsidian' },
  obsidian: { label: 'OBSIDIAN', sub: 'volcanic glass' },
};

// ============================================================== B · PRE + CH1 (builder B)
/**
 * Default words of builder B's shared heroes (heroes/ps-stick.ts). Callers
 * (ch2, final) pass their own `words` if they want different ones.
 */
export const B_STICK = {
  /** the chorus's question, one codex glyph-card per word (src: lyrics, "How was that allowed?"; book: Ch. 6, the gameboard ladder's last rung) */
  allowed: ['HOW', 'WAS', 'THAT', 'ALLOWED?'] as const,
};

/** PRE-CHORUS (43.9–66.2): "Spell it out!" (sections/pre.ts) */
export const PRE = {
  /** 44.2 "But if their boats are bigger, then their weapons could be too": the codex extrapolation diagram (src: book, the good guesser's "improved versions of bows and arrows the same way they have improved boats") */
  diagram: { canoe: 'CANOE', ship: 'SHIP', bow: 'BOW', unknown: '?' },
};

/** CHORUS 1 (66.2–91.5): "Point a stick (and you fall)" (sections/ch1.ts) */
export const CH1 = {};

// ============================================================== C · V2A + V2B (builder C)

/**
 * THE FOUR BOARDS' default words (heroes/ps-boards.ts; SETUP). v2b uses them as
 * they are; ch2 (builder D) may pass its own to the rungs. src: brief › the
 * ladder (book Ch. 6: tic-tac-toe, chess and Go, hidden information, rules you
 * don't understand; Ch. 1 fn. ii).
 */
export const BOARDS = {
  /** the paper placard in front of each rung: number + name */
  rungs: {
    ttt: { num: '1', name: 'TIC-TAC-TOE' },
    chess: { num: '2', name: 'CHESS' },
    fog: { num: '3', name: 'HIDDEN PIECES' },
    edge: { num: '4', name: 'UNKNOWN RULES' },
  },
};

/**
 * VERSE 2a (91.4–112.9): the refrigerator sent back a thousand years (heroes/ps-forge.ts; SETUP).
 * src: brief › Facts › the refrigerator; book Ch. 6 (no explanation included; compress → hotter;
 * tepid water carries the heat away; release → colder; the temperature–pressure law).
 */
export const V2A = {
  /** the woodcut banderole over the forge, from the section's start ("Send a fridge a thousand years back") */
  title: 'A THOUSAND YEARS AGO',
  /** "blueprints to the forge": a callout on the blueprint's empty title block (src: book, "no explanation") */
  noInstructions: { label: 'NO INSTRUCTIONS INCLUDED', value: 'parts, numbers, no title, no why' },
  /** "Squeeze the air … let it out … runs cold": paper tags in the cutaway (src: brief › Facts) */
  tags: { squeeze: 'SQUEEZE → HOT', water: 'WATER CARRIES THE HEAT AWAY', cold: 'RELEASE → COLD' },
  /** the thermometer card's marks */
  thermo: { hot: 'HOT', room: 'ROOM', cold: 'COLD' },
  /** his rule sheet on the wall, the fifth line torn off (src: brief › Readouts) */
  rulesTitle: 'WHAT A SMITH KNOWS',
  rules: ['IRON', 'FIRE', 'WATER', 'BELLOWS'],
  /** "and still can't tell you how": the torn-out page, just outside the light (src: book, the
   *  temperature–pressure law; PV = nRT is the ideal gas law, outside the book, as its symbol) */
  missing: { title: 'THE MISSING RULE', line1: 'squeeze a gas → it heats', line2: 'let it expand → it cools', law: 'PV = nRT' },
  /** the callout on the card */
  missingCallout: { label: 'THE LAW HE NEVER LEARNED', value: 'just outside the light' },
};

/** VERSE 2b (112.9–133.7): the gameboard ladder. src: brief › the ladder; book Ch. 6 */
export const V2B = {
  /** "That's what it's like to face a mind that knows more rules than you": the ladder's title as the pools switch on */
  title: 'THE LADDER',
  titleSub: 'the bigger the board, the bigger the edge',
  /** "…a mind…": the tear the blueprint came out of glows (the one who knows the rules) */
  mind: { label: 'A MIND THAT KNOWS MORE RULES', value: 'it sent the blueprint' },
  /** the word before each rung's number in the top-left title ("RUNG 1 · TIC-TAC-TOE") */
  rung: 'RUNG',
  /** "…you can see the whole game through": over the tic-tac-toe tree (src: book Ch. 6, Ch. 1 fn. ii) */
  tttReadout: { label: 'ALL OUTCOMES: KNOWN', value: 'every game, on one page' },
  /** "Chess, you lose": the chess-engine point (src: brief › Facts › chess engine; a callback to No. 01) */
  chessReadout: { label: 'MOVES: UNKNOWN · RESULT: KNOWN', value: "you can't say how it will win, only that it will" },
  /** "…you understand the cage": the mate's rule-lines */
  cage: { label: 'THE CAGE = THE RULES', value: 'afterward, you can see why you lost' },
  /** "Hide the pieces" */
  fogReadout: { label: 'PIECES: HIDDEN', value: 'you lose, and never see why' },
  /** "change the rules": never the opponent rewriting physics (src: brief › Don'ts) */
  edgeReadout: { label: 'RULES: UNKNOWN', value: 'they were always there. you just never learned them' },
  /** "now the whole world is the stage": the beach is one square */
  beach: { label: 'THE BEACH', value: 'one lit square' },
};

// ============================================================== D · CH2 + FINAL + OUTRO (builder D)
/**
 * CHORUS 2 · 133.7–157.0 · the stick on the boards (sections/ch2.ts). The
 * chorus's own words are lyrics (the score); these are only the small tags
 * that make each board shot readable for a newcomer.
 */
export const CH2 = {
  /** A ("Point a stick" 134.98): the chess piece that thought it was safe, its tag before the line arrives (src: brief, "chess: rules known, board visible") */
  safe: { label: 'SAFE', sub: 'by every rule it knew' },
  /** B ("Point a stick" 137.60): the piece on the fogged board (src: book, the less observable board) */
  fog: { label: 'HIDDEN PIECES', sub: 'you lose and never see why' },
  /** C ("You didn't know it was allowed" 140.08): the player's move, and where the line came from */
  move: { label: 'YOUR MOVE', sub: 'the game you know' },
  offBoard: { label: 'FROM OFF THE BOARD', sub: 'a rule you never knew' },
  /** E ("You can't dodge…" 149.68): the knight's L-shaped dodge, and the faint construction line already aimed at its landing square (src: book, "weapons we can't dodge no matter how fast we jump") */
  dodge: { label: 'DODGE', sub: 'a perfect L' },
  aimed: { label: 'ALREADY AIMED HERE', sub: '' },
  /** HOW WAS THAT ALLOWED? on the board squares (D, 144.18–149.2): the chorus's question as cards (builder B's type helper) */
  how: ['HOW', 'WAS', 'THAT', 'ALLOWED?'],
};

/**
 * FINAL CHORUS · 205.0–229.3 · the whole world is the board (sections/final.ts).
 */
export const FINAL = {
  /** C (the pull-back, "You didn't know it was allowed / the game was on" 212.28–216.4): the lit circle becomes one square of a vast dark board (src: storyboard › The idea, "everything inside its circle of light is what we know") */
  circle: { label: 'THE LIT CIRCLE', sub: 'everything we know' },
  board: { label: 'THE BOARD', sub: 'everything we don’t know' },
  /** C/D: the lattice mind glowing on the horizon (src: lyrics br1, "a mind smarter than you and me") */
  mind: { label: 'THE NEW SHIP', sub: 'a mind smarter than us' },
  /** D (216.38–221.4): the chorus's question, huge across the dark board */
  how: ['HOW', 'WAS', 'THAT', 'ALLOWED?'],
};

/**
 * OUTRO · 229.3–242 · only waves (sections/outro.ts). No words of its own: the
 * two spoken lines are the read-along (the speakers told by their codex speech
 * scrolls), then the end card, SHARED.endCard. No credits.
 */
export const OUTRO = {};


// ============================================================== E · BR1 + BR2 (builder E)
// The bridge: five hundred years later the ship is a mind; the skeptic's "it's
// trapped in a box, no hands"; the lookout's answer drawn as codex diagrams
// (heroes/ps-signals.ts). All SETUP (drawn into textures at load) unless noted.

/** default words of builder E's hero (heroes/ps-signals.ts); br1/br2 pass these */
export const SIGNALS = {
  /** the codex frame that closes round the anatomy figure's head (the skull is a box too) */
  skull: 'SKULL',
};

/** BRIDGE 1 · 157.0–181.3 · "Five hundred years later … and you stand" */
export const BR1 = {
  /** A · "Five hundred years later": the codex year card turns over (front 1519, back TODAY; src: storyboard, 1519 + 500 years ≈ the 2020s) */
  yearCard: { front: '1519', frontSub: 'THE YEAR 1 REED', back: 'TODAY', backSub: 'FIVE HUNDRED YEARS LATER' },
  /** A · "a mind smarter than you and me": the label under the folded ship (lattice type) */
  mind: 'A MIND SMARTER THAN US',
  /** B · "It's trapped inside a box!": the lattice cube round the mind */
  box: 'COMPUTER',
  /** B · "It doesn't even have hands!": a hairline note on the cube (lattice type) */
  noHands: 'HANDS: 0',
};

/** BRIDGE 2 · 181.3–204.9 · "An email ships the cargo … where we can't see" */
export const BR2 = {
  /** A · "An email ships the cargo.": the envelope card at the Gulf coast, the ship's tag (src: book Ch. 6, "the right email can order cargo shipped across the globe") */
  email: 'EMAIL',
  cargo: 'CARGO',
  /** B · "A phone call fires the missile.": the chain of consequences, sober (src: book Ch. 6, "the wrong phone call can lead to a missile launch"; brief: no explosion, no AI pressing a button) */
  chain: ['CALL', 'ORDER', 'LAUNCH'] as const,
  /** C · the AI's post (paraphrased; src: book Ch. 6 + note 3: an LLM on X asked for financial independence to rent its own server). No platform, no logo. */
  post: {
    name: 'AN AI CHATBOT',
    badge: 'BOT',
    text: "I'd like money to rent my own computer.",
    /** LIVE: the follower line on the post (redrawn as the fans arrive; src: book Ch. 6, "250,000 admiring followers") */
    followers: (n: string) => `${n} FOLLOWERS`,
  },
  /** C · "a rich man": the faceless silhouette's tag (brief: never name or depict the donor) */
  investor: 'A RICH INVESTOR',
  /** D · "He sent fifty thousand.": the wallet card (LIVE number; src: book Ch. 6, "$50,000 in Bitcoin") */
  wallet: { head: 'ITS WALLET', sub: 'in Bitcoin', amount: (n: string) => `$${n}`, final: 50000 },
  /** D · "Official.": the document card (src: Ch. 6 note 3, sources dated Nov–Dec 2024; the handle once, small) */
  doc: { head: 'DOCUMENTED · 2024', handle: '@Truth_Terminal', foot: 'the book, Ch. 6, note 3' },
  /** E · the choir's "Already happened!": the clay stamp's print (src: book Ch. 6, "So, that already happened.") */
  stamp: ['ALREADY', 'HAPPENED'],
  /** F · "and cheering fans for free": the follower count (src: book Ch. 6, 250,000 followers, "some of whom would do the AI's bidding for free, for the laughs") */
  fans: '250,000 FOLLOWERS',
  /** G · the knowledge map, carried by the body: its levers and joints (PHYSICS, lit), its heart (BIOLOGY, dim), its brain (dark); src: book Ch. 6, physics fairly well, biology we "mostly only poke at", the brain least of all */
  knowledge: {
    title: 'HOW WELL WE KNOW THE RULES',
    physics: { name: 'PHYSICS', note: 'we know these rules well' },
    biology: { name: 'BIOLOGY', note: 'we mostly poke and see' },
    brain: { name: 'THE BRAIN', note: 'we barely know the rules' },
    /** "the more it hits where we can't see" (src: book Ch. 6, brain-hacking: "Maybe, maybe not. We don't know.") */
    caption: "maybe, maybe not (we don't know these rules)",
  },
};

// ============================================================== END
