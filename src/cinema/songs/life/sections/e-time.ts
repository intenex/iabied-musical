import type { SectionCtx } from '../../../song.ts';

/**
 * AI + FINAL + OUTRO word times (builder E). Every hit keys to an aligned word, found by the LINE's text (the n-th line
 * with that text in the section: the final chorus sings "Where there's life, there's hope!" twice) and then the WORD's
 * text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare timestamp. FB values
 * are the aligned take's own seconds (public/timing/where-theres-life.json), used only if the aligner loses a word.
 * Section edges: video.ts sectionAt (ai waits for v2's held line, ≈71.67; the final switches on its downbeat 240.10,
 * the outro on 280.75; the end is 291.57).
 *
 * AI (the narrator, `lead`; on screen ≈71.67–86.94):
 *   A1 "Now they race to build AI smarter than us. Build it, and we die"
 *        Now 71.80 · race 72.64 · AI 73.76 · smarter 74.24 · us. 75.04 · Build 75.86 · it, 76.28 · die 77.52–77.84
 *   A2 "But nobody's built it yet, and we still get to decide"
 *        But 79.16 · nobody's 79.40 · built 80.66 · yet, 81.48 · still 82.54 · decide 83.88–85.15 (held)
 * FINAL (both with the full choir, `choir`; on screen 240.10–280.75; the key change's hit ≈239.0 is in D's prayer):
 *   F1 "Where there's life, there's hope!"          Where 241.86 · life, 242.78 · hope! 244.08–244.71
 *   F2 "Where there's breath, there's a choice!"    Where 244.92 · breath, 246.06 · choice! 247.40–248.67
 *      (the band drops out ≈244–250.5: voices alone)
 *   F3 "We can un-write a fate already written"     We 249.06 · un-write 249.58 · fate 250.12 · written 251.78–252.49
 *   F4 "If we lift up our voice!"                   If 252.50 · lift 252.88 · up 253.39 · voice! 254.58–255.23
 *   F5 "Where there's life, there's hope!" (2nd)    Where 255.24 · life, 256.22 · hope! 257.70–258.43
 *   F6 "It's not over, it's not done!"              It's 258.58 · not 258.96 · over, 259.48 · done! 261.18–262.13
 *   F7 "Rise to the occasion, humanity"             Rise 262.72 · occasion, 264.22 · humanity 266.04–269.21 (held;
 *      the band thins ≈264–271; a breath of silence ≈271–272.3)
 *   F8 "And win!"                                   And 272.40 · win! 273.38–276.24 (held over the band)
 * OUTRO (the narrator, whispered, `whisper`; on screen 280.75–291.57):
 *   O1 "And win."                                   And 280.92 · win. 282.06–283.33; one soft piano chord rings to 291.57
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

export const AI_LINES = {
  A1: 'Now they race to build AI smarter than us. Build it, and we die',
  A2: "But nobody's built it yet, and we still get to decide",
};
export const FINAL_LINES = {
  F1: "Where there's life, there's hope!",
  F2: "Where there's breath, there's a choice!",
  F3: 'We can un-write a fate already written',
  F4: 'If we lift up our voice!',
  F6: "It's not over, it's not done!",
  F7: 'Rise to the occasion, humanity',
  F8: 'And win!',
};
export const OUTRO_LINES = { O1: 'And win.' };

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  aiStart: 71.67, ch1Start: 86.94, finalStart: 240.1, outroStart: 280.75, end: 291.57,
  now: 71.8, race: 72.64, ai: 73.76, smarter: 74.24, us: 75.04, usEnd: 75.46, build: 75.86, it: 76.28, die: 77.52, dieEnd: 77.84,
  but: 79.16, nobodys: 79.4, built: 80.66, yet: 81.48, yetEnd: 81.81, still: 82.54, decide: 83.88, decideEnd: 85.15,
  where1: 241.86, life1: 242.78, hope1: 244.08, hope1End: 244.71,
  where2: 244.92, breath: 246.06, choice: 247.4, choiceEnd: 248.67,
  we3: 249.06, unwrite: 249.58, fate: 250.12, written: 251.78, writtenEnd: 252.49,
  if4: 252.5, lift: 252.88, up: 253.39, voice: 254.58, voiceEnd: 255.23,
  where5: 255.24, life5: 256.22, hope5: 257.7, hope5End: 258.43,
  its6: 258.58, not6: 258.96, over: 259.48, done: 261.18, doneEnd: 262.13,
  rise: 262.72, occasion: 264.22, humanity: 266.04, humanityEnd: 269.21,
  and8: 272.4, win8: 273.38, win8End: 276.24,
  and9: 280.92, win9: 282.06, win9End: 283.33,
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

const cache = new WeakMap<object, ETimes>();

/** every time the ai, final and outro sections key to (song seconds); cached per clock */
export function eTimes(ctx: SectionCtx): ETimes {
  const hit = cache.get(ctx.clock);
  if (hit) return hit;
  const c = ctx.clock;
  const A = AI_LINES, F = FINAL_LINES;
  const a1 = findLine(ctx, 'ai', A.A1), a2 = findLine(ctx, 'ai', A.A2);
  const f1 = findLine(ctx, 'final', F.F1, 0), f2 = findLine(ctx, 'final', F.F2), f3 = findLine(ctx, 'final', F.F3);
  const f4 = findLine(ctx, 'final', F.F4), f5 = findLine(ctx, 'final', F.F1, 1), f6 = findLine(ctx, 'final', F.F6);
  const f7 = findLine(ctx, 'final', F.F7), f8 = findLine(ctx, 'final', F.F8);
  const o1 = findLine(ctx, 'outro', OUTRO_LINES.O1);
  const bar = (id: string, fb: number) => {
    try {
      return c.T(c.sec(id).bar);
    } catch {
      return fb;
    }
  };
  const T: ETimes = {
    ...FB,
    aiStart: a1 ? a1.t0 - 0.13 : FB.aiStart,
    finalStart: bar('final', FB.finalStart),
    outroStart: bar('outro', FB.outroStart),
    now: wordT(a1, 'Now', FB.now), race: wordT(a1, 'race', FB.race), ai: wordT(a1, 'AI', FB.ai), smarter: wordT(a1, 'smarter', FB.smarter),
    us: wordT(a1, 'us.', FB.us), usEnd: wordEnd(a1, 'us.', FB.usEnd), build: wordT(a1, 'Build', FB.build, 1), it: wordT(a1, 'it,', FB.it),
    die: wordT(a1, 'die', FB.die), dieEnd: wordEnd(a1, 'die', FB.dieEnd),
    but: wordT(a2, 'But', FB.but), nobodys: wordT(a2, "nobody's", FB.nobodys), built: wordT(a2, 'built', FB.built), yet: wordT(a2, 'yet,', FB.yet),
    yetEnd: wordEnd(a2, 'yet,', FB.yetEnd), still: wordT(a2, 'still', FB.still), decide: wordT(a2, 'decide', FB.decide), decideEnd: wordEnd(a2, 'decide', FB.decideEnd),
    where1: wordT(f1, 'Where', FB.where1), life1: wordT(f1, 'life,', FB.life1), hope1: wordT(f1, 'hope!', FB.hope1), hope1End: wordEnd(f1, 'hope!', FB.hope1End),
    where2: wordT(f2, 'Where', FB.where2), breath: wordT(f2, 'breath,', FB.breath), choice: wordT(f2, 'choice!', FB.choice), choiceEnd: wordEnd(f2, 'choice!', FB.choiceEnd),
    we3: wordT(f3, 'We', FB.we3), unwrite: wordT(f3, 'un-write', FB.unwrite), fate: wordT(f3, 'fate', FB.fate), written: wordT(f3, 'written', FB.written),
    writtenEnd: wordEnd(f3, 'written', FB.writtenEnd),
    if4: wordT(f4, 'If', FB.if4), lift: wordT(f4, 'lift', FB.lift), up: wordT(f4, 'up', FB.up), voice: wordT(f4, 'voice!', FB.voice), voiceEnd: wordEnd(f4, 'voice!', FB.voiceEnd),
    where5: wordT(f5, 'Where', FB.where5), life5: wordT(f5, 'life,', FB.life5), hope5: wordT(f5, 'hope!', FB.hope5), hope5End: wordEnd(f5, 'hope!', FB.hope5End),
    its6: wordT(f6, "It's", FB.its6), not6: wordT(f6, 'not', FB.not6), over: wordT(f6, 'over,', FB.over), done: wordT(f6, 'done!', FB.done), doneEnd: wordEnd(f6, 'done!', FB.doneEnd),
    rise: wordT(f7, 'Rise', FB.rise), occasion: wordT(f7, 'occasion,', FB.occasion), humanity: wordT(f7, 'humanity', FB.humanity), humanityEnd: wordEnd(f7, 'humanity', FB.humanityEnd),
    and8: wordT(f8, 'And', FB.and8), win8: wordT(f8, 'win!', FB.win8), win8End: wordEnd(f8, 'win!', FB.win8End),
    and9: wordT(o1, 'And', FB.and9), win9: wordT(o1, 'win.', FB.win9), win9End: wordEnd(o1, 'win.', FB.win9End),
  };
  cache.set(ctx.clock, T);
  return T;
}
