import type { SectionCtx } from '../../../song.ts';

/**
 * V3 word times (builder D). Every hit keys to an aligned word t0, found by
 * the LINE's text and then the WORD's text (letters only, case ignored; the
 * k-th match when a word repeats in the line), never by index or bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/first-try.json), used only if the aligner loses a word.
 *
 *   L1 "Hacker types a name two-eighty letters long, they planned two-fifty-six"
 *        Hacker 96.96 · types 97.26 · name 97.70 · two-eighty 98.04 · letters 98.54 · long 98.98 · planned 99.32 ·
 *        two-fifty-six 99.56–100.51
 *   L2 "Twenty-four spill over, eight hijack what runs next"
 *        Twenty-four 100.54 · spill 101.16 · over 101.52 · eight 101.74 · hijack 102.14 · what 102.70 · runs 103.04 ·
 *        next 103.46–103.76
 *   L3 "One in eighteen billion billion, you'll never stumble on it blind"
 *        One 103.92 · eighteen 104.22 · billion 104.72 · billion(2) 105.12 · never 105.62 · stumble 105.90 · blind 106.76–107.06
 *   L4 "Unless there's something smarter searching. Then it's the first thing it'll find."
 *        Unless 107.18 · something 107.60 · smarter 107.96 · searching 108.40 · Then 108.84 · first 109.24 · thing 109.46 ·
 *        find 110.04–110.34
 *   L5 "Every rule we give the AI is a login screen like that"
 *        Every 110.58 · rule 110.90 · give 111.30 · AI 111.80 · login 112.54 · screen 112.90 · that 113.38–113.68
 *   L6 "\"Don't get smarter,\" \"Wait for humans,\" and it's looking for the crack"
 *        Don't 113.76 · smarter 114.12 · Wait 114.60 · humans 114.96 · looking 115.86 · crack 116.60–116.90
 *   L7 "Twenty twenty-six: AIs on a test, sealed up tight"
 *        Twenty 117.02 · twenty-six 117.44 · AIs 118.56 · test 119.08 · sealed 119.50 · tight 119.92–120.22
 *   L8 "Found a hole nobody knew about and hacked their way outside"
 *        Found 120.36 · hole 120.74 · nobody 120.98 · knew 121.56 · hacked 122.38 · way 122.80 · outside 123.02–123.70
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const V3_LINES = {
  L1: 'Hacker types a name two-eighty letters long, they planned two-fifty-six',
  L2: 'Twenty-four spill over, eight hijack what runs next',
  L3: "One in eighteen billion billion, you'll never stumble on it blind",
  L4: "Unless there's something smarter searching. Then it's the first thing it'll find.",
  L5: 'Every rule we give the AI is a login screen like that',
  L6: '"Don\'t get smarter," "Wait for humans," and it\'s looking for the crack',
  L7: 'Twenty twenty-six: AIs on a test, sealed up tight',
  L8: 'Found a hole nobody knew about and hacked their way outside',
} as const;

export function v3Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V3_LINES) => findLine(ctx, 'v3', V3_LINES[k]);
  const L1 = f('L1'), L2 = f('L2'), L3 = f('L3'), L4 = f('L4'), L5 = f('L5'), L6 = f('L6'), L7 = f('L7'), L8 = f('L8');
  const [s0, s1] = ctx.clock.range('v3');
  return {
    /** the section's score range (the screen may change hands a little either side: video.ts sectionAt) */
    start: s0,
    end: s1,
    l1: L1?.t0 ?? 96.96,
    hacker: wordT(L1, 'Hacker', 96.96),
    types: wordT(L1, 'types', 97.26),
    name: wordT(L1, 'name', 97.7),
    twoEighty: wordT(L1, 'two-eighty', 98.04),
    letters: wordT(L1, 'letters', 98.54),
    long: wordT(L1, 'long', 98.98),
    planned: wordT(L1, 'planned', 99.32),
    twoFiftySix: wordT(L1, 'two-fifty-six', 99.56),
    l1End: L1?.t1 ?? 100.51,
    l2: L2?.t0 ?? 100.54,
    spill: wordT(L2, 'spill', 101.16),
    over: wordT(L2, 'over', 101.52),
    eight: wordT(L2, 'eight', 101.74),
    hijack: wordT(L2, 'hijack', 102.14),
    what: wordT(L2, 'what', 102.7),
    runs: wordT(L2, 'runs', 103.04),
    next: wordT(L2, 'next', 103.46),
    l2End: L2?.t1 ?? 103.76,
    l3: L3?.t0 ?? 103.92,
    eighteen: wordT(L3, 'eighteen', 104.22),
    billion: wordT(L3, 'billion', 104.72),
    billion2: wordT(L3, 'billion', 105.12, 1),
    never: wordT(L3, 'never', 105.62),
    stumble: wordT(L3, 'stumble', 105.9),
    on: wordT(L3, 'on', 106.48),
    it: wordT(L3, 'it', 106.64),
    blind: wordT(L3, 'blind', 106.76),
    l3End: L3?.t1 ?? 107.06,
    l4: L4?.t0 ?? 107.18,
    something: wordT(L4, 'something', 107.6),
    smarter: wordT(L4, 'smarter', 107.96),
    searching: wordT(L4, 'searching', 108.4),
    then: wordT(L4, 'Then', 108.84),
    first: wordT(L4, 'first', 109.24),
    thing: wordT(L4, 'thing', 109.46),
    find: wordT(L4, 'find', 110.04),
    l4End: L4?.t1 ?? 110.34,
    l5: L5?.t0 ?? 110.58,
    rule: wordT(L5, 'rule', 110.9),
    give: wordT(L5, 'give', 111.3),
    ai: wordT(L5, 'AI', 111.8),
    login: wordT(L5, 'login', 112.54),
    screen: wordT(L5, 'screen', 112.9),
    that: wordT(L5, 'that', 113.38),
    l5End: L5?.t1 ?? 113.68,
    l6: L6?.t0 ?? 113.76,
    smarter6: wordT(L6, 'smarter', 114.12),
    wait: wordT(L6, 'Wait', 114.6),
    humans: wordT(L6, 'humans', 114.96),
    looking: wordT(L6, 'looking', 115.86),
    crack: wordT(L6, 'crack', 116.6),
    l6End: L6?.t1 ?? 116.9,
    l7: L7?.t0 ?? 117.02,
    twentySix: wordT(L7, 'twenty-six', 117.44),
    ais: wordT(L7, 'AIs', 118.56),
    test: wordT(L7, 'test', 119.08),
    sealed: wordT(L7, 'sealed', 119.5),
    tight: wordT(L7, 'tight', 119.92),
    l7End: L7?.t1 ?? 120.22,
    l8: L8?.t0 ?? 120.36,
    hole: wordT(L8, 'hole', 120.74),
    nobody: wordT(L8, 'nobody', 120.98),
    knew: wordT(L8, 'knew', 121.56),
    hacked: wordT(L8, 'hacked', 122.38),
    way: wordT(L8, 'way', 122.8),
    outside: wordT(L8, 'outside', 123.02),
    outsideEnd: wordEnd(L8, 'outside', 123.7),
    l8End: L8?.t1 ?? 123.7,
  };
}
export type V3Times = ReturnType<typeof v3Times>;
