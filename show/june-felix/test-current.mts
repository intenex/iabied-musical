// Run directly with tsx. No network, storage or hosted tests.
import assert from 'node:assert/strict';
import {SCENE_FILMS, sceneFilm, refreshSceneFilms} from '../../src/show/scene-films.ts';

const pinned = { ...SCENE_FILMS, 'book-20': sceneFilm('book-20')!.landscape.split('/').at(-3)! };
const known = Object.entries(pinned).filter(([, rev]) => rev.startsWith('jf-'));
const id = 'book-11';
const host = 'https://iabied-interludes.pages.dev';
const before = sceneFilm(id);
assert(before?.portrait);
function snapshot(current: string, history: string[] = []) {
  return { version: 1, films: Object.fromEntries(known.map(([clip, rev]) => [clip,
    { revision: current, backup: true, replaces: [rev, ...history] },
  ])) };
}
const original = globalThis.fetch;
let requests = 0;
let lookup = () => Response.json({});
globalThis.fetch = async (url, opts) => {
  requests++;
  assert.equal(url, host + '/current.json');
  assert.equal(opts?.cache, 'no-store');
  assert.equal(opts?.credentials, 'omit');
  assert.equal(opts?.referrerPolicy, 'no-referrer');
  assert.equal(opts?.redirect, 'error');
  assert(opts?.signal);
  return lookup();
};
const first = 'jf-aabbcc001122', second = 'jf-aabbcc002233';
try {
  // An incomplete delivery must not move any of the cuts.
  const draft = snapshot(first);
  delete draft.films['book-20'];
  lookup = () => Response.json(draft);
  await refreshSceneFilms();
  assert.deepEqual(sceneFilm(id), before);
  lookup = () => Response.json(snapshot(first));
  await Promise.all([refreshSceneFilms(), refreshSceneFilms(), refreshSceneFilms()]);
  assert.equal(requests, 2);
  for (const [clip] of known) {
    const film = sceneFilm(clip)!;
    for (const view of ['portrait','landscape'] as const) {
      assert.equal(film[view], host+'/'+clip+'/'+first+'/'+view+'/master.m3u8');
      assert.equal(film.fallback?.[view], host+'/play/'+clip+'-'+first+'-'+view+'.mp4');
    }
  }
  for (const bad of [
    () => Response.json(snapshot(first), { status: 503 }),
    () => Response.json(snapshot(second)), // old index cannot replace a newer one it doesn't include
    () => Response.json(snapshot('../not-a-release', [first])),
    () => new Response(JSON.stringify(snapshot(second, [first]))),
    () => new Response(' '.repeat(131072) + JSON.stringify(snapshot(second, [first])), {headers:{'Content-Type':'application/json'}}),
    () => Response.json({ ...snapshot(second, [first]), version:2 }),
    () => { const x = snapshot(second, [first]); x.films[id].backup = false; return Response.json(x); },
    () => { throw Error('offline'); },
  ]) {
    lookup = bad;
    await refreshSceneFilms();
    assert(sceneFilm(id)!.portrait?.includes(first));
  }
  lookup = () => Response.json(snapshot(second, [first]));
  await refreshSceneFilms();
  assert(sceneFilm(id)!.portrait?.includes(second));
  assert.equal(sceneFilm('toString'), undefined);
  assert.equal(sceneFilm('../other'), undefined);
  assert.equal(sceneFilm('book-11')!.portrait?.includes(first), false);
  console.log(known.length, 'release pairs and backups checked, including stale, partial and offline responses');
} finally {
  globalThis.fetch = original;
}
