import type { Film, Song } from '../content/catalog.ts';

/**
 * A song's clean cuts (no burned-in lyrics), over which the read-along is drawn live (src/i18n/overlay.ts):
 * the catalog's `film.clean`, or in dev VITE_CLEAN_FILMS_BASE (a folder of <song-id>/<rev>/{landscape,portrait}/
 * master.m3u8, as tools/i18n/clean.sh writes to out/i18n/films and `python3 tools/trailer/serve.py 8791
 * out/i18n/films` serves; rev = VITE_CLEAN_FILMS_REV, default r1), limited to the songs in VITE_CLEAN_FILMS
 * (comma-separated; all songs when unset). The env wins over the catalog, so a new render can be checked locally.
 */
const BASE = (import.meta.env.VITE_CLEAN_FILMS_BASE as string | undefined)?.replace(/\/$/, '');
const ONLY = (import.meta.env.VITE_CLEAN_FILMS as string | undefined)?.split(',').map((s) => s.trim()).filter(Boolean);
const REV = (import.meta.env.VITE_CLEAN_FILMS_REV as string | undefined) ?? 'r1';

/**
 * Production: the Cloudflare Pages project iabied-clean, deployed whole from out/i18n/films. A song plays in other
 * languages once its clean cut is deployed there and listed here (song id -> rev); the rest play in English only.
 */
const CLEAN_SITE = 'https://iabied-clean.pages.dev';
const CLEAN_LIVE: Record<string, string> = {
  'easy-call': 'r3',
  'grown-not-crafted': 'r2',
  'i-dont-want-to-be-alarmist': 'r3',
  'ladder-in-the-dark': 'r1',
  'shut-it-down': 'r3',
  'go-hard': 'r1',
  'ice-cream': 'r2',
  'correct-nest': 'r1',
  'hopes-and-copes': 'r1',
  'point-a-stick': 'r1',
  'could-a-superintelligence-do-that': 'r1',
  'sixteen-hours': 'r1',
  'sable-mini': 'r1',
  'the-world-doesnt-end-when-you-die': 'r1',
  'first-try': 'r1',
  'prompt-critical': 'r1',
  'lead-into-gold': 'r1',
  'where-theres-life': 'r1',
  'and-yet': 'r1',
};

export function cleanFilm(song: Pick<Song, 'id' | 'film'>): Film | null {
  if (BASE && song.film && (!ONLY?.length || ONLY.includes(song.id))) {
    const at = `${BASE}/${song.id}/${REV}`;
    return { landscape: `${at}/landscape/master.m3u8`, portrait: `${at}/portrait/master.m3u8`, score: song.film.score };
  }
  if (song.film?.clean) return { landscape: song.film.clean.landscape, portrait: song.film.clean.portrait, score: song.film.score };
  if (song.film && CLEAN_LIVE[song.id]) {
    const at = `${CLEAN_SITE}/${song.id}/${CLEAN_LIVE[song.id]}`;
    return { landscape: `${at}/landscape/master.m3u8`, portrait: `${at}/portrait/master.m3u8`, score: song.film.score };
  }
  return null;
}

/**
 * Checks of the live lyrics against the burned-in ones: `?livelyrics=1` draws English live over the clean cut
 * too; `?livelyrics=over` draws English live over the burned-in cut (the two must coincide).
 */
export const LIVE_ENGLISH = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('livelyrics') : null;
