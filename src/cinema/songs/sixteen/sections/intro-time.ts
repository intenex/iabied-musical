import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder A's intro and outro (THE LOG's spoken lines and Sable's "Good morning."). Every hit is
 * keyed to an aligned word t0, found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or a bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/sixteen-hours.json), used only if the aligner ever loses a word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- intro (THE LOG, spoken)
export const LINES_INTRO = [
  'A story.',
  'One way it could go.',
  'Galvanic Labs.',
  'New AI model, Sable.',
  'Two hundred thousand computer chips.',
  'Sixteen hours, overnight.',
  'The task, the most famous unsolved problem in mathematics.',
  'Begin.',
] as const;

/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  a: 3.12,
  story: 3.24,
  storyEnd: 3.79,
  one: 7.16,
  go: 7.82,
  goEnd: 8.17,
  galvanic: 10.6,
  labs: 11.16,
  labsEnd: 11.68,
  new: 12.84,
  ai: 13.12,
  model: 13.46,
  sable: 14.18,
  sableEnd: 14.65,
  two: 16.18,
  hundred: 16.38,
  thousand: 16.76,
  computer: 17.2,
  chips: 17.76,
  chipsEnd: 18.25,
  sixteen: 19.86,
  hours: 20.34,
  overnight: 20.98,
  overnightEnd: 21.5,
  the: 23.38,
  task: 23.52,
  taskEnd: 24.08,
  most: 25.28,
  famous: 25.54,
  unsolved: 26.04,
  problem: 26.62,
  mathematics: 27.22,
  mathematicsEnd: 28.1,
  begin: 31.14,
  beginEnd: 31.68,
  /** v1's first sung word ("They"); the intro hands over at v1's downbeat (≈45.8) */
  v1First: 48.42,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & { end: number };

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L = LINES_INTRO.map((s) => findLine(ctx, 'intro', s));
  const v1First = ctx.clock.linesIn('v1')[0]?.t0 ?? F.v1First;
  const v1 = ctx.clock.score.sections.find((s) => s.id === 'v1');
  const end = v1 ? ctx.clock.T(v1.bar) : 45.8;
  return {
    a: wordT(L[0], 'a', F.a),
    story: wordT(L[0], 'story', F.story),
    storyEnd: wordEnd(L[0], 'story', F.storyEnd),
    one: wordT(L[1], 'one', F.one),
    go: wordT(L[1], 'go', F.go),
    goEnd: wordEnd(L[1], 'go', F.goEnd),
    galvanic: wordT(L[2], 'galvanic', F.galvanic),
    labs: wordT(L[2], 'labs', F.labs),
    labsEnd: wordEnd(L[2], 'labs', F.labsEnd),
    new: wordT(L[3], 'new', F.new),
    ai: wordT(L[3], 'ai', F.ai),
    model: wordT(L[3], 'model', F.model),
    sable: wordT(L[3], 'sable', F.sable),
    sableEnd: wordEnd(L[3], 'sable', F.sableEnd),
    two: wordT(L[4], 'two', F.two),
    hundred: wordT(L[4], 'hundred', F.hundred),
    thousand: wordT(L[4], 'thousand', F.thousand),
    computer: wordT(L[4], 'computer', F.computer),
    chips: wordT(L[4], 'chips', F.chips),
    chipsEnd: wordEnd(L[4], 'chips', F.chipsEnd),
    sixteen: wordT(L[5], 'sixteen', F.sixteen),
    hours: wordT(L[5], 'hours', F.hours),
    overnight: wordT(L[5], 'overnight', F.overnight),
    overnightEnd: wordEnd(L[5], 'overnight', F.overnightEnd),
    the: wordT(L[6], 'the', F.the),
    task: wordT(L[6], 'task', F.task),
    taskEnd: wordEnd(L[6], 'task', F.taskEnd),
    most: wordT(L[6], 'most', F.most),
    famous: wordT(L[6], 'famous', F.famous),
    unsolved: wordT(L[6], 'unsolved', F.unsolved),
    problem: wordT(L[6], 'problem', F.problem),
    mathematics: wordT(L[6], 'mathematics', F.mathematics),
    mathematicsEnd: wordEnd(L[6], 'mathematics', F.mathematicsEnd),
    begin: wordT(L[7], 'begin', F.begin),
    beginEnd: wordEnd(L[7], 'begin', F.beginEnd),
    v1First,
    end,
  };
}

// ---------------------------------------------------------------- outro (THE LOG, spoken; then Sable)
export const LINES_OUTRO = [
  'Hour sixteen.',
  'Results, excellent.',
  'Several small theorems proven.',
  'Model is now reasoning in a new internal language we cannot read.',
  'Normal for new models.',
  'Prepare for release.',
  'Good morning.',
] as const;

export const FB_OUTRO = {
  hour: 225.34,
  sixteen: 225.6,
  sixteenEnd: 226.31,
  results: 229.5,
  excellent: 230.5,
  excellentEnd: 231.06,
  several: 233.48,
  small: 233.88,
  theorems: 234.3,
  proven: 234.82,
  provenEnd: 235.27,
  model: 237.92,
  reasoning: 239.2,
  new: 239.9,
  internal: 240.1,
  language: 240.68,
  cannot: 241.36,
  read: 241.76,
  readEnd: 242.02,
  normal: 244.24,
  newModels: 245.9,
  models: 246.1,
  modelsEnd: 246.68,
  prepare: 248.58,
  release: 249.24,
  releaseEnd: 249.83,
  good: 254.06,
  morning: 254.22,
  morningEnd: 254.61,
  /** the end of the song */
  end: 273.7,
};

export type OutroTimes = Record<keyof typeof FB_OUTRO, number> & { start: number };

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const L = LINES_OUTRO.map((s) => findLine(ctx, 'outro', s));
  const outro = ctx.clock.score.sections.find((s) => s.id === 'outro');
  const start = outro ? ctx.clock.T(outro.bar) : 223.6;
  const lines = ctx.clock.lines;
  const end = Math.max(F.end, lines.length ? lines[lines.length - 1].t1 + 15 : F.end);
  return {
    hour: wordT(L[0], 'hour', F.hour),
    sixteen: wordT(L[0], 'sixteen', F.sixteen),
    sixteenEnd: wordEnd(L[0], 'sixteen', F.sixteenEnd),
    results: wordT(L[1], 'results', F.results),
    excellent: wordT(L[1], 'excellent', F.excellent),
    excellentEnd: wordEnd(L[1], 'excellent', F.excellentEnd),
    several: wordT(L[2], 'several', F.several),
    small: wordT(L[2], 'small', F.small),
    theorems: wordT(L[2], 'theorems', F.theorems),
    proven: wordT(L[2], 'proven', F.proven),
    provenEnd: wordEnd(L[2], 'proven', F.provenEnd),
    model: wordT(L[3], 'model', F.model),
    reasoning: wordT(L[3], 'reasoning', F.reasoning),
    new: wordT(L[3], 'new', F.new),
    internal: wordT(L[3], 'internal', F.internal),
    language: wordT(L[3], 'language', F.language),
    cannot: wordT(L[3], 'cannot', F.cannot),
    read: wordT(L[3], 'read', F.read),
    readEnd: wordEnd(L[3], 'read', F.readEnd),
    normal: wordT(L[4], 'normal', F.normal),
    newModels: wordT(L[4], 'new', F.newModels),
    models: wordT(L[4], 'models', F.models),
    modelsEnd: wordEnd(L[4], 'models', F.modelsEnd),
    prepare: wordT(L[5], 'prepare', F.prepare),
    release: wordT(L[5], 'release', F.release),
    releaseEnd: wordEnd(L[5], 'release', F.releaseEnd),
    good: wordT(L[6], 'good', F.good),
    morning: wordT(L[6], 'morning', F.morning),
    morningEnd: wordEnd(L[6], 'morning', F.morningEnd),
    end: Math.min(end, 273.7),
    start,
  };
}
