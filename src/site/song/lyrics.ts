/**
 * The libretto's words. A song's sung lines and word times come from songs/NN-slug/timing.json (the aligner's
 * output, the same times the films were rendered from; public/timing/<id>.json is its published copy), loaded
 * when the song's page opens: Vite gives each song's `lines` its own small chunk (the beats and envelopes in the
 * rest of the file stay out). Other languages come from public/lyrics/<lang>/<id>.json, each line's units timed
 * over its English words exactly as the films' live overlay times them (src/i18n/timing.ts).
 * The sheet itself (rows, footnotes, what's lit when) is pure and lives in sheet.ts.
 */
import { songById } from '../../content/catalog.ts';
import { timeUnits, type LangFile } from '../../i18n/timing.ts';
import type { Line, Translated, Translation, Word } from './sheet.ts';

export * from './sheet.ts';

const LINES = import.meta.glob<Line[]>('/songs/*/timing.json', { import: 'lines' });

/** a song's timed lines (lazy: one small chunk per song) */
export async function loadLines(id: string): Promise<Line[]> {
  const s = songById(id);
  const load = s && LINES[`/songs/${String(s.n).padStart(2, '0')}-${id}/timing.json`];
  if (!load) throw new Error(`no timing for ${id}`);
  const lines = await load();
  return lines.map((l) => ({ index: l.index, section: l.section, voice: l.voice, text: l.text, t0: l.t0, t1: l.t1, words: l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 })) }));
}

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

