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
/**
 * (sweep 10 round 9, the text rows of critic 9's copy.md) Rocket Four's plate is PLATE XX (it was PLATE XVIII, the
 * brother's furnace's number too); the woodcut's sign and the race note take the film's curly apostrophe; the look-dev
 * bed's plate title lives here (FIGLAB). `&textrows=0`: the old strings
 */
const TEXT_R9 = typeof location === 'undefined' || new URLSearchParams(location.search).get('textrows') !== '0';

export const SHARED = {
  /** top-left slate */
  slate: 'No. 15 · LEAD INTO GOLD',
  /** the book's title page (storyboard › The look) */
  book: {
    // (sweep 9, critic #19) WORKE, not the printer's VVORKE: a lay viewer stumbled on the double V
    title: 'THE GOLDEN WORKE',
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
    /** the same note in 9:16, in two lines (one line ran past both edges of 9:16's people shot, 41-44 s; a-town › TOWN_NOTE_P) */
    noteP: '☞ The King’s rule: if one fails,\nthe whole town dies.',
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
  /** the town the King would hang (src: book, the washing-woman and her child): the names under the flap's people that
   *  the lyric doesn't sing (who "Me" is; that the neighbours hang too) */
  town: {
    sister: 'his sister',
    neighbours: 'the neighbours',
    /** the bridge's mapping, said out loud in the song too */
    everyone: '☞ Today the town is everyone.',
  },
  /** the rocket's real numbers (src: notes 9) and the engineer's (notes 10–12) */
  rocket: {
    name: 'ROCKET FOUR',
    tableHead: 'HOW OFTEN ROCKETS BLOW UP',
    rows: [
      // (sweep 9, critic #8) the counts in words: the face's flat-topped 3 read as a 5, "ABOUT 50 IN 100", at any size under full screen
      { what: 'A brand-new rocket', n: 'about thirty in 100' },
      { what: 'A proven rocket', n: 'six to eight in 100' },
      { what: 'A rocket that carries people', n: 'about one in 100' },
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
    // (sweep 9, critic #24) broken after ARE: wrapped, MAKERS. stood alone on the red row
    line2: 'NEITHER ARE\nTHE AI MAKERS.',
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
  runningHead: ['THE GOLDEN WORKE', 'OF THE KING, AND THE TOWNE'] as const,
  runningHead2: ['THE GOLDEN WORKE', 'OF THE NEW ALCHEMISTS'] as const,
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
  /** 4.56 the spread after the turn: the book's text page (left) tells the parable in its own type */
  textHead: 'OF THE KINGS PROMISE',
  textCap: 'T',
  textBody:
    'here was once a King, who promised a great Fortune to whosoever could turn Lead into Gold. But the King was wary of Frauds, & of such as waste his time: and so he set down this Rule, that whosoever tried & failed should hang, & his whole Towne with him. He was that sort of King.',
  textTail: 'The Decree followeth, as it was set upon the Towne Gate.',
  kingPlate: 'PLATE I',
  kingCaption: 'The King, and his Promise.',
  /** the gate's own plate (right page) holds the broadside (SHARED.decree.head/prize/rule) */
  gatePlate: 'PLATE II',
  gateCaption: 'His Decree, set upon the Towne Gate.',
  /** the broadside's last line (period broadsides close so) */
  decreeFoot: 'GOD SAVE THE KING',
  /** 14.28 "whole hometown": the reader's note in the margin is SHARED.decree.note */
};

// ---------------------------------------------------------------- V1 (18.1–45.6: the brother's experiments)
export const A_V1 = {
  /** 18.82–31.9 the workshop plate */
  plate: 'PLATE IIII',
  caption: 'The Brother at his Furnace.',
  /** the jars on his shelf (src: book, the parable: calamine; aged urine and sulfur) */
  jars: { lead: 'LEAD', calamine: 'CALAMINE', sulphur: 'SULPHUR', urine: 'AGED URINE' },
  /** 25.14 the King's decree pinned on his wall (SHARED.decree.head over these two lines and a purse of gold) */
  wallDecree: { big: 'A FORTUNE', small: 'to whosoever turneth Lead into Gold' },
  /** ≈30 the reader's note by the PROTONS window is SHARED.protons.note */
  /** 38.88–42.8 the town plate's flap lifts on the people who'd hang (SHARED.town names his sister and the neighbours),
   *  then "and you!" points back at the brother */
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
  /** under the PROTONS window, beneath the engraved nucleus of 82 balls (src: brief Facts, outside the book). Sweep 10
   *  round 8 (critic 8, clarity): it said "the heart of an atom of lead", and "protons" waited for the outro's fact (202 s);
   *  now the card says what the count does from its first shot (28 s) */
  nucleus: '82 makes lead. 79 makes gold.',
};

/**
 * CH1 · 45.64–58.95 (sections/ch1.ts; spreads in sections/b-rivals.ts, b-dream.ts, b-pack.ts). The brother: "If I
 * don't go, then someone will! / Somebody worse, with half my skill! / With the gold we'll feed the hungry, we'll
 * cure every ill / I have to go first! I have to go still!" (src: book, the parable: others will swoop in, worse and
 * more selfish; never starve again, the kingdom's best doctors; Ch. 12: "if we don't build it, someone else will",
 * the dreams of curing disease). SETUP.
 */
export const CH1 = {
  /** RIVALS (≈45.6–51.9, gd-a's town plate): the reader's note on "skill" maps the parable to today */
  noteRivals: '☞ Today: “If we don’t build it, someone worse will.”',
  /** the plate's key, extended in a reader's hand: the rivals, numbered as they rise */
  keyHead: 'The Rivals',
  keyRows: ['6 · an alchemist', '7 · a worse one', '8 · worse still', '9 · half the skill'],
  /** DREAM (≈51.9–55.2): an emblem, motto above, picture, verses below; flaps lift on "feed" and "cure" */
  dreamMotto: 'WHAT THE GOLD WOULD BUY',
  dreamVerse: 'Bread on every table, a physician at every bed: the Dream is fair, and fairly meant.',
  noteDream: '☞ Today: “AI will cure every disease.”',
  /** PACK (≈55.2–58.95): the chapter head over the brother, the plate's number over his furnace */
  packChapter: 'CAP. IIII. HOW HE MADE READY.',
  packPlate: 'PLATE XVIII',
};

/**
 * CH2 · 97.22–110.55 (sections/ch2.ts; the map in sections/b-road.ts). The chorus again, later in the story: the
 * brother is on the road to the King's city, and so is every other town's alchemist (src: book, the parable; Ch. 12:
 * every lab says it must go first). SETUP.
 */
export const CH2 = {
  /** the map's title cartouche (V for U in the heading only) */
  mapTitle: 'THE ROADES TO THE KINGS CITIE',
  mapSub: 'with the Townes that sent an Alchemist',
  /** the map's own labels */
  capital: 'THE KINGS CITIE',
  home: 'our Towne',
  scale: 'A Scale of Leagues',
  /** the reader's note on "worse" */
  noteRoads: '☞ Every town sends one. Every one says the same.',
  /** the vision's cartouche (a flap shaped like a cloud): its label */
  vision: 'his Dreame',
};

/**
 * DEATH2 · 110.55–123.10 (sections/death2.ts; the night woodcut in sections/b-dance.ts). The sister's verse again,
 * now the whole town in Death's chain dance (src: book, the parable: failure executes the alchemist's whole town);
 * on "you only hope", the dial at SO CLOSE beside PROTONS 82 (src: brief Facts: the colour moves, the atom doesn't).
 */
export const DEATH2 = {
  chapter: 'CAP. VII. OF THE TOWNE.',
  text: 'And when the Alchemist failed before the King, the King did as he had sworn: and not the Alchemist alone, but his whole Towne went down with him; who had not gone, nor chosen it.',
  noteTown: '☞ The King’s rule: one fails, the whole town dies.',
  noteHope: '☞ Hope moved the dial. Nothing moved the 82.',
};

/**
 * DEATH1 · ≈58.95–71.44 (sections/death1.ts, spreads in sections/b-dance.ts). The sister: "There is no winner but
 * Death" ×3 and "You don't know how, you only hope" (src: book, the parable: "There is no winner of this competition
 * except Death!"; "you don't know how to turn lead into gold"). SETUP.
 */
export const DEATH1 = {
  /** the woodcut's heading, set in letterpress over the plate (the period's own title for the image) */
  head: 'THE DAUNCE OF DEATH',
  /** the plate's number, set small under it */
  plate: 'PLATE XIX',
  /** the signpost at the grave's edge, pointing in (cut in the block, so it reads as part of the woodcut) */
  sign: TEXT_R9 ? 'TO THE KING’S PRIZE' : "TO THE KING'S PRIZE",
  /** the left page: the chapter's head and its printed text (the parable, paraphrased in the book's voice) */
  chapter: 'CAP. V. OF THE RACE.',
  text: 'Then the young Alchemist made ready to go up to the King. But his Sister said: Thou knowest not how it is done, nor does any Alchemist in all the land. Run who will, there is but one Winner of this Race.',
  /** the brother's notebook (a flap): its cover and, under it, its empty leaves */
  bookTitle: 'RECIPES FOR GOLD',
  bookOwner: 'his own hand',
  /** the title he wrote at the head of the first leaf (hand-written, long ago) */
  bookTitleHand: 'Recipes for Gold',
  /** the one word written in the empty book, on "hope" */
  bookHope: 'hope',
  /** the reader's notes, written on the words (☞ = the pen's manicule) */
  noteHope: '☞ No recipe. Only hope.',
  noteRace: TEXT_R9 ? '☞ It doesn’t matter who wins the race. Whoever gets there, everyone dies.' : "☞ It doesn't matter who wins the race. Whoever gets there, everyone dies.",
};

// ============================================================== C · V2 (builder C)

/**
 * V2 (71.4–97.2), the elders and the burden of proof (src: book, the parable's last exchanges; Ch. 13 for the
 * margin note). Three spreads of the book, in order:
 *   council (71.4–79.7): the sister begs the elders; the town's alchemists fold flat, the brother too; the elders'
 *     heads turn every way on a pull-tab;
 *   scales (79.7–84.4): the cost of stopping (a ledger) weighed against the whole town;
 *   principles (84.4–97.2): a blank card of the PRINCIPLES OF ALCHEMY, turned round on him.
 */
export const GD_V2 = {
  council: {
    /** running heads and folios (left page, right page) */
    headL: 'OF THE ALCHYMISTS',
    headR: 'OF THE ELDERS',
    folioL: '86',
    folioR: '87',
    /** the left page's printed text (a paraphrase of the parable in the book's own voice; on screen 71.4–79.7) */
    textHead: 'CHAP. IX.',
    text: 'Then said his Sister: Goe thou before the Elders of the Towne, and beg them to stay every Alchymist from going to the King, & thy selfe also; and let the potions be lockt away, that none may try.',
    /** the row of the town's alchemists (left page): its printed caption */
    rowCaption: 'The Alchymists of this Towne.',
    /** the reader's margin note mapping the plea to AI (writes itself 75.1–76.6; src: Ch. 13) */
    note: '☞ Today: stop every AI lab, your own included.',
    /** the right page's plate: caption under the council */
    plateCaption: 'The Elders of the Towne in Councell.',
    plateNo: 'PLATE IX',
    /** the chest's pasted label (lock on "lock", 73.44) */
    chest: 'THE POTIONS',
    /** the pull-tab that turns the elders' heads (77.9 "elders" … "thing") */
    pull: 'PULL',
  },
  scales: {
    headL: 'THE ACCOMPT',
    headR: 'THE BALLANCE',
    folioL: '88',
    folioR: '89',
    /** the brother's ledger, printed on the left page (on screen from the page turn, 79.7) */
    ledgerHead: 'THE COST OF STOPPING',
    ledger: [
      { what: 'Guards at the gates', n: '40 crowns' },
      { what: 'Locks for the potions', n: '12 crowns' },
      { what: 'Idle alchemists, their wages', n: '300 crowns' },
      { what: 'Much grumbling', n: 'gratis' },
    ],
    ledgerSum: 'SUMMA · 352 crowns',
    /** the tags hung on the two pans */
    panCost: 'THE COST OF STOPPING',
    panTown: 'THE WHOLE TOWNE',
    /** the caption under the balance */
    caption: 'Weigh the cost of stopping against the cost of being wrong.',
  },
  principles: {
    headL: 'OF PRINCIPLES',
    headR: 'OF PRINCIPLES',
    folioL: '90',
    folioR: '91',
    /** the card's front (84.68 "Why are you so sure I'll fail?") */
    title: 'THE PRINCIPLES OF ALCHEMY',
    front: 'which prove that it CANNOT be done:',
    frontNote: '(The Authour hath found none.)',
    /** the card's back, turned on him (92.62 "won't") */
    back: 'which prove that it CAN be done:',
    backNote: '(Nor any of these neither.)',
    /** the reader's margin notes */
    noteRecipes: '☞ Alchemy had recipes, not principles: no one knew why anything worked.',
    noteBurden: '☞ Whoever risks the town must show how it works.',
  },
};

// ============================================================== D · ALCH + ROCKET (builder D)

/**
 * ALCH (123.1–147.5): the book turns to its second chapter, five hundred years later, printed in the same
 * engraving. Every page below is drawn at SETUP (reload to see edits) except the notes, slips and stamp, which
 * print in on their words. Sections: sections/alch.ts, rocket.ts; the bridge's book: sections/d-bridge.ts.
 */
export const D_ALCH = {
  /** A0 · the last page of chapter one, turned over on the bar before "Five hundred years later" */
  endPage: {
    text: 'And so he took up his Crucible, and his Hope, and went.',
    finis: 'THE END OF THE FIRST CHAPTER',
  },
  /** A1 · the chapter opening (right page), on "Five hundred years later" (title: SHARED.book.chapter2) */
  opening: {
    head: 'The second Chapter.',
    chap: 'CHAP. II.',
    dateline: 'Five hundred yeares later: in our owne time.',
    /** the body under the historiated initial F (paraphrase of Ch. 11's folk-theory passage; src: book) */
    body:
      'ive hundred years after, there are Alchemists still. Their furnaces are halls full of computers, and in their glass they would grow, not Gold, but a Mind. And they speak of it just as the old Alchemists spoke of Gold.',
    initial: 'F',
  },
  /** A1–A2 · the facing plate (left page): the lab drawn as an alchemist's; the flap lifts on "They're making minds" */
  lab: {
    plate: 'PLATE XVI.',
    title: 'THE LABORATORIE OF THE NEW ALCHEMISTS',
    /** labels on the shelves of computers (the racks drawn as an alchemist's shelves of jars) */
    shelves: ['ALL THE BOOKS', 'ALL THE TALK', 'POWER'],
    /** on the flap: the old crucible */
    gold: 'GOLD',
    /** under the flap: the glass where the mind grows */
    mind: 'A MIND',
    caption: 'Their furnace is a hall of computers. In the glass they grow, not Gold, but a Mind.',
  },
  /** A3–A7 · the keynote stage (right page): the bosses at lecterns, the HOW SAFE IT LOOKS dial on its backdrop */
  stage: {
    head: 'Of the new Alchemists.',
    plate: 'PLATE XVII.',
    caption: 'The new Alchemists proclaim their Art.',
    /** over the proscenium arch (today's word, in the book's capitals) */
    keynote: 'THE KEYNOTE',
    /** the slogans as printed slips pinned to the stage, one on each sung line (src: book, the three slogans of Ch. 11's close) */
    slips: ['IT WILL LOVE THE TRUTH, & SO LOVE US', 'WE WILL DESIGN ITS EVERY WISH', 'IT WILL JUST OBEY', 'THE AI WILL FIX THE AI'],
  },
  /** A4–A7 · the facing page (left): the book's answer to each slogan, printing in as it's sung (src: book, the rebuttals) */
  answer: {
    head: 'THE ANSWERE',
    notes: [
      '☞ Nobody knows how to make an AI love anything: not the truth, not us.',
      '☞ Nobody knows how to put a wish inside an AI.',
      '☞ Saying it will obey is not a way to make it obey.',
      '☞ An AI smart enough to do it would be too dangerous to trust.',
    ],
    /** the emblem for "We'll get the AI to fix the AI for you!" (an emblem book's motto over its picture) */
    emblem: 'EMBLEMA.',
    motto: 'THE AI SHALL FIX THE AI',
  },
  /** A8 · "Those aren't blueprints. Those are wishes." (the wishes spread) */
  wishes: {
    /** left page: a crisp dimensioned drawing (washed blue by the colourist: a blue print) */
    blueprint: 'A BLUEPRINT',
    blueprintSub: 'Every part drawn, measured, and tested before it is built.',
    /** the drawing's lettered parts and their key */
    key: ['A. Each beam: oak, 12 inches square', 'B. Each pier: stone, sunk 9 feet', 'C. The load it bears: 40 tons, tested'],
    dims: ['42 ft', '18 ft', '9 ft'],
    scale: 'SCALE OF FEET',
    /** right page: the slips fall into the well */
    well: 'THE WISHING WELL',
    /** the plaque on the well's stone curb */
    plaque: 'WISHES',
    wellSub: 'Here the slogans go: wishes, with no plan inside.',
    /** the reader's hand beneath the well, on "Those are wishes" (src: book, the rebuttals: nobody can engineer exact desires into an AI) */
    note: '☞ Nobody knows how to put a wish inside an AI.',
  },
};

/**
 * ROCKET (147.5–173.6): rocket four, as the book would engrave it (Ch. 11's dialogue; src: book, notes 9–12).
 * Left page: the mother (an engineer herself) and the table of real rocket numbers (SHARED.rocket);
 * right page: the rocket on its launch rail, the engineer, the portholes.
 */
export const D_ROCKET = {
  left: {
    head: 'Of Rocket Four.',
    /** under the mother's figure (src: book: she is an engineer herself) */
    mother: 'A mother, and an engineer herself.',
    /** her list of questions (src: book: stresses, materials, why the measures will work) */
    questions: ['What forces must it bear?', 'What could make it burst?', 'How do you know it won’t?'],
    questionsHead: 'HER QUESTIONS',
    /** under the stamp SHARED.rocket.claim */
    claimBy: 'the engineer’s number',
  },
  right: {
    plate: TEXT_R9 ? 'PLATE XX.' : 'PLATE XVIII.',
    /** the pull-tab under the rail (never pulled) */
    pull: 'PULL TO LAUNCH',
    /** under the engineer's figure */
    engineer: 'The Engineer, who designed it.',
    /** on "That's how they talk about the AI." the engineer's flap lifts: beneath, an AI maker in his gown */
    underFlap: 'An AI maker.',
    /** the porthole with her children */
    children: 'her children',
  },
};

// ============================================================== E · FINAL + OUTRO (builder E)

/**
 * FINAL (173.55–196.28): THE SPLIT SPREAD (sections/final.ts; pages and parts: e-split.ts). Strict call and
 * response, set as a printed dialogue: the brother's page is printed in red ink (his reasons), the sister's in black
 * (her answer). The racers' road runs across both pages into Death's grave; the PROTONS slip (SHARED.protons) stands on
 * the road exactly in the gutter, a milestone neither of them moves. On the last line both voices join (the lyric
 * kit's gold banderole). SETUP (reload to see edits) except the note, which writes itself on "how".
 * src: book, the parable (the race, "There is no winner of this competition except Death!", the feeding and the doctors).
 */
export const E_FINAL = {
  /** F0 · the page glimpsed as the leaf lands on the spread (173.55–174.1): the dialogue's title page */
  pre: {
    head: 'A DIALOGVE',
    sub: 'betweene the Brother, who would goe to the King, and his Sister, who would stay him.',
    tail: 'The Speakers.',
    who: ['THE BROTHER, in red.', 'THE SISTER, in black.'],
    /** the facing page: the argument of the dialogue, as old books set it before a chapter */
    argument: 'The Argument. He will goe, for if he goe not, a worse man will; and the Gold would feed the hungry & cure every ill. She answereth that none knoweth how it is done, and that in such a race there is no winner but Death.',
  },
  /** the running heads: the speakers' names, as a printed dialogue sets them (left in red ink, right in black) */
  headL: 'THE BROTHER.',
  headR: 'THE SISTER.',
  folioL: '112',
  folioR: '113',
  /** left page, upper plate: his vision of plenty, under a cloud (the cloud lifts on "feed"; the sick man sits up on "cure") */
  cloud: 'IF I GO',
  /** the road's milestone at the left page's edge (where the racers come from) and the post over the grave (right page) */
  road: 'TO THE KING',
  post: 'THE WINNER',
  prize: 'THE KING’S PRIZE',
  /** the captions under each page's plate (italic; red on the left, black on the right) */
  capL: 'His reasons: if I don’t go, someone worse will; and the gold would feed and heal us all.',
  capR: 'Her answer: whoever wins the race, the road ends in the grave.',
  /** the reader's note by the gutter's slip, written on "how" (190.5) */
  note: '☞ Whoever goes first, it is still 82.',
};

/**
 * OUTRO (196.28–227.6): the payoff (sections/outro.ts). Spreads, in book order: the FOLD-OUT (e-fold.ts), the
 * RIFFLE of trials (e-riffle.ts), the two DIALS turned over (e-dials.ts), the ERRATA and the END CARD (e-end.ts).
 */
export const E_OUTRO = {
  /** O1 · the fold-out spread's left page: the book's closing, paraphrased in its own voice (src: book, the closing:
   *  transmutation is possible "with nuclear physics and a lot more money than it's worth"; not one technical mistake) */
  textHead: 'OF THE TRVE TRANSMVTATION.',
  textCap: 'L',
  textBody:
    'ead may indeed be made Gold: not by any fire, nor calamine, nor sulphur, but only by breaking the very heart of the atom, in a great Ring under the ground, and at a cost far greater than the Gold is worth. The old Alchemists did not fail for want of one more trial. They were never near it.',
  /** the folded plate's outside (folded on the right page, 196.6–197.2) */
  foldBack: 'A FOLDING PLATE',
  foldBackSub: 'Unfold it, to see how Lead is truly made Gold.',
  /** the plate: P1 is the page itself, P2 and P3 unfold over the desk */
  plateNo: 'PLATE XXI.',
  title: 'THE GREAT RING',
  titleSub: 'in which, in our own time, Lead is truly made Gold',
  /** P1 · the diagram, three steps (src: ALICE at CERN, 2025: in near-miss collisions of lead nuclei, a nucleus can lose
   *  three protons and become gold; alice-collaboration.web.cern.ch/2025-alice-lead-to-gold) */
  steps: ['Lead: 82 protons', 'Two pass close. Three protons are knocked out.', 'Gold: 79 protons, for a moment.'],
  /** P2–P3 · the ring's labels (src: CERN, "Facts and figures about the LHC", home.cern: a 27-km ring of magnets) */
  ring: 'THE RING, a tunnel 27 km round, deep under the fields',
  town: 'a whole towne, for scale',
  cutaway: 'THE TUNNEL, CUT OPEN: great magnets, one after another',
  /** 9:16's frame holds the cutaway's middle only: its caption, whole (sweep 9: the long one was cut both sides) */
  cutawayP: 'THE TUNNEL, CUT OPEN',
  /** P1 · THE BILL (src: CERN facts and figures: 1,232 dipole magnets, each 15 m long, at 1.9 K, "colder than outer space";
   *  the machine and its areas, 3,756 million Swiss francs, 4,332 million with CERN's share of the detectors and computing.
   *  ALICE 2025: LHC Run 2 (2015–2018) made about 86 billion gold nuclei, 29 picograms, each gone in a fraction of a second) */
  billHead: 'THE BILL',
  bill: [
    { what: 'A tunnel, 27 km round', n: '' },
    { what: '1,232 great magnets, each 15 m long', n: '' },
    { what: 'cooled colder than outer space', n: '' },
    { what: 'The whole machine', n: 'over 4 billion Swiss francs' },
  ],
  goldHead: 'THE GOLD IT MADE, 2015–2018:',
  gold: '29 trillionths of a gram, each speck gone in a fraction of a second.',
  /** the total, written in red on "worth": SHARED.closing.smasherCost; the reader's note by the slip: SHARED.protons.fact */
};

/**
 * O2 · THE RIFFLE (206.6–209.4, "You didn't fail from one mistake"): the treatise's leaves turn by fast, trial after
 * trial, a flip-book: each page prints the dial creeping toward SO CLOSE (SHARED.dial.stops) while the PROTONS box never
 * changes from 82 (src: book, the parable's recipes; the closing: not one technical mistake). SETUP.
 */
export const E_TRIALS = {
  head: 'TRIAL',
  /** looks: the dial's reading printed on the page (0 GREY … 4 SO CLOSE) */
  trials: [
    { n: 'No. 1', recipe: 'Lead, heated with calamine.', looks: 1 },
    { n: 'No. 2', recipe: 'Lead, boiled with sulphur and aged urine.', looks: 2 },
    { n: 'No. 17', recipe: 'Lead, with more calamine, and more heat.', looks: 2.6 },
    { n: 'No. 64', recipe: 'Lead, with mercury, salt, and a prayer.', looks: 3.1 },
    { n: 'No. 212', recipe: 'Lead, with everything at once.', looks: 3.7 },
  ],
  looks: 'IT LOOKS',
  verdict: 'NOT GOLD.',
};

/**
 * O3–O4 · THE TWO DIALS (209.4–220.3): the brother's HOW GOLD IT LOOKS (left) and the new alchemists' HOW SAFE IT
 * LOOKS (right), both at SO CLOSE, each turned over in its turn ("never", "neither"): the backs are SHARED.dial.back and
 * GD_CRUCIBLE.safeBack, their threads tied to nothing. Beside each, what it never measured. SETUP.
 */
export const E_DIALS = {
  headL: 'THE BROTHER’S DIAL',
  headR: 'THE NEW ALCHEMISTS’ DIAL',
  // (sweep 9) 1525: "Five hundred years later" (123.44) is today; 1617 made it 2117
  yearL: 'in the year 1525',
  yearR: 'in our own time',
  capL: 'It read SO CLOSE.',
  capR: 'It reads SO CLOSE.',
  /** the printed boxes beside the dials: what each dial never touched (src: brief Facts, protons; book, Ch. 11: nobody
   *  can read or set what an AI wants) */
  insideL: { label: 'PROTONS', value: '82' },
  insideR: { label: 'WHAT IT WANTS', value: '?' },
};

/**
 * O5 · THE END (220.3–227.6): the book's last spread. Left: the ERRATA page, where the errata slip (SHARED.closing.errata)
 * is pasted in on "they"; right: the colophon, which is the end card (SHARED.endCard: line1, line2, title, sub; `next`
 * is set as the catchword at the page's foot, as a printer points to what follows). SETUP.
 */
export const E_END = {
  errataHead: 'ERRATA.',
  errataSub: 'Faults escaped in the printing, which the Reader is desired to amend.',
  finis: 'FINIS.',
};

/** the paper figures' look-dev bed (`sections/c-figlab.ts`; not in the film): its page's title */
export const FIGLAB = {
  plate: 'PLATE VII · THE FIGVRES',
};
