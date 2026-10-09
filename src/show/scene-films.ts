import type { Film } from '../content/catalog.ts';

/**
 * Rendered book scenes: id → its release folder on the films site
 * (out/films-site/<id>/<rev>, made by render/scene.sh). A scene missing here
 * plays as a radio play (its voiced audio with subtitles).
 */
export const SCENE_FILMS: Record<string, string> = {
  // book-11/12 r1 (Lumen, the old voices) were withdrawn 2026-10-08: one style throughout, and the
  // re-voiced timing no longer matches their baked-in audio. They play as radio plays until their toy films.
  // book-00 r1 has the current medley; the user's custom Suno overture will be r2
  'book-00': 'r1',
  'book-01': 'r1',
  'book-02': 'r1',
  'book-03': 'r1',
  'book-04': 'r1',
};

const BASE = 'https://iabied-films.pages.dev';

export function sceneFilm(id: string): Film | undefined {
  const rev = SCENE_FILMS[id];
  if (!rev) return undefined;
  return { landscape: `${BASE}/${id}/${rev}/landscape/master.m3u8`, portrait: `${BASE}/${id}/${rev}/portrait/master.m3u8` };
}
