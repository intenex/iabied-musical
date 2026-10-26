/**
 * VOICE (No. 04 "Go Hard"): how the Professor and the Student follow their own words, laugh and fan.
 *
 * The user's note for the old-timey films (2026-10-22): "the people talking all look really unnatural too, try to
 * make everything more smooth while still fitting to the style". The r1 talkers flapped a mouth card on an |sin|
 * per 0.16 s (no relation to the words), stood frozen while they sang, laughed on a constant 2 Hz |sin| bounce and
 * fanned on a pure sine. Now every move comes from the aligned words (pattern from No. 08's ps-talk.ts):
 *   - the MOUTH: each word split into its vowel groups; the jaw opens just ahead of each vowel, by how open that
 *     vowel is (a, o wide; e middling; i, u small), holds through a held note and closes between syllables and at
 *     the word's end; a short box filter rounds every corner, so it never snaps. Clipped spoken words (the aligner
 *     gives "Behold!" 60 ms) get a natural spoken length before the next word;
 *   - the HEAD: a small nod on each word (content words more than "the", "a"), the chin lifting through each phrase
 *     and settling after it; each nod eases in a beat ahead of its word, peaks on the vowel and settles (accent(): it
 *     starts with no speed; the r2 kick started at full speed, a head twitch on every word's first frame: mv-talk,
 *     2026-10-26, the pattern from No. 08's ps-talk.ts);
 *   - the BREATH: an inhale just before each phrase, let out as she speaks;
 *   - the BEAT: a speaker's hand lifts a touch on the stressed words and settles (slower than the head, eased in the
 *     same way: accent());
 *   - the LAUGH: bursts of "ha"s (a quick catch, a slower release), each burst slowing and fading, a breath between
 *     bursts, the body thrown back at the start and settling as it dies away;
 *   - the FAN: a flick out and an eased return, a stroke a little over a second, never a buzz.
 * Calm beats busy: every amplitude is small, the figures are card. Pure functions of time (frames render out of
 * order): everything is worked out once from the words.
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

/** tweakables (the heroes map mouth 0..1 to their own jaw angle) */
export const VOICE = {
  /** the nod on a stressed word (rad); it starts `nodLead` s before the word and peaks `nodRise` s later
   *  (accent(): eased in from rest, settling over ~3 x nodRise) */
  nod: 0.045,
  nodLead: 0.1,
  nodRise: 0.22,
  /** the chin lifting through a phrase (rad) */
  lift: 0.045,
  /** a pause longer than this ends a phrase (s) */
  phraseGap: 0.45,
  /** the hand's beat: when it starts before the word and how long it takes to peak (s; it trails the head) */
  beatLead: 0.06,
  beatRise: 0.3,
  /** a clipped spoken word gets at least this long per syllable (s), stopping this short of the next word */
  sylMin: 0.15,
  nextGap: 0.04,
  /** the box filter that rounds the mouth's corners (half-width in steps of 18 ms) */
  mouthBlur: 2,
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

/** an accent's envelope, x s after it starts: 0 with no speed at x = 0, eases up to 1 at x = rise, then settles
 *  (u^2 e^(2(1-u)): 0.54 at 2 x rise, 0.17 at 3 x, 0.04 at 4 x). For nods, beats and any gesture keyed to a word
 *  (never a hit() that starts at full: that pops in one frame). */
export function accent(x: number, rise: number) {
  if (x <= 0) return 0;
  const u = x / rise;
  return u * u * Math.exp(2 * (1 - u));
}

const FUNCTION_WORDS = new Set(
  "a an the and or but if then of to in on at by for with from as is are was were be it it's its i i'm i'd you you're your we our they their them he his she her me my us so do not no what how that this there there's".split(
    ' ',
  ),
);

/** how open the mouth goes for a vowel group */
function openness(v: string) {
  if (/^(oo|ou|ow|u)/.test(v)) return 0.6;
  if (/^(a|o)/.test(v)) return 1.0;
  if (/^(ea|ee|e)/.test(v)) return 0.74;
  if (/^(i|y)/.test(v)) return 0.55;
  return 0.7;
}

function vowelGroups(text: string) {
  const s = text.toLowerCase().replace(/[^a-z']/g, '');
  let groups: string[] = s.match(/[aeiouy]+/g) ?? [];
  // a silent final e ("machine", "escaped") is not a syllable
  if (groups.length > 1 && /[^aeiouy]e[sd]?$/.test(s) && !/le$/.test(s)) groups = groups.slice(0, -1);
  if (!groups.length) groups = ['e'];
  return { s, groups };
}

/** a word's syllables over its spoken span: the vowel groups, the last one holding the note */
function syllablesOf(w: VoiceWord, seed: number): Syl[] {
  const { s, groups } = vowelGroups(w.text);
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
    ws.forEach((w0, i) => {
      // a clipped spoken word gets its natural length (never running into the next word)
      const n = vowelGroups(w0.text).groups.length;
      const next = ws[i + 1]?.t0 ?? Infinity;
      const t1 = Math.max(w0.t1, Math.min(w0.t0 + n * VOICE.sylMin + 0.05, next - VOICE.nextGap));
      const w = { text: w0.text, t0: w0.t0, t1 };
      for (const s of syllablesOf(w, seed)) this.syl.push(s);
      const fn = FUNCTION_WORDS.has(w.text.toLowerCase().replace(/[^a-z']/g, ''));
      const first = !ph || w.t0 - ph.t1 > VOICE.phraseGap;
      this.words.push({ t0: w.t0, t1: w.t1, stress: (fn ? 0.4 : 1) * (first ? 1.25 : 1) });
      if (first) {
        ph = { t0: w.t0, t1: w.t1 };
        this.phrases.push(ph);
      } else ph!.t1 = w.t1;
    });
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
    const k = VOICE.mouthBlur;
    let m = 0;
    for (let i = -k; i <= k; i++) m += this.mouthRaw(t + i * 0.018);
    return m / (2 * k + 1);
  }
  /** is it speaking (inside a phrase, with a little margin) */
  active(t: number, pad = 0.3) {
    return this.phrases.some((p) => t > p.t0 - pad && t < p.t1 + pad);
  }
  /** the head: + nods down (rad), from the words' accents and the phrases' lift */
  head(t: number) {
    let nod = 0;
    for (const w of this.words) {
      const x = t - w.t0 + VOICE.nodLead;
      if (x <= 0) break;
      if (x > VOICE.nodRise * 7) continue;
      nod += w.stress * accent(x, VOICE.nodRise);
    }
    nod = Math.tanh(nod * 0.8) * VOICE.nod;
    return nod - this.lift(t) * VOICE.lift;
  }
  /** 0..1: the chin up through a phrase, settling after it */
  lift(t: number) {
    let lift = 0;
    for (const p of this.phrases) {
      if (t < p.t0 - 0.3 || t > p.t1 + 0.9) continue;
      lift = Math.max(lift, sstep(p.t0 - 0.25, p.t0 + 0.35, t) * (1 - sstep(p.t1 + 0.05, p.t1 + 0.85, t)));
    }
    return lift;
  }
  /** the hand's beat (0..~1): lifts a touch on the stressed words and settles (the wrist trails the voice) */
  beat(t: number) {
    let g = 0;
    for (const w of this.words) {
      const x = t - w.t0 + VOICE.beatLead;
      if (x <= 0) break;
      if (x > VOICE.beatRise * 7) continue;
      g += (w.stress > 0.5 ? w.stress : 0) * accent(x, VOICE.beatRise);
    }
    return Math.tanh(g * 0.7);
  }
  /** the chest: 0..1, an inhale just before each phrase, let out through it */
  breath(t: number) {
    let b = 0;
    for (const p of this.phrases) {
      if (t < p.t0 - 0.6 || t > p.t1 + 0.5) continue;
      const inn = sstep(p.t0 - 0.45, p.t0 - 0.05, t);
      const out = sstep(p.t0, p.t1 + 0.3, t);
      b = Math.max(b, inn * (1 - out));
    }
    return b;
  }
}

// ---------------------------------------------------------------- the laugh
export const LAUGH = {
  /** "ha"s per burst, and the gap between them at the start and at the end of a burst (s) */
  burst: [5, 4, 3, 2],
  haFirst: 0.17,
  haLast: 0.25,
  /** the breath between bursts (s) */
  breath: 0.3,
  /** each burst a little weaker than the one before */
  decay: 0.78,
  /** the body thrown back: from `throwLead` s before the first "ha", over `throwIn` s (r2 threw the head back 0.2 rad in
   *  0.27 s, 63 mrad a frame at its fastest: a jerk; mv-talk, 2026-10-26), settling over `settle` s once it dies away */
  throwLead: 0.22,
  throwIn: 0.45,
  settle: 0.7,
};

export interface LaughState {
  /** 0..1 how much it's laughing (the body thrown back, held, settling) */
  env: number;
  /** 0..1 the current "ha" (a quick catch, a slower release), already scaled by its burst's strength */
  ha: number;
  /** 0..1 the breath between bursts (the chest lifts) */
  inhale: number;
}

/** laughter from t0 until it dies away (or until `stop`): pure in t */
export function laughAt(t: number, t0: number, stop = Infinity, seed = 0): LaughState {
  if (t < t0 - LAUGH.throwLead) return { env: 0, ha: 0, inhale: 0 };
  let tt = t0;
  let ha = 0;
  let inhale = 0;
  let strength = 1;
  let last = t0;
  for (let b = 0; b < LAUGH.burst.length; b++) {
    const n = LAUGH.burst[b];
    for (let i = 0; i < n; i++) {
      const gap = LAUGH.haFirst + (LAUGH.haLast - LAUGH.haFirst) * (n > 1 ? i / (n - 1) : 0) + 0.02 * (h1(seed + b * 7 + i) - 0.5);
      const amp = strength * (1 - 0.35 * (n > 1 ? i / (n - 1) : 0));
      const u = (t - tt) / gap;
      if (u >= 0 && u < 1) ha = amp * (u < 0.28 ? sstep(0, 0.28, u) : 1 - sstep(0.28, 1, u));
      tt += gap;
    }
    last = tt;
    // the breath before the next burst
    if (b < LAUGH.burst.length - 1) {
      const u = (t - tt) / LAUGH.breath;
      if (u >= 0 && u < 1) inhale = Math.sin(Math.PI * u);
      tt += LAUGH.breath;
    }
    strength *= LAUGH.decay;
  }
  const end = Math.min(last, stop);
  const env = sstep(t0 - LAUGH.throwLead, t0 - LAUGH.throwLead + LAUGH.throwIn, t) * (1 - sstep(end - 0.1, end - 0.1 + LAUGH.settle, t));
  const cut = t < stop ? 1 : 1 - sstep(stop, stop + 0.25, t);
  return { env, ha: ha * cut, inhale: inhale * cut };
}

// ---------------------------------------------------------------- the fan
/** a fanning hand: -1 (back) .. +1 (out). A quick flick out, an eased return; `rate` strokes a second */
export function fanWave(u: number) {
  const f = u - Math.floor(u);
  // out over the first 38% (eased out: a flick), back over the rest (eased in and out)
  if (f < 0.38) {
    const x = f / 0.38;
    return -1 + 2 * (1 - (1 - x) * (1 - x) * (1 - x));
  }
  const x = (f - 0.38) / 0.62;
  return 1 - 2 * x * x * (3 - 2 * x);
}

/** smooth, slow, non-repeating drift (-1..1): a fluster's huffs, a bun's settle; never a buzz */
export function drift(t: number, rate = 0.9, seed = 0) {
  const n = (x: number, s: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    const a = h1(i + s * 57.3);
    const b = h1(i + 1 + s * 57.3);
    return (a + (b - a) * u) * 2 - 1;
  };
  return 0.7 * n(t * rate, seed) + 0.3 * n(t * rate * 2.1, seed + 3);
}
