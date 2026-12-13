/**
 * THE FILMS IN OTHER LANGUAGES: every word on screen, not only the sung ones, swapped at render time from `?lang=<id>`
 * on the studio page. English never goes through here: without `?lang` nothing is installed and T() returns its input.
 *
 * Three layers (docs/i18n-add-a-language.md):
 *  1. copy.ts: the Vite plugin tools/i18n/vite-film-copy.ts appends `X = __localize(X, 'X')` to each film's copy.ts, so
 *     the strings a section lays out are already translated when it splits, fits or animates them.
 *  2. draw time: fillText, strokeText, measureText and text3d swap what's in the table (words in heroes and sections,
 *     not in copy.ts), and log whatever still holds Latin letters to window.__i18nLeft (the audit, tools/i18n/film-audit.mts).
 *  3. faces: the `font` setter appends the language's faces after each family, italics go upright where the script has
 *     none, wide tracking closes up on scripts drawn solid, and 3D text takes a static CJK face (FILM_FACES, langs.ts).
 *
 * The table: public/i18n/films/<lang>/<song-id>.json
 *   { "lang": "ja", "song": "hopes-and-copes", "strings": { "THE MACHINE": "機械", "No. {n}": "第{n}番" }, "keep": ["Sable"] }
 * `{n}` matches a run of digits (with , . : inside), `{s}` any text (translated too, if it's in the table). A translation
 * takes them in order, or by position as {1}, {2}. A space in a translation in a solid script (Japanese, Chinese) is a
 * place the line may break, drawn as nothing. `keep`: strings or Latin words to leave as they are.
 *
 * Probing: `?lang=xx-probe` changes nothing on screen and records every string drawn (tools/i18n/film-strings.mts).
 */
import { langById, LANGS, type Lang } from '../../i18n/langs.ts';

interface Table {
  lang?: string;
  song?: string;
  strings?: Record<string, string>;
  keep?: string[];
}

interface Pattern {
  /** any case (draw time) */
  re: RegExp;
  /** this case (copy.ts) */
  exact: RegExp;
  to: string;
  literal: number;
}

/** one thing the film drew (the probe's record) */
export interface DrawRec {
  /** the string with digit runs as {n} */
  s: string;
  /** one string as it was drawn */
  raw: string;
  via: 'canvas' | '3d' | 'fit';
  /** section -> the first time it was seen there (-1: at load, drawn into a texture) */
  where: Record<string, number>;
  /** the canvas it was drawn on, in pixels (0 for 3D) */
  canvas: [number, number];
  /** its widest width in ems of its own font (the room it had, whatever the size) */
  em: number;
  /** its largest font size in px */
  px: number;
  /** fitText's box and limits, when it went through fitText */
  fit?: { id: string; w: number; h: number; maxSize: number; minSize: number; maxLines?: number };
  n: number;
}

declare global {
  interface Window {
    /** strings with Latin letters that weren't translated (the release gate) */
    __i18nLeft?: { s: string; raw: string; section: string; t: number; via: string; canvas: string }[];
    /** the probe's records */
    __i18nDump?: () => { draws: DrawRec[]; letters: { run: string; section: string; t: number; canvas: [number, number] }[]; copy: [string, string][] };
    /** how many different strings have been drawn so far (the audit grabs a frame when it grows) */
    __i18nDrawn?: () => number;
    /** the active language, its table's size, and any faces that failed */
    __i18nInfo?: { lang: string; song: string; strings: number; probe: boolean };
  }
}

const PROBE = 'xx-probe';
/** solid scripts: no spaces between words, any character may start a line (with the usual exceptions) */
const CJK_CHAR = '⺀-鿿豈-﫿＀-￯가-힯';
const CJK = new RegExp(`[${CJK_CHAR}]`);
const SOFT_SPACE = new RegExp(`([${CJK_CHAR}])[ \\u00A0]+(?=[${CJK_CHAR}])`, 'g');
const LATIN = /[A-Za-zÀ-ɏ]/;
const LATIN_WORDS = /[A-Za-zÀ-ɏ]+/g;
const LATIN_WORD = /[A-Za-zÀ-ɏ]{2,}/;
const DIGITS = /\d+(?:[.,:]\d+)*/g;
/** copy.ts fields that are never words on screen: code looks these up (tools/i18n/film-strings.mts leaves them out too) */
export const NOT_WORDS = /^(id|key|src|source|font|family|color|colour|url|file|path|art|icon|god|kind|type|mode|shape|sprite|image|img|pose)$/;

let lang: Lang | null = null;
let probe = false;
let song = '';
const exact = new Map<string, string>();
const folded = new Map<string, string>();
/** whitespace normalised, case kept */
const spaced = new Map<string, string>();
let patterns: Pattern[] = [];
const keep = new Set<string>();
const keepWords = new Set<string>();
/** the Latin words in the translations: a string made of these is a translation's own (a name, "AI") */
const vocab = new Set<string>();
const cache = new Map<string, string>();
const strictCache = new Map<string, string>();
let paused = 0;
let at = { section: 'load', t: -1 };

export const filmLang = () => (lang && !probe ? lang.id : 'en');
export const hasCJK = (s: string) => CJK.test(s);
/** this language wraps its lines anywhere (fit.ts) */
export const solidScript = () => !!lang?.film?.solid && !probe;

function fold(s: string) {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function fill(to: string, caps: string[]) {
  let k = 0;
  return to.replace(/\{(n|s|\d+)\}/g, (_, which: string) => {
    const j = /\d/.test(which) ? Number(which) - 1 : k++;
    const v = caps[j] ?? '';
    return which === 's' ? translate(v) : v;
  });
}

/** a phrase in a solid script longer than this gets break marks between its characters (below) */
const LONG_PHRASE = 12;

/**
 * Many layouts wrap with their own `text.split(' ')`, measuring `line + ' ' + word`. A long string with no spaces can't
 * wrap there and runs out of its box, so at the source a long phrase gets a marked space wherever a line may break
 * (the marks are drawn and measured as nothing; Latin words and numbers stay whole). Short strings keep what the
 * translator wrote, so a layout that places words or letters one by one isn't spaced out.
 */
function breakMarks(s: string): string {
  return s
    .split(' ')
    .map((phrase) => {
      const tokens = phrase.match(/[A-Za-zÀ-ɏ0-9][A-Za-zÀ-ɏ0-9.,:%'’-]*|./gu) ?? [];
      if (tokens.length < LONG_PHRASE) return phrase;
      let out = tokens[0];
      for (let i = 1; i < tokens.length; i++) out += (NO_LINE_START.test(tokens[i]) || NO_LINE_END.test(tokens[i - 1]) ? '' : ' ') + tokens[i];
      return out;
    })
    .join(' ');
}

/**
 * The translation, or the string itself. `strict` is for copy.ts, where a string is either the table's key or a code id:
 * only its exact words count (whitespace aside), so `art: 'medicine'` doesn't turn into the translation of MEDICINE.
 * At draw time case doesn't count: a layout may have upper-cased the string.
 */
function translate(s: string, strict = false): string {
  if (!s) return s;
  const memo = strict ? strictCache : cache;
  const hit = memo.get(s);
  if (hit !== undefined) return hit;
  let out = exact.get(s);
  if (out === undefined) {
    const f = fold(s);
    if (strict) out = spaced.get(s.replace(/\s+/g, ' ').trim());
    else out = folded.get(f);
    if (out === undefined && LATIN.test(s)) {
      const bare = s.replace(/\s+/g, ' ').trim();
      for (const p of patterns) {
        const m = (strict ? p.exact : p.re).exec(bare);
        if (m) {
          out = fill(p.to, m.slice(1));
          break;
        }
      }
    }
    if (out !== undefined) {
      // whitespace around a string is the layout's: keep it
      const lead = /^\s*/.exec(s)![0];
      const trail = /\s*$/.exec(s)![0];
      out = lead + out + trail;
    }
  }
  // a layout may split on the English's own ' · ' (`const [a, b] = chip.split(' · ')`): a translation keeps that separator
  if (out !== undefined && s.includes(' · ') && !out.includes(' · ')) out = out.replace(/\s*[・·]\s*/g, ' · ');
  const r = out !== undefined && strict && lang?.film?.solid ? breakMarks(out) : (out ?? s);
  if (memo.size > 50_000) memo.clear();
  memo.set(s, r);
  return r;
}

/** the on-screen words of a string in the film's language (the string itself in English) */
export function T(s: string): string {
  return lang && !probe && typeof s === 'string' ? translate(s) : s;
}

/** run `fn` with nothing swapped or logged: the read-along lyric layer, which draws its own language's lines */
export function withoutI18n<R>(fn: () => R): R {
  paused++;
  try {
    return fn();
  } finally {
    paused--;
  }
}

/** song.ts says what's on screen, for the logs */
export function i18nAt(section: string, t: number) {
  at = { section, t };
  if (lang) {
    flushLetters();
    letterOn = null;
  }
}

// ---------------------------------------------------------------- copy.ts: __localize
const copySeen = new Map<string, string>();

function walk(v: unknown, path: string, seen: WeakSet<object>): unknown {
  if (typeof v === 'string') {
    if (probe) copySeen.set(path, v);
    return translate(v, true);
  }
  if (typeof v === 'function') return localizeFn(v as (...a: unknown[]) => unknown, path);
  if (!v || typeof v !== 'object') return v;
  if (seen.has(v)) return v;
  seen.add(v);
  if (Array.isArray(v)) {
    const out = Object.isFrozen(v) ? [...v] : v;
    for (let i = 0; i < out.length; i++) {
      const n = walk(out[i], `${path}[${i}]`, seen);
      if (n !== out[i]) out[i] = n;
    }
    return out;
  }
  if (v instanceof Map) {
    for (const [k, x] of v) v.set(k, walk(x, `${path}.${String(k)}`, seen));
    return v;
  }
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return v;
  const out = (Object.isFrozen(v) ? { ...v } : v) as Record<string, unknown>;
  for (const k of Object.keys(out)) {
    // (a string there: an object under such a field can still hold words, a map's legend under `key`, say. If a string
    // there is drawn after all, the draw-time swap translates it)
    if (NOT_WORDS.test(k) && typeof out[k] === 'string') continue;
    const n = walk(out[k], `${path}.${k}`, seen);
    if (n !== out[k]) out[k] = n;
  }
  return out;
}

function localizeFn(fn: (...a: unknown[]) => unknown, path: string) {
  const w = function (this: unknown, ...a: unknown[]) {
    return walk(fn.apply(this, a), `${path}()`, new WeakSet());
  };
  Object.defineProperty(w, 'length', { value: fn.length });
  return w;
}

/** what the Vite plugin appends for each export of a copy.ts: deep-translates it in place; functions get their results translated */
export function __localize<V>(v: V, path: string): V {
  if (!lang) return v;
  return walk(v, path, new WeakSet()) as V;
}

// ---------------------------------------------------------------- the audit's logs
const left = new Set<string>();
const draws = new Map<string, DrawRec>();
const letters = new Map<string, { run: string; section: string; t: number; canvas: [number, number] }>();
const drawnSet = new Set<string>();
let letterRun = '';
let letterOn: unknown = null;
const letterAt = { section: '', t: 0, canvas: [0, 0] as [number, number] };

/** a run of single letters ends: note it whole (a fill and a stroke of each letter count once) */
function flushLetters() {
  const chars = [...letterRun];
  letterRun = '';
  if (chars.length < 2) return;
  const doubled = chars.length % 2 === 0 && chars.every((ch, i) => i % 2 === 1 || ch === chars[i + 1]);
  const run = (doubled ? chars.filter((_, i) => i % 2 === 0) : chars).join('').slice(0, 120);
  if (!letters.has(run)) letters.set(run, { run, section: letterAt.section, t: letterAt.t, canvas: letterAt.canvas });
}

function noteLetter(ch: string, canvas: unknown, dims: [number, number]) {
  if (canvas !== letterOn) {
    flushLetters();
    letterOn = canvas;
    Object.assign(letterAt, { section: at.section, t: at.t, canvas: dims });
  }
  letterRun += ch;
}

const digitsOff = (s: string) => s.replace(DIGITS, '{n}');

function isLeft(raw: string) {
  // no run of two letters: a label, a unit or a code ("3A", "C4", "x"), not a word (single letters: the audit warns)
  if (!raw.trim() || (!LATIN_WORD.test(raw) && [...raw.trim()].length > 1)) return false;
  if (!LATIN.test(raw)) return false;
  if (keep.has(raw) || keep.has(raw.trim()) || keep.has(digitsOff(raw).trim())) return false;
  const words = raw.match(LATIN_WORDS) ?? [];
  return !words.every((w) => keepWords.has(w.toLowerCase()) || vocab.has(w.toLowerCase()));
}

function logLeft(raw: string, via: string, canvas: string) {
  if (paused || !isLeft(raw)) return;
  const key = `${at.section}|${digitsOff(raw)}`;
  if (left.has(key)) return;
  left.add(key);
  (window.__i18nLeft ??= []).push({ s: digitsOff(raw), raw, section: at.section, t: at.t, via, canvas });
}

function record(raw: string, via: DrawRec['via'], canvas: [number, number], em: number, px: number, fit?: DrawRec['fit']) {
  if (paused) return;
  const s = digitsOff(raw.replace(/\s+/g, ' ').trim());
  if (!s) return;
  let r = draws.get(s);
  if (!r) draws.set(s, (r = { s, raw, via, where: {}, canvas, em: 0, px: 0, n: 0 }));
  if (via === 'fit') r.via = 'fit';
  if (r.where[at.section] === undefined) r.where[at.section] = +at.t.toFixed(2);
  r.em = Math.max(r.em, +em.toFixed(2));
  r.px = Math.max(r.px, +px.toFixed(1));
  if (fit) r.fit = fit;
  r.n++;
}

/** fit.ts: a whole string about to be wrapped and fitted in a box (the draws that follow are its lines) */
export function i18nFit(text: string, box: { w: number; h: number }, o: { id: string; maxSize: number; minSize?: number; maxLines?: number }) {
  if (!lang) return text;
  if (probe) {
    record(text, 'fit', [0, 0], 0, o.maxSize, { id: o.id, w: Math.round(box.w), h: Math.round(box.h), maxSize: o.maxSize, minSize: o.minSize ?? Math.max(8, Math.round(o.maxSize * 0.35)), maxLines: o.maxLines });
    return text;
  }
  return translate(text);
}

// ---------------------------------------------------------------- solid scripts: wrapping, spaces, tracking
const NO_LINE_START = /^[、。，．！？）」』】〉》〕｝ー々…・：；?!)\]}々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ,.:;%]/;
const NO_LINE_END = /[「『（【〈《〔｛([{]$/;

/** a space in a solid script is a marked place to break, drawn as nothing */
const unspaced = (s: string) => (s.includes(' ') || s.includes(' ') ? s.replace(SOFT_SPACE, '$1') : s);

/** break a paragraph with no word spaces into lines of at most maxW: at marked spaces if every phrase fits, else anywhere allowed; Latin words and numbers stay whole */
export function wrapSolid(p: string, width: (s: string) => number, maxW: number): string[] {
  const phrases = p.split(/ +/).filter(Boolean);
  const fitsAsPhrases = phrases.length > 1 && phrases.every((x) => width(x) <= maxW);
  const tokens = fitsAsPhrases ? phrases : (p.match(/[A-Za-zÀ-ɏ0-9][A-Za-zÀ-ɏ0-9.,:%'’-]*|\s+|./gu) ?? []);
  const lines: string[] = [];
  let line = '';
  const joinWith = fitsAsPhrases ? ' ' : '';
  for (const tok of tokens) {
    if (!fitsAsPhrases && /^\s+$/.test(tok)) {
      if (line) line += ' ';
      continue;
    }
    const next = line ? line + joinWith + tok : tok;
    if (!line || width(next) <= maxW || NO_LINE_START.test(tok)) {
      line = next;
    } else {
      // an opening bracket doesn't end a line
      if (NO_LINE_END.test(line)) {
        const open = line.slice(-1);
        lines.push(line.slice(0, -1).trimEnd());
        line = open + tok;
      } else {
        lines.push(line.trimEnd());
        line = tok;
      }
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

// ---------------------------------------------------------------- draw time
function drawSwap(raw: string): string {
  // one character is a letter of something already translated, or a measure of the face (fit.ts's 'H'): never a word
  if (raw.length <= 1) return raw;
  const s = translate(raw);
  return lang?.film?.solid ? unspaced(s) : s;
}

type Ctx = (CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) & { letterSpacing?: string };

/** what letter spacing is scaled by in this language (1 in English): fit.ts hands per-letter layouts the spacing they'll get */
export const trackingScale = () => (probe ? 1 : (lang?.film?.tracking ?? 1));

/**
 * Wide tracking closes up on a solid script (and on the digits among it): applied where it's set, for the whole film.
 * Not per string at draw time: Chrome's getter answers "" inside a save(), so a draw can't read what's set, and a
 * measure and its draw would disagree (a word then outgrows the layer it was measured for).
 */
function mapSpacing(v: string): string {
  const k = lang?.film?.tracking ?? 1;
  if (k === 1) return v;
  const m = /^(-?[\d.]+)(px|em|rem)$/.exec(v.trim());
  return m ? `${Number(m[1]) * k}${m[2]}` : v;
}

const fontCache = new Map<string, string>();
/**
 * A family the language doesn't name (a film's local alias of a house face, 'ICSerifBold', 'GHV2Serif'...) gets the
 * language's serif when its name says serif (not sans-serif), else its sans as before: a Fraunces label kept its serif
 * only when it was set as "Fraunces" (sweep 10 round 10). The weight and italic in the string carry over as for a named
 * family. Both faces are loaded before the first frame (loadFaces, every film). `?serifmap=0` = before (all sans).
 */
const SERIF_MAP = typeof location === 'undefined' || new URLSearchParams(location.search).get('serifmap') !== '0';
const isSerifAlias = (fam: string) => SERIF_MAP && /serif/i.test(fam) && !/sans/i.test(fam);
/** "italic 300 40px Fraunces" -> "300 40px Fraunces, "Noto Serif JP", serif" */
function mapFont(v: string): string {
  const fams = lang?.families;
  if (!fams || !lang) return v;
  const hit = fontCache.get(v);
  if (hit !== undefined) return hit;
  let out = v;
  const m = /^(.*?)(\d*\.?\d+(?:px|pt|em|rem)(?:\/\S+)?)\s+(.+)$/.exec(v.trim());
  if (m) {
    let [, pre, size, list] = m;
    if (lang.upright) pre = pre.replace(/\b(italic|oblique(\s+-?[\d.]+deg)?)\s*/g, '');
    const first = list.split(',')[0].trim().replace(/^["']|["']$/g, '');
    const fb = fams[first] ?? (isSerifAlias(first) ? fams.Fraunces : fams['Inter Tight']);
    if (fb && !list.includes(fb.split(',')[0].trim())) list = `${list}, ${fb}`;
    out = `${pre}${size} ${list}`;
  }
  fontCache.set(v, out);
  return out;
}

/** how far over its canvas a label may be and still be condensed (kit/i18n.ts squeeze) */
const SQUEEZE_MAX = 1.7;
const NO_WIDTH = { width: 0, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0, fontBoundingBoxAscent: 0, fontBoundingBoxDescent: 0, emHeightAscent: 0, emHeightDescent: 0, alphabeticBaseline: 0, hangingBaseline: 0, ideographicBaseline: 0 } as TextMetrics;

function patchContext(P: typeof CanvasRenderingContext2D.prototype | typeof OffscreenCanvasRenderingContext2D.prototype) {
  const proto = P as unknown as Record<string, unknown> & {
    fillText: (t: string, x: number, y: number, m?: number) => void;
    strokeText: (t: string, x: number, y: number, m?: number) => void;
    measureText: (t: string) => TextMetrics;
  };
  const fillO = proto.fillText;
  const strokeO = proto.strokeText;
  const measureO = proto.measureText;
  const dimsOf = (c: Ctx): [number, number] => [c.canvas.width, c.canvas.height];
  const fontPx = (c: Ctx) => parseFloat(/(\d*\.?\d+)px/.exec(c.font)?.[1] ?? '0');

  const seen = (c: Ctx, raw: string) => {
    if (paused) return;
    if (probe) {
      const trimmed = raw.trim();
      // single letters: a layout that breaks a string apart; kept as runs, not strings
      if (LATIN.test(trimmed) && [...trimmed].length <= 1) {
        noteLetter(trimmed, c, dimsOf(c));
        return;
      }
      flushLetters();
      const px = fontPx(c);
      const w = measureO.call(c, raw).width;
      record(raw, 'canvas', dimsOf(c), px ? w / px : 0, px);
      return;
    }
    if (LATIN.test(raw) || hasCJK(raw)) drawnSet.add(digitsOff(raw));
    if (translate(raw) === raw) logLeft(raw, 'canvas', `${c.canvas.width}x${c.canvas.height}`);
  };

  /**
   * A label on a texture sized for its English: a full-width translation that runs off the canvas is condensed to fit,
   * rather than clipped (only a little over: a much longer string is a ticker scrolling across, and the frame's own
   * canvas may hold text sliding off). Returns fillText's maxWidth, or undefined.
   */
  const squeeze = (c: Ctx, s: string, x: number) => {
    if (!lang?.film?.solid || !hasCJK(s)) return undefined;
    const W = c.canvas.width;
    if (W === Math.round(innerWidth * devicePixelRatio)) return undefined;
    const m = c.getTransform();
    if (Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3 || m.a <= 0) return undefined;
    const X = m.a * x + m.e;
    if (X < 0 || X > W) return undefined;
    const room = (c.textAlign === 'center' ? 2 * Math.min(X, W - X) : c.textAlign === 'right' || c.textAlign === 'end' ? X : W - X) / m.a;
    if (room <= 0) return undefined;
    const w = measureO.call(c, s).width;
    return w > room && w < room * SQUEEZE_MAX ? room * 0.98 : undefined;
  };

  const draw = (orig: typeof fillO) =>
    function (this: Ctx, text: string, x: number, y: number, maxWidth?: number) {
      // (a layout's piece that a translation doesn't have: nothing to draw, rather than the word "undefined")
      if (text === undefined) return;
      const raw = String(text);
      seen(this, raw);
      const s = paused ? raw : drawSwap(raw);
      const room = maxWidth == null && !paused ? squeeze(this, s, x) : maxWidth;
      return room == null ? orig.call(this, s, x, y) : orig.call(this, s, x, y, room);
    };
  proto.fillText = draw(fillO);
  proto.strokeText = draw(strokeO);
  proto.measureText = function (this: Ctx, text: string) {
    const raw = String(text);
    // a space in a solid script is a marked break, drawn as nothing: a layout placing words or letters one by one adds no gap
    if (raw === ' ' && !paused && lang?.film?.solid) return NO_WIDTH;
    return measureO.call(this, paused ? raw : drawSwap(raw));
  };
  const fd = Object.getOwnPropertyDescriptor(P, 'font')!;
  Object.defineProperty(P, 'font', {
    configurable: true,
    enumerable: fd.enumerable,
    get(this: Ctx) {
      return fd.get!.call(this);
    },
    set(this: Ctx, v: string) {
      fd.set!.call(this, mapFont(String(v)));
    },
  });
  const sd = Object.getOwnPropertyDescriptor(P, 'letterSpacing');
  if (sd?.set)
    Object.defineProperty(P, 'letterSpacing', {
      configurable: true,
      enumerable: sd.enumerable,
      get(this: Ctx) {
        return sd.get!.call(this);
      },
      set(this: Ctx, v: string) {
        sd.set!.call(this, paused ? v : mapSpacing(String(v)));
      },
    });
}

// ---------------------------------------------------------------- 3D text (kit/text3d.ts)
/**
 * The characters this film's translations use beyond a fixed alphabet (solid scripts only), sorted, for a glyph atlas or
 * a split-flap drum that holds a set of letters (heroes/flapboard.ts). Empty in English.
 */
export function filmChars(): string[] {
  if (!lang || probe) return [];
  const set = new Set<string>();
  for (const to of [...exact.values(), ...patterns.map((p) => p.to)]) for (const ch of to) if (CJK.test(ch)) set.add(ch);
  return [...set].sort();
}

/** text3d's string: translated, logged; solid scripts take the marked spaces out (a text with maxWidth wraps anywhere) */
export function text3dWords(raw: string): string {
  if (!lang) return raw;
  if (probe) {
    if (LATIN.test(raw) && [...raw.trim()].length <= 1) {
      noteLetter(raw.trim(), '3d', [0, 0]);
      return raw;
    }
    flushLetters();
    record(raw, '3d', [0, 0], [...raw].length * 0.55, 0);
    return raw;
  }
  const s = translate(raw);
  if (LATIN.test(raw) || hasCJK(raw)) drawnSet.add(digitsOff(raw));
  if (s === raw) logLeft(raw, '3d', '3d');
  return lang.film?.solid ? unspaced(s) : s;
}

/** the face for a 3D text holding this string: the language's, if the string is in its script; else null (the film's own) */
export function text3dFace(key: string, s: string): string | null {
  const faces = lang?.film?.font3d;
  if (!faces || probe) return null;
  return lang?.film?.solid ? (hasCJK(s) ? (faces[key] ?? null) : null) : (faces[key] ?? null);
}

/** 3D tracking for this string */
export function text3dTracking(ls: number, s: string) {
  const k = lang?.film?.tracking ?? 1;
  return k !== 1 && hasCJK(s) && !probe ? ls * k : ls;
}

// ---------------------------------------------------------------- start
async function loadFaces(l: Lang) {
  const faces = l.film?.faces ?? [];
  await Promise.all(
    faces.map(async (f) => {
      const ff = new FontFace(f.family, `url(${f.url})`, { weight: f.weight, style: 'normal', display: 'block' });
      await ff.load();
      document.fonts.add(ff);
    }),
  ).catch((e) => {
    throw new Error(`faces for ${l.id} are missing (run tools/i18n/fonts.py): ${e?.message ?? e}`);
  });
  await document.fonts.ready;
}

async function loadJson<J>(url: string): Promise<J | null> {
  const r = await fetch(url);
  if (!r.ok) return null;
  try {
    return (await r.json()) as J;
  } catch {
    return null; // a dev server's index.html for a file that isn't there
  }
}

function buildTable(t: Table) {
  for (const [en, to] of Object.entries(t.strings ?? {})) {
    if (!to || !en) continue;
    for (const w of to.match(LATIN_WORDS) ?? []) vocab.add(w.toLowerCase());
    if (/\{(n|s)\}/.test(en)) {
      const parts = en.replace(/\s+/g, ' ').trim().split(/(\{n\}|\{s\})/);
      const body = parts.map((p) => (p === '{n}' ? '(\\d+(?:[.,:]\\d+)*)' : p === '{s}' ? '(.+?)' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');
      patterns.push({ re: new RegExp(`^${body}$`, 'i'), exact: new RegExp(`^${body}$`), to, literal: en.replace(/\{(n|s)\}/g, '').length });
    } else {
      exact.set(en, to);
      spaced.set(en.replace(/\s+/g, ' ').trim(), to);
      folded.set(fold(en), to);
    }
  }
  patterns.sort((a, b) => b.literal - a.literal);
  for (const k of t.keep ?? []) {
    keep.add(k);
    for (const w of k.match(LATIN_WORDS) ?? []) keepWords.add(w.toLowerCase());
  }
}

/**
 * Called by the studio page before it loads a film. Reads `?lang`; in English it does nothing at all. Otherwise it
 * loads the film's table and the language's faces and installs the draw-time patches, so a film's copy.ts, setup and
 * frames all see them.
 */
export async function initFilmI18n(videoId: string) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
  if (!q || q === 'en') return;
  probe = q === PROBE;
  const l = probe ? ({ id: PROBE, label: PROBE } as Lang) : LANGS.find((x) => x.id === q);
  if (!l) throw new Error(`?lang=${q}: not in LANGS (src/i18n/langs.ts)`);
  const { SONGS } = await import('../../content/catalog.ts');
  song = SONGS.find((s) => s.film?.score === videoId)?.id ?? videoId;
  lang = l;
  if (!probe) {
    await loadFaces(l);
    // the words every film shares (the show's title, ...) first, so a film's own table wins
    const common = await loadJson<Table>(`/i18n/films/${l.id}/_common.json`);
    if (common) buildTable(common);
    const table = await loadJson<Table>(`/i18n/films/${l.id}/${song}.json`);
    if (!table) console.warn(`[i18n] no table for ${l.id}/${song}: every word stays English`);
    else buildTable(table);
  }
  patchContext(CanvasRenderingContext2D.prototype);
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') patchContext(OffscreenCanvasRenderingContext2D.prototype);
  window.__i18nLeft = [];
  window.__i18nDrawn = () => drawnSet.size;
  window.__i18nInfo = { lang: l.id, song, strings: exact.size + patterns.length, probe };
  if (probe) {
    window.__i18nDump = () => (flushLetters(), { draws: [...draws.values()], letters: [...letters.values()], copy: [...copySeen.entries()] });
  }
}

/** the song's read-along lines in this language (public/lyrics/<lang>/<song>.json), or null in English or a probe */
export async function filmLyricFile<F>(): Promise<F | null> {
  if (!lang || probe) return null;
  const f = await loadJson<F>(`/lyrics/${lang.id}/${song}.json`);
  if (!f) console.warn(`[i18n] no lyrics for ${lang.id}/${song}: the read-along stays English`);
  return f;
}

const filmLines = new Map<number, unknown>();
/** song.ts: the song's lines in this language, by index */
export function setFilmLines(lines: { index: number }[]) {
  for (const l of lines) filmLines.set(l.index, l);
}

/**
 * A sung line as the film should print it, for hero type drawn from the clock: `filmLine(line).text` and `.words` (each
 * unit timed on the English words). The clock itself stays English, so keep keying hits to the line you were given.
 * In English this returns the line it's given. Hard-coded English from `line.text` or `word.text` stays on screen otherwise,
 * and a translation of the whole line can't be rebuilt from its words at draw time.
 */
export function filmLine<L extends { index: number }>(line: L): L {
  return (filmLines.get(line.index) as L | undefined) ?? line;
}

/** the language's lyric faces (kit/lyrics.ts LYRIC_SCRIPT), or null in English or a probe */
export function filmLyricScript(): { families: Record<string, string>; upright: boolean } | null {
  if (!lang || probe) return null;
  return { families: lang.families ?? {}, upright: !!lang.upright };
}

export { langById };
