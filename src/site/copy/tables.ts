/**
 * The type a translation file satisfies: `export default { … } satisfies Pack<'nav'>` (src/site/copy/lang/<id>/nav.ts).
 * Each file is named after the tables its English module registers (registry.ts registerCopy); the map below reads
 * their types without importing any code, so a translation's misspelled key is a type error.
 */
import type { CATALOG_COPY, PROGRAMME_COPY } from './registry.ts';
import type { COPY as HOME } from './home.ts';
import type { COPY as NAV } from './nav.ts';
import type { COPY as NOW } from './now.ts';
import type { COPY as SHOW } from './show.ts';
import type { COPY as SITE } from './site.ts';
import type { COPY as SONG_PAGE } from './song-page.ts';
import type { COPY as SONGS_INDEX } from './songs-index.ts';

/** every translation file, and the tables it translates */
export type Tables = {
  nav: typeof NAV;
  site: typeof SITE;
  home: typeof HOME & typeof PROGRAMME_COPY;
  show: typeof SHOW;
  'song-page': typeof SONG_PAGE;
  'songs-index': typeof SONGS_INDEX;
  now: typeof NOW;
  /** the songs' titles, genres, hooks, loglines and doubts (keyed by song id), and the acts */
  catalog: typeof CATALOG_COPY;
};
export type TableFile = keyof Tables;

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
export type Pack<F extends TableFile> = { [K in keyof Tables[F]]?: Tr<Tables[F][K]> };
