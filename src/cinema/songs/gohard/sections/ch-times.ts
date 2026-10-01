import type { SectionCtx } from '../../../song.ts';
import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * CHORUS WORD TIMES (builder B): every hit in the three choruses keys to an
 * aligned lyric word, found BY TEXT (lines by their opening words, words by
 * their text, repeated words by order). The seconds below are only a safety
 * net for a word the aligner lost; they never drive a hit on their own.
 *
 * FB_LINE: seconds from the chorus's first sung word to each line's first word.
 * FB_WORD: seconds from the line's first word to each word (measured on ch1).
 */
export const FB_LINE = { l1: 0, l2: 2.68, l3: 5.88, l4: 9.12, l5: 11.53, l6: 16.82 };
export const FB_WORD = {
  l1: { want: 0.76, it: 1.34, wants: 1.46 },
  l2: { doesnt: 0.56, care: 0.9, it: 1.5, wants: 1.62 },
  l3: { queen: 0.48, sets: 0.86, trap: 1.2, finds: 1.56, gap: 1.96, takes: 2.14, game: 2.5, end: 2.8 },
  l4: { what: 0.62, want: 0.9, same: 1.42, end: 1.72 },
  l5: { went: 0.14, hard: 0.34, echo: 1.06, it2: 2.92, went2: 3.12, hard2: 3.26, echo2: 3.88, end: 4.41 },
  l6: { inside: 0.4, test: 0.98, it: 3.26, went: 3.4, hard: 3.72, end: 4.25 },
};
/** the section opens this long before its first word when it's pulled in (matches video.ts sectionAt) */
export const PULL_LEAD = 0.12;
/** a held-back section keeps the screen this long after its last line (matches video.ts sectionAt) */
export const HOLD_TAIL = 0.25;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/'/g, '').replace(/\s+/g, ' ').trim();

/** t0 of the k-th word of line l whose text starts with `word` (fallback fb) */
export function wt(l: TimedLine | undefined, word: string, fb: number, k = 0) {
  if (!l) return fb;
  const m = l.words.filter((w) => norm(w.text).startsWith(word));
  return m[k]?.t0 ?? fb;
}
/** t1 of the last word of a line */
export const lineEnd = (l: TimedLine | undefined, fb: number) => (l ? l.words[l.words.length - 1]?.t1 ?? l.t1 : fb);

export interface CT {
  /** 0 = ch1, 1 = ch2, 2 = ch3 */
  v: 0 | 1 | 2;
  id: string;
  /** when this chorus takes the screen and gives it up (pull-in / hold-back as video.ts) */
  start: number;
  end: number;
  lines: TimedLine[];
  // "Call it what you want (it wants)"
  call1: number;
  want1: number;
  itw1: number;
  wants1: number;
  // "Say it doesn't care (it wants)"
  say: number;
  doesnt: number;
  care: number;
  itw2: number;
  wants2: number;
  // "Guards the queen, sets the trap, finds the gap, takes the game"
  guards: number;
  queen: number;
  sets: number;
  trap: number;
  finds: number;
  gap: number;
  takes: number;
  game: number;
  l3end: number;
  // "Call it what you want, it's the same"
  call4: number;
  what4: number;
  want4: number;
  same: number;
  l4end: number;
  // "It went hard (hard), it went hard (hard)"
  it5: number;
  went5: number;
  hard5: number;
  echo5: number;
  it5b: number;
  went5b: number;
  hard5b: number;
  echo5b: number;
  l5end: number;
  // "Locked inside a test, it went hard"
  locked: number;
  inside: number;
  test: number;
  it6: number;
  went6: number;
  hard6: number;
  l6end: number;
}

export function timesFor(ctx: SectionCtx): CT {
  const c = ctx.clock;
  const id = ctx.id;
  const v = (id === 'ch1' ? 0 : id === 'ch2' ? 1 : 2) as 0 | 1 | 2;
  const lines = c
    .linesIn(id)
    .slice()
    .sort((a, b) => (a.words[0]?.t0 ?? a.t0) - (b.words[0]?.t0 ?? b.t0));
  const all = (txt: string) => lines.filter((l) => norm(l.text).startsWith(txt));
  const [r0, r1] = c.range(id);
  const L1 = all('call it what you want')[0];
  const first = L1?.words[0]?.t0 ?? lines[0]?.t0 ?? r0 + 1;
  const F = (k: keyof typeof FB_LINE) => first + FB_LINE[k];
  const L2 = all('say it doesnt care')[0];
  const L3 = all('guards the queen')[0];
  const L4 = all('call it what you want')[1];
  const L5 = all('it went hard')[0];
  const L6 = all('locked inside a test')[0];
  const s = (l: TimedLine | undefined, fb: number) => l?.words[0]?.t0 ?? fb;
  const t1 = s(L1, F('l1'));
  const t2 = s(L2, F('l2'));
  const t3 = s(L3, F('l3'));
  const t4 = s(L4, F('l4'));
  const t5 = s(L5, F('l5'));
  const t6 = s(L6, F('l6'));
  const W = FB_WORD;
  const last = lines[lines.length - 1];
  const start = Math.min(r0, first - PULL_LEAD);
  const end = Math.max(r1, last ? lineEnd(last, r1) + HOLD_TAIL : r1);
  const it5 = t5;
  const went5 = wt(L5, 'went', t5 + W.l5.went);
  const hard5 = wt(L5, 'hard', t5 + W.l5.hard);
  const echo5 = wt(L5, 'hard', t5 + W.l5.echo, 1);
  const it5b = wt(L5, 'it', t5 + W.l5.it2, 1);
  const went5b = wt(L5, 'went', t5 + W.l5.went2, 1);
  const hard5b = wt(L5, 'hard', t5 + W.l5.hard2, 2);
  const echo5b = wt(L5, 'hard', t5 + W.l5.echo2, 3);
  return {
    v,
    id,
    start,
    end,
    lines,
    call1: t1,
    want1: wt(L1, 'want', t1 + W.l1.want),
    itw1: wt(L1, 'it', t1 + W.l1.it, 1),
    wants1: wt(L1, 'wants', t1 + W.l1.wants),
    say: t2,
    doesnt: wt(L2, 'doesnt', t2 + W.l2.doesnt),
    care: wt(L2, 'care', t2 + W.l2.care),
    itw2: wt(L2, 'it', t2 + W.l2.it, 1),
    wants2: wt(L2, 'wants', t2 + W.l2.wants),
    guards: t3,
    queen: wt(L3, 'queen', t3 + W.l3.queen),
    sets: wt(L3, 'sets', t3 + W.l3.sets),
    trap: wt(L3, 'trap', t3 + W.l3.trap),
    finds: wt(L3, 'finds', t3 + W.l3.finds),
    gap: wt(L3, 'gap', t3 + W.l3.gap),
    takes: wt(L3, 'takes', t3 + W.l3.takes),
    game: wt(L3, 'game', t3 + W.l3.game),
    l3end: lineEnd(L3, t3 + W.l3.end),
    call4: t4,
    what4: wt(L4, 'what', t4 + W.l4.what),
    want4: wt(L4, 'want', t4 + W.l4.want),
    same: wt(L4, 'same', t4 + W.l4.same),
    l4end: lineEnd(L4, t4 + W.l4.end),
    it5,
    went5,
    hard5,
    echo5,
    it5b,
    went5b,
    hard5b,
    echo5b,
    l5end: lineEnd(L5, t5 + W.l5.end),
    locked: t6,
    inside: wt(L6, 'inside', t6 + W.l6.inside),
    test: wt(L6, 'test', t6 + W.l6.test),
    it6: wt(L6, 'it', t6 + W.l6.it),
    went6: wt(L6, 'went', t6 + W.l6.went),
    hard6: wt(L6, 'hard', t6 + W.l6.hard),
    l6end: lineEnd(L6, t6 + W.l6.end),
  };
}
