import type { Film, Song } from '../content/catalog.ts';
import filmRevs from './film-revs.json';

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
  'easy-call': 'r7',
  'grown-not-crafted': 'r6',
  'i-dont-want-to-be-alarmist': 'r7',
  'ladder-in-the-dark': 'r5',
  'shut-it-down': 'r7',
  'go-hard': 'r5',
  'ice-cream': 'r6',
  'correct-nest': 'r5',
  'hopes-and-copes': 'r4',
  'point-a-stick': 'r5',
  'could-a-superintelligence-do-that': 'r4',
  'sixteen-hours': 'r5',
  'sable-mini': 'r5',
  'the-world-doesnt-end-when-you-die': 'r5',
  'first-try': 'r4',
  'prompt-critical': 'r5',
  'lead-into-gold': 'r5',
  'where-theres-life': 'r5',
  'and-yet': 'r5',
};

/**
 * A song WHOLLY rendered in a language: every word on screen and the read-along burned in (tools/i18n/langrelease.sh;
 * ?lang=<id> on the render page, src/cinema/kit/i18n.ts). It plays with nothing drawn over it, so it holds up on AirPlay,
 * HDMI, a phone's own full-screen player and slow machines. film-revs.json holds, per language, the Pages project that
 * serves <song>/<rev>/{landscape,portrait}/master.m3u8 (each project holds 20,000 files, so one language each) and each
 * film's live rev; the release scripts write it. A film not listed falls back to its clean cut with the lyrics drawn
 * live, then to English, so a language can roll out film by film. `moved` names another project for single films.
 */
const FILM_I18N = filmRevs as Record<string, { site: string; revs: Record<string, string>; moved?: Record<string, string> }>;

/** the film wholly rendered in this language, if there is one (dev: VITE_LANG_FILMS_BASE, a folder served as the project is) */
export function langFilm(song: Pick<Song, 'id' | 'film'>, lang: string): Film | null {
  if (lang === 'en' || !song.film) return null;
  const dev = (import.meta.env.VITE_LANG_FILMS_BASE as string | undefined)?.replace(/\/$/, '');
  const live = FILM_I18N[lang];
  const rev = live?.revs[song.id] ?? (dev ? ((import.meta.env.VITE_LANG_FILMS_REV as string | undefined) ?? 'r1') : undefined);
  if (!rev) return null;
  const at = `${dev ?? live.moved?.[song.id] ?? live.site}/${song.id}/${rev}`;
  return { landscape: `${at}/landscape/master.m3u8`, portrait: `${at}/portrait/master.m3u8`, score: song.film.score };
}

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
