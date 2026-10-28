import { useEffect, useState, useSyncExternalStore } from 'react';

// Tiny app state: hash routing + a persisted set of watched songs.

export type Route =
  | { view: 'curtain' }
  /** The Argument: #/argument (also #/doubt); #/argument/<doubt-id> opens that doubt's answer; #/map is focus 'map' */
  | { view: 'doubt'; focus?: string }
  /** the songs index: #/songs */
  | { view: 'songs' }
  | { view: 'theater'; song: string; mode: 'show' | 'branch' }
  /** the whole show (songs + book scenes): #/show, #/show/<itemId>, add /play for play-along mode */
  | { view: 'show'; item?: string; mode: 'watch' | 'play' }
  /** the old map (#/map now parses as The Argument at its thread: { view: 'doubt', focus: 'map' }) */
  | { view: 'map' }
  /** What Now: #/now (also #/act) */
  | { view: 'act' };

export function parseHash(h: string): Route {
  const parts = h.replace(/^#\/?/, '').split('/');
  switch (parts[0]) {
    case 'argument':
    case 'doubt':
      return parts[1] ? { view: 'doubt', focus: decodeURIComponent(parts[1]) } : { view: 'doubt' };
    case 'songs':
      return { view: 'songs' };
    case 'song':
      return { view: 'theater', song: parts[1] ?? 'easy-call', mode: parts[2] === 'show' ? 'show' : 'branch' };
    case 'show': {
      const rest = parts.slice(1).filter(Boolean);
      const mode = rest.includes('play') ? 'play' : 'watch';
      const item = rest.find((p) => p !== 'play' && p !== 'watch');
      return { view: 'show', item: item ? decodeURIComponent(item) : undefined, mode };
    }
    case 'map':
      return { view: 'doubt', focus: 'map' };
    case 'now':
    case 'act':
      return { view: 'act' };
    default:
      return { view: 'curtain' };
  }
}

export function hashFor(r: Route) {
  if (r.view === 'theater') return `#/song/${r.song}/${r.mode}`;
  if (r.view === 'show') return `#/show${r.item ? `/${encodeURIComponent(r.item)}` : ''}${r.mode === 'play' ? '/play' : ''}`;
  if (r.view === 'doubt') return r.focus === 'map' ? '#/map' : r.focus ? `#/argument/${encodeURIComponent(r.focus)}` : '#/argument';
  if (r.view === 'act') return '#/now';
  return r.view === 'curtain' ? '#/' : `#/${r.view}`;
}

export function go(r: Route) {
  const h = hashFor(r);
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
