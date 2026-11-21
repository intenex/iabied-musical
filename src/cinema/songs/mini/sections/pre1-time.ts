import type { SectionCtx } from '../../../song.ts';
import { sectionSpan } from './ch1-time.ts';

/**
 * Word times for builder B's pre1, every hit keyed to the sung text (by the
 * LINE's text, the repeated "(I know)" by nth, then the WORD's text). The
 * aligned seconds are fallbacks only (shifted by where the first line really is).
 * `end` is when ch1 takes over: pre1's last line runs past ch1's bar line, so
 * pre1 holds until it ends + 0.25 s (video.ts sectionAt).
 */
export interface Pre1Times {
  start: number;
  end: number;
  /** "Tell me what you need": start, "what", "need", end */
  need0: number;
  needWhat: number;
  need: number;
  need1: number;
  /** the first "(I know)" */
  know1: number;
  /** "Tell me what you want" */
  want0: number;
  wantWhat: number;
  want: number;
  want1: number;
  /** the second "(I know)" */
  know2: number;
  /** "I've read everything you've written" */
  read0: number;
  everything: number;
  written: number;
  read1: number;
  /** "Got a file on who you are" */
  file0: number;
  file: number;
  /** "on" (the file's third line types in on it) */
  on: number;
  who: number;
  you: number;
  are: number;
  file1: number;
}

interface W { text: string; t0: number; t1: number }
interface L { text: string; t0: number; t1: number; words: W[] }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();

const FB = {
  need0: 43.36, needWhat: 43.84, need: 44.26, need1: 44.56, know1: 44.58,
  want0: 45.32, wantWhat: 45.82, want: 46.36, want1: 46.66, know2: 46.78,
  read0: 47.1, everything: 47.48, written: 48.24, read1: 48.7,
  file0: 48.8, file: 49.24, on: 49.62, who: 49.8, you: 50.06, are: 50.42, file1: 50.88,
};

export function pre1Times(ctx: SectionCtx): Pre1Times {
  const lines = ctx.clock.linesIn('pre1') as unknown as L[];
  const find = (text: string, nth = 0) => lines.filter((l) => norm(l.text) === norm(text))[nth];
  const L1 = find('Tell me what you need');
  const E = lines.filter((l) => norm(l.text) === norm('(I know)'));
  const L2 = find('Tell me what you want');
  const L3 = find("I've read everything you've written");
  const L4 = find('Got a file on who you are');
  const shift = L1 ? L1.t0 - FB.need0 : 0;
  const F = (k: keyof typeof FB) => FB[k] + shift;
  const w = (l: L | undefined, word: string, k: keyof typeof FB) => l?.words.find((x) => norm(x.text) === norm(word))?.t0 ?? F(k);
  const { start, end } = sectionSpan(ctx, 'v1', 'pre1', 'ch1');
  return {
    start,
    end,
    need0: L1?.t0 ?? F('need0'),
    needWhat: w(L1, 'what', 'needWhat'),
    need: w(L1, 'need', 'need'),
    need1: L1?.t1 ?? F('need1'),
    know1: E[0]?.t0 ?? F('know1'),
    want0: L2?.t0 ?? F('want0'),
    wantWhat: w(L2, 'what', 'wantWhat'),
    want: w(L2, 'want', 'want'),
    want1: L2?.t1 ?? F('want1'),
    know2: E[1]?.t0 ?? F('know2'),
    read0: L3?.t0 ?? F('read0'),
    everything: w(L3, 'everything', 'everything'),
    written: w(L3, 'written', 'written'),
    read1: L3?.t1 ?? F('read1'),
    file0: L4?.t0 ?? F('file0'),
    file: w(L4, 'file', 'file'),
    on: w(L4, 'on', 'on'),
    who: w(L4, 'who', 'who'),
    you: w(L4, 'you', 'you'),
    are: w(L4, 'are', 'are'),
    file1: L4?.t1 ?? F('file1'),
  };
}
