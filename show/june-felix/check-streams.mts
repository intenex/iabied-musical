/**
 * Check the actual Show lookup, cuts, camera orientation and HLS segment timing.
 * Read the local screening folder by default. --live checks the release index,
 * playlists and MP4 headers without downloading video or changing the site.
 */
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RUNNING_ORDER } from '../../src/show/running-order.ts';
import { sceneFilm, SCENE_FILMS } from '../../src/show/scene-films.ts';

const args = process.argv.slice(2);
const live = args[0] === '--live';
if (args.length > 1 || (!live && args[0]?.startsWith('-')))
  throw Error('Usage: tsx show/june-felix/check-streams.mts [screening-folder | --live]');
const root = args[0] ?? 'out/june-felix';
const origin = 'https://iabied-interludes-2.pages.dev';
const views = ['landscape', 'portrait'] as const;
const order = RUNNING_ORDER.filter(item => item.kind === 'scene');
const ids = [...Object.keys(SCENE_FILMS), 'book-20'];
assert.equal(new Set(ids).size, 37);
assert.deepEqual(order.map(item => item.id), ids.filter(id => !id.includes('~')));
for (const item of order) assert.deepEqual(item.film, sceneFilm(item.id));
assert.equal(sceneFilm('unknown'), undefined);

const stop = AbortSignal.timeout(180_000);
let count = 0;
async function request(path: string, method: 'GET' | 'HEAD') {
  const response = await fetch(origin + '/' + path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.any([stop, AbortSignal.timeout(15_000)]),
    redirect: 'error',
    headers: { Origin: 'https://everyonewilldie.com' },
  });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get('access-control-allow-origin'), '*', path);
  return response;
}
async function playlist(path: string) {
  ++count;
  if (!live) return readFile(join(root, 'adaptive', path), 'utf8');
  const response = await request(path, 'GET');
  assert.match(response.headers.get('content-type') ?? '', /^application\/vnd\.apple\.mpegurl\b/i, path);
  return response.text();
}
if (live) {
  const response = await request('current.json', 'GET');
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/i);
  assert.match(response.headers.get('cache-control') ?? '', /(?:^|,)\s*no-store\s*(?:,|$)/i);
  const body = await response.text();
  assert(body.length <= 128 * 1024, 'Index exceeds the player limit');
  const index = JSON.parse(body);
  assert.equal(index.version, 1);
  assert.deepEqual(Object.keys(index.films).sort(), ids.slice().sort());
  for (const id of ids) {
    const { revision, replaces, backup } = index.films[id];
    assert.equal(backup, true, id);
    assert.equal(sceneFilm(id)?.portrait, origin + '/' + id + '/' + revision + '/portrait/master.m3u8', id);
    assert(Array.isArray(replaces) && !replaces.includes(revision), id);
    assert.equal(new Set(replaces).size, replaces.length, id);
    for (const previous of replaces) assert.match(previous, /^jf-[a-f0-9]{12}$/, id);
  }
}

const lines = (s: string) => s.trim().split(/\r?\n/).filter(Boolean);
const files = (s: string) => lines(s).filter(row => !row.startsWith('#'));
async function check(id: string) {
  const film = sceneFilm(id);
  assert(film, id);
  const timing = JSON.parse(await readFile(join('public/show/timing', id + '.json'), 'utf8'));
  const frames = Math.ceil(timing.duration * 30 - 1e-5);
  assert(frames > 0 && !timing.scratch, id);
  let revision = '';
  for (const view of views) {
    const url = new URL(film[view]!);
    revision ||= url.pathname.split('/')[2];
    assert.match(revision, /^jf-[a-f0-9]{12}$/, id);
    const directory = [id, revision, view].join('/') + '/';
    assert.equal(url.href, origin + '/' + directory + 'master.m3u8');
    const backup = 'play/' + id + '-' + revision + '-' + view + '.mp4';
    assert.equal(film.fallback?.[view], origin + '/' + backup);
    if (live) {
      // A missing file on a static host may return an HTML page with status 200.
      const response = await request(backup, 'HEAD');
      assert.match(response.headers.get('content-type') ?? '', /^video\/mp4\b/i, backup);
    }
    const master = await playlist(directory + 'master.m3u8');
    const sizes = [[1920, 1080], [1280, 720], [854, 480], [640, 360]];
    assert.deepEqual(files(master), sizes.map(([, h]) => 'v' + h + '/index.m3u8'), directory);
    const levels = lines(master).filter(row => row.startsWith('#EXT-X-STREAM-INF:'));
    assert.equal(levels.length, sizes.length, directory);
    for (const [i, [w, h]] of sizes.entries()) {
      const size = (view === 'landscape' ? [w, h] : [h, w]).join('x');
      const path = directory + 'v' + h + '/index.m3u8';
      assert(levels[i].includes('RESOLUTION=' + size + ','), path);
      const index = await playlist(path);
      const media = lines(index);
      assert(media.includes('#EXT-X-MAP:URI="init_' + i + '.mp4"'), path);
      assert(media.includes('#EXT-X-INDEPENDENT-SEGMENTS') && media.at(-1) === '#EXT-X-ENDLIST', path);
      const times = media.filter(row => row.startsWith('#EXTINF:')).map(row => parseFloat(row.slice(8)));
      assert.equal(times.length, Math.ceil(frames / 120), path);
      assert.deepEqual(files(index), times.map((_, n) => 'seg_' + String(n).padStart(3, '0') + '.m4s'), path);
      times.forEach((t, n) => assert(Math.abs(t * 30 - Math.min(frames - n * 120, 120)) < 0.001, path));
    }
  }
}

for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(check));
console.log('Verified', ids.length, 'films in both cameras with MP4 backups and', count, 'playlists at', live ? origin : root);
