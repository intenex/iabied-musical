import type { Film } from '../content/catalog.ts';

/**
 * Rendered book scenes: id → its release folder on the films site
 * (out/films-site/<id>/<rev>, made by render/scene.sh). A scene missing here
 * plays as a radio play (its voiced audio with subtitles).
 */
export const SCENE_FILMS: Record<string, string> = {
  // book-11/12 r1 (Lumen, the old voices) were withdrawn 2026-10-08: one style throughout, and the
  // re-voiced timing no longer matches their baked-in audio. They play as radio plays until their toy films.
  // book-00 r2 has the current medley (r2: the skin match at the cut into 01); the user's custom Suno overture will be r4 (r3 is the re-release)
  'book-00': 'r2',
  'book-01': 'r3',
  'book-02': 'r1',
  'book-03': 'r3',
  'book-04': 'r2',
  'book-05': 'r3',
  'book-06': 'r1',
  'book-07': 'r1',
  'book-08': 'r1',
  'book-09': 'r1',
  'book-09b': 'r2',
  // play-along side questions (book-NN~side) play their own films once released
  'book-03~look-inside': 'r1',
  'book-04~real-case': 'r2',
  'book-05~retrain': 'r1',
  'book-06~learn-values': 'r1',
  'book-07~a-little-care': 'r3',
  'book-08~air-gap': 'r1',
  'book-09~speed-limits': 'r1',
};

const BASE = 'https://iabied-films.pages.dev';

export function sceneFilm(id: string): Film | undefined {
  const rev = SCENE_FILMS[id];
  if (!rev) return undefined;
  return { landscape: `${BASE}/${id}/${rev}/landscape/master.m3u8`, portrait: `${BASE}/${id}/${rev}/portrait/master.m3u8` };
}
