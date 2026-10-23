/**
 * TALKING (No. 08 "Point a Stick"): how a codex figure's face and head follow its own sung words.
 *
 * The user's note (2026-10-22): the people talking looked "super unnatural". They were frozen paper dolls
 * with a scroll stuck to the lips. Now each figure listens to its own voice in the aligned timing
 * (CodexFigure.listen(), heroes/ps-codex.ts), and this module turns the words into:
 *   - the MOUTH: every word split into syllables (its vowel groups); the jaw opens just ahead of each vowel,
 *     by how open that vowel is (a, o wide; e middling; i, u small), holds through a held note with a slow
 *     breath of variation, and closes between syllables and at the end of each word; a short box filter
 *     rounds every corner, so it never snaps;
 *   - the HEAD: a small nod settling on each word (content words more than "the", "a"), the head lifting a
 *     little through each phrase and settling after it (sung lines lift the chin), and never a metronome;
 *   - the BREATH: an inhale just before each phrase (the chest rises), let out as he sings;
 *   - the BLINKS: at irregular, natural intervals, and on the start of a phrase now and then.
 * Calm beats busy: every amplitude is small, the figures are paper.
 *
 * Pure functions of time (frames render out of order): the syllables are worked out once from the words.
 */

export interface VoiceWord {
  text: string;
  t0: number;
  t1: number;
}

interface Syl {
  a: number;
  b: number;
  amp: number;
}
interface Word {
  t0: number;
  t1: number;
  /** how much the head marks it (content words more) */
  stress: number;
}
interface Phrase {
  t0: number;
  t1: number;
}

/** tweakables */
export const TALK = {
  /** the jaw's swing for a fully open vowel (rad; the hinge is in front of the ear: ~2 cm at the lips) */
  jawOpen: 0.22,
  /** the nod on a stressed word (rad) and how fast it settles (s) */
  nod: 0.035,
  nodTau: 0.13,
  /** the hands' beat: how fast it settles (s) and its size on the near arm (rad at the shoulder, the elbow) */
  beatTau: 0.2,
  beatArm: [0.05, 0.07] as [number, number],
  /** the chin lifting through a phrase (rad) */
  lift: 0.03,
  /** a pause longer than this ends a phrase (s) */
  phraseGap: 0.45,
  /** the chest's inhale before a phrase (scale) */
  breath: 0.012,
  /** blinks: one in every window this long (s), at a random place in it; a blink closes and opens (s) */
  blinkEvery: 3.2,
  blinkClose: 0.06,
  blinkShut: 0.04,
  blinkOpen: 0.1,
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const FUNCTION_WORDS = new Set(
  "a an the and or but if then of to in on at by for with from as is are was were be it it's its i i'm i'd you you're your we we'll our they they'd their them he his she her me my us so do don't can't not no what how that this there there's".split(
    ' ',
  ),
);

/** how open the mouth goes for a vowel group */
function openness(v: string) {
  if (/^(oo|ou|ow|u)/.test(v)) return 0.62;
  if (/^(a|o)/.test(v)) return 1.0;
  if (/^(ea|ee|e)/.test(v)) return 0.74;
  if (/^(i|y)/.test(v)) return 0.56;
  return 0.7;
}

/** a word's syllables over its sung span: the vowel groups, the last one holding the note */
export function syllablesOf(w: VoiceWord, seed = 0): Syl[] {
  const s = w.text.toLowerCase().replace(/[^a-z']/g, '');
  let groups: string[] = s.match(/[aeiouy]+/g) ?? [];
  // a silent final e ("time", "made") is not a syllable
  if (groups.length > 1 && /[^aeiouy]e$/.test(s) && !/le$/.test(s)) groups = groups.slice(0, -1);
  if (!groups.length) groups = ['e'];
  const n = groups.length;
  const d = Math.max(0.06, w.t1 - w.t0);
  // a leading consonant cluster delays the first vowel a little
  const lead = Math.min(0.06, (s.match(/^[^aeiouy']+/)?.[0].length ?? 0) * 0.025, d * 0.25);
  const span = d - lead;
  const each = n > 1 ? Math.min(0.2, (span * 0.62) / (n - 1)) : 0;
  const out: Syl[] = [];
  let a = w.t0 + lead;
  for (let i = 0; i < n; i++) {
    const b = i < n - 1 ? a + each : w.t1;
    const amp = openness(groups[i]) * (0.88 + 0.24 * h1(seed + w.t0 * 13.1 + i));
    out.push({ a, b, amp });
    a = b;
  }
  return out;
}

export class VoiceTrack {
  readonly syl: Syl[] = [];
  readonly words: Word[] = [];
  readonly phrases: Phrase[] = [];
  constructor(
    words: VoiceWord[],
    readonly seed = 0,
  ) {
    const ws = [...words].filter((w) => Number.isFinite(w.t0) && Number.isFinite(w.t1)).sort((a, b) => a.t0 - b.t0);
    let ph: Phrase | undefined;
    for (const w of ws) {
      for (const s of syllablesOf(w, seed)) this.syl.push(s);
      const fn = FUNCTION_WORDS.has(w.text.toLowerCase().replace(/[^a-z']/g, ''));
      const first = !ph || w.t0 - ph.t1 > TALK.phraseGap;
      this.words.push({ t0: w.t0, t1: w.t1, stress: (fn ? 0.4 : 1) * (first ? 1.25 : 1) });
      if (first) {
        ph = { t0: w.t0, t1: w.t1 };
        this.phrases.push(ph);
      } else ph!.t1 = w.t1;
    }
  }
  private mouthRaw(t: number) {
    let m = 0;
    for (const s of this.syl) {
      if (s.a - 0.1 > t) break;
      if (s.b + 0.1 < t) continue;
      let e = sstep(s.a - 0.05, s.a + 0.06, t) * (1 - sstep(s.b - 0.07, s.b + 0.04, t));
      // a held note breathes a little (never a buzz)
      if (s.b - s.a > 0.45) e *= 1 - 0.1 * (0.5 - 0.5 * Math.cos(((t - s.a) / 0.7) * Math.PI * 2));
      m = Math.max(m, e * s.amp);
    }
    return m;
  }
  /** how open the mouth is (0..1) */
  mouth(t: number) {
    let m = 0;
    for (let k = -2; k <= 2; k++) m += this.mouthRaw(t + k * 0.018);
    return m / 5;
  }
  /** is it singing (inside a phrase, with a little margin) */
  active(t: number, pad = 0.3) {
    return this.phrases.some((p) => t > p.t0 - pad && t < p.t1 + pad);
  }
  /** the head: + nods down (rad), from the words' accents and the phrases' lift */
  head(t: number) {
    let nod = 0;
    for (const w of this.words) {
      const x = t - w.t0 + 0.05;
      if (x <= 0) break;
      if (x > 1.2) continue;
      const u = x / TALK.nodTau;
      nod += w.stress * u * Math.exp(1 - u);
    }
    nod = Math.tanh(nod * 0.8) * TALK.nod;
    let lift = 0;
    for (const p of this.phrases) {
      if (t < p.t0 - 0.3 || t > p.t1 + 0.9) continue;
      lift = Math.max(lift, sstep(p.t0 - 0.25, p.t0 + 0.35, t) * (1 - sstep(p.t1 + 0.05, p.t1 + 0.85, t)));
    }
    return nod - lift * TALK.lift;
  }
  /** the hands' beat (0..~1): a speaker's arm lifts a touch on the stressed words and settles (slower than the
   *  head; the wrist trails the voice), and rises a little more at a phrase's first word */
  gesture(t: number) {
    let g = 0;
    for (const w of this.words) {
      const x = t - w.t0 + 0.02;
      if (x <= 0) break;
      if (x > 1.6) continue;
      const u = x / TALK.beatTau;
      g += (w.stress > 0.5 ? w.stress : 0) * u * Math.exp(1 - u);
    }
    return Math.tanh(g * 0.7);
  }
  /** the chest: an inhale (+) just before each phrase, let out through it */
  breath(t: number) {
    let b = 0;
    for (const p of this.phrases) {
      if (t < p.t0 - 0.6 || t > p.t1 + 0.5) continue;
      const inn = sstep(p.t0 - 0.45, p.t0 - 0.05, t);
      const out = sstep(p.t0, p.t1 + 0.3, t);
      b = Math.max(b, inn * (1 - out));
    }
    return b * TALK.breath;
  }
}

/** the lid (0 open .. 1 shut) at t: irregular natural blinks (seed per figure), plus `extra` blink times */
export function blinkAt(t: number, seed: number, extra: number[] = []) {
  const E = TALK.blinkEvery;
  const one = (tb: number) => {
    const x = t - tb;
    if (x < -TALK.blinkClose || x > TALK.blinkShut + TALK.blinkOpen) return 0;
    if (x < 0) return sstep(-TALK.blinkClose, 0, x);
    if (x < TALK.blinkShut) return 1;
    return 1 - sstep(TALK.blinkShut, TALK.blinkShut + TALK.blinkOpen, x);
  };
  let lid = 0;
  const w = Math.floor(t / E);
  for (let k = w - 1; k <= w + 1; k++) {
    const tb = k * E + 0.35 + (E - 0.7) * h1(k * 1.37 + seed);
    lid = Math.max(lid, one(tb));
    // now and then a double blink
    if (h1(k * 3.11 + seed) > 0.82) lid = Math.max(lid, one(tb + 0.32));
  }
  for (const tb of extra) lid = Math.max(lid, one(tb));
  return lid;
}
