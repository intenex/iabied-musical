import type { Film } from '../content/catalog.ts';

/**
 * June and Felix book scenes in show order, followed by the optional conversations.
 * The renderer uses these keys for the standard run. The final medley has its own
 * camera edit and audio remux, so it stays out of the dialogue render queue.
 * See show/june-felix/streams.py for the revisions of the two matched cameras.
 */
export const SCENE_FILMS: Record<string, string> = {
  'book-00': 'jf-6f9b5257e2da',
  'book-01': 'jf-75b3577907db',
  'book-02': 'jf-4d2796d5220a',
  'book-03': 'jf-db6ff8f541d0',
  'book-04': 'jf-8a838faee023',
  'book-05': 'jf-2c9e286e4d5d',
  'book-06': 'jf-ce4267c58105',
  'book-07': 'jf-4f04e4921ebf',
  'book-08': 'jf-b5faf263746e',
  'book-09': 'jf-84af2c70e142',
  'book-09b': 'jf-2427b48933bb',
  'book-10': 'jf-458450a80be7',
  'book-11': 'jf-36850f7cf529',
  'book-12': 'jf-1f52a6022cae',
  'book-13': 'jf-53bc879bcfdb',
  'book-14': 'jf-3f90cd938e0e',
  'book-15': 'jf-6339b014aeb9',
  'book-16': 'jf-5c8541a1d660',
  'book-17': 'jf-2830537ae9cc',
  'book-18': 'jf-63f45c907cbd',
  'book-19': 'jf-bb7421208efe',
  // Play-along questions, each keyed by its scene and question ID.
  'book-01~why-quit': 'jf-056e7b14e59b',
  'book-03~look-inside': 'jf-a3b21257d94b',
  'book-04~real-case': 'jf-e67a520a3a3f',
  'book-05~retrain': 'jf-04facd74ba6e',
  'book-06~learn-values': 'jf-4e8fb5edee15',
  'book-07~a-little-care': 'jf-af38173d5cfd',
  'book-08~air-gap': 'jf-691839d042b8',
  'book-09~speed-limits': 'jf-d815bd92e1c5',
  'book-11~balance': 'jf-93a3e502cc57',
  'book-13~ai-checks-ai': 'jf-d4abdded1e69',
  'book-14~warning': 'jf-f83ac75650ef',
  'book-15~the-cures': 'jf-2f3fca5fb99f',
  'book-16~the-number': 'jf-02b1352c0f84',
  'book-17~china': 'jf-6d37ed1d87c7',
  'book-18~enforce': 'jf-a5cc0d8d24c1',
};

const CURTAIN_CALL = 'jf-7da4860d994a';

const sceneHost = 'https://iabied-interludes-2.pages.dev';
const revisionPattern = /^jf-[0-9a-f]{12}$/;
const bundled = (id: string) =>
  id === 'book-20' ? CURTAIN_CALL : Object.hasOwn(SCENE_FILMS, id) ? SCENE_FILMS[id] : undefined;

let published = new Map<string, string>();
let pending: Promise<void> | undefined;

// Keep just the public release metadata, never a URL, viewing history or
// position. A phone can discard a tab, then wake up on a lagging edge.
// The saved and fetched lists must both cover every bundled camera pair.
const savedRelease = 'show.june-felix.v1';
const valid = (rev: unknown): rev is string => typeof rev === 'string' && revisionPattern.test(rev);

function accept(body: string | null) {
  if (!body || body.length > 128 * 1024) return;
  try {
    const index = JSON.parse(body);
    if (index?.version !== 1 || !index.films) return;
    const next = new Map<string, string>();
    const films: Record<string, { revision: string; backup: true; replaces: string[] }> = {};
    for (const id of [...Object.keys(SCENE_FILMS), 'book-20']) {
      const base = bundled(id);
      if (!valid(base)) continue; // a separately released rN cut
      const row = index.films[id];
      if (!valid(row?.revision) || row.backup !== true ||
          !Array.isArray(row.replaces) || !row.replaces.every(valid)) return;
      for (const required of [base, published.get(id)]) {
        if (required && required !== row.revision && !row.replaces.includes(required)) return;
      }
      next.set(id, row.revision);
      films[id] = { revision: row.revision, backup: true, replaces: row.replaces };
    }
    published = next;
    return JSON.stringify({ version: 1, films });
  } catch {
    // Ignore broken or partial copies as a unit.
  }
}

async function discover() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  let body = null;
  try {
    const res = await fetch(sceneHost + '/current.json', {
      signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    });
    if (res.ok && res.headers.get('content-type')?.startsWith('application/json')) body = await res.text();
  } catch {
    // Offline, blocked or incomplete. Keep the most recent verified choice.
  } finally {
    clearTimeout(timer);
  }
  // Read after the request: another tab may have found a newer release
  // in the meantime. Storage is optional, including in private browsing.
  let saved = null;
  try { saved = localStorage.getItem(savedRelease); } catch { /* memory only */ }
  accept(saved);
  const next = accept(body);
  if (next && next !== saved) {
    try { localStorage.setItem(savedRelease, next); } catch { /* memory only */ }
  }
}

// A scene warming up behind the current one can share the same request.
// No polling and no release lookup on a song.
export function refreshSceneFilms() {
  return pending ??= discover().finally(() => { pending = undefined; });
}

export function sceneFilm(id: string): Film | undefined {
  const rev = published.get(id) ?? bundled(id);
  if (!rev) return undefined;
  // Independent releases keep the music video URLs intact. A legacy rN print
  // can still be selected individually with render/release.sh.
  const interlude = rev.startsWith('jf-');
  const host = interlude ? sceneHost : 'https://iabied-films.pages.dev';
  const base = `${host}/${id}/${rev}`;
  // The Show player can keep the picture and sound when a phone rejects HLS.
  // These cuts include a fast-start MP4 in both orientations.
  const file = `${host}/play/${id}-${rev}`;
  return {
    landscape: `${base}/landscape/master.m3u8`,
    portrait: `${base}/portrait/master.m3u8`,
    fallback: interlude ? { landscape: `${file}-landscape.mp4`, portrait: `${file}-portrait.mp4` } : undefined,
  };
}
