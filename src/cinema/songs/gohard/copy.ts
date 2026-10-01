/**
 * EVERY WORD ON SCREEN in No. 04 "Go Hard" (Cinema, video id `gohard-3d`),
 * grouped by section, then shot, in film order. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (from src/videos/go-hard/score.ts and
 * public/timing/go-hard.json), debug strings, shader code, colours.
 *
 * Conventions (as No. 01's copy.ts):
 *  - functions are templates (the section formats numbers);
 *  - SETUP = drawn into a texture / built as 3D type at load (reload to see edits);
 *  - MIRRORS THE LYRIC = hero type repeating sung words;
 *  - facts carry `src:` ("brief" = docs/book/04-go-hard.md, "storyboard" = docs/storyboard-04.md).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 04 · GO HARD',
  endCard: { title: 'GO HARD · No. 04', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
};

// Builders: add your section's group below (INTRO, CHORUS, V1, V2, BREAK, V3, BRIDGE, OUTRO),
// one export per section, with a comment per shot saying when it's on screen.

// ===== CHORUS (builder B)
/**
 * CHORUS 1 · 2 · 3 (sections/chorus.ts and its ch-* helpers): the hook played
 * as a chess game that answers the Professor. ch1 15.8–38.4 · ch2 62.0–83.4 ·
 * ch3 165.8–189.1 (times approximate; hits key to sung words).
 * The dictionary card's words are DICTIONARY (below); the board's printed
 * coordinates are CHESS. SETUP = built at load (reload to see edits); HUD
 * words update live.
 * src: "ch3" = ref/book/chapters/03-learning-to-want.md; "brief", "storyboard" as above.
 */
export const CHORUS = {
  /** HUD, top left under the film slate, per chorus */
  chapter: { ch1: 'THE HOOK · A GAME OF CHESS', ch2: 'THE HOOK · THE AGENTS ON THE BOARD', ch3: 'THE HOOK · EVERYTHING AT ONCE' },
  /** shot OPEN ("Call it what you want"): HUD callouts on the threatened queen and its attacker · src: ch3 ("if I threaten its queen…") */
  threat: { queen: 'ITS QUEEN', queenSub: 'under attack', attacker: 'ATTACKER' },
  /** shot PLACARD ("Say it doesn't care"): the Professor's placard, one line per entry (SETUP) · MIRRORS THE LYRIC · src: ch3 (the Professor: no desire to win, never happy for winning) */
  placard: ['IT', "DOESN'T CARE"],
  /** pasted over the struck-out words on the second "(it wants)" (SETUP) */
  placardFix: 'WANTS',
  /** shot MOVES: engraved tags, one per move, lit as it lands (SETUP) · MIRRORS THE LYRIC · src: ch3 Stockfish paragraph ("defends its pieces, lays traps, takes advantage of openings in your defenses, and winds up winning") */
  tags: ['GUARDS THE QUEEN', 'SETS THE TRAP', 'FINDS THE GAP', 'TAKES THE GAME'],
  /** shot SAME ("Call it what you want, it's the same"): the name plate riffles through names (SETUP), the result plate never changes · src: ch3 ("That's between you and your dictionary") */
  names: {
    label: 'CALL IT',
    ch1: ['WANTING', 'NOT WANTING', 'COPPER & SAND'],
    ch2: ['WANTING', 'JUST A GLITCH', 'NOT WANTING'],
    ch3: ['WANTING', 'NOT WANTING', 'COPPER & SAND'],
  },
  result: { label: 'RESULT', value: 'YOU LOSE', stamp: 'SAME' },
  /** shot SLAM: the title type, 3D (SETUP) · MIRRORS THE LYRIC · src: ch3 ("o1 went hard") */
  slam: { top: 'IT WENT', big: 'HARD' },
  /** shot VAULT ("Locked inside a test"): stencilled on the vault walls (SETUP) · src: storyboard v1 (the sealed sandbox) */
  vault: { wall: 'TEST IN PROGRESS', plate: 'SEALED' },
  /** ch1 vault: HUD tag on the hairline crack (foreshadows v1's zero-day) */
  crack: 'A CRACK',
  /** ch3 promotion: the chess rule, small HUD caption · src: storyboard "The pawns" (a pawn that reaches the last rank becomes a queen) */
  rule: { label: 'CHESS RULE', text: 'A PAWN THAT KEEPS PUSHING TO THE FAR END BECOMES A QUEEN' },
  /** ch3 ending: the quiet card (a paraphrase, never the book's words) · src: ch3, last line ("much easier to grow artificial intelligence that steers somewhere than it is to grow AIs that steer exactly where you want") */
  coda: ["IT'S EASIER TO GROW AN AI", 'THAT STEERS SOMEWHERE', 'THAN ONE THAT STEERS', 'WHERE YOU WANT'],
  codaSrc: 'THE BOOK, CH. 3 · PARAPHRASED',
};

/** the board's printed coordinates (heroes/gh-chess.ts, the frame; SETUP) */
export const CHESS = { files: 'abcdefgh', ranks: '12345678' };

// ===== DICTIONARY (builder B)
/**
 * THE DICTIONARY CARD (heroes/gh-dictionary.ts): a 1960s index card from a
 * dictionary's card file. Every sung "(it wants)" flips it. All SETUP (drawn
 * into canvas textures at load). Faces, in the order the choruses show them:
 * prof (before the first flip) → def (first "(it wants)") → use (second).
 * src: ch3 ("That's between you and your dictionary… we need some word to
 * describe the outward winning behavior, and 'want' seems closest").
 */
export const DICTIONARY = {
  /** the card file's drawer letter, top right of every face */
  tab: 'W',
  /** face 'prof': the Professor's version · src: ch3 (the Professor: "it doesn't want anything at all") */
  prof: { word: 'want', pos: 'n.', def: 'a feeling. Machines have none.', note: '— the Professor' },
  /** face 'def': the book's usage · src: ch3 ("tenaciously steer the world toward their destinations, defeating any obstacles in their way") */
  def: { word: 'want', pos: 'v.', def: "to steer toward something and defeat whatever's in the way.", notLabel: 'not:', not: 'a feeling', src: 'as the book uses the word · Ch. 3' },
  /** face 'use': what the word means on a chessboard · src: ch3 Stockfish paragraph */
  use: { word: 'want', pos: 'v.', head: 'looks like:', rows: ['guards the queen', 'sets the trap', 'finds the gap', 'takes the game'], src: 'what it does, not what it feels · Ch. 3' },
  /** the rubber stamp (ch3, on "Call it what you want") · MIRRORS THE LYRIC */
  stamp: 'CALL IT WHAT YOU WANT',
};
