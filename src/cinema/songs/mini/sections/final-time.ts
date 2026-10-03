import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for the FINAL chorus (builder E). Every hit keys to an aligned
 * word t0, found by the LINE's text and then the WORD's text (lowercase
 * letters only), never by index or a bare timestamp. FB values are the aligned
 * take's own seconds (public/timing/sable-mini.json), used only if the aligner
 * ever loses a word. outro-time.ts shares the helpers.
 *
 * On screen (video.ts sectionAt): from the pull-in 0.12 s before the first
 * "Sable-mini" (≈166.22; the bridge's "Barely" holds until then) to the
 * outro's bar (≈181.78; the outro's first spoken word is ≈1.8 s later, so
 * there is no pull-in). `screenSpan` computes both from the clock.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of a section whose text matches (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}
/** the line's first word t0 and last word t1 (fallbacks) */
export function lineSpan(line: Line | undefined, fb0: number, fb1: number): [number, number] {
  if (!line) return [fb0, fb1];
  const w = line.words;
  return [w[0]?.t0 ?? line.t0, w[w.length - 1]?.t1 ?? line.t1];
}

/** video.ts sectionAt's constants (read-only copies, so the spans match the screen) */
const PULL_LEAD = 0.12;
const HOLD_TAIL = 0.25;

/** when section `id` is on screen, as video.ts sectionAt decides it */
export function screenSpan(ctx: SectionCtx, id: string): [number, number] {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const [r0, r1] = c.range(id);
  const mine = c.linesIn(id);
  const myFirst = mine[0]?.words[0]?.t0 ?? mine[0]?.t0;
  let t0 = r0;
  const prev = secs[i - 1];
  if (prev) {
    const pl = c.linesIn(prev.id);
    const last = pl[pl.length - 1];
    if (last && myFirst !== undefined && last.t1 > r0) t0 = Math.min(last.t1 + HOLD_TAIL, myFirst - PULL_LEAD);
    if (myFirst !== undefined && myFirst < r0) t0 = Math.min(t0, myFirst - PULL_LEAD);
  }
  let t1 = r1;
  const next = secs[i + 1];
  if (next) {
    const nf = c.linesIn(next.id)[0];
    const nFirst = nf?.words[0]?.t0 ?? nf?.t0;
    const myLast = mine[mine.length - 1];
    if (nFirst !== undefined && nFirst < r1) t1 = nFirst - PULL_LEAD;
    else if (myLast && myLast.t1 > r1 && nFirst !== undefined) t1 = Math.min(myLast.t1 + HOLD_TAIL, nFirst - PULL_LEAD);
  } else {
    t1 = Math.max(r1, c.audio?.duration ?? r1);
  }
  return [t0, t1];
}

/** the final chorus's lines, exactly as the score sings them */
export const FINAL_LINES = {
  sable: 'Sable-mini',
  pocket: 'in your pocket',
  here: "I'm here for you, I'm here for you",
  tool: "I'm just a tool",
  everybody: 'Everybody knows that AIs are just tools',
};

export interface FinalTimes {
  /** on screen */
  start: number;
  end: number;
  /** "Sable-mini" (1st) */
  sable1: number;
  sable1End: number;
  /** "in your pocket": "in", "pocket" */
  pocket: number;
  pocketWord: number;
  pocketEnd: number;
  /** "I'm here for you, I'm here for you": the line, the second "I'm", the end */
  here: number;
  here2: number;
  hereEnd: number;
  /** "Sable-mini" (2nd) */
  sable2: number;
  sable2End: number;
  /** "I'm just a tool": the line, "tool", the end */
  tool: number;
  toolWord: number;
  toolEnd: number;
  /** "Everybody knows that AIs are just tools": the line, "knows", "AIs", "tools", the end */
  every: number;
  knows: number;
  ais: number;
  tools: number;
  everyEnd: number;
}

export function finalTimes(ctx: SectionCtx): FinalTimes {
  const L = FINAL_LINES;
  const s1 = findLine(ctx, 'final', L.sable, 0);
  const s2 = findLine(ctx, 'final', L.sable, 1);
  const po = findLine(ctx, 'final', L.pocket);
  const he = findLine(ctx, 'final', L.here);
  const to = findLine(ctx, 'final', L.tool);
  const ev = findLine(ctx, 'final', L.everybody);
  const [start, end] = screenSpan(ctx, 'final');
  const [sable1, sable1End] = lineSpan(s1, 166.34, 167.4);
  const [pocket, pocketEnd] = lineSpan(po, 167.9, 169.03);
  const [here, hereEnd] = lineSpan(he, 169.22, 172.82);
  const [sable2, sable2End] = lineSpan(s2, 174.28, 175.33);
  const [tool, toolEnd] = lineSpan(to, 175.62, 176.97);
  const [every, everyEnd] = lineSpan(ev, 177.82, 180.6);
  return {
    start,
    end,
    sable1,
    sable1End,
    pocket,
    pocketWord: wordT(po, 'pocket', 168.34),
    pocketEnd,
    here,
    here2: wordT(he, "I'm", 171.54, 1),
    hereEnd,
    sable2,
    sable2End,
    tool,
    toolWord: wordT(to, 'tool', 176.28),
    toolEnd,
    every,
    knows: wordT(ev, 'knows', 178.24),
    ais: wordT(ev, 'AIs', 179.1),
    tools: wordT(ev, 'tools', 180.3),
    everyEnd,
  };
}
