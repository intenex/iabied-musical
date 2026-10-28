import { useEffect, useState, useSyncExternalStore } from 'react';
import { songById } from '../content/catalog.ts';

// Tiny app state: hash routing + a persisted set of watched songs.

export type Route =
  | { view: 'curtain' }
  /** The Argument: #/argument (also #/doubt). `focus`: a doubt's id (#/argument/unplug opens its answer), a step
   * (#/argument/no-fair-fight or #/argument/step-4; #/argument/claim), ask/<question> (#/argument/ask/... puts a
   * question in the box for the guide) or 'map' (#/map, the thread) */
  | { view: 'doubt'; focus?: string }
  /** the songs index: #/songs */
  | { view: 'songs' }
  /** a song's page: #/song/<id>/show. `mode` is kept for old callers; '/branch' (a vestige of a branching design)
   * redirects to '/show', and an unknown song to the songs index. `?ask=<question>` opens the page's guide with
   * that question in its text box, NOT sent (anyone can write a link; the visitor presses Send). It's read once,
   * capped at 300 characters, and dropped from the address at once (canonical, below) */
  | { view: 'theater'; song: string; mode?: 'show' | 'branch'; ask?: string }
  /** the whole show (songs + book scenes): #/show, #/show/<itemId>, add /play for play-along mode */
  | { view: 'show'; item?: string; mode: 'watch' | 'play' }
  /** the old map (#/map now parses as The Argument at its thread: { view: 'doubt', focus: 'map' }) */
  | { view: 'map' }
  /** What Now: #/now (also #/act) */
  | { view: 'act' };

export function parseHash(h: string): Route {
  const q = h.indexOf('?');
  const params = new URLSearchParams(q >= 0 ? h.slice(q + 1) : '');
  const parts = (q >= 0 ? h.slice(0, q) : h).replace(/^#\/?/, '').split('/');
  switch (parts[0]) {
    case 'argument':
    case 'doubt':
      // #/argument/<doubt>, #/argument/<step>, #/argument/ask/<question>
      return parts[1] ? { view: 'doubt', focus: parts.slice(1).map(decodeURIComponent).join('/') } : { view: 'doubt' };
    case 'songs':
      return { view: 'songs' };
    case 'song': {
      const id = decodeURIComponent(parts[1] ?? '');
      const ask = params.get('ask')?.replace(/\s+/g, ' ').trim().slice(0, 300) || undefined;
      return songById(id) ? { view: 'theater', song: id, mode: 'show', ask } : { view: 'songs' };
    }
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
  if (r.view === 'theater') return `#/song/${r.song}/show`;
  if (r.view === 'show') return `#/show${r.item ? `/${encodeURIComponent(r.item)}` : ''}${r.mode === 'play' ? '/play' : ''}`;
  if (r.view === 'doubt') return r.focus === 'map' ? '#/map' : r.focus ? `#/argument/${r.focus.split('/').map(encodeURIComponent).join('/')}` : '#/argument';
  if (r.view === 'act') return '#/now';
  return r.view === 'curtain' ? '#/' : `#/${r.view}`;
}

export function go(r: Route) {
  const h = hashFor(r);
  if (location.hash !== h) location.hash = h;
}

/** a song link's one true address: '/branch', a missing '/show' or an unknown song are rewritten in place */
function canonical(r: Route): Route {
  if (location.hash.startsWith('#/song/') && hashFor(r) !== location.hash) history.replaceState(history.state, '', hashFor(r));
  return r;
}

export function useRoute(): Route {
  const [r, setR] = useState(() => canonical(parseHash(location.hash)));
  useEffect(() => {
    const on = () => setR(canonical(parseHash(location.hash)));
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
