/**
 * The songs' programme notes in other languages (pure: no React, no Vite, so the check can run it with tsx).
 *
 * The English note stays the source: src/site/copy/songs/<song-id>.ts. A translation is a file beside the interface's,
 * src/site/copy/lang/<lang>/songs/<song-id>.ts, default-exporting a SongNoteTr: the same fields with the words a
 * reader sees translated. Footnotes are keyed by their English `words` exactly as the English note spells them (the
 * amber marker stays on those English words in the libretto, under the translated line, so a translation can never
 * move a footnote); analogy rows follow the English order. Anything a translation leaves out stays English.
 *
 * Loaded per song and language, on demand (src/site/song/notes.ts). Check: `npx tsx tools/i18n/notes-check.ts`.
 */
import type { LyricNote, SongNote } from '../site/copy/songs/types.ts';

/** a song's programme note in another language: every field optional, footnotes keyed by `noteKey` */
export type SongNoteTr = {
  idea?: string;
  why?: string;
  /** the analogy's rows, in the English note's order */
  analogy?: { inSong?: string; inAI?: string }[];
  /** the footnotes, by their English words (noteKey) */
  notes?: Record<string, { gloss?: string; book?: string }>;
  open?: string;
  /** the singers' names, by voice (SongNote.voices) */
  voices?: Partial<Record<string, string>>;
};

/** a footnote's key in a translation: its English `words`, and "#2", "#3"… for a later footnote on the same words */
export function noteKey(notes: readonly LyricNote[], i: number): string {
  const w = notes[i].words;
  const k = notes.slice(0, i).filter((n) => n.words === w).length;
  return k ? `${w}#${k + 1}` : w;
}

/** the English note with a translation laid over it (a new note; the English is untouched). Where each footnote
 * sits (`line`, `nth`, `words`) and each still's moment (`at`) always come from the English. */
export function translateNote(en: SongNote, tr: SongNoteTr): SongNote {
  const pick = (t: string | undefined, e: string) => (t && t.trim() ? t : e);
  return {
    ...en,
    idea: pick(tr.idea, en.idea),
    why: pick(tr.why, en.why),
    analogy: en.analogy.map((r, i) => ({ ...r, inSong: pick(tr.analogy?.[i]?.inSong, r.inSong), inAI: pick(tr.analogy?.[i]?.inAI, r.inAI) })),
    notes: en.notes.map((n, i) => {
      const t = tr.notes?.[noteKey(en.notes, i)];
      return { ...n, gloss: pick(t?.gloss, n.gloss), book: pick(t?.book, n.book) };
    }),
    open: en.open === undefined ? undefined : pick(tr.open, en.open),
    voices: en.voices && Object.fromEntries(Object.entries(en.voices).map(([v, name]) => [v, pick(tr.voices?.[v], name ?? '')])),
  };
}
