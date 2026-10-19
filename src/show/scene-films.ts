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
  'book-00': 'r5',
  'book-01': 'r6',
  'book-02': 'r4',
  'book-03': 'r5',
  'book-04': 'r5',
  'book-05': 'r5',
  'book-06': 'r4',
  'book-07': 'r4',
  'book-08': 'r4',
  'book-09': 'r4',
  'book-09b': 'r4',
  'book-10': 'r3',
  'book-11': 'r4',
  'book-12': 'r4',
  'book-13': 'r3',
  'book-14': 'r3',
  'book-15': 'r3',
  'book-16': 'r3',
  'book-17': 'r3',
  'book-18': 'r3',
  'book-19': 'r3',
  // play-along side questions (book-NN~side) play their own films once released
  'book-01~why-quit': 'r3',
  'book-03~look-inside': 'r3',
  'book-04~real-case': 'r5',
  'book-05~retrain': 'r3',
  'book-06~learn-values': 'r3',
  'book-07~a-little-care': 'r5',
  'book-08~air-gap': 'r3',
  'book-09~speed-limits': 'r3',
  'book-11~balance': 'r3',
  'book-13~ai-checks-ai': 'r3',
  'book-14~warning': 'r3',
  'book-15~the-cures': 'r3',
  'book-16~the-number': 'r3',
  'book-17~china': 'r3',
  'book-18~enforce': 'r3',
};

const BASE = 'https://iabied-films.pages.dev';

export function sceneFilm(id: string): Film | undefined {
  const rev = SCENE_FILMS[id];
  if (!rev) return undefined;
  return { landscape: `${BASE}/${id}/${rev}/landscape/master.m3u8`, portrait: `${BASE}/${id}/${rev}/portrait/master.m3u8` };
}
