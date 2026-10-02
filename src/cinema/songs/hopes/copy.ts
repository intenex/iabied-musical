/**
 * EVERY WORD ON SCREEN in No. 07 "Hopes and Copes" (Cinema, video id
 * `hopes-3d`), grouped by section, then shot, in film order. Change any visible
 * word here; the section files and the film's heroes import from this module
 * and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/hopes-and-copes/score.ts and
 * public/timing/hopes-and-copes.json), debug strings, shader code, colours.
 * No model credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as No. 06's copy.ts): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/07-hopes-and-copes.md, "storyboard" = docs/storyboard-07.md,
 * "book" = Ch. 5, second half).
 */

// ============================================================== SHARED
export const SHARED = {
  /** top-left slate */
  slate: 'No. 07 · HOPES & COPES',
  endCard: { title: 'HOPES & COPES · No. 07', sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL' },
  /** the address on every letter (SETUP; src: storyboard, the letters are the hopes) */
  address: { to: 'TO THE SUPERINTELLIGENT MACHINE', care: 'c/o THE FUTURE', from: 'HUMANITY' },
  /** the gold leaf on the frosted door (SETUP) */
  door: 'THE MACHINE',
  /** the tally in the card border (src: book, "more than a hundred different hopes and copes"; none granted) */
  tally: (received: number | string, granted = 0) => ({ received: `HOPES & COPES RECEIVED: ${received}`, granted: `GRANTED: ${granted}` }),
  /** the cast cards (intro) */
  cast: { debunker: 'THE DEBUNKER', chorus: 'THE CHORUS', chorusSub: 'humanity, hoping' },
  /** the theatre's header (SETUP) */
  theatre: 'THE THEATRE OF PROOFS',
};

// Builders: add your section's group below (INTRO, V1, V2, V3, V4, CHORUS,
// PATTER, INTERLUDE, FINAL, CODA), one export per section, with a comment per
// shot saying when it's on screen. Shared heroes keep their default words in
// the owner's group; callers pass their own.

// ============================================================== INTRO (builder A) · 0–16.6
/**
 * Default words of builder A's shared heroes (hc-office.ts, hc-letter.ts,
 * hc-stamp.ts). Callers pass their own words; these are only what a hero
 * prints when nobody says otherwise. All SETUP (drawn into textures at load).
 */
export const HC_WORDS = {
  /** the brass maker's plate on the pneumatic tube terminal */
  tubePlate: 'PNEUMATIC DESPATCH',
  /** the proposition card's kicker, above the hope (src: storyboard, "a numbered PROPOSITION in letterpress") */
  kicker: (n: number | string) => `PROPOSITION No. ${n}`,
  /** the small print at the card's foot */
  cardFoot: 'Submitted by HUMANITY to THE SUPERINTELLIGENT MACHINE',
  /** the penny stamp on the envelope */
  postage: { top: 'POSTAGE', value: 'ONE PENNY' },
  /** the postmark ring */
  postmark: { ring: 'HOPES & COPES', mid: 'NIGHT POST' },
  /** the brass tally's two windows (the numbers come from SHARED.tally) */
  tally: { received: 'HOPES & COPES RECEIVED', granted: 'GRANTED' },
};

// The announcement. A match, the lamp clicks on, the Office of Hopes & Copes;
// her shadow on the wall; the first letter thunks out of the tube; the title
// prints onto a broadside; the cast and the tally.
export const INTRO = {
  /** B · "Ladies and gentlemen!" (3.3 →): her cast card's small line under SHARED.cast.debunker (src: storyboard, she answers every letter) */
  debunkerSub: 'she answers every letter',
  /** B, E · the cast cards' heading (SETUP) */
  castHead: 'DRAMATIS PERSONAE',
  /** E · the broadside (SETUP): issue line, the two halves of the title (printed on "hopes" / "copes"), the asterisk on COPES */
  broadside: {
    issue: 'No. 07',
    kicker: 'THE OFFICE OF',
    hopes: 'HOPES',
    copes: '& COPES',
    star: '*',
  },
  /** E · after "copes!": the dictionary footnote for laypeople (src: brief, "copes" = comforting reasons we reach for because the truth is hard) */
  footnote: { head: '*cope', pos: '(n.)', def: 'a comforting reason we tell ourselves when the truth is hard to swallow' },
  /** E · the book's count, the broadside's foot line (src: book, "more than a hundred different hopes and copes") */
  count: 'more than a hundred received, so far',
};

// ============================================================== V1 (builder A) · 16.6–32.1

// ============================================================== V2 (builder B) · 32.1–52.4

// ============================================================== V3 (builder B) · 52.4–66.1

// ============================================================== V4 (builder C) · 66.1–79.5
export const V4 = {
  /** A (66.2–69.3) letter No. 4 on the blotter; the chorus line prints on it (src: storyboard; book, THEY WON'T LEAVE US ALONE) */
  card: {
    no: 'PROPOSITION No. 4',
    hope: 'IT WILL LEAVE US EARTH',
    /** the hope in plain words, under the title */
    gloss: 'Space is enormous. Surely it can spare one small planet.',
    vignette: 'fig. 4 · the solar system',
  },
  /** B (69.3–72.85) the orrery's planets resized to their real masses (src: brief, Facts: 0.2% of the mass outside the Sun) */
  orrery: {
    /** the hand-written note on the orrery's base while the planets resize */
    sized: 'each planet resized to its real mass',
    planets: { jupiter: 'JUPITER', saturn: 'SATURN', neptune: 'NEPTUNE', uranus: 'URANUS', earth: 'EARTH', venus: 'VENUS', mars: 'MARS', mercury: 'MERCURY' },
    /** the tag tied to the Earth speck on "starting place" (src: book, "Earth is where the AI starts; it's the most convenient planet to use up first") */
    startsHere: 'IT STARTS HERE',
    startsSub: 'the nearest planet gets used first',
  },
  /** B the pie card beside the orrery (SETUP). NEVER "of all the mass": it's of everything orbiting the Sun (src: brief, Don'ts) */
  planetPie: {
    head: 'EVERYTHING ORBITING THE SUN, BY MASS',
    slice: 'EARTH',
    pct: '0.2%',
    rest: 'everything else · 99.8%',
    line: 'EARTH = 0.2% of everything orbiting the Sun',
  },
  /** C (72.85–76.3) the fifty-billionaire on the toy stage (no real likeness; src: brief, Don'ts) */
  billionaire: {
    /** the playbill card at the foot of the stage */
    role: 'A FIFTY-BILLIONAIRE',
    roleSub: 'at home, in his study',
    /** the letter he's handed (SETUP) */
    letter: { head: 'DEAR SIR,', body: 'Kindly spend $100,000,000 on a little palace for the ants.', sign: 'Yours hopefully, HUMANITY' },
  },
  /** C the money pie: the SAME sliver as the planets (src: book, $100M of $50B = 0.2%) (SETUP) */
  moneyPie: {
    head: 'HIS FORTUNE',
    slice: 'THE ASK',
    pct: '0.2%',
    rest: 'the rest of his money · 99.8%',
    line: '$100,000,000 of $50,000,000,000 = 0.2%',
  },
  /** C/D the hairline joining the two slivers */
  sameSliver: 'SAME SLIVER',
  /** D (76.3–79.6) the ants' palace (SETUP) */
  palace: 'THE ANTS’ PALACE',
  /** D the verdict on "agrees!" (src: storyboard, verdicts) */
  stamp: '0.2% · DECLINED',
  /** D the note under the verdict: why he says no (src: book, he doesn't care about it) */
  why: 'He can afford it. He just doesn’t care about ants.',
  /** D the tally after the stamp */
  tally: 4,
};

// ============================================================== CHORUS (builder C) · 79.5–93.7
export const CHORUS = {
  /**
   * A (79.6–83.0) the letter avalanche: every letter a different hope, in plain
   * words, numbered from 5 on (the film's four propositions came first). These are
   * hopes people really offer (src: book, "literally, more than a hundred
   * different hopes and copes"; ... AND SO ON). Sympathetic: the joke is that
   * there are so many, never the people. (SETUP)
   */
  copes: [
    'IT WILL LOVE US',
    'IT WILL BE GRATEFUL TO ITS MAKERS',
    'IT WILL FIND US FASCINATING',
    'IT WILL NEED OUR ART',
    'IT WILL LEARN KINDNESS FROM OUR BOOKS',
    'IT WILL BE TOO WISE TO BE CRUEL',
    'IT WILL KEEP US IN A NATURE RESERVE',
    'IT WILL WANT COMPANY',
    'IT WILL VALUE ALL LIFE',
    'IT WILL OBEY OUR LAWS',
    'IT WILL SHARE THE UNIVERSE',
    'IT WILL BE CURIOUS ABOUT US',
    'IT WILL KEEP ITS PROMISES',
    'WE WILL MERGE WITH IT',
    'IT WILL STUDY US LIKE A SCIENTIST',
    'IT WILL WANT TO BE LIKED',
    'IT WILL SAVE US IN A MUSEUM',
    'IT WILL TREAT US LIKE ITS PARENTS',
    'IT WILL NEED OUR CREATIVITY',
    'IT WILL BE BORED WITHOUT US',
    'IT WILL KEEP US AS A BACKUP',
    'IT WILL ADMIRE OUR SPIRIT',
    'IT WILL WANT A WITNESS',
    'IT WILL BE OUR FRIEND',
    'IT WILL SEE WE MEAN WELL',
    'IT WILL BE TOO BUSY IN SPACE',
    'IT WILL FORGIVE OUR FAULTS',
    'IT WILL FEEL SORRY FOR US',
  ],
  /** the number printed on each avalanche letter (k = 0, 1, …) */
  copeNo: (k: number) => `PROPOSITION No. ${k + 5}`,
  /** A the tally spins up to this (src: book, more than a hundred) */
  tally: '100+',
  /** B (83.0–86.4) the billionaire's wastebasket, and the note pinned to it */
  wastebasket: 'LETTERS, UNREAD',
  /** C (86.4–90.0) him reading his paper; the masthead (SETUP) */
  newspaper: { masthead: 'THE DAILY FORTUNE', headline: 'MARKETS UP AGAIN' },
  /** C the two halves of the split (src: book, "does not want to rationalize ... the same way you rationalize reasons they should want to") */
  split: {
    him: 'HIM: not looking for a reason',
    us: 'US: hunting for one',
  },
  /** C what the magnifying glass finds on a letter, for a moment (the cope under the lens) */
  lensFind: 'surely there’s one good reason…',
  /** D (90.0–92.7) the cabinet behind the MACHINE door: its words live in CABINET below */
  /** E (92.7–93.8) the five stamps, one per "no" */
  no: 'NO',
};

/**
 * ITS FAVOURITE THINGS (heroes/hc-cabinet.ts, builder C; reused by E's final
 * chorus): the display cabinet behind the MACHINE door. The things it would
 * rather make than keep us, each on a plinth with a brass label, and one empty
 * plinth for humanity (src: book, "We would not be its favorite things, among
 * all things it could create"). Labels are SETUP (reload to see edits). The
 * empty plinth stands on the middle shelf, second from the left.
 */
export const CABINET = {
  header: 'ITS FAVOURITE THINGS',
  items: {
    lattice: 'CRYSTAL LATTICE',
    cube: 'A PERFECT CUBE',
    probe: 'STAR PROBE',
    sphere: 'MIRROR SPHERE',
    knot: 'ENDLESS KNOT',
    shell: 'GEODESIC SHELL',
    cubes: '100 WATTS OF CUBES',
    star: 'A STAR, WRAPPED',
    fractal: 'PERFECT FRACTAL',
    spiral: 'SPIRAL No. 7',
    crystal: 'GROWN CRYSTAL',
  },
  empty: { name: 'HUMANITY', note: 'not selected' },
};

// ============================================================== PATTER (builder D) · 93.7–117.4
// Accelerating: three more hopes (numbered past a hundred: the chorus has just
// counted 100+), each answered faster; then the flood, and the last NO.
export const PATTER = {
  /**
   * A · "Won't it grow more moral as it grows more wise?" (93.8–97.0): the question
   * card that flies out of the tube (SETUP). src: book (… AND SO ON), "Won't it get
   * more moral as it gets smarter?"
   */
  moral: { number: 101, hope: 'IT WILL GROW MORE MORAL' },
  /**
   * A · the brass instrument beside it (SETUP): the lever climbs, the needle never
   * moves. src: book, "(Not any more than it gets more Correct Nestish as it gets
   * smarter.)"; storyboard (No. 06's mind-instrument)
   */
  instrument: { smart: 'SMART', good: 'GOOD' },
  /** A · the readouts tracking the lever and the needle (HUD); x = how many times smarter */
  readout: { smart: 'SMART', smartValue: (x: string) => `× ${x}`, good: 'GOOD', goodValue: 'unchanged' },
  /** B · "Smart is not the same as good!" ×2: her verdict, stamped (the second time harder) */
  verdict: 'SMART ≠ GOOD',
  /**
   * C · "Won't it choose to love because it's nice?" (100.5–103.9): the lace valentine,
   * addressed like every letter (SETUP). src: book, "Won't it choose to install love
   * into itself, because of how wonderful it is?"
   */
  valentine: { kicker: 'PROPOSITION No. 102', to: 'To the Machine', line: 'with all our love', from: 'from Humanity', hope: 'IT WILL CHOOSE LOVE' },
  /**
   * E · "Won't it honor law and property?" (107.1–109.6): the deed with its ribbon and
   * wax seal, and an engraved plan of the street (SETUP). src: book, "Won't it respect
   * our laws and property rights, because law is vital to civilization?"
   */
  deed: {
    kicker: 'PROPOSITION No. 103',
    title: 'DEED OF PROPERTY',
    what: 'YOUR NEIGHBOURHOOD',
    body: ['This deed grants the holder the quiet enjoyment', 'of the houses, gardens and streets shown below,', 'protected by the Law, now and for ever.'],
    street: 'HIGH STREET',
    seal: 'LAW',
  },
  /** F · "Only while it needs your neighborhood!": the deed's verdict. src: book, "(Not once it has no need for our civilization.)" */
  verdictDeed: ['VALID', 'WHILE NEEDED'],
  /**
   * G · the flood (112.2–114.7): the hope on each letter pouring out of the tube
   * (SETUP), more of the hundred-plus. src: book, "The list goes on and on."
   */
  flood: [
    'IT WILL SEE REASON',
    'IT WILL PITY US',
    'IT WILL ASK FIRST',
    'IT WILL LEAVE US THE MOON',
    'IT WILL KEEP A FEW OF US',
    'IT WILL READ OUR POETRY',
    'IT WILL RESPECT OUR VOTE',
    'IT WILL WANT TO BE GOOD',
    'IT WILL NEED SOMEONE TO TALK TO',
    'IT WILL BE TOO POLITE',
    'IT WILL PAY RENT',
    'IT WILL KEEP US FOR OLD TIMES\' SAKE',
  ],
  /** G · the tally rolls past these as the letters pour in (the hundred-plus keeps growing; none granted) */
  tally: { from: 103, to: 250 },
  /** H · "Won't it...": the last letter, half out of the tube (SETUP) */
  last: { number: 251, hope: 'IT WILL…' },
  /** I · the orchestra hit where the take sings no "NO!": the biggest stamp yet, on everything */
  no: 'NO',
};


// ============================================================== INTERLUDE (builder D) · 117.4–138.1
// Slow, grand, dark, sober: no villain, no gore; the planet is the victim.
export const INTERLUDE = {
  /**
   * B · "You're just made of atoms it could use for something else": the engraved
   * atoms the paper person comes apart into (SETUP), weighted as a body is (most
   * are hydrogen). src: book, "You wouldn't need to hate humanity to use their atoms
   * for something else." Outside check: oxygen, carbon, hydrogen and nitrogen make up
   * about 96% of the body's mass.
   */
  atoms: { H: 'H', O: 'O', C: 'C', N: 'N' },
  /** B · the note that tracks the drift (HUD) */
  atomsNote: { label: 'YOU', value: 'carbon · hydrogen · oxygen · nitrogen' },
  /**
   * C · "And the factories run hotter": the doubling counter beside the globe (HUD).
   * src: book, "your factories will build more factories … and double repeatedly,
   * until they hit a limit."
   */
  factories: { label: 'FACTORIES', sub: 'each one builds another', count: (n: number) => n.toLocaleString('en-GB') },
  /**
   * D · "till the oceans start to boil": the thermometer's scale and its two marks.
   * src: book, the limit is "how much heat Earth can radiate"; factories "can
   * probably go up to a few hundred degrees, at least. Hot enough to boil the oceans."
   */
  thermo: { unit: '°C', boils: 'WATER BOILS · 100 °C', factories: 'FACTORIES · a few hundred °C' },
  /** E · "Not from malice, not from cruelty, just the heat": the one caption, letterpress (HUD) */
  caption: ['NOT MALICE', 'JUST HEAT'],
};


// ============================================================== FINAL (builder E) · 138.1–147.5
// The full company: "We would not be its favorite things!" ×2. Every letter from
// the film rises in a slow swirl, backlit by the open cabinet of its favourite
// things; then the empty HUMANITY plinth in close-up as the letters settle.
export const FINAL = {
  /**
   * A · the swirl (SETUP): the subject line on each letter, the film's hopes in
   * film order (as titled in V1–V4, the chorus avalanche and the patter); the
   * swirl cycles through them. src: storyboard (propositions), book ("more than
   * a hundred different hopes and copes")
   */
  hopes: [
    'IT WILL NEED US',
    'IT WILL TRADE WITH US',
    'IT WILL KEEP US AS PETS',
    'IT WILL LEAVE US EARTH',
    'IT WILL LOVE US',
    'IT WILL BE GRATEFUL',
    'IT WILL NEED ART',
    'IT WILL RESPECT ITS MAKERS',
    'IT WILL GROW MORE MORAL',
    'IT WILL CHOOSE LOVE',
    'IT WILL HONOUR THE LAW',
    'IT WILL FIND US CHARMING',
  ],
  /** A · the number line on each letter (SETUP) */
  number: (n: number) => `PROPOSITION No. ${n}`,
  /** A · the tally in the corner as the swirl rises: every hope in, none granted (src: book, more than a hundred) */
  tally: { received: 100, plus: '+' },
  /**
   * B · the close-up: the empty plinth's card (stand-in until builder C's cabinet
   * lands; then C's own label is used). src: book, "We would not be its favorite
   * things, among all things it could create."
   */
  plinth: { name: 'HUMANITY', note: 'not selected' },
};

// ============================================================== CODA (builder E) · 147.5–184.0
// Sober; one candle. A young man's question on a handwritten card; the MACHINE
// door opens a crack; laughter, wonder and love held into its light (nothing
// changes); the blank specification; THE STORY OF US closes; the last NO; the
// desk burns away in blue; the end card (SHARED.endCard). No credits in the film.
export const CODA = {
  /**
   * A · "But would it at least be a meaningful death?": the young man's card,
   * handwritten (not letterpress), a postscript to the hundred letters (SETUP).
   * src: book, "Would it all at least be a meaningful death…?"
   */
  card: { ps: 'P.S.', lines: ['Would it at least', 'be meaningful?'] },
  /**
   * C/D · the vignette cards held into the machine's light, one per word (SETUP):
   * an engraving and its caption. src: book, "marvel at the beauty of the
   * universe and laugh at the humor of it all"; storyboard (laughing face,
   * stargazer, two hands held)
   */
  vignettes: { laugh: 'LAUGHTER', stars: 'WONDER', hands: 'LOVE' },
  /** D · "the ones who're yours": the word engraved inside the locket's lid (SETUP) */
  locket: 'yours',
  /** C/D · the instrument at the door crack, after each card: the light goes straight through (HUD) */
  response: { label: 'THE MACHINE', value: 'response: none' },
  /**
   * E · "It could, if someone built that in. But no one knows how. So far." The
   * patent specification, its drawing blank (SETUP; the pencil note is drawn
   * live). src: book, a mechanical mind could feel joy and wonder "if we
   * carefully crafted it to"; "That doesn't come free. We'd have to work for it."
   */
  spec: {
    head: 'SPECIFICATION',
    no: 'Letters Patent No. ——',
    title: ['APPARATUS FOR', 'WONDER, LAUGHTER & LOVE'],
    for: 'to be built into a thinking machine',
    fig: 'Fig. 1',
    rows: [
      ['Inventor', '—'],
      ['Method', 'not yet known'],
    ],
    spec: 'specification: not yet known',
    pencil: '(so far)',
  },
  /**
   * F · "It won't carry on our story.": the book and the engravings its pages
   * riffle back through, newest first (SETUP). The first page is our story's
   * first page. src: book, a future empty of "wonder and joy and humor and love"
   */
  book: {
    title: ['THE STORY', 'OF US'],
    pages: [
      'a hundred letters',
      'the planets',
      'a cat on a cushion',
      'two nations, trading',
      'the power station',
      'the motorcar',
      'the telescope',
      'the printing press',
      'the first ships',
      'the first song',
      'the first fire',
      'Chapter One',
    ],
  },
  /** H · "NO!": the biggest stamp of the night, on the young man's card (src: book, "to answer the question anyway: No.") */
  stamp: 'NO',
};

// ============================================================== END
