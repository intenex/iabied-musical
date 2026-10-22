import type { SectionCtx } from '../../../song.ts';

/**
 * FINAL + OUTRO word times (builder E). Every hit keys to an aligned word, found by the LINE's text (the n-th line
 * with that text in the section) and then the WORD's text (letters only, case ignored; the k-th match when a word
 * repeats), never by index or a bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/i-dont-want-to-be-alarmist.json, aligned on Suno's m4a), used only if the aligner loses a word.
 * Section edges come from the timing's section table via the clock (sec(id) / T(bar)).
 *
 * FINAL (on screen 173.98–207.50; live, in colour: the house is on fire), the crooner sung (lead), the barbershop (backing):
 *   L1 "I don't wanna be alarmin'"                         I 174.40 · alarmin' 175.56–176.34
 *   B1 "(no, no)"                                          (no, 176.98
 *   L2 "Wouldn't wanna make a scene"                       Wouldn't 177.88 · make 178.78 · scene 179.22–179.73
 *   B2 "(no, no)"                                          (no, 180.60
 *   L3 "Just a teeny chance the AI kills us, dears"        Just 181.44 · teeny 181.92 · AI 183.08 · kills 183.88 · dears 184.62–184.96
 *   L4 "Say ten percent, or twenty, or between"            Say 185.08 · ten 185.56 · twenty 186.60 · between 187.98–188.75
 *   L5 "I don't wanna be alarmin'"                         I 188.76 · alarmin' 190.02–190.72
 *   B3 "(no, no)"                                          (no, 191.44
 *   L6 "Wouldn't wanna sound absurd"                       Wouldn't 192.28 · sound 193.18 · absurd 193.60–194.79
 *   L7 "So I'll whisper that the house is on fire"         So 195.82 · whisper 196.40 · house 197.44 · fire 199.12–199.97
 *   L8 "In the calmest little words"                       In 202.08 · calmest 202.82 · little 204.88 · words 206.68–207.61
 * OUTRO (on screen 207.50–234.37; the fire curtain), the crooner spoken:
 *   O1 "Oh, and Midgley? He invented Freon, too!"          Oh 207.62 · Midgley 208.28 · Freon 209.80 · too 210.34–210.60
 *   O2 "The stuff that tore a hole in the ozone."          The 211.04 · tore 211.74 · hole 212.12 · ozone 212.68–213.09
 *   O3 "Took the whole world banning it to fix that one."  Took 213.82 · whole 214.14 · banning 214.84 · fix 215.48 · one 216.02–216.15
 *   O4 "Imagine that!"                                     Imagine 217.12 · that 217.58–217.78
 *   then the band's button (downbeats 217.68 … 226.80, a break ≈227.4, the last phrase 228.0–233.8); the end 234.37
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
  L1: "I don't wanna be alarmin'",
  B: '(no, no)',
  L2: "Wouldn't wanna make a scene",
  L3: 'Just a teeny chance the AI kills us, dears',
  L4: 'Say ten percent, or twenty, or between',
  L6: "Wouldn't wanna sound absurd",
  L7: "So I'll whisper that the house is on fire",
  L8: 'In the calmest little words',
};
export const OUTRO_LINES = {
  O1: 'Oh, and Midgley? He invented Freon, too!',
  O2: 'The stuff that tore a hole in the ozone.',
  O3: 'Took the whole world banning it to fix that one.',
  O4: 'Imagine that!',
};

/** the take's own seconds, used only if the aligner loses a word */
export const FB = {
  finalStart: 173.98, outroStart: 207.5, end: 234.37,
  i1: 174.4, alarmin1: 175.56, alarmin1End: 176.34,
  no1: 176.98, no1End: 178.12,
  wouldnt1: 177.88, make: 178.78, scene: 179.22, sceneEnd: 179.73,
  no2: 180.6, no2End: 181.72,
  just: 181.44, teeny: 181.92, chance: 182.34, ai: 183.08, kills: 183.88, dears: 184.62, dearsEnd: 184.96,
  say: 185.08, ten: 185.56, twenty: 186.6, between: 187.98, betweenEnd: 188.75,
  i2: 188.76, be2: 189.8, alarmin2: 190.02, alarmin2End: 190.72,
  no3: 191.44, no3End: 192.56,
  wouldnt2: 192.28, sound: 193.18, absurd: 193.6, absurdEnd: 194.79,
  so: 195.82, whisper: 196.4, house: 197.44, fire: 199.12, fireEnd: 199.97,
  in: 202.08, calmest: 202.82, little: 204.88, words: 206.68, wordsEnd: 207.61,
  oh: 207.62, midgley: 208.28, freon: 209.8, too: 210.34, tooEnd: 210.6,
  stuff: 211.04, tore: 211.74, hole: 212.12, ozone: 212.68, ozoneEnd: 213.09,
  took: 213.82, whole: 214.14, banning: 214.84, fix: 215.48, one: 216.02, oneEnd: 216.15,
  imagine: 217.12, that: 217.58, thatEnd: 217.78,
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
  const L = (id: string, text: string, nth = 0) => findLine(ctx, id, text, nth);
  const F = FINAL_LINES, O = OUTRO_LINES;
  const l1 = L('final', F.L1, 0), b1 = L('final', F.B, 0), l2 = L('final', F.L2), b2 = L('final', F.B, 1);
  const l3 = L('final', F.L3), l4 = L('final', F.L4), l5 = L('final', F.L1, 1), b3 = L('final', F.B, 2);
  const l6 = L('final', F.L6), l7 = L('final', F.L7), l8 = L('final', F.L8);
  const o1 = L('outro', O.O1), o2 = L('outro', O.O2), o3 = L('outro', O.O3), o4 = L('outro', O.O4);
  // the final takes the screen at its downbeat; the outro when the final's held "words" lets go (video.ts sectionAt:
  // the earlier of "words" + 0.25 s and the outro's first word − 0.12 s)
  let finalStart: number = FB.finalStart;
  try {
    finalStart = c.T(c.sec('final').bar);
  } catch {
    /* keep FB */
  }
  const wordsEnd = wordEnd(l8, 'words', FB.wordsEnd);
  const oh = wordT(o1, 'Oh', FB.oh);
  return {
    finalStart,
    outroStart: Math.min(wordsEnd + 0.25, oh - 0.12),
    end: FB.end,
    i1: wordT(l1, 'I', FB.i1), alarmin1: wordT(l1, "alarmin'", FB.alarmin1), alarmin1End: wordEnd(l1, "alarmin'", FB.alarmin1End),
    no1: b1?.t0 ?? FB.no1, no1End: b1?.t1 ?? FB.no1End,
    wouldnt1: wordT(l2, "Wouldn't", FB.wouldnt1), make: wordT(l2, 'make', FB.make), scene: wordT(l2, 'scene', FB.scene), sceneEnd: wordEnd(l2, 'scene', FB.sceneEnd),
    no2: b2?.t0 ?? FB.no2, no2End: b2?.t1 ?? FB.no2End,
    just: wordT(l3, 'Just', FB.just), teeny: wordT(l3, 'teeny', FB.teeny), chance: wordT(l3, 'chance', FB.chance), ai: wordT(l3, 'AI', FB.ai),
    kills: wordT(l3, 'kills', FB.kills), dears: wordT(l3, 'dears', FB.dears), dearsEnd: wordEnd(l3, 'dears', FB.dearsEnd),
    say: wordT(l4, 'Say', FB.say), ten: wordT(l4, 'ten', FB.ten), twenty: wordT(l4, 'twenty', FB.twenty), between: wordT(l4, 'between', FB.between), betweenEnd: wordEnd(l4, 'between', FB.betweenEnd),
    i2: wordT(l5, 'I', FB.i2), be2: wordT(l5, 'be', FB.be2), alarmin2: wordT(l5, "alarmin'", FB.alarmin2), alarmin2End: wordEnd(l5, "alarmin'", FB.alarmin2End),
    no3: b3?.t0 ?? FB.no3, no3End: b3?.t1 ?? FB.no3End,
    wouldnt2: wordT(l6, "Wouldn't", FB.wouldnt2), sound: wordT(l6, 'sound', FB.sound), absurd: wordT(l6, 'absurd', FB.absurd), absurdEnd: wordEnd(l6, 'absurd', FB.absurdEnd),
    so: wordT(l7, 'So', FB.so), whisper: wordT(l7, 'whisper', FB.whisper), house: wordT(l7, 'house', FB.house), fire: wordT(l7, 'fire', FB.fire), fireEnd: wordEnd(l7, 'fire', FB.fireEnd),
    in: wordT(l8, 'In', FB.in), calmest: wordT(l8, 'calmest', FB.calmest), little: wordT(l8, 'little', FB.little), words: wordT(l8, 'words', FB.words), wordsEnd,
    oh, midgley: wordT(o1, 'Midgley', FB.midgley), freon: wordT(o1, 'Freon', FB.freon), too: wordT(o1, 'too', FB.too), tooEnd: wordEnd(o1, 'too', FB.tooEnd),
    stuff: wordT(o2, 'stuff', FB.stuff), tore: wordT(o2, 'tore', FB.tore), hole: wordT(o2, 'hole', FB.hole), ozone: wordT(o2, 'ozone', FB.ozone), ozoneEnd: wordEnd(o2, 'ozone', FB.ozoneEnd),
    took: wordT(o3, 'Took', FB.took), whole: wordT(o3, 'whole', FB.whole), banning: wordT(o3, 'banning', FB.banning), fix: wordT(o3, 'fix', FB.fix), one: wordT(o3, 'one', FB.one), oneEnd: wordEnd(o3, 'one', FB.oneEnd),
    imagine: wordT(o4, 'Imagine', FB.imagine), that: wordT(o4, 'that', FB.that), thatEnd: wordEnd(o4, 'that', FB.thatEnd),
  };
}

/** the length (characters) of the newest line on screen at t (a line shows from 0.4 s before its first word) */
export function lineLenAt(ctx: SectionCtx, t: number) {
  let n = 0;
  for (const l of ctx.clock.lines as Line[]) if (l.words?.length && t >= l.words[0].t0 - 0.4 && t <= l.t1 + 0.7) n = l.text.length;
  return n;
}
