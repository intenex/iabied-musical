import type { Clock } from '../../../../motion/video.ts';

/**
 * Word times for the bridge (builder E), from the aligned take. Lines are
 * found by their text (letters only, lowercase), words by their text inside
 * the line, never by index or bare timestamp. The numbers below are only
 * fallbacks (the aligned take's own values, so a missing line still lands).
 *
 * The bridge holds the screen from 0.12 s before "Now" (124.12) until 0.12 s
 * before ch3's first word (154.16): video.ts sectionAt's hold-back rule.
 */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Word {
  text: string;
  t0: number;
  t1: number;
}

/** the ten bridge lines, with their aligned fallbacks [word, t0, t1] */
const LINES: Record<string, [string, [string, number, number][]]> = {
  chair: ['Now a new god pulls a chair up, and its piece is AI', [['Now', 124.12, 124.33], ['a', 124.34, 124.39], ['new', 124.4, 124.73], ['god', 124.74, 125.05], ['pulls', 125.08, 125.31], ['a', 125.32, 125.43], ['chair', 125.44, 125.85], ['up,', 125.86, 126.02], ['and', 126.74, 126.87], ['its', 126.88, 127.02], ['piece', 127.04, 127.37], ['is', 127.38, 127.63], ['AI', 127.64, 127.94]]],
  claws: ['No claws, no shell, no body, just a brain. Sound like mine?', [['No', 128.64, 128.82], ['claws,', 128.88, 129.31], ['no', 129.32, 129.55], ['shell,', 129.56, 129.93], ['no', 129.94, 130.23], ['body,', 130.24, 130.57], ['just', 131.16, 131.39], ['a', 131.4, 131.49], ['brain.', 131.5, 131.97], ['Sound', 131.98, 132.33], ['like', 132.34, 132.61], ['mine?', 132.62, 133.0]]],
  chip: ['And a computer chip ticks billions of times a second', [['And', 133.66, 133.81], ['a', 133.82, 133.88], ['computer', 133.9, 134.35], ['chip', 134.42, 134.6], ['ticks', 134.72, 135.03], ['billions', 135.04, 135.43], ['of', 135.44, 135.5], ['times', 135.54, 135.89], ['a', 135.9, 135.99], ['second', 136.0, 136.32]]],
  cell: ['Fast brain cell fires a hundred. Lowball the math, I reckon', [['Fast', 136.32, 136.63], ['brain', 136.64, 136.93], ['cell', 136.94, 137.1], ['fires', 137.12, 137.51], ['a', 137.52, 137.59], ['hundred.', 137.6, 137.91], ['Lowball', 137.92, 138.25], ['the', 138.26, 138.39], ['math,', 138.4, 138.77], ['I', 138.78, 138.84], ['reckon', 138.9, 139.23]]],
  still: ['Still ten thousand times quicker. To a mind like that', [['Still', 139.34, 139.51], ['ten', 139.52, 139.66], ['thousand', 139.7, 140.01], ['times', 140.02, 140.31], ['quicker.', 140.32, 140.61], ['To', 140.64, 140.79], ['a', 140.84, 140.95], ['mind', 140.96, 141.27], ['like', 141.28, 141.44], ['that', 141.46, 141.7]]],
  statues: ["We're statues talkin' one word an hour, flat", [["We're", 141.92, 142.01], ['statues', 142.02, 142.37], ["talkin'", 142.38, 142.79], ['one', 142.8, 143.01], ['word', 143.02, 143.25], ['an', 143.26, 143.35], ['hour,', 143.36, 143.65], ['flat', 143.66, 143.94]]],
  einstein: ['Copy-paste an Einstein, never gets old', [['Copy-paste', 144.0, 144.63], ['an', 144.64, 144.71], ['Einstein,', 144.72, 145.33], ['never', 145.64, 145.89], ['gets', 145.9, 146.17], ['old', 146.18, 146.56]]],
  memory: ['Bigger memory, upgrades its own mind, breaks the mold', [['Bigger', 146.42, 146.71], ['memory,', 146.72, 147.23], ['upgrades', 147.24, 147.61], ['its', 147.62, 147.75], ['own', 147.76, 147.87], ['mind,', 147.88, 148.15], ['breaks', 148.16, 148.49], ['the', 148.5, 148.65], ['mold', 148.66, 148.96]]],
  hands: ['AI drew six-finger hands, you laughed, you felt so strong', [['AI', 149.18, 149.29], ['drew', 149.3, 149.49], ['six-finger', 149.5, 150.11], ['hands,', 150.12, 150.43], ['you', 150.44, 150.59], ['laughed,', 150.6, 150.9], ['you', 150.92, 151.03], ['felt', 151.04, 151.19], ['so', 151.2, 151.31], ['strong', 151.32, 151.62]]],
  dumb: ["That's as dumb as it's ever gonna be. It won't be long.", [["That's", 151.72, 151.91], ['as', 151.92, 152.0], ['dumb', 152.04, 152.25], ['as', 152.26, 152.39], ["it's", 152.4, 152.59], ['ever', 152.6, 152.83], ['gonna', 152.84, 153.15], ['be.', 153.16, 153.51], ['It', 153.52, 153.61], ["won't", 153.62, 153.78], ['be', 153.8, 153.93], ['long.', 153.94, 154.42]]],
};

function line(clock: Clock, txt: string, fallback: [string, number, number][]): Word[] {
  const want = norm(txt);
  const l = clock.lines.find((x) => norm(x.text) === want);
  if (l && l.words.length) return l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 ?? w.t0 + 0.3 }));
  return fallback.map(([text, t0, t1]) => ({ text, t0, t1 }));
}

/** the onset of word `w` (letters only; nth repeat) in a line */
function at(ws: Word[], w: string, nth = 0) {
  const want = norm(w);
  const hits = ws.filter((x) => norm(x.text) === want);
  const hit = hits[Math.min(nth, hits.length - 1)];
  if (!hit) throw new Error(`bridge-time: no word "${w}"`);
  return hit;
}

export function bridgeTimes(clock: Clock) {
  const L = Object.fromEntries(Object.entries(LINES).map(([k, [txt, fb]]) => [k, line(clock, txt, fb)])) as Record<keyof typeof LINES, Word[]>;
  const t = (k: keyof typeof LINES, w: string, nth = 0) => at(L[k], w, nth).t0;
  const e = (k: keyof typeof LINES, w: string, nth = 0) => at(L[k], w, nth).t1;
  // ch3's first word ("Now we're the gods who laugh…"): the bridge hands over 0.12 s before it
  const ch3 = clock.lines.find((x) => x.section === 'ch3');
  return {
    L,
    start: t('chair', 'Now') - 0.12,
    end: (ch3?.words[0]?.t0 ?? 154.16) - 0.12,
    // 1 · the chair
    now: t('chair', 'Now'),
    god: t('chair', 'god'),
    pulls: t('chair', 'pulls'),
    chair: t('chair', 'chair'),
    up: t('chair', 'up'),
    andPiece: t('chair', 'and'),
    piece: t('chair', 'piece'),
    ai: t('chair', 'AI'),
    aiEnd: e('chair', 'AI'),
    // 2 · the inventory card
    no1: t('claws', 'No'),
    claws: t('claws', 'claws'),
    shell: t('claws', 'shell'),
    body: t('claws', 'body'),
    just: t('claws', 'just'),
    brain: t('claws', 'brain'),
    sound: t('claws', 'Sound'),
    mine: t('claws', 'mine'),
    mineEnd: e('claws', 'mine'),
    // 3 · the chip
    and: t('chip', 'And'),
    computer: t('chip', 'computer'),
    chipW: t('chip', 'chip'),
    ticks: t('chip', 'ticks'),
    billions: t('chip', 'billions'),
    second: t('chip', 'second'),
    // 4 · the neuron and the division
    fast: t('cell', 'Fast'),
    cell: t('cell', 'cell'),
    fires: t('cell', 'fires'),
    hundred: t('cell', 'hundred'),
    lowball: t('cell', 'Lowball'),
    math: t('cell', 'math'),
    reckon: t('cell', 'reckon'),
    // 5 · 10,000x
    still: t('still', 'Still'),
    ten: t('still', 'ten'),
    thousand: t('still', 'thousand'),
    quicker: t('still', 'quicker'),
    to: t('still', 'To'),
    mind: t('still', 'mind'),
    that: t('still', 'that'),
    // 6 · statues
    were: t('statues', 'Were'),
    statues: t('statues', 'statues'),
    talkin: t('statues', 'talkin'),
    one: t('statues', 'one'),
    word: t('statues', 'word'),
    hour: t('statues', 'hour'),
    flat: t('statues', 'flat'),
    // 7 · Einstein
    copy: t('einstein', 'Copypaste'),
    einstein: t('einstein', 'Einstein'),
    never: t('einstein', 'never'),
    old: t('einstein', 'old'),
    // 8 · memory, self-edit, the mold
    bigger: t('memory', 'Bigger'),
    memory: t('memory', 'memory'),
    upgrades: t('memory', 'upgrades'),
    own: t('memory', 'own'),
    mindW: t('memory', 'mind'),
    breaks: t('memory', 'breaks'),
    mold: t('memory', 'mold'),
    moldEnd: e('memory', 'mold'),
    // 9 · the six-finger hand
    aiDrew: t('hands', 'AI'),
    drew: t('hands', 'drew'),
    six: t('hands', 'sixfinger'),
    handsW: t('hands', 'hands'),
    laughed: t('hands', 'laughed'),
    felt: t('hands', 'felt'),
    strong: t('hands', 'strong'),
    // 10 · as dumb as it's ever gonna be
    thats: t('dumb', 'Thats'),
    dumb: t('dumb', 'dumb'),
    ever: t('dumb', 'ever'),
    gonna: t('dumb', 'gonna'),
    be: t('dumb', 'be'),
    it: t('dumb', 'It'),
    wont: t('dumb', 'wont'),
    long: t('dumb', 'long'),
  };
}
export type BT = ReturnType<typeof bridgeTimes>;
