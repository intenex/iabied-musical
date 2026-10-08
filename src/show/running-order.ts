import { SONGS } from '../content/catalog.ts';
import type { ShowItem } from './types.ts';
import { sceneFilm } from './scene-films.ts';

/**
 * The whole show in order: each song is led into by its book scene
 * (show/book/NN-slug.md → id book-NN, where NN is the song it leads into).
 * book-00 is the overture (titles over an instrumental medley), book-20 the
 * curtain call. The intermission falls after Act I, as in any musical.
 *
 * A scene with no `film` yet plays as a radio play: its voiced audio with
 * subtitles (public/show/audio/<id>.m4a + public/show/timing/<id>.json).
 */
const TITLES: Record<string, string> = {
  'book-00': 'Overture',
  'book-01': 'Prologue · 11:52 p.m.',
  'book-20': 'Curtain Call',
};

const scene = (n: number, act: ShowItem & { kind: 'scene' } extends { act: infer A } ? A : never): ShowItem => {
  const id = `book-${String(n).padStart(2, '0')}`;
  return { kind: 'scene', id, title: TITLES[id] ?? `Scene ${n}`, act, film: sceneFilm(id) };
};

export const RUNNING_ORDER: ShowItem[] = [
  scene(0, 'overture'),
  ...SONGS.flatMap((s): ShowItem[] => [
    // Act I ends on a knock at the door (book-09b, a stinger), then the intermission
    ...(s.n === 10 ? [{ kind: 'scene', id: 'book-09b', title: 'A Knock', act: 'act1', film: sceneFilm('book-09b') } as ShowItem, { kind: 'break', id: 'intermission', title: 'Intermission' } as ShowItem] : []),
    scene(s.n, s.act),
    { kind: 'song', id: s.id },
  ]),
  scene(20, 'finale'),
];
