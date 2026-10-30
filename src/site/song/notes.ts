/**
 * A song's programme note in the site's language: the English note (copy/songs/<id>.ts, which the song page
 * bundles) with its translation laid over it (copy/lang/<lang>/songs/<id>.ts, one small chunk per song and
 * language, fetched only when that song's page is open in that language; src/i18n/notes.ts says how they're
 * written). The site's start (main.tsx) fetches the opening song's at once, and a language switch waits for the
 * open song's (holdLang in copy/i18n.ts), so the note never flashes English on the way.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { translateNote, type SongNoteTr } from '../../i18n/notes.ts';
import type { SongNote } from '../copy/songs/types.ts';

const FILES = import.meta.glob<{ default: SongNoteTr }>('../copy/lang/*/songs/*.ts');
const fileOf = (id: string, lang: string) => `../copy/lang/${lang}/songs/${id}.ts`;

/** loaded translations by "<lang>/<id>" (null: none for that song yet) */
const got = new Map<string, SongNoteTr | null>();
const pending = new Map<string, Promise<SongNoteTr | null>>();

/** fetch a song's note in a language (English, or a song with no translation yet: null) */
export function loadNoteTr(id: string, lang: string): Promise<SongNoteTr | null> {
  const k = `${lang}/${id}`;
  if (got.has(k)) return Promise.resolve(got.get(k)!);
  const load = lang === 'en' ? undefined : FILES[fileOf(id, lang)];
  if (!load) {
    got.set(k, null);
    return Promise.resolve(null);
  }
  let p = pending.get(k);
  if (!p) {
    p = load()
      .then((m) => m.default)
      .catch((e: unknown) => {
        console.warn(`[i18n] ${k} note: ${(e as Error).message}`);
        return null;
      })
      .then((tr) => {
        got.set(k, tr);
        pending.delete(k);
        return tr;
      });
    pending.set(k, p);
  }
  return p;
}

/**
 * The note to show: `note` in `lang` once its translation is in (or English where it has none), `translated` when
 * the words are the language's own, `pending` while the translation is still on its way (nothing shown has it).
 * While it loads, the note last shown for this song stays, so a switch between two languages never shows English.
 */
export function useSongNote(en: SongNote | null, id: string, lang: string): { note: SongNote | null; translated: boolean; pending: boolean } {
  const k = `${lang}/${id}`;
  const [, bump] = useState(0);
  const ready = lang === 'en' || !en || got.has(k);
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void loadNoteTr(id, lang).then(() => alive && bump((n) => n + 1));
    return () => { alive = false; };
  }, [k, ready]);
  const tr = ready && lang !== 'en' ? got.get(k) ?? null : null;
  const merged = useMemo(() => (en && tr ? translateNote(en, tr) : en), [en, tr]);
  const last = useRef<{ id: string; note: SongNote | null; translated: boolean } | null>(null);
  if (ready) {
    last.current = { id, note: merged, translated: !!tr };
    return { note: merged, translated: !!tr, pending: false };
  }
  if (last.current?.id === id) return { note: last.current.note, translated: last.current.translated, pending: true };
  return { note: null, translated: false, pending: true };
}
