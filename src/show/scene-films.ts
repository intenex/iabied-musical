import type { Film } from '../content/catalog.ts';

/**
 * Rendered book scenes: id → its release folder on the films site
 * (out/films-site/<id>/<rev>, made by render/scene.sh). A scene missing here
 * plays as a radio play (its voiced audio with subtitles).
 */
export const SCENE_FILMS: Record<string, string> = {
  // book-11/12 r1 (Lumen, the old voices) were withdrawn 2026-10-08: one style throughout, and the
  // re-voiced timing no longer matches their baked-in audio. 11's and 12's toy films are r2.
  // book-00 r8: the fine print (the title is the last clause on the back of Felix's offer letter; one shot into 01's frame 0)
  'book-00': 'r8',
  'book-01': 'r9',
  'book-02': 'r6',
  'book-03': 'r7',
  'book-04': 'r7',
  'book-05': 'r7',
  'book-06': 'r6',
  'book-07': 'r6',
  'book-08': 'r6',
  'book-09': 'r6',
  'book-09b': 'r6',
  'book-10': 'r5',
  'book-11': 'r6',
  'book-12': 'r6',
  'book-13': 'r5',
  'book-14': 'r5',
  'book-15': 'r5',
  'book-16': 'r5',
  'book-17': 'r5',
  'book-18': 'r5',
  'book-19': 'r5',
  // play-along side questions (book-NN~side) play their own films once released
  'book-01~why-quit': 'r5',
  'book-03~look-inside': 'r5',
  'book-04~real-case': 'r7',
  'book-05~retrain': 'r5',
  'book-06~learn-values': 'r5',
  'book-07~a-little-care': 'r7',
  'book-08~air-gap': 'r5',
  'book-09~speed-limits': 'r5',
  'book-11~balance': 'r5',
  'book-13~ai-checks-ai': 'r5',
  'book-14~warning': 'r5',
  'book-15~the-cures': 'r5',
  'book-16~the-number': 'r5',
  'book-17~china': 'r5',
  'book-18~enforce': 'r5',
};

const BASE = 'https://iabied-films.pages.dev';

export function sceneFilm(id: string): Film | undefined {
  const rev = SCENE_FILMS[id];
  if (!rev) return undefined;
  return { landscape: `${BASE}/${id}/${rev}/landscape/master.m3u8`, portrait: `${BASE}/${id}/${rev}/portrait/master.m3u8` };
}
