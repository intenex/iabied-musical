import type { SectionCtx } from '../../../song.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * SPEECH: how this film's paper people talk (the polish pass, mv-07). The
 * user's note on the old-timey films: "the people talking all look really
 * unnatural … make everything more smooth while still fitting to the style".
 * A toy theatre's figures are cut card on rods and brass paper-fasteners; a
 * well-made one talks with a hinged jaw on a thread, nods its head on its
 * neck brad and leans on its slide. This file turns the aligned words into
 * those few eased, deliberate moves (pure functions of t, no state):
 *
 *   track(words)          → a Talk: the syllables (from vowel groups), their openness and stress
 *   jawAt(t, talk)        0..1: each syllable opens on its vowel (a/o wide, e/i/u narrower) with
 *                         a short attack and release, so fast syllables never flap full; m/b/p close it
 *   accentAt(t, talk)     a nod on each stressed word, eased in a beat ahead of it and settling (accent()),
 *                         spaced at least ACCENT.gap apart so it never becomes a metronome
 *   phraseAt(t, talk)     0..1 the line's breath: the head lifts a touch before the first word and
 *                         eases back after the last
 *   askAt(t, talk)        0..1 a question's lift on its last word (held, then eased away)
 *   talkingAt(t, talk)    0..1 inside the line (with a little run-in and run-out)
 *
 * The figures map these to angles: the dame's shadow (heroes/hc-office.ts DameCutout) and the
 * young man's jointed standee (heroes/hc-puppet.ts). Words come from the aligned timing by text
 * (each section's *-time.ts), never from bare seconds.
 */

export interface Word {
  text: string;
  t0: number;
  t1: number;
}
export interface Syl {
  t0: number;
  t1: number;
  /** how wide this vowel opens (0..1) */
  open: number;
  /** a lip consonant (m/b/p) closes the mouth just before it */
  lips: boolean;
}
export interface Accent {
  t: number;
  /** 0..1 */
  k: number;
}
export interface Talk {
  syls: Syl[];
  accents: Accent[];
  t0: number;
  t1: number;
  ask: boolean;
  lastT0: number;
}

/** the jaw's timing (s): it starts opening LEAD before the vowel, ATTACK to open, RELEASE to close; a held
 *  vowel sags by SAG; a lip consonant closes it to (1 - LIPS) */
export const JAW = { lead: 0.035, attack: 0.07, release: 0.1, sag: 0.18, lips: 0.85 };
/** head accents: stressed words this far apart at least (s); each nod starts `lead` s before its word and peaks
 *  `rise` s later, then settles (accent()). Round 3 (the director, after No. 08's mv-08e): it was a spring struck on
 *  the word, which starts at full speed, so every nod twitched on its word's first frame (the dame's head jumped
 *  ~50 mrad in one frame, her arm ~30, the young man's head ~34) */
export const ACCENT = { gap: 0.42, lead: 0.12, rise: 0.25 };
/** the breath before a line and the settle after it (s) */
export const PHRASE = { inhale: 0.35, exhale: 0.7 };
/** a question's lift: rises over RISE from its last word, holds HOLD past the line, eases away over FALL
 *  (round 3: rise 0.3 -> 0.42, the young man's lift on "death?" ran at 20 mrad a frame) */
export const ASK = { rise: 0.42, hold: 0.55, fall: 0.8 };

const FUNCTION_WORDS = new Set(['a', 'an', 'the', 'and', 'it', 'at', 'be', 'to', 'of', 'its', 'would', 'but', 'we', 'us', 'in', 'on', 'is', 'not', 'you', 'your', 'our']);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** openness of a vowel group */
function openness(v: string) {
  if (/^(a|o|au|aw|ow|ou|oa)/.test(v)) return v === 'ou' ? 0.85 : 1;
  if (/^ea|^ai|^ay/.test(v)) return 0.9;
  if (/^e/.test(v)) return 0.72;
  if (/^(i|y|ie|ee)/.test(v)) return 0.55;
  if (/^u|^oo/.test(v)) return 0.62;
  return 0.7;
}

/** the syllables of a word: vowel groups (a final silent e dropped), the time shared out with the last one held longest */
function wordSyls(w: Word): Syl[] {
  const s = norm(w.text);
  const groups: { v: string; i: number }[] = [];
  const re = /[aeiouy]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) groups.push({ v: m[0], i: m.index });
  if (groups.length > 1 && groups[groups.length - 1].v === 'e' && groups[groups.length - 1].i === s.length - 1) groups.pop();
  if (!groups.length) groups.push({ v: 'e', i: 0 });
  const n = groups.length;
  const wts = groups.map((_, i) => (i === n - 1 ? 1.5 : 1));
  const sum = wts.reduce((a, b) => a + b, 0);
  const dur = Math.max(0.06, w.t1 - w.t0);
  let t = w.t0;
  return groups.map((g, i) => {
    const d = (dur * wts[i]) / sum;
    const before = s[g.i - 1] ?? '';
    const syl = { t0: t, t1: t + d, open: openness(g.v), lips: /[mbp]/.test(before) };
    t += d;
    return syl;
  });
}

/** the speech track of one line (or several lines' words in order) */
export function track(words: Word[]): Talk {
  const ws = words.filter((w) => norm(w.text).length > 0);
  const syls = ws.flatMap(wordSyls);
  const accents: Accent[] = [];
  let last = -Infinity;
  for (const w of ws) {
    const n = norm(w.text);
    const stressed = /[.!?,]$/.test(w.text.trim()) || (n.length >= 4 && !FUNCTION_WORDS.has(n));
    if (!stressed) continue;
    if (w.t0 - last < ACCENT.gap) continue;
    accents.push({ t: w.t0, k: Math.min(1, 0.55 + (w.t1 - w.t0) * 1.2) });
    last = w.t0;
  }
  const t0 = ws.length ? ws[0].t0 : 0;
  const t1 = ws.length ? ws[ws.length - 1].t1 : 0;
  const ask = ws.length ? /\?\s*$/.test(ws[ws.length - 1].text) : false;
  return { syls, accents, t0, t1, ask, lastT0: ws.length ? ws[ws.length - 1].t0 : 0 };
}

/** the jaw 0..1 at t */
export function jawAt(t: number, talk: Talk) {
  let v = 0;
  let close = 0;
  for (const s of talk.syls) {
    if (t < s.t0 - JAW.lead - 0.1 || t > s.t1 + JAW.release + 0.05) continue;
    const up = smooth(seg(t, s.t0 - JAW.lead, s.t0 - JAW.lead + JAW.attack));
    const down = 1 - smooth(seg(t, s.t1 - JAW.release * 0.45, s.t1 + JAW.release * 0.55));
    const held = s.t1 - s.t0 > 0.32 ? 1 - JAW.sag * smooth(seg(t, s.t0 + 0.18, s.t1)) : 1;
    v = Math.max(v, s.open * up * down * held);
    if (s.lips) {
      // the lips meet just before the vowel (a soft press, not a snap)
      const c = s.t0 - JAW.lead - 0.01;
      const x = (t - c) / 0.045;
      close = Math.max(close, Math.exp(-x * x));
    }
  }
  return clamp01(v * (1 - JAW.lips * close));
}

/** an accent's envelope x s after it starts: 0 with no speed at x = 0, eases up to 1 at x = rise, then settles
 *  (u^2 e^(2(1-u)): 0.54 at 2 x rise, 0.17 at 3 x, 0.04 at 4 x). After No. 08's ps-talk.ts accent() (mv-08e). For
 *  nods, beats and any gesture keyed to a word: never a spring struck on the word, which jumps in one frame. */
export function accent(x: number, rise: number) {
  if (x <= 0) return 0;
  const u = x / rise;
  return u * u * Math.exp(2 * (1 - u));
}

/** the stressed words' nods: positive = the head dips toward its words */
export function accentAt(t: number, talk: Talk) {
  let v = 0;
  for (const a of talk.accents) {
    // the head eases down into its word a beat ahead, peaks just after it starts, and settles back
    const x = t - (a.t - ACCENT.lead);
    if (x <= 0 || x > ACCENT.rise * 7) continue;
    v += a.k * accent(x, ACCENT.rise);
  }
  return v;
}

/** 0..1 the line's breath (a lift before the first word, eased away after the last) */
export function phraseAt(t: number, talk: Talk) {
  const inn = minJerk(seg(t, talk.t0 - PHRASE.inhale, talk.t0));
  const out = minJerk(seg(t, talk.t1, talk.t1 + PHRASE.exhale));
  return inn * (1 - out);
}

/** 0..1 a question's lift on its last word */
export function askAt(t: number, talk: Talk) {
  if (!talk.ask) return 0;
  const up = minJerk(seg(t, talk.lastT0 - 0.05, talk.lastT0 - 0.05 + ASK.rise));
  const down = minJerk(seg(t, talk.t1 + ASK.hold, talk.t1 + ASK.hold + ASK.fall));
  return up * (1 - down);
}

/** 0..1 inside the line (a short run-in and run-out) */
export function talkingAt(t: number, talk: Talk) {
  return smooth(seg(t, talk.t0 - 0.15, talk.t0 + 0.05)) * (1 - smooth(seg(t, talk.t1, talk.t1 + 0.3)));
}

/** the speech track of a line found by its text in a section's lines (the k-th time it's sung); empty if missing */
export function lineTalk(ctx: SectionCtx, section: string, text: string, nth = 0): Talk {
  const n = norm(text);
  const line = ctx.clock.linesIn(section).filter((l) => norm(l.text) === n)[nth] as { words: Word[] } | undefined;
  return track(line?.words ?? []);
}

/** several tracks at once (a figure with more than one line in a shot) */
export function merge(talks: Talk[]): Talk {
  const ts = talks.filter((k) => k.syls.length);
  if (!ts.length) return track([]);
  return {
    syls: ts.flatMap((k) => k.syls),
    accents: ts.flatMap((k) => k.accents),
    t0: Math.min(...ts.map((k) => k.t0)),
    t1: Math.max(...ts.map((k) => k.t1)),
    ask: ts[ts.length - 1].ask,
    lastT0: ts[ts.length - 1].lastT0,
  };
}
