import type { Film, Song } from '../content/catalog.ts';

/**
 * A song's clean cuts (no burned-in lyrics), over which the read-along is drawn live (src/i18n/overlay.ts):
 * the catalog's `film.clean`, or in dev VITE_CLEAN_FILMS_BASE (a folder of <song-id>/{landscape,portrait}/
 * master.m3u8, as tools/i18n/clean.sh writes to out/i18n/films and tools/trailer/serve.py serves), limited to
 * the songs in VITE_CLEAN_FILMS (comma-separated; all songs when unset).
 */
const BASE = (import.meta.env.VITE_CLEAN_FILMS_BASE as string | undefined)?.replace(/\/$/, '');
const ONLY = (import.meta.env.VITE_CLEAN_FILMS as string | undefined)?.split(',').map((s) => s.trim()).filter(Boolean);

export function cleanFilm(song: Pick<Song, 'id' | 'film'>): Film | null {
  if (song.film?.clean) return { landscape: song.film.clean.landscape, portrait: song.film.clean.portrait, score: song.film.score };
  if (BASE && song.film && (!ONLY?.length || ONLY.includes(song.id)))
    return { landscape: `${BASE}/${song.id}/landscape/master.m3u8`, portrait: `${BASE}/${song.id}/portrait/master.m3u8`, score: song.film.score };
  return null;
}

/**
 * Checks of the live lyrics against the burned-in ones: `?livelyrics=1` draws English live over the clean cut
 * too; `?livelyrics=over` draws English live over the burned-in cut (the two must coincide).
 */
export const LIVE_ENGLISH = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('livelyrics') : null;
