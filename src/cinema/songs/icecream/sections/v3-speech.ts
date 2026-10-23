import type { SectionCtx } from '../../../song.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * MINK'S SPEECH (the polish pass, mv-05, 2026-10-23). The user's note: anyone talking must look natural:
 * mouths that follow the words, eased heads and bodies. Mink sings v3 (and the bridge) in its vocoder voice;
 * it used to sit a quarter open and flap one full open-close per word. This turns the aligned words into
 * (pure functions of t, no state; the approach of No. 07's speech.ts, kept film-local):
 *
 *   track(words)          a Talk: the syllables (vowel groups), how wide each opens, the stressed words
 *   jawAt(t, talk)        0..1: each syllable opens on its vowel (a/o wide, e/i/u narrower) with a short attack
 *                         and release (fast syllables never flap full); m/b/p close it softly before the vowel;
 *                         a held vowel sags a little
 *   nodAt(t, talk)        a small dip of the head on each stressed word (eased in and out, a soft rebound),
 *                         never closer than NOD.gap, so it never turns into a metronome
 *   phraseAt(t, talk)     0..1 the line's breath: a lift just before the first word, eased away after the last
 *   talkingAt(t, talk)    0..1 inside the line (a short run-in and run-out)
 *
 * Words come from the aligned timing (ctx.clock.linesIn), never from bare seconds.
 */

export interface Word {
  text: string;
  t0: number;
  t1: number;
}
interface Syl {
  t0: number;
  t1: number;
  open: number;
  lips: boolean;
}
interface Accent {
  t: number;
  k: number;
}
export interface Talk {
  syls: Syl[];
  accents: Accent[];
  t0: number;
  t1: number;
}

/** the jaw (s): starts opening LEAD before the vowel, ATTACK to open, RELEASE to close; a held vowel sags by SAG;
 *  a lip consonant closes it to (1 - LIPS); any other consonant between two syllables dips it by CONSONANT
 *  (over about CWIDTH s), so a run of syllables reads as separate beats, not one long open mouth */
export const JAW = { lead: 0.035, attack: 0.07, release: 0.1, sag: 0.18, lips: 0.85, consonant: 0.55, cWidth: 0.04 };
/** the nod on a stressed word: its width (s), the soft rebound's share, the least gap between nods (s) */
export const NOD = { width: 0.1, rebound: 0.3, gap: 0.45 };
/** the breath before a line and the settle after it (s) */
export const PHRASE = { inhale: 0.35, exhale: 0.7 };

const FUNCTION_WORDS = new Set(['a', 'an', 'the', 'and', 'it', 'at', 'be', 'to', 'of', 'its', 'but', 'i', 'im', 'in', 'on', 'is', 'not', 'you', 'your', 'for', 'that', 'me', 'what', 'was', 'just']);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function openness(v: string) {
  if (/^(a|o|au|aw|ow|ou|oa)/.test(v)) return v === 'ou' ? 0.85 : 1;
  if (/^ea|^ai|^ay/.test(v)) return 0.9;
  if (/^e/.test(v)) return 0.65;
  if (/^(i|y|ie|ee)/.test(v)) return 0.45;
  if (/^u|^oo/.test(v)) return 0.62;
  return 0.7;
}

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
    const syl = { t0: t, t1: t + d, open: openness(g.v), lips: /[mbp]/.test(s[g.i - 1] ?? '') };
    t += d;
    return syl;
  });
}

/** the speech track of some words (one line or several, in order) */
export function track(words: Word[]): Talk {
  const ws = words.filter((w) => norm(w.text).length > 0);
  const syls = ws.flatMap(wordSyls);
  const accents: Accent[] = [];
  let last = -Infinity;
  for (const w of ws) {
    const n = norm(w.text);
    const stressed = /[.!?,]["')]*$/.test(w.text.trim()) || (n.length >= 4 && !FUNCTION_WORDS.has(n));
    if (!stressed || w.t0 - last < NOD.gap) continue;
    accents.push({ t: w.t0, k: Math.min(1, 0.55 + (w.t1 - w.t0) * 1.2) });
    last = w.t0;
  }
  return { syls, accents, t0: ws.length ? ws[0].t0 : 0, t1: ws.length ? ws[ws.length - 1].t1 : 0 };
}

/** the words of a section's lines (all of them, in order) */
export function sectionTalk(ctx: SectionCtx, section: string): Talk {
  return track(ctx.clock.linesIn(section).flatMap((l) => l.words as Word[]));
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
    const x = (t - (s.t0 - JAW.lead - 0.01)) / (s.lips ? 0.045 : JAW.cWidth);
    close = Math.max(close, (s.lips ? JAW.lips : JAW.consonant) * Math.exp(-x * x));
  }
  return clamp01(v * (1 - close));
}

/** the stressed words' nods: positive = the head dips toward its word (smooth in and out, a soft rebound) */
export function nodAt(t: number, talk: Talk) {
  let v = 0;
  for (const a of talk.accents) {
    const x = t - (a.t + 0.04);
    if (x < -0.4 || x > 0.8) continue;
    const dip = Math.exp(-(x * x) / (2 * NOD.width * NOD.width));
    const y = x - 0.26;
    const back = NOD.rebound * Math.exp(-(y * y) / (2 * 0.12 * 0.12));
    v += a.k * (dip - back);
  }
  return v;
}

/** 0..1 the line's breath (a lift before the first word, eased away after the last) */
export function phraseAt(t: number, talk: Talk) {
  return minJerk(seg(t, talk.t0 - PHRASE.inhale, talk.t0)) * (1 - minJerk(seg(t, talk.t1, talk.t1 + PHRASE.exhale)));
}

/** 0..1 inside the line (a short run-in and run-out) */
export function talkingAt(t: number, talk: Talk) {
  return smooth(seg(t, talk.t0 - 0.15, talk.t0 + 0.05)) * (1 - smooth(seg(t, talk.t1, talk.t1 + 0.3)));
}
