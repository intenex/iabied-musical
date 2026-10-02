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

/** VERSE 2b (112.9–133.7): the gameboard ladder. src: brief › the ladder; book Ch. 6 */
export const V2B = {
  /** "That's what it's like to face a mind that knows more rules than you": the ladder's title as the pools switch on */
  title: 'THE LADDER',
  titleSub: 'the bigger the board, the bigger the edge',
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
  board: { label: 'THE BOARD', sub: 'everything we don’t' },
  /** C/D: the lattice mind glowing on the horizon (src: lyrics br1, "a mind smarter than you and me") */
  mind: { label: 'THE NEW SHIP', sub: 'a mind smarter than us' },
  /** D (216.38–221.4): the chorus's question, huge across the dark board */
  how: ['HOW', 'WAS', 'THAT', 'ALLOWED?'],
};

/**
 * OUTRO · 229.3–242 · only waves (sections/outro.ts). The end card is
 * SHARED.endCard; the cast names are SHARED.cast. No credits.
 */
export const OUTRO = {
  /** A ("We'll beat them on the beach." 229.44): the skeptic's name tag by the fire */
  skeptic: { label: 'THE SKEPTIC', sub: 'ready for the fight he can picture' },
  /** B ("This time, the ship is a mind." 233.72): the lookout at the waterline */
  lookout: { label: 'THE LOOKOUT', sub: '' },
};


// ============================================================== E · BR1 + BR2 (builder E)

// ============================================================== END
