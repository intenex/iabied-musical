import { minJerk, move } from '../kit/motion.ts';
import type { MouthName } from './qz-puppets-sculpt.ts';

/**
 * THE PUPPETS' PERFORMANCE (No. 09; used by heroes/qz-puppets.ts): how a puppet sings, read from the aligned
 * words its `speak()` gets, built once and looked up purely in t (frames render out of order: no state).
 * The polish pass (2026-10-23; the user: "the people talking all look really unnatural too, try to make
 * everything more smooth while still fitting to the style as much as is possible"). Two tracks, as a good
 * puppeteer works:
 *
 *   LIP-SYNC (lipsync(), LIPSYNC): a continuous OPENING per vowel family (A, E, O; F's tucked lip; M/B/P's
 *     shut lips), shaped like a real mouth's: it leads its sound by a frame, opens over ~3 frames to the
 *     syllable's size (a short or little word small, a held note full, then easing a touch so it never sets
 *     open), dips toward closed on the consonants between syllables and words, presses shut on m/b/p, tucks
 *     on f/v, and settles closed at a phrase's end. Each frame shows the replacement mouth nearest that
 *     opening (the key shapes and their in-betweens, MOUTH_TWEENS in qz-puppets-sculpt.ts): crisp stop-motion
 *     swaps that open and close through their in-betweens, never a pop from closed to wide.
 *   ACTING (acting(), ACTING): the head and body perform the phrase: a posture for each phrase (a small tilt,
 *     turn and lift) eased in just before it and held through it, then home after it; a small dip of the head
 *     into the stressed words (no more than one a beat-and-a-half: calm, not a metronome); a breath in before
 *     each phrase (the chest swells, the chin lifts); a blink on some phrase starts and ends; the brows lift
 *     a little with the dips; the chest follows the head a beat late.
 *
 * Every timing and size is a named constant below. To retune a puppet's singing: LIPSYNC (the mouth),
 * ACTING (the head and body). Look-dev: `&qzlips=0` shows the old hard swaps' timing at full size only (the
 * opening snapped to each syllable's size), `&qzact=0` turns the acting off.
 */

export interface SungWord {
  text: string;
  t0: number;
  t1: number;
}

// ------------------------------------------------------------------ tunables: the mouth
export const LIPSYNC = {
  /** a vowel's shape starts forming this long before its sound (s): the eye reads a mouth a frame or two before the ear */
  lead: 0.07,
  /** opening to a syllable's size takes this long (s): about four frames, through the in-betweens (at 0.085 a mouth went
   *  from closed to a full O in one frame at 30 fps) */
  attack: 0.12,
  /** a consonant's dip between two vowels: down to `dip` of the opening over `dipDur` s, centred `dipAt` s before the next vowel */
  dip: 0.2,
  dipDur: 0.06,
  dipAt: 0.05,
  /** m/b/p: the lips meet over `closeRise` s and are shut from `closeLead` s before the sound until `closeEnd` s before it,
   *  at least `shutMin` s; the vowel before keeps `show` s open first (else "remember" said no vowel between its m's) */
  closeRise: 0.05,
  closeLead: 0.06,
  closeEnd: 0.01,
  shutMin: 0.05,
  show: 0.12,
  /** f/v: the lower lip tucks over `fRise` s from `fLead` s before the sound, the vowel opening `fOpen` s after it */
  fRise: 0.04,
  fLead: 0.065,
  fOpen: 0.03,
  /** a gap between words longer than this (s) closes the mouth (settling over `settle` s) */
  gap: 0.15,
  settle: 0.16,
  /** a syllable's size by its length: `short` s or less opens to `min`, `long` s or more fully (min 0.42 and small 0.7
   *  before review round 2: the skeptic's patter and the quiet "And re-mem-" stayed a slit) */
  short: 0.08,
  long: 0.28,
  min: 0.66,
  /** little words (the, a, of, to …) open this much less */
  small: 0.82,
  /** a short e ("mem", "tell", "best") is an open "eh": the A family at this much of its size */
  shortE: 0.8,
  /** a syllable longer than `held` s eases back by `sag` of its size over its length (held dead still it reads as set open) */
  held: 0.35,
  sag: 0.3,
  /** a word the aligner squeezed (the first after a pause often gets 10–30 ms): it gets at least `base` + `perLetter` per letter (at most `max` s), starting earlier into the pause, no closer than `gap` s to the word before */
  minWord: { base: 0.03, perLetter: 0.035, max: 0.2, gap: 0.06 },
  /** below this opening the mouth is shut */
  shut: 0.16,
  /** two open families meet through a smaller opening: the opening dips by this much of the smaller one halfway */
  cross: 0.3,
  /** the pose's rest mouth (her smile) comes back this long after a phrase settles, through its in-between for `restTween` s */
  restAfter: 0.25,
  restTween: 0.07,
};
/** the little words that open less */
const SMALL = /^(a|an|the|of|to|and|in|it|its|it's|is|as|at|on|or|for|with|by|but|if|that|our|your|us|we|you)$/;
/** each family's replacement mouths and the opening each one stands for (the nearest is shown) */
const LADDER: Record<'A' | 'E' | 'O', [MouthName, number][]> = {
  A: [['A1', 0.5], ['A2', 0.75], ['A', 1]],
  E: [['E1', 0.6], ['E', 1]],
  O: [['O1', 0.55], ['O', 1]],
};

// ------------------------------------------------------------------ tunables: the head and body
export const ACTING = {
  /** words closer than this (s) belong to one phrase */
  phraseGap: 0.35,
  /** a phrase's posture: eased in over `ease` s from `lead` s before it, held, home over `out` s after it; sizes (rad) */
  posture: { ease: 0.5, lead: 0.15, out: 0.7, roll: 0.055, yaw: 0.05, pitch: 0.03 },
  /** a stressed word's dip: the head rises `antic` (rad) over `anticDur` s from rest, pauses at the top, dips to `dip`
   *  over `down` s, landing `lead` s before the word, and comes back over `up` s, rolling `roll` with it; every leg
   *  minimum-jerk (starts and ends with no speed); a word is stressed from `stress` s long; dips at least `gap` s apart.
   *  (r2: the antic was a half sine that started at full speed and handed over to the dip mid-swing, and the dip took
   *  0.15 s: a head twitch on every stressed word, 17 mrad a frame; mv-talk, 2026-10-26) */
  stroke: { dip: 0.04, antic: 0.01, anticDur: 0.16, roll: 0.02, down: 0.34, up: 0.45, lead: 0.02, stress: 0.24, gap: 0.9 },
  /** the breath in before a phrase: over `lead` s; the chin lifts `lift` rad and the chest swells `chest` */
  breath: { lead: 0.42, lift: -0.02, chest: 0.014 },
  /** a blink on a phrase's start (this share of them, `lead` s before) and its end (this share, `after` s after) */
  blink: { start: 0.6, end: 0.45, lead: 0.12, after: 0.12, dur: 0.16 },
  /** the chest follows the head `lag` s late, this much of its roll, turn and pitch */
  body: { lag: 0.12, roll: 0.35, yaw: 0.3, pitch: 0.25 },
};

const LIPS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzlips') !== '0';
const ACT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzact') !== '0';

// ------------------------------------------------------------------ syllables
type Vowel = 'A' | 'E' | 'O';
/** the mouth family for a vowel group and how much of the syllable's size it opens */
function vowelOf(v: string, after: string, magic: boolean): [Vowel, number] {
  // a short o in a closed syllable ("not", "Ob-", "got", "on") is an open "ah", not a round O (review round 2: the
  // skeptic's "not!" read as a kiss); a long o ("no", "Nobel", "folks", "home", "known") stays round
  if (v === 'o' && after.length && !magic && !/^(r|w|l[dktl]|[^aeiouy][aeiouy])/.test(after)) return ['A', 1];
  // a short e ("mem", "tell") is an open "eh"
  if (v === 'e' && after.length && !magic && !/^(r|[^aeiouy][aeiouy])/.test(after)) return ['A', LIPSYNC.shortE];
  return [vowelShape(v, after), 1];
}
function vowelShape(v: string, after: string): Vowel {
  if (/oo|ou|ow|oa|ew|ue|ui/.test(v)) return 'O';
  if (/ee|ea|ie|ei|ey|ay|ai/.test(v)) return 'E';
  if (v === 'o') return 'O';
  if (v === 'u') return /^(ll|sh)/.test(after) || !after.length ? 'O' : 'A';
  if (v === 'a') return /^(ll|w)/.test(after) ? 'O' : 'A';
  if (v === 'i') return /^gh/.test(after) ? 'A' : 'E';
  if (v.startsWith('o')) return 'O';
  if (v.startsWith('a')) return 'A';
  return 'E';
}

/** split a sung word into syllables: [onset consonants, vowel group, following letters] */
export function syllables(word: string): { onset: string; v: string; after: string; magic?: boolean }[] {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return [];
  // a silent final e (not "the", "be", not "-le"): the vowel before it is long ("home", "code")
  let magic = false;
  if (w.length > 3 && w.endsWith('e') && !w.endsWith('le') && /[aeiouy][^aeiouy]+e$/.test(w)) {
    w = w.slice(0, -1);
    magic = true;
  } else if (w.length > 4 && /[aeiouy][^aeiouycgsxz]es$/.test(w) && !/(ch|sh)es$/.test(w)) {
    // a silent e before a plural s ("machines", "tones"): one syllable, not "ma-chi-nes"
    w = w.slice(0, -2) + 's';
    magic = true;
  }
  const out: { onset: string; v: string; after: string; magic?: boolean }[] = [];
  const re = /([^aeiouy]*)([aeiouy]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(w))) out.push({ onset: m[1], v: m[2], after: w.slice(re.lastIndex) });
  if (magic && out.length) out[out.length - 1].magic = true;
  if (!out.length) out.push({ onset: w, v: 'u', after: '' });
  return out;
}

/** the words in time order, with squeezed words stretched back into the pause before them (LIPSYNC.minWord) */
function cleanWords(words: SungWord[]): SungWord[] {
  const W = words.filter((w) => w.t1 > w.t0 && /[a-z]/i.test(w.text)).sort((a, b) => a.t0 - b.t0).map((w) => ({ ...w }));
  const M = LIPSYNC.minWord;
  for (let i = 0; i < W.length; i++) {
    const w = W[i];
    const want = Math.min(M.max, M.base + M.perLetter * w.text.replace(/[^a-z]/gi, '').length);
    if (w.t1 - w.t0 >= want) continue;
    const floor = i > 0 ? W[i - 1].t1 + M.gap : w.t0 - want;
    w.t0 = Math.max(Math.min(w.t0, w.t1 - want), Math.min(w.t0, floor));
  }
  return W;
}

// ------------------------------------------------------------------ the lip-sync track
type Fam = Vowel | 'F' | 'M';
interface LipKey {
  t: number;
  dur: number;
  fam: Fam;
  lev: number;
  /** a vowel's opening (its attack shortens when the next shape comes soon) */
  vowel?: boolean;
  /** filled at build: the track's value when this key starts */
  f0?: Fam;
  l0?: number;
}

export interface Lipsync {
  /** the replacement mouth at t (null outside the singing: the pose's rest mouth) and how far it is from singing */
  at(t: number): { mouth: MouthName | null; since: number; until: number };
}

const smooth01 = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : minJerk(u));

export function lipsync(words: SungWord[]): Lipsync {
  const W = cleanWords(words);
  const L = LIPSYNC;
  const keys: LipKey[] = [];
  /** [start, end] of each sung stretch (from its first shape to its settle) */
  const spans: [number, number][] = [];
  let spanStart = -1;
  let lastVowelKey = -Infinity;
  W.forEach((wd, i) => {
    const syl = syllables(wd.text);
    const n = Math.max(1, syl.length);
    const d = (wd.t1 - wd.t0) / n;
    const small = SMALL.test(wd.text.toLowerCase().replace(/[^a-z']/g, ''));
    const prev = W[i - 1];
    const joined = !!prev && wd.t0 - prev.t1 <= L.gap;
    const bare = !/[aeiouy]/i.test(wd.text);
    syl.forEach((s, k) => {
      const st = wd.t0 + k * d;
      // a word with no vowel ("Pfft!", "Hmm", "Shh") holds the shape of its consonant: the bite, shut lips, or a small E
      const [vf, vk] = bare ? (['E', 1] as [Vowel, number]) : vowelOf(s.v, s.after, !!s.magic);
      const fam: Fam = bare ? (/f/i.test(wd.text) ? 'F' : /m/i.test(wd.text) ? 'M' : 'E') : vf;
      const size = bare && fam !== 'E' ? 1 : Math.min(1, L.min + (1 - L.min) * smooth01((d - L.short) / (L.long - L.short))) * (small ? L.small : 1) * vk;
      let vt = st - L.lead;
      const k0 = keys.length;
      if (/^[mbp]/.test(s.onset)) {
        // the lips meet before the sound and part on it (shut at least two frames)
        const shutAt = Math.max(st - L.closeLead, lastVowelKey + L.show);
        const rise = Math.min(L.closeRise, Math.max(0.03, shutAt - lastVowelKey - 0.06));
        keys.push({ t: shutAt - rise, dur: rise, fam: 'M', lev: 0 });
        vt = Math.max(st - L.closeEnd, shutAt + L.shutMin);
      } else if (/^(f|v|ph)/.test(s.onset)) {
        const at = Math.max(st - L.fLead, lastVowelKey + L.show);
        keys.push({ t: at - L.fRise, dur: L.fRise, fam: 'F', lev: 1 });
        vt = Math.max(st + L.fOpen - L.lead, at + 0.05);
      } else if (s.onset.length && (k > 0 || joined) && vt - lastVowelKey > L.attack + L.dipDur + 0.06) {
        // a consonant between two vowels: the mouth comes part way to closed
        keys.push({ t: vt - L.dipAt - L.dipDur / 2, dur: L.dipDur, fam: fam, lev: L.dip });
      }
      keys.push({ t: vt, dur: L.attack, fam, lev: size, vowel: true });
      lastVowelKey = vt;
      if (spanStart < 0) spanStart = keys[k0].t;
      // a held note eases back a touch over its length
      if (d > L.held) keys.push({ t: vt + L.attack, dur: d - L.attack, fam, lev: size * (1 - L.sag) });
    });
    const next = W[i + 1];
    if (!next || next.t0 - wd.t1 > L.gap) {
      const last = keys[keys.length - 1];
      const at = wd.t1 - 0.03;
      keys.push({ t: at, dur: L.settle, fam: last.fam === 'M' || last.fam === 'F' ? 'A' : last.fam, lev: 0 });
      spans.push([spanStart, at + L.settle]);
      spanStart = -1;
    }
  });
  keys.sort((a, b) => a.t - b.t);
  // a vowel squeezed by the next shape opens faster, so it still reaches most of its size (never a one-frame flash)
  keys.forEach((k, i) => {
    const nx = keys[i + 1];
    if (k.vowel && nx && nx.t - k.t < k.dur / 0.7) k.dur = Math.max(0.05, (nx.t - k.t) * 0.7);
  });
  // walk the keys once: each starts from where the track is when it begins
  let f: Fam = 'A';
  let l = 0;
  let prevK: LipKey | null = null;
  for (const k of keys) {
    if (prevK) {
      const v = evalKey(prevK, k.t);
      f = v.fam;
      l = v.lev;
    }
    k.f0 = f;
    k.l0 = l;
    prevK = k;
  }
  const find = (t: number) => {
    let lo = 0;
    let hi = keys.length - 1;
    if (!keys.length || t < keys[0].t) return -1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (keys[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  return {
    at(t: number) {
      // how far t is from the nearest sung stretch (for the rest mouth's in-between)
      let since = Infinity;
      let until = Infinity;
      for (const [a, b] of spans) {
        if (t >= a && t <= b) {
          since = 0;
          until = 0;
          break;
        }
        if (t > b) since = Math.min(since, t - b);
        else until = Math.min(until, a - t);
      }
      const i = find(t);
      if (i < 0 || since > 0) return { mouth: since > 0 && since < L.restAfter && i >= 0 ? 'closed' : null, since, until };
      let v = evalKey(keys[i], t);
      if (!LIPS_ON) v = { fam: keys[i].fam, lev: keys[i].lev };
      return { mouth: shapeOf(v.fam, v.lev), since, until };
    },
  };
}

function evalKey(k: LipKey, t: number): { fam: Fam; lev: number } {
  const u = smooth01((t - k.t) / k.dur);
  const f0 = k.f0 ?? k.fam;
  const l0 = k.l0 ?? 0;
  let lev = l0 + (k.lev - l0) * u;
  let fam: Fam = k.fam;
  const shut = LIPSYNC.shut;
  if (f0 !== k.fam) {
    // closing: the old shape closes all the way (switching at a fixed u flashed the new family's first in-between for a
    // frame, "Pfft" → A1 at 43.30)
    if (k.lev < shut || k.fam === 'M') fam = lev >= shut ? f0 : k.fam;
    else if (l0 < shut || f0 === 'M') fam = k.fam; // opening from shut: the new shape opens
    else {
      // two open shapes: through a smaller opening, the shape changing halfway
      lev -= LIPSYNC.cross * Math.sin(Math.PI * u) * Math.min(l0, k.lev);
      fam = u < 0.5 ? f0 : k.fam;
    }
  }
  return { fam, lev };
}

function shapeOf(fam: Fam, lev: number): MouthName {
  if (fam === 'M') return 'closed';
  if (fam === 'F') return lev >= 0.5 ? 'F' : 'closed';
  const L = LADDER[fam];
  // below about half its first in-between a mouth reads shut (a 0.2 opening shown as the 0.5 in-between popped)
  if (lev < Math.max(LIPSYNC.shut, L[0][1] * 0.55)) return 'closed';
  let best = L[0][0];
  let bd = Infinity;
  for (const [name, v] of L) {
    const dd = Math.abs(v - lev);
    if (dd < bd) {
      bd = dd;
      best = name;
    }
  }
  return best;
}

// ------------------------------------------------------------------ the acting track (head and body)
export interface ActingState {
  /** head: nod (+ down), tilt (+ toward its left), turn (+ toward its left), rad */
  nod: number;
  tilt: number;
  turn: number;
  /** chest: pitch (+ forward), roll, yaw (rad); the breath's swell (0..1) */
  chestPitch: number;
  chestRoll: number;
  chestYaw: number;
  breath: number;
  /** lid closure 0..1 from the phrase blinks; a brow lift */
  blink: number;
  brow: number;
}

export interface Acting {
  at(t: number): ActingState;
  /** is a phrase blink within `win` s of t? (the puppet's idle blinks keep clear of them) */
  blinkNear(t: number, win: number): boolean;
}

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface Posture {
  t0: number;
  t1: number;
  roll: number;
  yaw: number;
  pitch: number;
}

export function acting(words: SungWord[], seed: number, browAmt: number): Acting {
  const W = cleanWords(words);
  const A = ACTING;
  // phrases
  const phrases: SungWord[][] = [];
  for (const w of W) {
    const cur = phrases[phrases.length - 1];
    if (cur && w.t0 - cur[cur.length - 1].t1 <= A.phraseGap) cur.push(w);
    else phrases.push([w]);
  }
  // each phrase's posture keys: [start of the move, end of the move, target]
  const P = A.posture;
  const postKeys: Posture[] = [];
  phrases.forEach((ph, j) => {
    const ts = ph[0].t0;
    const te = ph[ph.length - 1].t1;
    const side = (j + Math.floor(hash(seed + 0.7) * 2)) % 2 ? 1 : -1;
    const h1 = hash(seed * 3.1 + j * 1.7);
    const h2 = hash(seed * 5.3 + j * 2.9);
    const h3 = hash(seed * 7.7 + j * 4.3);
    postKeys.push({ t0: ts - P.lead - P.ease, t1: ts - P.lead, roll: side * P.roll * (0.5 + 0.5 * h1), yaw: P.yaw * (2 * h2 - 1), pitch: P.pitch * (h3 - 0.35) });
    const next = phrases[j + 1];
    // home after the phrase, unless the next one starts before it would get there
    if (!next || next[0].t0 - P.lead - P.ease > te + 0.15 + P.out) postKeys.push({ t0: te + 0.15, t1: te + 0.15 + P.out, roll: 0, yaw: 0, pitch: 0 });
  });
  // stressed words: the longest first, at least stroke.gap apart
  const S = A.stroke;
  const cand = W.map((w, i) => ({ w, i, d: w.t1 - w.t0 })).filter((c) => c.d >= S.stress).sort((a, b) => b.d - a.d);
  const strokes: { t: number; side: number }[] = [];
  for (const c of cand) {
    if (strokes.every((s) => Math.abs(s.t - c.w.t0) >= S.gap)) strokes.push({ t: c.w.t0, side: hash(seed + c.i * 0.37) < 0.5 ? -1 : 1 });
  }
  strokes.sort((a, b) => a.t - b.t);
  // blinks on some phrase starts and ends
  const B = A.blink;
  const blinks: number[] = [];
  phrases.forEach((ph, j) => {
    if (hash(seed * 11.3 + j * 0.91) < B.start) blinks.push(ph[0].t0 - B.lead);
    if (hash(seed * 13.7 + j * 1.31) < B.end) blinks.push(ph[ph.length - 1].t1 + B.after);
  });
  const starts = phrases.map((ph) => ph[0].t0);

  const postureAt = (t: number) => {
    let r = 0;
    let y = 0;
    let p = 0;
    for (const k of postKeys) {
      if (t <= k.t0) break;
      const u = move(t, k.t0, k.t1, { over: 0.04, settle: 0.4, pIn: 1.8, pOut: 2.4 });
      r += (k.roll - r) * u;
      y += (k.yaw - y) * u;
      p += (k.pitch - p) * u;
    }
    return { r, y, p };
  };
  const strokeAt = (t: number) => {
    let nod = 0;
    let roll = 0;
    let brow = 0;
    for (const s of strokes) {
      const tl = s.t - S.lead;
      const ta = tl - S.down;
      if (t < ta - S.anticDur || t > tl + S.up) continue;
      // a little rise from rest, a pause at its top, the dip landing on the word, the way back (no leg starts mid-swing)
      let antic = 0;
      let down = 0;
      if (t < ta) antic = smooth01((t - (ta - S.anticDur)) / S.anticDur);
      else if (t < tl) {
        down = smooth01((t - ta) / S.down);
        antic = 1 - down;
      } else down = 1 - smooth01((t - tl) / S.up);
      nod += S.dip * down - S.antic * antic;
      roll += S.roll * s.side * down;
      brow += down;
    }
    return { nod, roll, brow: Math.min(1, brow) };
  };
  const breathAt = (t: number) => {
    let b = 0;
    for (const ts of starts) {
      if (t < ts - A.breath.lead || t > ts + 1) continue;
      b = Math.max(b, t < ts - 0.05 ? smooth01((t - (ts - A.breath.lead)) / (A.breath.lead - 0.05)) : 1 - smooth01((t - (ts - 0.05)) / 0.9));
    }
    return b;
  };
  const blinkAt = (t: number) => {
    let c = 0;
    for (const b0 of blinks) {
      const u = (t - b0) / B.dur;
      if (u > 0 && u < 1) c = Math.max(c, u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65);
    }
    return c;
  };
  return {
    blinkNear(t: number, win: number) {
      return ACT_ON && blinks.some((b0) => Math.abs(t - b0) < win);
    },
    at(t: number): ActingState {
      if (!ACT_ON || !W.length) return { nod: 0, tilt: 0, turn: 0, chestPitch: 0, chestRoll: 0, chestYaw: 0, breath: 0, blink: 0, brow: 0 };
      const po = postureAt(t);
      const st = strokeAt(t);
      const br = breathAt(t);
      const lagT = t - A.body.lag;
      const pl = postureAt(lagT);
      const sl = strokeAt(lagT);
      return {
        nod: po.p + st.nod + A.breath.lift * br,
        tilt: po.r + st.roll,
        turn: po.y,
        chestPitch: A.body.pitch * (pl.p + sl.nod),
        chestRoll: A.body.roll * (pl.r + sl.roll),
        chestYaw: A.body.yaw * pl.y,
        breath: br,
        blink: blinkAt(t),
        brow: browAmt * st.brow,
      };
    },
  };
}
