/**
 * EVERY WORD ON SCREEN in No. 12 "The World Doesn't End When You Die"
 * (Cinema, video id `world-3d`), grouped by builder, then section, then shot.
 * Change any visible word here; the section files and the film's heroes import
 * from this module and only draw. The edit map is EDIT.md (same folder).
 *
 * Not here: the read-along lyrics (src/videos/the-world-doesnt-end-when-you-die/score.ts
 * and public/timing/the-world-doesnt-end-when-you-die.json), debug strings,
 * shader code, colours. No credits appear in this film (CLAUDE.md directive 5).
 *
 * Conventions (as Nos. 10 and 11): functions are templates; SETUP = built at
 * load (reload to see edits); facts carry `src:` ("brief" =
 * docs/book/12-the-world-doesnt-end-when-you-die.md, "storyboard" =
 * docs/storyboard-12.md, "book" = Ch. 9 "Ascension" and the Coda).
 *
 * One block per builder (so each can commit its own block with
 * tools/dev/commit-block.py), in this order: A (intro, v1, the view, the
 * woodblock look), B (v2, ch1, the doubling counters), C (v3, ch2), D (br),
 * E (bd, outro). Inside a block, one export per section or hero in film order,
 * with a comment per shot saying when it's on screen.
 */

// ============================================================== SHARED (director)
export const SHARED = {
  /** top-left slate */
  slate: 'No. 12 · THE WORLD DOESN’T END WHEN YOU DIE',
  /** the series (src: storyboard › the idea) */
  series: 'VIEWS OF THE SAME WIRE',
  /** every print's cartouche: `${series} · No. ${n} · ${title}` */
  views: [
    { n: 1, title: 'MORNING, AFTER YOU' },
    { n: 2, title: 'FEWER FARMS' },
    { n: 3, title: 'HEAT HAZE' },
    { n: 4, title: 'THE WIRE, EMPTY' },
    { n: 5, title: 'GLASS WHERE THE WHEAT GREW' },
    { n: 6, title: 'THE SUN BEHIND THE SWARM' },
    { n: 7, title: '' },
  ],
  cartouche: (n: number, title: string) => (title ? `VIEWS OF THE SAME WIRE · No. ${n} · ${title}` : `VIEWS OF THE SAME WIRE · No. ${n}`),
  /** the edition note in every print's margin (the wit: no second printing) */
  edition: 'ONE OF ONE · NO REPRINTS',
  /** the doubling counters (B's kit; src: book Ch. 9) */
  counters: { hour: '×2 / HOUR', day: '×2 / DAY', limit: 'HEAT LIMIT' },
  /** the Coda plate (src: book, the Coda; storyboard › outro) */
  coda: [
    'THIS WAS ONE PATH.',
    'NOBODY KNOWS THE PATH, OR WHEN.',
    'ONLY THE ENDING IS THE PREDICTION,',
    'AND ONLY IF THE STORY IS ALLOWED TO BEGIN.',
  ],
  /** the end card */
  endCard: {
    next: 'continued in No. 13 · FIRST TRY',
    title: 'THE WORLD DOESN’T END WHEN YOU DIE · No. 12',
    sub: 'IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL',
  },
};

// ============================================================== A · INTRO + V1 (builder A)

/** THE WOODBLOCK LOOK's frame (heroes/wd-print.ts): words printed in every print's margin */
export const A_PRINT = {
  /** the publisher's mark, bottom-left margin of every print (an old printer's "at the sign of" mark; ours is the wire) */
  publisher: 'Printed at the sign of the wire',
};

/** INTRO (0–32.3 s, the print being printed; it settles into v1) */
export const A_INTRO = {
  /** the slip after the last colour pass (≈27.6 s to v1's first word): who "you" is (src: brief › line by line, row 1; No. 11's last line).
   *  Sweep 9: it said AFTER NO. 11 … THE CANCER, which means nothing to someone who lands on this song first */
  after: 'THE STORY SO FAR: YOUR CANCER CAME BACK. NOW YOU HAVE DIED.',
};

/** V1 (32.3–61.3 s, View 1 "Morning, after you"): the caption slips, printed into the sky */
export const A_V1 = {
  /** "the androids work the line" (≈50.1 s →): who runs the factories (src: book Ch. 9 opening, staffed by the dwindling humans and by androids; machines run by smaller copies of the AI) */
  staffed: 'STAFFED BY FEWER HUMANS, AND BY ANDROIDS RUN BY THE AI.',
  /** on "line" (≈51.6 s →) as the field's parcels turn to bare earth (src: book Ch. 9 opening, more chips, more power generation, more mines, more factories, fewer farms).
   *  FEWER FARMS. is held together by a non-breaking space, so 9:16's two lines break after FACTORIES. (sweep 7: FARMS. sat
   *  alone on the second line); 16:9 prints it on one line */
  farms: 'MORE FACTORIES. FEWER\u00A0FARMS.',
  /** the works' safety board on the hall wall over the door's run-back leaf (the door shot, the window shot; a deadpan joke in
   *  the print: a factory's "days since" board, counting from when the AI got loose, "Three years loose": 3 x 365; src: book Ch. 9) */
  board: { top: 'DAYS SINCE LAST HUMAN ERROR', count: '1,095' },
};

// ============================================================== B · V2 + CH1 (builder B)

/**
 * THE DOUBLING COUNTERS (heroes/wd-chorus.ts; ch1 here, ch2 by builder C):
 * a printed inset (a koma-e, the small framed picture a print sets into its
 * corner) holding one log chart: machines (up, ×1000 per ten doublings) over
 * days (across). `×2 / DAY` climbs a staircase, one step a day; `×2 / HOUR`
 * climbs the same thirty steps in thirty hours, a cliff. Both stop at the
 * ruled `HEAT LIMIT` (SHARED.counters). On screen from "Machines doubling
 * every day" to the end of the chorus.
 * src: book Ch. 9 (fusion plants doubling every hour, or every day if you
 * prefer conservative bounds; the limit is shedding the heat, not fuel);
 * brief › Facts › doubling arithmetic (2^10 ≈ a thousand, 2^20 ≈ a million,
 * 2^30 ≈ a billion; the same curve, stretched). The thirty doublings to the
 * line are illustrative (the book gives no count).
 */
export const B_CHORUS = {
  /** the inset's title band */
  title: 'MACHINES, DOUBLING',
  /** the title band's right side: how to read the chart */
  key: 'EACH STEP UP = ×2',
  /** the log axis: ticks at 0, 10, 20 and 30 doublings */
  yTicks: ['1', 'A THOUSAND', 'A MILLION', 'A BILLION'],
  /** the time axis */
  xLabel: 'DAYS',
  /** the counters' clocks (n = doublings so far) */
  dayClock: (n: number) => `${n} ${n === 1 ? 'DAY' : 'DAYS'}`,
  hourClock: (n: number) => `${n} ${n === 1 ? 'HOUR' : 'HOURS'}`,
  /** beside the hour counter's unit once it stops: thirty hours */
  hourNote: '= 1¼ DAYS',
  /** the counters' unit */
  unit: 'MACHINES',
  /** under the ruled line: what the ceiling is (src: book Ch. 9, the heat-dissipation limit) */
  limitNote: 'HOW FAST THE EARTH CAN SHED THEIR HEAT',
  /** the inset's footer once the hour counter hits the line (src: storyboard › ch1) */
  caption: 'THE SAME DOUBLINGS, 24 TIMES FASTER. THE SAME WALL.',
};

/**
 * V2 (61.31–86.93): inside the AI's mind (sections/v2.ts). src: book Ch. 9
 * (three years after leaving the lab, its last breakthrough is interpretability:
 * it understands the last of its own thoughts, rewrites itself with stronger
 * prediction, steering and generalization and the same memories and
 * preferences, then again and again; the book stops calling it Sable; it sees
 * clumsiness in its robots and inelegance in our reactors); brief › line by
 * line; storyboard › V2 (captions).
 */
export const B_V2 = {
  /** A (61.31–63.7, "Three years loose"): the printed label pointing at the factory window that glows */
  // two balanced lines (r1 wrapped LAB alone onto the second)
  window: 'IN THERE: THE AI\nTHAT ESCAPED ITS LAB',
  /** B–D (63.7–81.4): the mind's sheet is one more view in the series: its cartouche, [series, title] (no number; the
   *  camera has just gone in through the factory's lit window) */
  cartouche: ['VIEWS OF THE SAME WIRE', 'BEHIND THE WINDOW'] as [string, string],
  /** B–D (63.7–81.4): No. 03's readout, climbing to 100.000 % on "understood" (callback: No. 03's UNDERSTOOD 0.000 %) */
  understood: 'UNDERSTOOD',
  pct: (v: string) => `${v} %`,
  /** B (63.7): the name tag on No. 11's orb; it dissolves in D */
  name: 'SABLE',
  nameSub: 'THE AI',
  /** the mind's five regions, the book's own list (Ch. 9), in the order they are understood */
  regions: ['PREDICTION', 'STEERING', 'GENERALIZING', 'MEMORIES', 'PREFERENCES'],
  /** C (from "writes"): each region's sub-line, what the rewrite does to it (book: stronger … ; same …) */
  stronger: 'STRONGER',
  same: 'SAME',
  /** B caption (storyboard) */
  caption1: 'WHAT ITS MAKERS NEVER MANAGED, IT DOES FOR ITSELF: IT UNDERSTANDS ITS OWN MIND.',
  /** C (on "understood"): the diagram's engraved title once it is redrawn (No. 03 was "Grown, Not Crafted") */
  crafted: 'NOW WRITTEN, NOT GROWN',
  /** C caption (storyboard) */
  caption2: 'AIs ARE GROWN, NOT WRITTEN. NOW THIS ONE CAN WRITE A SMARTER SELF THAT STILL WANTS THE SAME THINGS.',
  /** C (on "refined"): the stamp on the PREFERENCES region */
  stamp: 'SAME PREFERENCES ✓',
  /** D caption (storyboard; book Ch. 9: "the superintelligence that once was Sable") */
  caption3: 'IT HAS OUTGROWN ITS NAME. NOBODY CALLS IT SABLE NOW.',
  /** E (81.46–86.93, "It looks at our reactors and sees inelegance"): printed labels */
  ours: 'OUR REACTOR',
  its: 'ITS SKETCH',
};

// ============================================================== C · V3 + CH2 (builder C)

/**
 * V3 (115.73–156.76): the scale of cells, as A PLATE FROM A NATURAL-HISTORY
 * BOOK (sections/v3*.ts): a chromolithograph after Haeckel's *Art Forms in
 * Nature*: a black stone ground with the figures left in reserve and printed
 * in colour stones, numbered figures, Latin names with plain English beside
 * them, a plate number. Then back to the view for "Fusion power".
 * src: book Ch. 9 (a week of experiments with ribosomes at 5–10 amino acids a
 * second, then its own better factories, generation after generation;
 * diamond-strong machines the size of cells copying once an hour, mostly from
 * carbon, hydrogen, oxygen and nitrogen, "to cells what airplanes are to
 * birds"; coils in shapes beyond human ingenuity for hydrogen–boron fusion;
 * the limit is shedding the heat, not fuel); Ch. 6 (a blade of grass and an
 * algae cell are self-copying solar factories; algae copy themselves in hours:
 * No. 09); brief › Facts. Every Latin name is real Latin, glossed in English.
 */
export const C_PLATE = {
  /** SETUP · the plate's top margin: the book (left) and the plate number (right) */
  book: 'ART FORMS BEYOND NATURE.',
  plate: 'PLATE XII.',
  /** SETUP · bottom margin, centre: the plate's title, Latin then English ("fabricae minimae" = the smallest workshops) */
  title: 'Fabricae minimae.',
  titleEn: 'THE TINIEST FACTORIES',
  /** SETUP · bottom margin corners: the draughtsman's and the printer's lines every plate carries (wit, not credits) */
  drawn: 'Drawn from nature, and past it.',
  printed: 'Chromolith. at the sign of the wire.',
};

/** SETUP · the plate's figures, printed beside each one: number, Latin name, plain English */
/** (a caption's last words are joined by non-breaking spaces, \u00a0, where a two-line wrap would leave one alone:
 *  REPLACING THE LAST, EVERY CELL; sweep 2026-10-31: "…REPLACING THE / LAST", "…IN EVERY / CELL") */
export const C_FIGS = {
  /** the cut onto the plate (≈118.2): the blade of grass the camera dived into (No. 09's "Look outside! A blade of grass!") */
  grass: { n: 'Fig. 1.', latin: 'Gramen.', en: 'A BLADE OF GRASS' },
  /** ≈119.5 → "A": one algae cell dividing (No. 09; src: book Ch. 6, algae copy themselves in hours) */
  alga: { n: 'Fig. 2.', latin: 'Alga viridis, dividing.', en: 'ONE ALGAE CELL, ×2,000' },
  /** "A week with ribosomes, the tiny factories in cells" (src: book Ch. 9: ribosomes turn RNA into proteins) */
  ribosome: { n: 'Fig. 3.', latin: 'Ribosoma vulgare.', en: 'THE RIBOSOME: THE TINY FACTORY IN EVERY\u00a0CELL' },
  /** the gap after "cells": the week of experiments (src: book Ch. 9, "an entire week"; Latin hebdomas = a week) */
  week: { n: 'Fig. 4.', latin: 'Hebdomas.', en: 'ONE WEEK OF EXPERIMENTS' },
  /** "then it never needs them again" → the instrumental (src: book Ch. 9: its own neo-ribosomes, each generation discarded for the next) */
  tools: { n: 'Fig. 5.', latin: 'Instrumenta nova, gen. I–IV.', en: 'ITS OWN TOOLS, EACH GENERATION REPLACING\u00a0THE\u00a0LAST' },
  /** "Diamond-hard machines the size of cells" (src: book Ch. 9; adamantina = of adamant, diamond-hard; horaria = hourly) */
  machine: { n: 'Fig. 6.', latin: 'Machina adamantina horaria.', en: 'DIAMOND-HARD, THE SIZE OF A CELL' },
  /** "the size of cells": the book's analogy as a comparison figure */
  compare: { n: 'Fig. 7.', latin: 'Comparatio.', en: 'TO CELLS WHAT AIRPLANES ARE TO BIRDS' },
  /** "Coils in shapes no human mind could ever dream to draw" (src: book Ch. 9, coils woven into toruses beyond human ingenuity; inexcogitabilis = that cannot be thought up). FUSION (sweep 10, round 8): nothing said the coil is a fusion reactor's magnet until the next line */
  coils: { n: 'Fig. 8.', latin: 'Torus inexcogitabilis.', en: 'FUSION COILS NO HUMAN COULD HAVE\u00a0DESIGNED' },
};

/** V3's other words (in shot order) */
export const C_V3 = {
  /** Fig. 2 (≈120 → "A"): the plain claim (src: storyboard › V3; book Ch. 6; No. 09) */
  proof: 'PROOF IT’S POSSIBLE: ALGAE COPY THEMSELVES IN HOURS.',
  /** Fig. 3 (from "ribosomes"): its pace (src: book Ch. 9, five to ten amino acids per second per ribosome) */
  rate: '5–10 AMINO ACIDS PER SECOND',
  /** Fig. 3: the ticking count under it (n = amino acids added so far) */
  added: (n: number) => `${n} ADDED`,
  /** Fig. 3's parts (the strand it reads, the chain it builds) */
  rna: 'RNA IN',
  protein: 'PROTEIN OUT',
  /** Fig. 4: one leaf a day, torn off */
  day: (n: number) => `DAY ${n}`,
  /** the card left when the last leaf of the week is torn off (src: book Ch. 9: then it never needs a ribosome again) */
  dayDone: 'WEEK OVER',
  /** Fig. 5: the generations' numerals */
  gen: ['I', 'II', 'III', 'IV'],
  /** Fig. 6 (from "machines"): the legend of its atoms (src: book Ch. 9, mostly carbon, hydrogen, oxygen and nitrogen) */
  elements: [
    { sym: 'C', name: 'CARBON' },
    { sym: 'H', name: 'HYDROGEN' },
    { sym: 'O', name: 'OXYGEN' },
    { sym: 'N', name: 'NITROGEN' },
  ],
  elementsNote: 'MOSTLY CARBON, HYDROGEN, OXYGEN, NITROGEN',
  /** Fig. 7 ("the size of cells"): the four panels, Latin over English */
  compare: {
    bird: ['Ala avis.', 'A BIRD’S WING'],
    plane: ['Ala machinae.', 'AN AIRPLANE’S WING'],
    cell: ['Cellula.', 'A CELL'],
    machine: ['Machina.', 'ITS MACHINE'],
  },
  /** "a copy every hour": the doubling count printed under the swarm (h = hours, n = machines) */
  hours: (h: number) => `HOUR ${h}`,
  machines: (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'MACHINE' : 'MACHINES'}`,
  /** Fig. 8: the reaction its coils run (src: brief › Facts, outside the book: a proton + boron-11 → three helium-4); sup = superscript */
  reaction: [{ t: 'p + ' }, { sup: '11' }, { t: 'B → 3 ' }, { sup: '4' }, { t: 'He' }] as { t?: string; sup?: string }[],
  reactionNote: 'HYDROGEN + BORON → HELIUM, AND HEAT',
  /** "Fusion power like the sun's, and heat's the only wall": the two gauges printed in the view (src: book Ch. 9, the limit is how fast the heat can be shed, not fuel) */
  fuel: 'FUEL',
  fuelNote: 'PLENTY',
  heat: 'HEAT',
  /** on "heat's" (src: storyboard › V3) */
  caption: 'FUEL ISN’T THE LIMIT. GETTING RID OF THE HEAT IS.',
};

/** CH2 (156.76–185.34, View 3 "Heat haze"): the counters (B's kit) again, faster; words passed to drawCounters */
export const C_CH2 = {
  /** the counters' footer once ×2 / HOUR hits the line (replaces B_CHORUS.caption in ch2; src: book Ch. 9, the limit is heat) */
  caption: 'DAYS OR HOURS: THE SAME WALL, AND THE WALL IS HEAT.',
};

// ============================================================== D · BR (builder D)

/**
 * BR (185.34–228.14 on screen, sections/br.ts; the wall of sound, BOTH and the
 * choir): the routes to black, then probes to every star. src: book Ch. 9 (the
 * doubling hits the heat limit, not a fuel limit; the Earth radiates more heat
 * when it's hotter, so it lets the Earth get hot; the oceans boil off as
 * coolant; anyone still alive dies; or solar cells over the crops; or the Sun
 * dark behind Dyson swarms; "One way or another, the world fades to black";
 * the matter of Earth made into factories, panels, generators, computers and
 * probes to other stars); Ch. 5 (factories run at a few hundred degrees, hot
 * enough to boil the oceans; it needn't hate us to use our atoms); brief ›
 * Facts › why hotter radiates more (Stefan–Boltzmann: twice the absolute
 * temperature sheds 16 times the heat; 15 °C = 288 K, 300 °C ≈ 573 K ≈ ×2);
 * storyboard › BR.
 */
export const D_BR = {
  /** A · THE DIAGRAM (185.34 → "So"): a printed plate of two Earths, "A hotter world sheds heat faster" */
  diagram: {
    /** the plate's cartouche: [title, subtitle] */
    cartouche: ['HOTTER RADIATES MORE', 'WHY IT LETS THE EARTH GET HOT'] as [string, string],
    /** under each Earth (cool on the left / top, hot on the right / bottom) */
    cool: 'A COOL EARTH',
    coolTemp: '15 °C, AS TODAY',
    hot: 'A HOT EARTH',
    hotTemp: '300 °C',
    /** beside the hot Earth's heat arrows (from "faster"): twice the absolute temperature sheds 16× the heat */
    times: '16× THE HEAT OUT',
    /** the plate's footer slip (from "heat") */
    caption: 'MORE HEAT OUT = MORE MACHINES IT CAN RUN',
  },
  /** B–C · THE THERMOMETER slip printed into the view ("So it lets the Earth get hot" → "machines") */
  thermo: {
    title: 'THE EARTH',
    /** the marks (°C) and their labels; the column passes WATER BOILS on "boil" */
    marks: [
      { c: 15, label: 'TODAY' },
      { c: 100, label: 'WATER BOILS' },
      { c: 300, label: 'ITS MACHINES RUN HOT' },
    ],
    deg: (c: number) => `${Math.round(c)}°`,
  },
  /** C · "Not from hate, we're just in the way" (from "hate"): src storyboard › BR; Ch. 5 + Ch. 9 */
  hate: 'NOT HATE. WE’RE MADE OF ATOMS IT CAN USE, ON A PLANET IT’S USING AS A RADIATOR.',
  /** D · "The oceans boil away to cool its machines" (from "machines"): the one flat line about the deaths (the book states them in one sentence; nothing is shown) */
  boil: 'THE SEA BECOMES ITS COOLANT.',
  boilSub: 'Anyone still alive dies.',
  /** E · THE TRIPTYCH ("Solar panels" → "dark"): three sheets of the same view, one route each (the book offers them as alternatives, not steps) */
  triptych: {
    /** the strip over the three sheets (callback: the intro's "One way it could go") */
    header: 'THREE WAYS IT COULD GO',
    /** each sheet's slip: [route, how] */
    routes: [
      ['HEAT', 'the sea boils off'],
      ['OR GLASS', 'solar cells over the crops'],
      ['OR A SWARM', 'panels wrapped around the sun'],
    ] as [string, string][],
    /** on "dark", over the three black sheets (the book's sentence, Ch. 9) */
    black: 'ONE WAY OR ANOTHER, THE\u00a0WORLD\u00a0FADES\u00a0TO\u00a0BLACK.',
  },
  /** F · THE NIGHT PRINT ("Probes to every star" ×3): after Hiroshige's fireworks over the river */
  night: {
    /** its cartouche: [series, title] (no number: View 7 is the outro's black print) */
    cartouche: ['VIEWS OF THE SAME WIRE', 'FIREWORKS FOR NO ONE'] as [string, string],
    /** first "Probes" (from "every"): what the Earth became (book Ch. 9) */
    converted: 'THE EARTH ITSELF IS MADE INTO FACTORIES, COMPUTERS AND PROBES.',
    /** the map key in the corner (from the first star reached): a machine-blue dot = */
    legend: 'A STAR IT HAS CLAIMED',
  },
};

// ============================================================== E · BD + OUTRO (builder E)

/**
 * BD (228.14–259.03, HER, piano): THE ALIENS' STAR ATLAS (sections/bd.ts, bd-atlas.ts). A copper-plate
 * celestial chart of another world's sky, hand-coloured, in an open folio lit by one lamp: a deep-blue
 * aquatint night with the stars and the constellation figures left in the paper, figures washed in colour,
 * Latin labels as old atlases have, English glosses in italic so a non-reader follows. Their AI is one of
 * their constellations, a lantern on a crook (CUSTOS, the Keeper). A wall of eaten stars spreads in from
 * Earth's direction, each star flaring machine blue and going out under the ink, and stops at a border both
 * minds agree on. src: book Ch. 9 (aliens who solved their own alignment problem meet a wall of galaxies
 * claimed by "the thing that ate Earth"; the two superintelligences negotiate a peace and check it by
 * analysing each other's minds; the aliens survive, but millions and billions of stars are lost to them,
 * and with them the younger species whose stars were eaten before they could build a civilisation; they'd
 * know most humans meant no harm, and still wish we had never been); brief › line by line; storyboard › BD.
 * The aliens themselves never appear (the book gives them no body); their sky and their AI do.
 * SETUP: everything here is drawn into the chart's textures at load (reload to see edits), except the slips.
 */
export const E_BD = {
  /** the plate's title cartouche, top left (TAB. XII = plate twelve, this song's number) */
  title: 'COELUM ALTERUM',
  titleSub: 'The night sky of a far world, as its own people charted it',
  plate: 'TAB. XII',
  /** the margin's compass words, top and bottom (an old chart's north and south) */
  north: 'SEPTENTRIO',
  south: 'MERIDIES',
  /** the legend of star sizes, bottom left */
  legend: 'MAGNITUDINES',
  legendSub: 'stars, by brightness',
  /** their AI, one of their constellations (the others, invented objects, never creatures, go unnamed) */
  keeper: 'CUSTOS',
  keeperSub: 'the Keeper: their AI, built right',
  /** B1 ("…who got their AI right", ≈232.8 →): the first slip (src: book Ch. 9, superintelligences that share their values) */
  slipAliens: 'ALIENS WHO SOLVED THE PROBLEM WE DIDN’T.',
  slipAliensSub: 'Their AI wants what they want.',
  /** B2 (the wall, in the ink, from "stars" ≈238.4): the old mapmakers' idiom (cf. "here be dragons") */
  wall: 'HIC FUERUNT STELLAE',
  wallSub: 'here there were stars',
  /** B2 slip (from "eaten" ≈237.8): what the wall is (src: book Ch. 9, the stars eaten by the thing that ate Earth; br: stars wrapped in its panels go dark) */
  slipWall: 'THE WALL: STARS OUR AI GOT\u00A0TO\u00A0FIRST.',
  slipWallSub: 'Wrapped in its panels, they went dark.',
  /** B2–B3 (from "night" ≈240.5): the two seals on the border both minds agree on: theirs (the Keeper's lantern) and its (a plain ring) */
  sealTheirs: 'theirs',
  sealOurs: 'ours',
  /** B3 slip, under "They'll know we didn't mean to" (sweep 9: it said only that the two AIs make peace, which didn't explain the line;
   *  src: book Ch. 9, they'd understand most humans meant no harm; negotiate rather than war; verify by analysing each other's minds) */
  slipPeace: 'THEY’LL SEE MOST OF US MEANT NO HARM.',
  slipPeaceSub: 'Their AI and ours make peace here, each reading the other’s mind.',
  /** B3 ("They'll know we didn't mean to", 242.0 →): the tiny Earth glyph at the heart of the wall */
  earth: 'TERRA',
  earthSub: 'Earth: where the wall began.',
  /** B3, under TERRA's gloss, printing with it on "know" (sweep 7: nothing on screen said why "They'll know we didn't
   * mean to"; src: book Ch. 9, they'd understand most humans meant no harm, and that our mistake killed us too) */
  earthSub2: 'Made by mistake. It ate us first.',
  /** B4 slip ("That we never meant to waste it all", 245.3 →), as the ghosts of young worlds surface in the ink (src: book Ch. 9, younger aliens die if their star is eaten before they can build a civilisation) */
  slipYoung: 'ALSO LOST: YOUNG WORLDS THAT NEVER GOT THEIR CHANCE.',
  slipYoungSub: 'Their stars were eaten before they could grow up.',
  /** B5 (the atlas closed, ≈254 →): the cover's gilt title */
  cover: 'COELUM ALTERUM',
};

/**
 * OUTRO (259.03–303.2, BOTH whispered, then the swell and the fade; sections/outro.ts, outro-coda.ts).
 * O1–O2: the locked view as View 7, all black ink; one swallow printed back onto the wire in colour, and on
 * "longer" the black takes it (no words). O3 (the swell, ≈270.1 → 295.1): THE CODA, No. 01's watershed
 * engraved in light, where every road runs downhill to one sea, with SHARED.coda set line by line.
 * O4 (the fade): the series' colophon, the last sheet (SHARED.endCard). No credits.
 * src: book, the Coda (the story is not real; nobody knows when; ends are easier to call than pathways;
 * only the ending is a prediction, and only if the story is allowed to begin); storyboard › OUTRO;
 * callback: No. 01's pre-chorus (every road runs downhill to the sea).
 */
export const E_OUTRO = {
  /** O3: the small heading over the Coda's lines */
  coda: 'CODA',
  /** O3 labels on the watershed: the one lit road (line 1), the other roads (line 2), the sea (line 3), the dark sources (line 4) */
  onePath: 'THE STORY YOU JUST HEARD',
  /** O3, on another road while every road is lit (line 2, NOBODY KNOWS THE PATH, OR WHEN.; sweep 7: the canyon showed
   * hundreds of roads with nothing saying what they are) */
  otherPaths: 'OTHER WAYS IT COULD GO',
  ending: 'THE ENDING',
  begin: 'NOT YET BEGUN',
  /** O4: the colophon sheet's heading and its edition line (the end card's words are SHARED.endCard). Sweep 10, round 6: it
   * read END OF THE SERIES, directly above "continued in No. 13": a contradiction to anyone who does not know the series is
   * the prints, not the musical. ja 最後の一枚, zh-Hans 最后一幅 (public/i18n/films). */
  colophon: 'THE LAST PRINT',
};
