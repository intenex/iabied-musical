import type { Film } from '../content/catalog.ts';

/**
 * June and Felix book scenes in show order, followed by the optional conversations.
 * The renderer uses these keys for the standard run. The final medley has its own
 * camera edit and audio remux, so it stays out of the dialogue render queue.
 * See show/june-felix/streams.py for the revisions of the two matched cameras.
 */
export const SCENE_FILMS: Record<string, string> = {
  'book-00': 'jf-bf5c2b815d00',
  'book-01': 'jf-bb2831101bbc',
  'book-02': 'jf-4935865bc930',
  'book-03': 'jf-9ce2addc36e7',
  'book-04': 'jf-f728e48fb509',
  'book-05': 'jf-fa833d0bd082',
  'book-06': 'jf-1dd9d804fe6b',
  'book-07': 'jf-147437b1328b',
  'book-08': 'jf-034c171555d6',
  'book-09': 'jf-c19647666d52',
  'book-09b': 'jf-87ecc005507d',
  'book-10': 'jf-2f946db9ebbc',
  'book-11': 'jf-808ccef883e7',
  'book-12': 'jf-5ba0ebd113d4',
  'book-13': 'jf-d807eea31332',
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

const CURTAIN_CALL = 'jf-72dfea1caf2a';

const sceneHost = 'https://iabied-interludes.pages.dev';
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
  const host = rev.startsWith('jf-') ? sceneHost : 'https://iabied-films.pages.dev';
  const base = `${host}/${id}/${rev}`;
  // The Show player can keep the picture and sound when a phone rejects HLS.
  // These cuts include a fast-start MP4 in both orientations.
  const direct = rev.startsWith('jf-') && /^book-(?:0[0-9]|09b|1[0-3]|20)$/.test(id);
  const file = `${host}/play/${id}-${rev}`;
  return {
    landscape: `${base}/landscape/master.m3u8`,
    portrait: `${base}/portrait/master.m3u8`,
    fallback: direct || published.has(id) ? { landscape: `${file}-landscape.mp4`, portrait: `${file}-portrait.mp4` } : undefined,
  };
}
