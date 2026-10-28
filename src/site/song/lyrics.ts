/**
 * The libretto's words. A song's sung lines and word times come from songs/NN-slug/timing.json (the aligner's
 * output, the same times the films were rendered from; public/timing/<id>.json is its published copy), loaded
 * when the song's page opens: Vite gives each song's `lines` its own small chunk (the beats and envelopes in the
 * rest of the file stay out). Other languages come from public/lyrics/<lang>/<id>.json, each line's units timed
 * over its English words exactly as the films' live overlay times them (src/i18n/timing.ts).
 *
 * Pure functions, no React: rows (the sheet, with repeats folded and footnotes placed) and `liveAt` (which rows
 * and words are lit at a film time).
 */
import { songById } from '../../content/catalog.ts';
import { timeUnits, type LangFile } from '../../i18n/timing.ts';
import type { LyricNote, SongNote } from '../copy/songs/index.ts';

export type Word = { text: string; t0: number; t1: number };
export type Line = { index: number; section: string; voice: string; text: string; t0: number; t1: number; words: Word[] };

const LINES = import.meta.glob<Line[]>('/songs/*/timing.json', { import: 'lines' });

/** a song's timed lines (lazy: one small chunk per song) */
export async function loadLines(id: string): Promise<Line[]> {
  const s = songById(id);
  const load = s && LINES[`/songs/${String(s.n).padStart(2, '0')}-${id}/timing.json`];
  if (!load) throw new Error(`no timing for ${id}`);
  const lines = await load();
  return lines.map((l) => ({ index: l.index, section: l.section, voice: l.voice, text: l.text, t0: l.t0, t1: l.t1, words: l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 })) }));
}

/** a line in another language: its text and its karaoke units, timed over the English line's words */
export type Translated = { text: string; units: Word[] };
export type Translation = { lang: string; title?: string; lines: Map<number, Translated> };

const langFiles = new Map<string, Promise<LangFile | null>>();
/** a song's lines in a lyric language (null for English, or when there's no file) */
export async function loadTranslation(id: string, lang: string, en: Line[]): Promise<Translation | null> {
  if (lang === 'en') return null;
  const url = `/lyrics/${lang}/${id}.json`;
  let p = langFiles.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? (r.json() as Promise<LangFile>) : null)).catch(() => null);
    langFiles.set(url, p);
  }
  const file = await p;
  if (!file) return null;
  const byI = new Map(en.map((l) => [l.index, l]));
  const lines = new Map<number, Translated>();
  for (const l of file.lines) {
    const e = byI.get(l.i);
    if (!e || !l.text?.trim()) continue;
    lines.set(l.i, { text: l.text, units: timeUnits(l, e.words, file.lang) });
  }
  return { lang: file.lang, title: file.title, lines };
}

// ---------------------------------------------------------------------------------------------- the sheet

/** a footnote placed on the sheet: its number, the words it marks (token indices in its line) and its line */
export type PlacedNote = { n: number; note: LyricNote; line: number; first: number; last: number };

/** one row of the libretto: a sung line, or a run of identical lines folded into one ("×9") */
export type Row = {
  key: string;
  /** the instances, in time order (one unless repeats were folded) */
  lines: Line[];
  text: string;
  voice: string;
  section: string;
  /** the first row of its section: the margin shows its time */
  sectionStart: boolean;
  /** the voice's name where that voice takes over (SongNote.voices) */
  speaker?: string;
  notes: PlacedNote[];
};

const norm = (s: string) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

/** the tokens of `words` that hold `target` (a match on word boundaries preferred), or null */
export function wordRange(words: Word[], target: string): [number, number] | null {
  const text = words.map((w) => norm(w.text)).join(' ').toLowerCase();
  const t = norm(target).toLowerCase();
  if (!t) return null;
  let at = -1;
  for (let from = 0; ; ) {
    const i = text.indexOf(t, from);
    if (i < 0) break;
    const before = i === 0 ? ' ' : text[i - 1];
    const after = text[i + t.length] ?? ' ';
    if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) { at = i; break; }
    if (at < 0) at = i;
    from = i + 1;
  }
  if (at < 0) return null;
  let pos = 0, first = -1, last = -1;
  words.forEach((w, k) => {
    const a = pos, b = pos + norm(w.text).length;
    if (first < 0 && b > at) first = k;
    if (a < at + t.length) last = k;
    pos = b + 1;
  });
  return first >= 0 && last >= first ? [first, last] : null;
}

/** the libretto's rows: consecutive identical lines (same words, same voice) fold into one; footnotes placed */
export function buildRows(lines: Line[], note: SongNote | null): Row[] {
  const rows: Row[] = [];
  for (const l of lines) {
    const prev = rows[rows.length - 1];
    if (prev && prev.voice === l.voice && prev.section === l.section && norm(prev.text) === norm(l.text)) {
      prev.lines.push(l);
      continue;
    }
    rows.push({ key: `r${l.index}`, lines: [l], text: l.text, voice: l.voice, section: l.section, sectionStart: !prev || prev.section !== l.section, notes: [] });
  }
  // who sings: a named voice is labelled where it takes over (backing lines don't break a run)
  let lastVoice = '';
  for (const r of rows) {
    if (r.voice === 'backing') continue;
    const name = note?.voices?.[r.voice];
    if (name && r.voice !== lastVoice) r.speaker = name;
    lastVoice = r.voice;
  }
  // footnotes: the nth sung line with that text, the words in it
  const placed: PlacedNote[] = [];
  for (const fn of note?.notes ?? []) {
    const hits = lines.filter((l) => norm(l.text) === norm(fn.line));
    const line = hits[(fn.nth ?? 1) - 1];
    const range = line && wordRange(line.words, fn.words);
    if (!line || !range) continue;
    placed.push({ n: 0, note: fn, line: line.index, first: range[0], last: range[1] });
  }
  placed.sort((a, b) => a.line - b.line || a.first - b.first);
  placed.forEach((p, k) => (p.n = k + 1));
  for (const p of placed) {
    // a folded row shows its first instance's words: the footnote sits on the row that holds its line
    const row = rows.find((r) => r.lines.some((l) => l.index === p.line));
    row?.notes.push(p);
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------- live

/** a line lights a beat before its first word, and holds a moment after its last */
const LEAD = 0.12;
const HOLD = 0.45;

export type LiveState = {
  /** per row: 0 not yet, 1 now, 2 sung */
  status: Uint8Array;
  /** per row (while now): English words lit */
  lit: Int16Array;
  /** per row (while now): translated units lit */
  litU: Int16Array;
  /** per row (while now): which instance of a folded row is singing */
  inst: Int16Array;
  /** the row being sung (the latest to start, lead voices first), else the last one sung, else -1 */
  current: number;
  /** a compact fingerprint: a new one means something on the sheet changed */
  sig: string;
};

const countLit = (ws: Word[], t: number) => {
  let k = 0;
  while (k < ws.length && ws[k].t0 <= t) k++;
  return k;
};

/** which rows and words are lit at film time t (`playing` false: nothing is lit, the sheet reads plainly) */
export function liveAt(rows: Row[], t: number, tr: Translation | null, started: boolean): LiveState {
  const n = rows.length;
  const status = new Uint8Array(n), lit = new Int16Array(n), litU = new Int16Array(n), inst = new Int16Array(n);
  let current = -1, currentT0 = -Infinity, currentLead = false, lastSung = -1;
  const parts: string[] = [];
  if (started) {
    for (let i = 0; i < n; i++) {
      const r = rows[i];
      let active = -1;
      let sung = false;
      for (let k = 0; k < r.lines.length; k++) {
        const l = r.lines[k];
        if (t >= l.t0 - LEAD && t <= l.t1 + HOLD) active = k;
        if (t > l.t1 + HOLD) sung = true;
      }
      if (active >= 0) {
        const l = r.lines[active];
        status[i] = 1;
        inst[i] = active;
        lit[i] = countLit(l.words, t);
        const u = tr?.lines.get(l.index);
        litU[i] = u ? countLit(u.units, t) : 0;
        const lead = r.voice !== 'backing' && r.voice !== 'chop';
        if ((lead && !currentLead) || (lead === currentLead && l.t0 > currentT0)) { current = i; currentT0 = l.t0; currentLead = lead; }
        parts.push(`${i}.${active}.${lit[i]}.${litU[i]}`);
      } else if (sung) {
        status[i] = 2;
        lastSung = i;
      }
    }
  }
  if (current < 0) current = lastSung;
  parts.push(`|${lastSung}`);
  return { status, lit, litU, inst, current, sig: started ? parts.join(',') : 'idle' };
}

/** "1:02" */
export const clockOf = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
