import { useEffect, useState, useSyncExternalStore } from 'react';

// Tiny app state: hash routing + a persisted set of watched songs.

export type Route =
  | { view: 'curtain' }
  | { view: 'doubt' }
  | { view: 'theater'; song: string; mode: 'show' | 'branch' }
  | { view: 'map' }
  | { view: 'act' };

export function parseHash(h: string): Route {
  const parts = h.replace(/^#\/?/, '').split('/');
  switch (parts[0]) {
    case 'doubt':
      return { view: 'doubt' };
    case 'song':
      return { view: 'theater', song: parts[1] ?? 'easy-call', mode: parts[2] === 'show' ? 'show' : 'branch' };
    case 'map':
      return { view: 'map' };
    case 'act':
      return { view: 'act' };
    default:
      return { view: 'curtain' };
  }
}

export function go(r: Route) {
  const h =
    r.view === 'theater' ? `#/song/${r.song}/${r.mode}` : r.view === 'curtain' ? '#/' : `#/${r.view}`;
  if (location.hash !== h) location.hash = h;
}

export function useRoute(): Route {
  const [r, setR] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setR(parseHash(location.hash));
    addEventListener('hashchange', on);
    addEventListener('popstate', on);
    return () => {
      removeEventListener('hashchange', on);
      removeEventListener('popstate', on);
    };
  }, []);
  return r;
}

// ---- watched songs (localStorage, guarded)
const KEY = 'iabied.watched.v1';
let watched: Set<string> = (() => {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return new Set<string>();
  }
})();
const subs = new Set<() => void>();
export function markWatched(id: string) {
  if (watched.has(id)) return;
  watched = new Set(watched).add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...watched]));
  } catch {
    /* private mode: keep in memory */
  }
  subs.forEach((f) => f());
}
export function useWatched(): Set<string> {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => watched,
  );
}
