import type { Film } from '../content/catalog.ts';

/**
 * Rendered book scenes: id → its release folder on the films site
 * (out/films-site/<id>/<rev>, made by render/scene.sh). A scene missing here
 * plays as a radio play (its voiced audio with subtitles).
 */
export const SCENE_FILMS: Record<string, string> = {
  // book-11/12 r1 (Lumen, the old voices) were withdrawn 2026-10-08: one style throughout, and the
  // re-voiced timing no longer matches their baked-in audio. 11's and 12's toy films are r2.
  // book-00 has the current medley (r4: the eye fix and the acting pass); the user's custom Suno overture will be r5
  'book-00': 'r4',
  'book-01': 'r5',
  'book-02': 'r3',
  'book-03': 'r4',
  'book-04': 'r4',
  'book-05': 'r4',
  'book-06': 'r2',
  'book-07': 'r2',
  'book-08': 'r3',
  'book-09': 'r2',
  'book-09b': 'r2',
  'book-10': 'r2',
  'book-11': 'r3',
  'book-12': 'r2',
  'book-13': 'r2',
  'book-14': 'r1',
  'book-15': 'r1',
  'book-16': 'r2',
  'book-17': 'r1',
  'book-18': 'r1',
  'book-19': 'r1',
  // play-along side questions (book-NN~side) play their own films once released
  'book-01~why-quit': 'r1',
  'book-03~look-inside': 'r1',
  'book-04~real-case': 'r3',
  'book-05~retrain': 'r1',
  'book-06~learn-values': 'r1',
  'book-07~a-little-care': 'r3',
  'book-08~air-gap': 'r1',
  'book-09~speed-limits': 'r1',
  'book-11~balance': 'r1',
  'book-13~ai-checks-ai': 'r1',
  'book-14~warning': 'r1',
  'book-15~the-cures': 'r1',
  'book-16~the-number': 'r1',
  'book-17~china': 'r1',
  'book-18~enforce': 'r1',
};

const BASE = 'https://iabied-films.pages.dev';

export function sceneFilm(id: string): Film | undefined {
  const rev = SCENE_FILMS[id];
  if (!rev) return undefined;
  return { landscape: `${BASE}/${id}/${rev}/landscape/master.m3u8`, portrait: `${BASE}/${id}/${rev}/portrait/master.m3u8` };
}
