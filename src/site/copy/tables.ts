/**
 * Every table of words the interface reads, by the file its translation lives in (lang/<id>/<file>.ts), and the
 * type a translation file satisfies. How a language is applied: i18n.ts. (Kept apart from i18n.ts so tools can read
 * the tables under Node: tools/i18n/ui-skeleton.ts.)
 */
import { ACTS, SONGS } from '../../content/catalog.ts';
import { ACT_COPY, IDEAS } from '../home/programme.ts';
import { HOME, TRAILER } from './home.ts';
import { DEEPER, DOORS, LANG_UI, NAV } from './nav.ts';
import { CARDS, DRAWER, LOBBY, MODES, PLAYER, SCENE_WORDS, STRIP } from './show.ts';
import { PAGES, SHARE, SITE } from './site.ts';
import { SONG_PAGE, STUDY_LINES } from './song-page.ts';
import { IDEA_FILTERS, SONGS_PAGE } from './songs-index.ts';
import { ACTIONS, BOOK_SITE, DAWN, LINKS, LIVE_WELL, SHARE_PICKS, SUNRISE } from './now.ts';

export const TABLES = {
  nav: { NAV, DOORS, DEEPER, LANG_UI },
  site: { SITE, PAGES, SHARE },
  home: { HOME, TRAILER, ACT_COPY, IDEAS },
  show: { LOBBY, MODES, STRIP, DRAWER, CARDS, PLAYER, SCENE_WORDS },
  'song-page': { SONG_PAGE, STUDY_LINES },
  'songs-index': { SONGS_PAGE, IDEA_FILTERS },
  now: { DAWN, ACTIONS, SHARE_PICKS, LIVE_WELL, SUNRISE, LINKS, BOOK_SITE },
  /** the songs' titles, genres, hooks and loglines (keyed by song id), and the acts */
  catalog: { SONGS, ACTS },
};
export type TableFile = keyof typeof TABLES;

// ---------------------------------------------------------------- a translation's type
type Fn = (...a: never[]) => unknown;
/** every part optional; any string for a string; functions keep their signature; arrays of things with an `id`
 * may be keyed by id */
export type Tr<T> = T extends string
  ? string
  : T extends Fn
    ? T
    : T extends readonly (infer U)[]
      ? [U] extends [{ id: string }]
        ? { [id: string]: Tr<U> } | readonly Tr<U>[]
        : readonly Tr<U>[]
      : T extends object
        ? { [K in keyof T]?: Tr<T[K]> }
        : T;
/** one translation file: `export default { … } satisfies Pack<'nav'>` */
export type Pack<F extends TableFile> = { [K in keyof (typeof TABLES)[F]]?: Tr<(typeof TABLES)[F][K]> };
