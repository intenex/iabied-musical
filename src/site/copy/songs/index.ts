import type { SongNote } from './types.ts';

export type { AnalogyRow, LyricNote, SongNote } from './types.ts';

const notes = import.meta.glob<{ default: SongNote }>(['./*.ts', '!./index.ts', '!./types.ts'], { eager: true });

/** A song's programme note (src/site/copy/songs/<song-id>.ts), or null while it's unwritten. */
export function songNote(id: string): SongNote | null {
  return notes[`./${id}.ts`]?.default ?? null;
}
