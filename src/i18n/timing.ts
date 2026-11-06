/**
 * Translated read-along lyrics: turns a language file's lines (public/lyrics/<lang>/<song>.json, format in
 * public/lyrics/README.md) into timed lines the film's own lyric layer draws (drawLyrics, kit/lyrics.ts).
 *
 * Each translated line keeps its English line's start and end. Its units (the `text` split at spaces, or
 * `units`) share the English words' SUNG time, the pauses between English words skipped, in proportion to
 * their length; a unit boundary near an English word boundary snaps to it, so units start on sung onsets.
 * `at` pins units to English words exactly. Pure functions: used by the site overlay and tools/i18n/check.ts.
 */

export interface LangLine {
  i: number;
  voice?: string;
  en?: string;
  text: string;
  unsung?: boolean;
  /** explicit karaoke units (else `text` split at spaces) */
  units?: string[];
  /** the English word index each unit starts on (increasing, first 0) */
  at?: number[];
  /** relative unit lengths (else counted from the characters) */
  w?: number[];
}

export interface LangFile {
  lang: string;
  song: string;
  title?: string;
  lines: LangLine[];
}

export interface Word {
  text: string;
  t0: number;
  t1: number;
}

/** a unit boundary within this fraction of an English word's sung time from that word's edge snaps to it */
const SNAP = 0.3;
/** every English word counts at least this long (s), so a clipped aligner word still carries its share */
const MIN_WORD = 0.06;

const KANA_SMALL = /[ゃゅょャュョぁぃぅぇぉァィゥェォゎヮ]/;
const KANA = /[぀-ヿㇰ-ㇿｦ-ﾟ]/;
const HAN = /[㐀-䶿一-鿿豈-﫿]/;
const HANGUL = /[가-힯]/;
const LATIN = /[A-Za-zÀ-ɏ]/;
const DIGIT = /[0-9０-９]/;

/** a unit's sung length in rough syllables (morae for Japanese) */
export function unitWeight(u: string, lang: string): number {
  let w = 0;
  for (const ch of u) {
    if (KANA_SMALL.test(ch)) w += 0;
    else if (ch === 'ー' || ch === 'っ' || ch === 'ッ') w += 0.7;
    else if (KANA.test(ch)) w += 1;
    else if (HAN.test(ch)) w += lang.startsWith('ja') ? 1.6 : 1;
    else if (HANGUL.test(ch)) w += 1;
    else if (LATIN.test(ch)) w += 0.34;
    else if (DIGIT.test(ch)) w += 1;
  }
  return Math.max(0.5, w);
}

export function unitsOf(l: LangLine): string[] {
  if (l.units?.length) return l.units;
  return l.text.trim().split(/[\s　]+/).filter(Boolean);
}

/**
 * Lay a translated line's units over its English words. Returns one timed word per unit.
 * `en` are the English line's words (aligned times).
 */
export function timeUnits(l: LangLine, en: Word[], lang: string): Word[] {
  const units = unitsOf(l);
  if (!units.length || !en.length) return [];
  const seg = en.map((w) => ({ a: w.t0, b: Math.max(w.t1, w.t0 + MIN_WORD) }));
  // pinned: unit j runs from its word's onset to the end of the word before the next unit's
  if (l.at && l.at.length === units.length) {
    const at = l.at.map((k) => Math.max(0, Math.min(en.length - 1, k | 0)));
    return units.map((text, j) => {
      const k0 = at[j];
      const k1 = j + 1 < at.length ? Math.max(k0, at[j + 1] - 1) : en.length - 1;
      return { text, t0: seg[k0].a, t1: Math.max(seg[k1].b, seg[k0].a + MIN_WORD) };
    });
  }
  // the sung-time axis: the English words end to end, gaps removed
  const cum = [0];
  for (const s of seg) cum.push(cum[cum.length - 1] + (s.b - s.a));
  const S = cum[cum.length - 1];
  const wts = l.w && l.w.length === units.length ? l.w.map((x) => Math.max(0.05, x)) : units.map((u) => unitWeight(u, lang));
  const W = wts.reduce((a, b) => a + b, 0);
  // boundaries on the sung axis, snapped to English word edges when close
  const bounds = [0];
  let acc = 0;
  for (let j = 0; j < units.length - 1; j++) {
    acc += wts[j];
    let p = (acc / W) * S;
    let best = -1;
    let bestD = Infinity;
    for (let k = 1; k < seg.length; k++) {
      const d = Math.abs(cum[k] - p);
      const room = SNAP * Math.min(cum[k] - cum[k - 1], cum[k + 1] - cum[k]);
      if (d <= room && d < bestD) {
        bestD = d;
        best = k;
      }
    }
    if (best > 0) p = cum[best];
    bounds.push(Math.max(p, bounds[bounds.length - 1]));
  }
  bounds.push(S);
  // sung axis -> real time; at a word edge, a start takes the next word's onset, an end the last word's end
  const toTime = (p: number, start: boolean) => {
    for (let k = 0; k < seg.length; k++) {
      const lo = cum[k];
      const hi = cum[k + 1];
      if (start ? p < hi - 1e-9 : p <= hi + 1e-9) return seg[k].a + Math.max(0, p - lo);
    }
    return seg[seg.length - 1].b;
  };
  return units.map((text, j) => {
    const t0 = toTime(bounds[j], true);
    const t1 = Math.max(toTime(bounds[j + 1], false), t0 + 0.04);
    return { text, t0, t1 };
  });
}

/** a language's lines over the English timed lines: each keeps its timing, its words replaced by the language's timed units */
export function translateLines<L extends { index: number; text: string; words: Word[] }>(lines: L[], lang: LangFile | null): L[] {
  if (!lang) return lines;
  const byI = new Map(lang.lines.map((l) => [l.i, l]));
  return lines.map((l) => {
    const e = byI.get(l.index);
    if (!e?.text?.trim()) return l;
    const words = timeUnits(e, l.words, lang.lang).map((w, k) => ({ ...w, line: l.index, index: k, beat: 0, beats: 0 }));
    return { ...l, text: e.text, words };
  });
}
