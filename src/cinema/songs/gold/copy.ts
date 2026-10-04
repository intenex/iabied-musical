/**
 * EVERY WORD ON SCREEN in No. 15 "Lead Into Gold" (Cinema, video id `gold-3d`),
 * grouped by builder, then section, then shot. Change any visible word here;
 * the section files and the film's heroes import from this module and only
 * draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/lead-into-gold/score.ts and
 * public/timing/lead-into-gold.json), debug strings, shader code, colours. No
 * credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10–14): functions are templates; SETUP = built at load
 * (reload to see edits); facts carry `src:` ("brief" = docs/book/15-lead-into-gold.md
 * and its checked Facts, "storyboard" = docs/storyboard-15.md, "book" = Ch. 11
 * "An Alchemy, Not a Science", "notes" = its endnotes). The book's own type:
 * spaced roman capitals for titles (V for U in the headings only, never in a
 * caption a viewer must read), italic for captions and marginal notes, a
 * manicule (☞) to open a marginal note that maps the parable to AI.
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the book, the town),
 * B (the choruses, the crucible, Death), C (v2, the paper figures), D (alch,
 * rocket), E (final, outro). Inside a block, one export per section or hero in
 * film order, with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 15 · LEAD INTO GOLD',
  /** the book's title page (storyboard › The look) */
  book: {
    title: 'THE GOLDEN VVORKE',
    sub: 'Or, how Lead is turned into Gold: with Plates, & Movable Figures',
    imprint: 'Printed for the Alchemists of this Towne · 1617',
    /** the second chapter, five hundred years later (the bridge) */
    chapter2: 'OF THE NEW ALCHEMISTS, WHO MAKE NOT GOLD BUT MINDS',
  },
  /** the King's broadside on the town gate (src: book, the parable) */
  decree: {
    head: 'BY THE KING',
    prize: 'Whosoever turneth Lead into Gold shall have a Fortune.',
    rule: 'Whosoever trieth & faileth shall hang, and his whole Towne with him.',
    /** the marginal note that holds the stakes (storyboard › the line table) */
    note: '☞ The King’s rule: if one fails, the whole town dies.',
  },
  /** the crucible's two readouts (src: brief, "What a great video does"; Facts: lead 82, gold 79) */
  dial: {
    title: 'HOW GOLD IT LOOKS',
    /** the volvelle's stops, in order; the dial only ever measures colour */
    stops: ['GREY', 'BRASSY', 'A YELLOW SHEEN', 'CLOSE!', 'SO CLOSE'],
    /** the AI bosses' twin dial in the second chapter */
    aiTitle: 'HOW SAFE IT LOOKS',
    /** the back of the dial, turned over in the outro: its thread is tied to nothing */
    back: 'THIS DIAL MEASURES COLOUR, NOT GOLD.',
  },
  protons: {
    label: 'PROTONS',
    lead: 82,
    gold: 79,
    caption: 'LEAD 82 · GOLD 79',
    /** the margin note when the colour moves and the atom doesn't */
    note: '☞ The colour changes. The atom doesn’t.',
    /** the outro's fact (src: brief Facts, outside the book; checked) */
    fact: '☞ Lead has 82 protons, gold 79. No fire can change that. An atom smasher can.',
  },
  /** the town the King would hang (src: book, the washing-woman and her child) */
  town: {
    sister: 'his sister',
    washer: 'the washing-woman',
    baby: 'her baby',
    neighbours: 'the neighbours',
    /** the bridge's mapping, said out loud in the song too */
    everyone: '☞ Today the town is everyone.',
  },
  /** the rocket's real numbers (src: notes 9) and the engineer's (notes 10–12) */
  rocket: {
    name: 'ROCKET FOUR',
    tableHead: 'HOW OFTEN ROCKETS BLOW UP',
    rows: [
      { what: 'A brand-new rocket', n: 'about 30 in 100' },
      { what: 'A proven rocket', n: '6 to 8 in 100' },
      { what: 'A rocket that carries people', n: 'about 1 in 100' },
    ],
    claim: '10–20 IN 100',
    note: '☞ One of those experts actually thinks it’s more than half.',
  },
  /** the closing (src: book, the closing; the atom smasher from the brief's Facts) */
  closing: {
    smasherCost: 'COST: MORE THAN ALL THE GOLD IT WILL EVER MAKE',
    errata: 'ERRATA. For “so close” read “never close.”',
  },
  endCard: {
    line1: 'LEAD CAN TURN TO GOLD. THE ALCHEMISTS WERE NEVER CLOSE.',
    line2: 'NEITHER ARE THE AI MAKERS.',
    next: 'continued in No. 16 · I DON’T WANT TO BE ALARMIST',
    title: 'LEAD INTO GOLD · No. 15',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

/**
 * THE BOOK'S OWN FURNITURE (heroes/gd-book.ts, gd-print.ts): running heads, folios, signatures and catchwords
 * any section may print on its pages (src: storyboard › The look: signatures and catchwords at the page foot).
 */
export const A_BOOK = {
  /** the running head on every left/right page of the parable (chapter 1) and of the second chapter */
  runningHead: ['THE GOLDEN VVORKE', 'OF THE KING, AND THE TOWNE'] as const,
  runningHead2: ['THE GOLDEN VVORKE', 'OF THE NEW ALCHEMISTS'] as const,
};

/**
 * THE TOWN (sections/a-town.ts; shared: gd-b's choruses, gd-d's portholes, gd-e). A bird's-eye view of the
 * town across a spread, in the manner of the period's hand-coloured town books, with its buildings standing up
 * as paper folds and a numbered key (so a viewer can find the brother's workshop and the washing-woman's yard).
 */
export const A_TOWN = {
  /** the banner in the sky over the town */
  banner: 'THE TOWNE',
  plate: 'PLATE III',
  /** the key: number → place (the numbers are engraved on the plate beside each) */
  key: [
    ['1', 'The Church'],
    ['2', 'The Gate'],
    ['3', 'The Market'],
    ['4', 'The Brothers Worke-shop'],
    ['5', 'The Washing-womans Yard'],
  ] as const,
  keyHead: 'THE KEY',
};

// ---------------------------------------------------------------- INTRO (0–18.1: the sister tells it, spoken)
export const A_INTRO = {
  /** 1.26 "Long ago, a King made a promise." The engraved title page (SHARED.book.title/sub/imprint): the King
   *  enthroned atop its arch, two alchemists for columns on plinths marked LEAD and GOLD, the printer's device */
  kingScroll: 'A FORTUNE',
  plinthL: 'LEAD',
  plinthR: 'GOLD',
  /** the printer's device: a crucible in a cartouche with his motto (foreshadowing: the brother won't) */
  motto: 'MAKE HASTE SLOWLY',
  /** 4.56 the spread after the turn: the King's plate (left page), its caption */
  kingPlate: 'PLATE I',
  kingCaption: 'The King, and his Promise.',
  /** the gate's own plate (right page) holds the broadside (SHARED.decree.head/prize/rule) */
  gatePlate: 'PLATE II',
  gateCaption: 'His Decree, set upon the Towne Gate.',
  /** the broadside's last line (period broadsides close so) */
  decreeFoot: 'GOD SAVE THE KING',
  /** 9.90–15.5 the broadside's woodcut border: the town, figure by figure (each labelled under its cut) */
  border: ['the Baker', 'his Sister', 'the Washing-woman', 'her Baby', 'the Smith', 'the Shepherd', 'the Miller', 'the Old Man', 'the Children', 'the Fiddler', 'the Goose-girl', 'the Priest'],
  /** 14.28 "whole hometown": the reader's note in the margin is SHARED.decree.note */
};

// ---------------------------------------------------------------- V1 (18.1–45.6: the brother's experiments)
export const A_V1 = {
  /** 18.82–31.9 the workshop plate */
  plate: 'PLATE IIII',
  caption: 'The Brother at his Furnace.',
  /** the jars on his shelf (src: book, the parable: calamine; aged urine and sulfur) */
  jars: { lead: 'LEAD', calamine: 'CALAMINE', sulphur: 'SULPHUR', urine: 'AGED URINE' },
  /** 25.14 the King's decree pinned on his wall (a small copy of the broadside: SHARED.decree) */
  /** ≈30 the reader's note by the PROTONS window is SHARED.protons.note */
  /** 38.88–42.8 the town plate's flap lifts on the people who'd hang: SHARED.town (sister, washer, baby,
   *  neighbours), then "and you!" points back at the brother */
  you: 'and you',
};


// ============================================================== B · CHORUSES + DEATH (builder B)

/**
 * The crucible's words beyond SHARED.dial / SHARED.protons (heroes/gd-crucible.ts; SETUP). The AI bosses' twin
 * dial HOW SAFE IT LOOKS reads like the gold one: it measures the surface (how the AI talks), never the inside
 * (what it wants), as the gold dial measures colour, never gold (src: book, Ch. 11's folk theories; the brief's
 * "What a great video does"). Director: move these to SHARED if D and E should share them.
 */
export const GD_CRUCIBLE = {
  /** the twin dial's stops, in order (the same five places as the gold dial's) */
  safeStops: ['RUDE', 'POLITE', 'SAYS IT LOVES US', 'CLOSE!', 'SO CLOSE'],
  /** the twin dial's back, turned over in the outro: the same loose thread */
  safeBack: 'THIS DIAL MEASURES MANNERS, NOT MINDS.',
  /** under the PROTONS window, beneath the engraved nucleus of 82 balls (src: brief Facts, outside the book) */
  nucleus: 'the heart of an atom of lead',
};

// ============================================================== C · V2 (builder C)

// ============================================================== D · ALCH + ROCKET (builder D)

// ============================================================== E · FINAL + OUTRO (builder E)
