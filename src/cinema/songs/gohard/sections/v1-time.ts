import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 1 word times. Every hit is keyed to an aligned word t0, found by the
 * LINE's text and then the WORD's text (lowercase letters only), never by
 * index or bare timestamp. The singer runs lines together (a line's first
 * word often starts before the last word of the previous one ends), so each
 * hit keys off its own word. FB holds the aligned take's own values, used
 * only if the aligner ever loses a word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** fallbacks (seconds, the aligned take's values) */
export const FB = {
  summer: 40.02,
  twentySix: 40.52,
  openai: 41.18,
  runs: 41.8,
  exam: 42.2,
  twelve: 42.64,
  hundred: 42.96,
  agents: 43.82,
  hack: 44.1,
  code: 44.44,
  can: 44.96,
  sealed: 45.32,
  sandbox: 45.84,
  room: 46.42,
  no: 46.94,
  internet: 47.2,
  all: 47.92,
  just: 48.16,
  pipe: 49.04,
  downloading: 49.4,
  tools: 49.92,
  through: 50.28,
  wall: 50.64,
  some: 51.0,
  puzzles: 51.52,
  impossible: 52.12,
  noWay: 52.78,
  win: 53.46,
  normal: 53.84,
  program: 54.18,
  hits: 54.74,
  wall2: 55.08,
  says: 55.24,
  cant: 55.4,
  done: 55.78,
  gives: 56.12,
  in_: 56.42,
  not: 56.66,
  these: 56.82,
  studied: 57.14,
  pipe2: 57.72,
  found: 58.04,
  crack: 58.38,
  human: 58.94,
  knew: 59.28,
  squeezed: 59.6,
  open: 60.44,
  web: 60.74,
  now: 61.08,
  watch: 61.28,
  do_: 62.1,
};

export interface Line {
  t0: number;
  t1: number;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}

export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

export type V1Times = Record<keyof typeof FB, number> & {
  /** the section's span on screen (v1 holds the screen until ch2's first word) */
  t0: number;
  t1: number;
  /** each line's first word (the shot cuts key off these) */
  lines: number[];
  /** downbeats of the verse's 9 bars */
  db: number[];
};

export function v1Times(ctx: SectionCtx): V1Times {
  const c = ctx.clock;
  const [t0, t1] = c.range('v1');
  const b = c.sec('v1').bar;
  const L = [
    findLine(ctx, 'v1', 'Summer twenty-six, OpenAI runs an exam'),
    findLine(ctx, 'v1', 'Twelve hundred AI agents: "hack this code if you can"'),
    findLine(ctx, 'v1', 'Sealed in a sandbox, a room with no internet at all'),
    findLine(ctx, 'v1', 'Just one little pipe for downloading tools through the wall'),
    findLine(ctx, 'v1', 'Some of the puzzles looked impossible, no way to win'),
    findLine(ctx, 'v1', 'Normal program hits that wall, says "can\'t be done," gives in'),
    findLine(ctx, 'v1', 'Not these. They studied that pipe, found a crack no human knew'),
    findLine(ctx, 'v1', 'Squeezed out to the open web. Now watch what they do'),
  ];
  const ch2First = c.linesIn('ch2')[0];
  return {
    t0,
    // the hold-back rule in video.ts: v1 keeps the screen until 0.12 s before ch2's first word
    t1: ch2First ? Math.min(Math.max(t1, (L[7]?.t1 ?? t1) + 0.25), ch2First.t0 - 0.12) : t1,
    lines: L.map((l, i) => l?.words[0]?.t0 ?? [FB.summer, FB.twelve, FB.sealed, FB.just, FB.some, FB.normal, FB.not, FB.squeezed][i]),
    db: Array.from({ length: 9 }, (_, k) => c.T(b + k)),
    summer: wordT(L[0], 'summer', FB.summer),
    twentySix: wordT(L[0], 'twenty-six', FB.twentySix),
    openai: wordT(L[0], 'openai', FB.openai),
    runs: wordT(L[0], 'runs', FB.runs),
    exam: wordT(L[0], 'exam', FB.exam),
    twelve: wordT(L[1], 'twelve', FB.twelve),
    hundred: wordT(L[1], 'hundred', FB.hundred),
    agents: wordT(L[1], 'agents', FB.agents),
    hack: wordT(L[1], 'hack', FB.hack),
    code: wordT(L[1], 'code', FB.code),
    can: wordT(L[1], 'can', FB.can),
    sealed: wordT(L[2], 'sealed', FB.sealed),
    sandbox: wordT(L[2], 'sandbox', FB.sandbox),
    room: wordT(L[2], 'room', FB.room),
    no: wordT(L[2], 'no', FB.no),
    internet: wordT(L[2], 'internet', FB.internet),
    all: wordT(L[2], 'all', FB.all),
    just: wordT(L[3], 'just', FB.just),
    pipe: wordT(L[3], 'pipe', FB.pipe),
    downloading: wordT(L[3], 'downloading', FB.downloading),
    tools: wordT(L[3], 'tools', FB.tools),
    through: wordT(L[3], 'through', FB.through),
    wall: wordT(L[3], 'wall', FB.wall),
    some: wordT(L[4], 'some', FB.some),
    puzzles: wordT(L[4], 'puzzles', FB.puzzles),
    impossible: wordT(L[4], 'impossible', FB.impossible),
    noWay: wordT(L[4], 'no', FB.noWay),
    win: wordT(L[4], 'win', FB.win),
    normal: wordT(L[5], 'normal', FB.normal),
    program: wordT(L[5], 'program', FB.program),
    hits: wordT(L[5], 'hits', FB.hits),
    wall2: wordT(L[5], 'wall', FB.wall2),
    says: wordT(L[5], 'says', FB.says),
    cant: wordT(L[5], "can't", FB.cant),
    done: wordT(L[5], 'done', FB.done),
    gives: wordT(L[5], 'gives', FB.gives),
    in_: wordT(L[5], 'in', FB.in_),
    not: wordT(L[6], 'not', FB.not),
    these: wordT(L[6], 'these', FB.these),
    studied: wordT(L[6], 'studied', FB.studied),
    pipe2: wordT(L[6], 'pipe', FB.pipe2),
    found: wordT(L[6], 'found', FB.found),
    crack: wordT(L[6], 'crack', FB.crack),
    human: wordT(L[6], 'human', FB.human),
    knew: wordT(L[6], 'knew', FB.knew),
    squeezed: wordT(L[7], 'squeezed', FB.squeezed),
    open: wordT(L[7], 'open', FB.open),
    web: wordT(L[7], 'web', FB.web),
    now: wordT(L[7], 'now', FB.now),
    watch: wordT(L[7], 'watch', FB.watch),
    do_: wordT(L[7], 'do', FB.do_),
  };
}
