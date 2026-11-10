import type { SectionCtx } from '../../../song.ts';

/**
 * FINAL + OUTRO word times (builder E). Every hit keys to an aligned word, found by the LINE's text (the n-th line
 * with that text in the section) and then the WORD's text (letters only, case ignored; the k-th match when a word
 * repeats), never by index or a bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/lead-into-gold.json), used only if the aligner loses a word. Section edges come from the timing's
 * section table via the clock (sec(id) / T(bar)).
 *
 * FINAL (173.55–196.28), strict call and response:
 *   F1 (brother) "If I don't go, then someone will!"                      If 174.22 · go 174.98 · someone 175.98 · will 176.60–177.17
 *   F2 (sister)  "There is no winner but Death!"                          There 177.82 · winner 178.42 · Death 179.24–180.15
 *   F3 (brother) "Somebody worse, with half my skill!"                    Somebody 180.84 · worse 181.46 · half 182.28 · skill 182.98–183.55
 *   F4 (sister)  "There is no winner but Death!"                          There 184.28 · winner 184.88 · Death 185.68–186.44
 *   F5 (brother) "With the gold we'll feed the hungry, we'll cure every ill!"  feed 187.72 · hungry 188.06 · cure 188.86 · ill 189.64–189.97
 *   F6 (sister)  "You don't know how! You only hope!"                     You 189.98 · how 190.52 · hope 191.32–191.64
 *   F7 (both)    "There is no winner but Death"                           There 192.38 · winner 193.00 · Death 193.78–194.14
 * OUTRO (196.28–227.6), the sister alone:
 *   O1 "Lead can turn to gold, with atom smashers, at a cost far more than it's worth"
 *        Lead 197.20 · gold 199.06 · with 200.58 · atom 200.84 · smashers 201.34–202.23 · cost 203.06 · far 203.68 · worth 205.14–205.50
 *   O2 "You didn't fail from one mistake"                                  You 206.64 · mistake 208.52–209.36
 *   O3 "You were never close"                                              You 210.78 · never 211.24 · close 211.66–212.42
 *   O4 "You only thought you were"                                         You 213.94 · thought 214.44 · were 214.98–215.38
 *   O5 "And neither are they."                                             And 218.06 · neither 218.64 · they 221.04–222.26
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

export const FINAL_LINES = {
  F1: "If I don't go, then someone will!",
  F2: 'There is no winner but Death!',
  F3: 'Somebody worse, with half my skill!',
  F4: 'There is no winner but Death!',
  F5: "With the gold we'll feed the hungry, we'll cure every ill!",
  F6: "You don't know how! You only hope!",
  F7: 'There is no winner but Death',
};
export const OUTRO_LINES = {
  O1: "Lead can turn to gold, with atom smashers, at a cost far more than it's worth",
  O2: "You didn't fail from one mistake",
  O3: 'You were never close',
  O4: 'You only thought you were',
  O5: 'And neither are they.',
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  finalStart: 173.55, outroStart: 196.28, end: 227.6,
  if: 174.22, go: 174.98, someone: 175.98, will: 176.6, willEnd: 177.17,
  there1: 177.82, winner1: 178.42, death1: 179.24, death1End: 180.15,
  somebody: 180.84, worse: 181.46, half: 182.28, skill: 182.98, skillEnd: 183.55,
  there2: 184.28, winner2: 184.88, death2: 185.68, death2End: 186.44,
  with: 186.9, feed: 187.72, hungry: 188.06, cure: 188.86, ill: 189.64, illEnd: 189.97,
  you: 189.98, how: 190.52, hope: 191.32, hopeEnd: 191.64,
  there3: 192.38, winner3: 193.0, death3: 193.78, death3End: 194.14,
  lead: 197.2, gold: 199.06, withO: 200.58, atom: 200.84, smashers: 201.34, smashersEnd: 202.23, cost: 203.06, far: 203.68, worth: 205.14, worthEnd: 205.5,
  didnt: 206.64, mistake: 208.52, mistakeEnd: 209.36,
  were: 210.78, never: 211.24, close: 211.66, closeEnd: 212.42,
  only: 213.94, thought: 214.44, wereEnd: 215.38,
  and: 218.06, neither: 218.64, they: 221.04, theyEnd: 222.26,
};
export type ETimes = typeof FB;

/** the n-th line of section `id` whose text matches `text` (punctuation and case ignored) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  return line?.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** every time the final and the outro key to (song seconds) */
export function eTimes(ctx: SectionCtx): ETimes {
  const c = ctx.clock;
  const secT = (id: string, fb: number) => {
    try {
      return c.T(c.sec(id).bar);
    } catch {
      return fb;
    }
  };
  const L = (id: string, text: string, nth = 0) => findLine(ctx, id, text, nth);
  const f1 = L('final', FINAL_LINES.F1), f2 = L('final', FINAL_LINES.F2, 0), f3 = L('final', FINAL_LINES.F3);
  const f4 = L('final', FINAL_LINES.F4, 1), f5 = L('final', FINAL_LINES.F5), f6 = L('final', FINAL_LINES.F6), f7 = L('final', FINAL_LINES.F7, 2);
  const o1 = L('outro', OUTRO_LINES.O1), o2 = L('outro', OUTRO_LINES.O2), o3 = L('outro', OUTRO_LINES.O3), o4 = L('outro', OUTRO_LINES.O4), o5 = L('outro', OUTRO_LINES.O5);
  return {
    finalStart: secT('final', FB.finalStart),
    outroStart: secT('outro', FB.outroStart),
    end: FB.end,
    if: wordT(f1, 'If', FB.if), go: wordT(f1, 'go', FB.go), someone: wordT(f1, 'someone', FB.someone), will: wordT(f1, 'will', FB.will), willEnd: wordEnd(f1, 'will', FB.willEnd),
    there1: wordT(f2, 'There', FB.there1), winner1: wordT(f2, 'winner', FB.winner1), death1: wordT(f2, 'Death', FB.death1), death1End: wordEnd(f2, 'Death', FB.death1End),
    somebody: wordT(f3, 'Somebody', FB.somebody), worse: wordT(f3, 'worse', FB.worse), half: wordT(f3, 'half', FB.half), skill: wordT(f3, 'skill', FB.skill), skillEnd: wordEnd(f3, 'skill', FB.skillEnd),
    there2: wordT(f4, 'There', FB.there2), winner2: wordT(f4, 'winner', FB.winner2), death2: wordT(f4, 'Death', FB.death2), death2End: wordEnd(f4, 'Death', FB.death2End),
    with: wordT(f5, 'With', FB.with), feed: wordT(f5, 'feed', FB.feed), hungry: wordT(f5, 'hungry', FB.hungry), cure: wordT(f5, 'cure', FB.cure), ill: wordT(f5, 'ill', FB.ill), illEnd: wordEnd(f5, 'ill', FB.illEnd),
    you: wordT(f6, 'You', FB.you), how: wordT(f6, 'how', FB.how), hope: wordT(f6, 'hope', FB.hope), hopeEnd: wordEnd(f6, 'hope', FB.hopeEnd),
    there3: wordT(f7, 'There', FB.there3), winner3: wordT(f7, 'winner', FB.winner3), death3: wordT(f7, 'Death', FB.death3), death3End: wordEnd(f7, 'Death', FB.death3End),
    lead: wordT(o1, 'Lead', FB.lead), gold: wordT(o1, 'gold', FB.gold), withO: wordT(o1, 'with', FB.withO), atom: wordT(o1, 'atom', FB.atom), smashers: wordT(o1, 'smashers', FB.smashers), smashersEnd: wordEnd(o1, 'smashers', FB.smashersEnd),
    cost: wordT(o1, 'cost', FB.cost), far: wordT(o1, 'far', FB.far), worth: wordT(o1, 'worth', FB.worth), worthEnd: wordEnd(o1, 'worth', FB.worthEnd),
    didnt: wordT(o2, "didn't", FB.didnt), mistake: wordT(o2, 'mistake', FB.mistake), mistakeEnd: wordEnd(o2, 'mistake', FB.mistakeEnd),
    were: wordT(o3, 'You', FB.were), never: wordT(o3, 'never', FB.never), close: wordT(o3, 'close', FB.close), closeEnd: wordEnd(o3, 'close', FB.closeEnd),
    only: wordT(o4, 'You', FB.only), thought: wordT(o4, 'thought', FB.thought), wereEnd: wordEnd(o4, 'were', FB.wereEnd),
    and: wordT(o5, 'And', FB.and), neither: wordT(o5, 'neither', FB.neither), they: wordT(o5, 'they', FB.they), theyEnd: wordEnd(o5, 'they', FB.theyEnd),
  };
}

/** the length (characters) of the newest line on screen at t (a line shows from 0.4 s before its first word): a
 *  section's lyrics() uses it to drop a high scroll a little when the line wraps to two rows, so it stays in frame */
export function lineLenAt(ctx: SectionCtx, t: number) {
  let n = 0;
  for (const l of ctx.clock.lines as Line[]) if (l.words?.length && t >= l.words[0].t0 - 0.4 && t <= l.t1 + 0.7) n = l.text.length;
  return n;
}

/** which final line is being sung (or about to be) at t: 'B' the brother, 'S' the sister, 'C' both; by the hand-over
 *  midpoints (the call and response's lyric placement and camera follow it) */
export function singerAt(T: ETimes, t: number): 'B' | 'S' | 'C' {
  const mid = (a: number, b: number) => (a + b) / 2;
  if (t < mid(T.willEnd, T.there1)) return 'B';
  if (t < mid(T.death1End, T.somebody)) return 'S';
  if (t < mid(T.skillEnd, T.there2)) return 'B';
  if (t < mid(T.death2End, T.with)) return 'S';
  if (t < T.illEnd) return 'B';
  if (t < mid(T.hopeEnd, T.there3)) return 'S';
  return 'C';
}
