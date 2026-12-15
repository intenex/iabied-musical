import type { Film } from '../content/catalog.ts';

/**
 * June and Felix book scenes in show order, followed by the optional conversations.
 * The renderer uses these keys for the standard run. The final medley has its own
 * camera edit and audio remux, so it stays out of the dialogue render queue.
 * See show/june-felix/streams.py for the revisions of the two matched cameras.
 */
export const SCENE_FILMS: Record<string, string> = {
  'book-00': 'jf-ed7f1cd10864',
  'book-01': 'jf-7c80fa801e20',
  'book-02': 'jf-f93421860a7c',
  'book-03': 'jf-adb87058b8d2',
  'book-04': 'jf-7e65ce65349e',
  'book-05': 'jf-fdfb439cfb4d',
  'book-06': 'jf-bd432f445344',
  'book-07': 'jf-d67e42017804',
  'book-08': 'jf-959b8035a3ce',
  'book-09': 'jf-f4eb2f60955d',
  'book-09b': 'jf-51a85c5788f5',
  'book-10': 'jf-c66ea4ab833f',
  'book-11': 'jf-843dcadeb6ec',
  'book-12': 'jf-399009b4ba6a',
  'book-13': 'jf-4c38980365a1',
  'book-14': 'jf-00478c026069',
  'book-15': 'jf-e61b2af7f8ba',
  'book-16': 'jf-77600f90a13e',
  'book-17': 'jf-6cce766183e5',
  'book-18': 'jf-eaa97ad2b01a',
  'book-19': 'jf-7f8b13c5b590',
  // Play-along questions, each keyed by its scene and question ID.
  'book-01~why-quit': 'jf-4ae9882f1de7',
  'book-03~look-inside': 'jf-15e3da6ed31c',
  'book-04~real-case': 'jf-b429e93f0aa5',
  'book-05~retrain': 'jf-561eaae848c1',
  'book-06~learn-values': 'jf-c59cbf294fc5',
  'book-07~a-little-care': 'jf-41ebb00c676f',
  'book-08~air-gap': 'jf-eff926d0038c',
  'book-09~speed-limits': 'jf-a7eab27f7798',
  'book-11~balance': 'jf-22180e959e9b',
  'book-13~ai-checks-ai': 'jf-ab2551009a0e',
  'book-14~warning': 'jf-cc3b401f9da3',
  'book-15~the-cures': 'jf-032c12fbb7bf',
  'book-16~the-number': 'jf-6fd2caf20ae4',
  'book-17~china': 'jf-f38221507a48',
  'book-18~enforce': 'jf-01099847f3f8',
};

const CURTAIN_CALL = 'jf-921fcd104101';

export function sceneFilm(id: string): Film | undefined {
  const rev = id === 'book-20' ? CURTAIN_CALL : Object.hasOwn(SCENE_FILMS, id) ? SCENE_FILMS[id] : undefined;
  if (!rev) return undefined;
  // Independent releases keep the music video URLs intact. A legacy rN print
  // can still be selected individually with render/release.sh.
  const host = rev.startsWith('jf-') ? 'https://iabied-interludes.pages.dev' : 'https://iabied-films.pages.dev';
  const base = `${host}/${id}/${rev}`;
  return { landscape: `${base}/landscape/master.m3u8`, portrait: `${base}/portrait/master.m3u8` };
}
