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
  /** the slip after the last colour pass (≈27.6 s to v1's first word): who "you" is (src: brief › line by line, row 1; No. 11's last line) */
  after: 'AFTER NO. 11: “YOU” HAVE DIED OF THE CANCER.',
  afterSub: 'This is the world after.',
};

/** V1 (32.3–61.3 s, View 1 "Morning, after you"): the caption slips, printed into the sky */
export const A_V1 = {
  /** "the androids work the line" (≈50.1 s →): who runs the factories (src: book Ch. 9 opening, staffed by the dwindling humans and by androids; machines run by smaller copies of the AI) */
  staffed: 'STAFFED BY FEWER HUMANS, AND BY ANDROIDS RUN BY THE AI.',
  /** on "line" (≈51.6 s →) as the field's parcels turn to bare earth (src: book Ch. 9 opening, more chips, more power generation, more mines, more factories, fewer farms) */
  farms: 'MORE FACTORIES. FEWER FARMS.',
  farmsSub: 'More chips, more power, more mines.',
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
  window: 'IN THERE: THE AI THAT ESCAPED ITS LAB',
  windowSub: 'three years on',
  /** B–D (63.7–81.4): No. 03's readout, climbing to 100.000 % on "understood" (callback: No. 03's UNDERSTOOD 0.000 %) */
  understood: 'UNDERSTOOD',
  pct: (v: string) => `${v} %`,
  /** B (63.7): the name tag on No. 11's orb; it dissolves in D */
  name: 'SABLE',
  nameSub: 'THE AI',
  /** the mind's five regions, the book's own list (Ch. 9), in the order they are understood */
  regions: ['PREDICTION', 'STEERING', 'GENERALIZING', 'MEMORIES', 'PREFERENCES'],
  /** a region's sub-line before and after it is read */
  unread: 'UNREAD',
  read: 'UNDERSTOOD',
  /** C (from "writes"): what the rewrite does to each region (book: stronger … ; same …) */
  stronger: 'STRONGER',
  same: 'SAME',
  /** B caption (storyboard) */
  caption1: 'WHAT ITS MAKERS NEVER MANAGED, IT DOES FOR ITSELF: IT UNDERSTANDS ITS OWN MIND.',
  /** C (on "understood"): the diagram's engraved title once it is redrawn (No. 03 was "Grown, Not Crafted") */
  crafted: 'NOW CRAFTED, NOT GROWN',
  /** C caption (storyboard) */
  caption2: 'NOW IT CAN BUILD A SMARTER SELF THAT STILL WANTS THE SAME THINGS. IN NO. 11 IT COULDN’T.',
  /** C (on "refined"): the stamp on the PREFERENCES region */
  stamp: 'SAME PREFERENCES ✓',
  /** D (on "Smarter", "again", "again"): the rewrite counter */
  rewrite: (n: number) => `REWRITE ${n}`,
  /** D caption (storyboard; book Ch. 9: "the superintelligence that once was Sable") */
  caption3: 'THE BOOK STOPS CALLING IT SABLE.',
  /** E (81.46–86.93, "It looks at our reactors and sees inelegance"): printed labels and caption */
  ours: 'OUR REACTOR',
  its: 'ITS SKETCH',
  caption4: 'TO IT, OUR BEST MACHINES LOOK CLUMSY.',
};

// ============================================================== C · V3 + CH2 (builder C)

// ============================================================== D · BR (builder D)

// ============================================================== E · BD + OUTRO (builder E)
