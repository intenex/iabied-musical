/**
 * Character timing → the display text. ElevenLabs returns one time span per
 * character of the text it was sent (which may or may not include the [audio
 * tags], sometimes with odd durations on them). We drop bracketed tag spans,
 * align what is left to the display text with an edit-distance alignment
 * (robust to normalisation, quotes, dashes) and interpolate anything unmatched.
 */
import type { Alignment } from './eleven.ts';
import { syllables } from '../../src/score/timemap.ts';

export interface CharTimes {
  text: string;
  t0: number[];
  t1: number[];
}

export interface WordTimes {
  text: string;
  t0: number;
  t1: number;
}

export interface TagSpan {
  tag: string;
  t0: number;
  t1: number;
  /** index in the display text the tag sits before */
  at: number;
}

export interface Mapped {
  chars: CharTimes;
  words: WordTimes[];
  tags: TagSpan[];
  /** display chars matched to an aligned character (the rest are interpolated) */
  matched: number;
}

const norm = (c: string) => {
  const l = c.toLowerCase();
  if (l === '—' || l === '–' || l === '‒') return '-';
  if (l === '’' || l === '‘' || l === '`') return "'";
  if (l === '“' || l === '”') return '"';
  if (l === '…') return '.';
  if (/\s/.test(l)) return ' ';
  return l;
};

const isWordChar = (c: string) => /[\p{L}\p{N}]/u.test(c);

/** Map an alignment (clip-local seconds) onto `display`. */
export function mapAlignment(display: string, al: Alignment): Mapped {
  // flatten (an entry may hold more than one character)
  const fc: string[] = [];
  const f0: number[] = [];
  const f1: number[] = [];
  al.characters.forEach((s, k) => {
    const a = al.character_start_times_seconds[k];
    const b = al.character_end_times_seconds[k];
    const parts = [...s];
    parts.forEach((c, j) => {
      fc.push(c);
      f0.push(a + ((b - a) * j) / parts.length);
      f1.push(a + ((b - a) * (j + 1)) / parts.length);
    });
  });
  // drop [tag] spans, remembering their times
  const joined = fc.join('');
  const isTag = new Uint8Array(fc.length);
  const tagSpans: { tag: string; a: number; b: number }[] = [];
  for (const m of joined.matchAll(/\[[^\]]*\]/g)) {
    // joined indices == fc indices (fc entries are single code points; joined may use surrogate pairs)
    const a = [...joined.slice(0, m.index!)].length;
    const len = [...m[0]].length;
    for (let k = a; k < a + len; k++) isTag[k] = 1;
    tagSpans.push({ tag: m[0].slice(1, -1).trim().toLowerCase(), a, b: a + len - 1 });
  }
  const ac: string[] = [];
  const a0: number[] = [];
  const a1: number[] = [];
  const keptIndex: number[] = [];
  for (let k = 0; k < fc.length; k++)
    if (!isTag[k]) {
      ac.push(norm(fc[k]));
      a0.push(f0[k]);
      a1.push(f1[k]);
      keptIndex.push(k);
    }
  const D = [...display];
  const dn = D.map(norm);
  const n = D.length;
  const m = ac.length;
  const match = new Int32Array(n).fill(-1);
  if (n * m <= 6_000_000 && m > 0) {
    // Levenshtein with backtrace
    const W = m + 1;
    const cost = new Int32Array((n + 1) * W);
    const back = new Uint8Array((n + 1) * W); // 0 diag, 1 up (skip display char), 2 left (skip aligned char)
    for (let i = 0; i <= n; i++) (cost[i * W] = i), (back[i * W] = 1);
    for (let j = 0; j <= m; j++) (cost[j] = j), (back[j] = 2);
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= m; j++) {
        const sub = cost[(i - 1) * W + j - 1] + (dn[i - 1] === ac[j - 1] ? 0 : 1);
        const up = cost[(i - 1) * W + j] + 1;
        const left = cost[i * W + j - 1] + 1;
        let best = sub;
        let dir = 0;
        if (up < best) (best = up), (dir = 1);
        if (left < best) (best = left), (dir = 2);
        cost[i * W + j] = best;
        back[i * W + j] = dir;
      }
    let i = n;
    let j = m;
    while (i > 0 || j > 0) {
      const d = i === 0 ? 2 : j === 0 ? 1 : back[i * W + j];
      if (d === 0) {
        if (dn[i - 1] === ac[j - 1] || (isWordChar(D[i - 1]) && /[\p{L}\p{N}]/u.test(ac[j - 1]))) match[i - 1] = j - 1;
        i--;
        j--;
      } else if (d === 1) i--;
      else j--;
    }
  } else if (m > 0) {
    // very long text: proportional mapping
    for (let i = 0; i < n; i++) match[i] = Math.min(m - 1, Math.round((i / Math.max(1, n - 1)) * (m - 1)));
  }
  const t0 = new Array<number>(n).fill(NaN);
  const t1 = new Array<number>(n).fill(NaN);
  let matched = 0;
  for (let i = 0; i < n; i++)
    if (match[i] >= 0) {
      t0[i] = a0[match[i]];
      t1[i] = a1[match[i]];
      matched++;
    }
  // interpolate unmatched runs between their matched neighbours
  const first = a0.length ? a0[0] : 0;
  const last = a1.length ? a1[a1.length - 1] : 0;
  for (let i = 0; i < n; ) {
    if (!Number.isNaN(t0[i])) {
      i++;
      continue;
    }
    let k = i;
    while (k < n && Number.isNaN(t0[k])) k++;
    const from = i > 0 ? t1[i - 1] : first;
    const to = k < n ? t0[k] : Math.max(from, last);
    const step = (to - from) / (k - i);
    for (let q = i; q < k; q++) {
      t0[q] = from + step * (q - i);
      t1[q] = from + step * (q - i + 1);
    }
    i = k;
  }
  // monotonic
  for (let i = 0; i < n; i++) {
    if (i > 0 && t0[i] < t0[i - 1]) t0[i] = t0[i - 1];
    if (t1[i] < t0[i]) t1[i] = t0[i];
  }
  const chars: CharTimes = { text: display, t0, t1 };
  // tags: where they sit in the display text (first kept char after the tag)
  const tags: TagSpan[] = tagSpans.map((s) => {
    let at = 0;
    const nextKept = keptIndex.findIndex((k) => k > s.b);
    if (nextKept >= 0) {
      const di = match.indexOf(nextKept);
      at = di >= 0 ? di : 0;
    } else at = n;
    return { tag: s.tag, t0: f0[s.a], t1: f1[s.b], at };
  });
  return { chars, words: wordsFromChars(chars), tags, matched };
}

/** whitespace-separated words of the display text, timed by their letters */
export function wordsFromChars(chars: CharTimes): WordTimes[] {
  const D = [...chars.text];
  const out: WordTimes[] = [];
  let i = 0;
  while (i < D.length) {
    if (/\s/.test(D[i])) {
      i++;
      continue;
    }
    let k = i;
    while (k < D.length && !/\s/.test(D[k])) k++;
    const idx = [];
    for (let q = i; q < k; q++) if (isWordChar(D[q])) idx.push(q);
    const a = idx.length ? idx[0] : i;
    const b = idx.length ? idx[idx.length - 1] : k - 1;
    out.push({ text: D.slice(i, k).join(''), t0: chars.t0[a], t1: chars.t1[b] });
    i = k;
  }
  for (let w = 1; w < out.length; w++) {
    if (out[w].t0 < out[w - 1].t1) out[w].t0 = out[w - 1].t1;
    if (out[w].t1 < out[w].t0) out[w].t1 = out[w].t0;
  }
  return out;
}

/**
 * Scratch timing: no aligner, so spread the voiced span over the words by
 * syllables (plus a pause after punctuation). When the voice's internal pauses
 * line up one-to-one with the text's phrase breaks, each phrase is spread over
 * its own voiced segment instead. Returns an alignment of `display` itself.
 */
export function estimateAlignment(display: string, voiced: { start: number; end: number }[]): Alignment {
  const D = [...display];
  const tokens: { a: number; b: number; w: number; brk: boolean }[] = [];
  for (const m of display.matchAll(/\S+/g)) {
    const a = [...display.slice(0, m.index!)].length;
    const b = a + [...m[0]].length;
    const brk = /[,.;:!?—-]["”')]*$/.test(m[0]);
    tokens.push({ a, b, w: syllables(m[0]) + (brk ? 0.5 : 0), brk });
  }
  const phrases: (typeof tokens)[] = [];
  let cur: typeof tokens = [];
  for (const t of tokens) {
    cur.push(t);
    if (t.brk) phrases.push(cur), (cur = []);
  }
  if (cur.length) phrases.push(cur);
  const segs = voiced.length ? voiced : [{ start: 0, end: 0.5 }];
  const groups: { toks: typeof tokens; start: number; end: number }[] = [];
  if (segs.length === phrases.length) phrases.forEach((p, k) => groups.push({ toks: p, start: segs[k].start, end: segs[k].end }));
  else groups.push({ toks: tokens, start: segs[0].start, end: segs[segs.length - 1].end });
  const t0 = new Array<number>(D.length).fill(NaN);
  const t1 = new Array<number>(D.length).fill(NaN);
  for (const g of groups) {
    const total = g.toks.reduce((s, t) => s + t.w, 0) || 1;
    let acc = 0;
    for (const t of g.toks) {
      const w0 = g.start + ((g.end - g.start) * acc) / total;
      acc += t.w;
      // the punctuation pause sits after the word, not inside it
      const w1 = g.start + ((g.end - g.start) * (acc - (t.brk ? 0.5 : 0))) / total;
      const len = t.b - t.a;
      for (let q = t.a; q < t.b; q++) {
        t0[q] = w0 + ((w1 - w0) * (q - t.a)) / len;
        t1[q] = w0 + ((w1 - w0) * (q - t.a + 1)) / len;
      }
    }
  }
  // spaces: span the gap between neighbours
  for (let q = 0; q < D.length; q++)
    if (Number.isNaN(t0[q])) {
      const prev = q > 0 ? t1[q - 1] : segs[0].start;
      let k = q;
      while (k < D.length && Number.isNaN(t0[k])) k++;
      const next = k < D.length ? t0[k] : prev;
      for (let r = q; r < k; r++) {
        t0[r] = prev + ((next - prev) * (r - q)) / (k - q);
        t1[r] = prev + ((next - prev) * (r - q + 1)) / (k - q);
      }
    }
  return { characters: D, character_start_times_seconds: t0, character_end_times_seconds: t1 };
}

/**
 * Aligners get the edge words wrong: the first letter often starts at 0.0, and
 * the last word either runs on through the clip's trailing silence or stops
 * early and hands its time to the final full stop. Fit the first word's start
 * to the audio's speech onset, and the last word's end to `loudEnd` (the last
 * speech-loud moment), never past the offset, rescaling the letters inside
 * those words; interior words keep their aligned times.
 */
export function fitToSpan(m: Mapped, onset: number, offset: number, loudEnd = offset): Mapped {
  const D = [...m.chars.text];
  const t0 = m.chars.t0.slice();
  const t1 = m.chars.t1.slice();
  const wordIdx = D.map((c, i) => (isWordChar(c) ? i : -1)).filter((i) => i >= 0);
  if (!wordIdx.length) return m;
  const firstLetter = wordIdx[0];
  const lastLetter = wordIdx[wordIdx.length - 1];
  const rescale = (a: number, b: number, from0: number, from1: number, to0: number, to1: number) => {
    const k = from1 > from0 ? (to1 - to0) / (from1 - from0) : 0;
    for (let i = a; i <= b; i++) {
      t0[i] = to0 + (t0[i] - from0) * k;
      t1[i] = to0 + (t1[i] - from0) * k;
    }
  };
  const wordEnd = (i: number) => {
    let b = i;
    while (b < D.length - 1 && !/\s/.test(D[b + 1]) && isWordChar(D[b + 1])) b++;
    return b;
  };
  const wordStart = (i: number) => {
    let a = i;
    while (a > 0 && !/\s/.test(D[a - 1]) && isWordChar(D[a - 1])) a--;
    return a;
  };
  // first word: no earlier than the onset
  if (t0[firstLetter] < onset) {
    const b = wordEnd(firstLetter);
    rescale(firstLetter, b, t0[firstLetter], t1[b], onset, Math.max(t1[b], onset + 0.03));
  }
  for (let i = 0; i < firstLetter; i++) t0[i] = t1[i] = t0[firstLetter];
  // last word: ends at the last loud moment, never after the offset
  const end = Math.min(offset, Math.max(loudEnd, 0));
  const la = wordStart(lastLetter);
  if (Math.abs(t1[lastLetter] - end) > 0.02 && end > t0[la] + 0.03) rescale(la, lastLetter, t0[la], t1[lastLetter], t0[la], end);
  else if (t1[lastLetter] > offset) rescale(la, lastLetter, t0[la], t1[lastLetter], Math.min(t0[la], offset - 0.03), offset);
  for (let i = lastLetter + 1; i < D.length; i++) {
    t0[i] = t1[lastLetter];
    t1[i] = Math.max(t1[lastLetter], offset);
  }
  for (let i = 0; i < D.length; i++) {
    t0[i] = Math.min(Math.max(t0[i], i > 0 ? t0[i - 1] : t0[i]), offset);
    t1[i] = Math.min(Math.max(t1[i], t0[i]), offset);
  }
  const chars = { text: m.chars.text, t0, t1 };
  return { ...m, chars, words: wordsFromChars(chars) };
}
