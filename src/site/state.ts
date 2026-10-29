import { useSyncExternalStore } from 'react';
import { songById } from '../content/catalog.ts';

// Tiny app state: the router (real paths, with the old #/ links still landing) and a persisted set of watched songs.

export type Route =
  | { view: 'curtain' }
  /** The Argument: /argument (also /doubt). `focus`: a doubt's id (/argument/unplug opens its answer), a step
   * (/argument/no-fair-fight or /argument/step-4; /argument/claim), ask/<question> (/argument/ask/... puts a
   * question in the box for the guide) or 'map' (/map, the thread) */
  | { view: 'doubt'; focus?: string }
  /** the songs index: /songs, or /songs/<step> filtered to one step of the argument */
  | { view: 'songs'; step?: string }
  /** a song's page: /song/<id>. `mode` is kept for old callers ('/show' and '/branch' after the id are dropped;
   * an unknown song goes to the songs index). `?ask=<question>` opens the page's guide with that question in its
   * text box, NOT sent (anyone can write a link; the visitor presses Send). It's read once, capped at 300
   * characters, and dropped from the address at once */
  | { view: 'theater'; song: string; mode?: 'show' | 'branch'; ask?: string }
  /** the whole show (songs + book scenes): /show, /show/<itemId>, add /play for play-along mode */
  | { view: 'show'; item?: string; mode: 'watch' | 'play' }
  /** What Now: /now (also /act), or /now/<action> at one of its five actions */
  | { view: 'act'; action?: string }
  /** the credits: /credits (a section by its #anchor, e.g. /credits#no-06) */
  | { view: 'credits' };

/** a route from its parts: 'song/ice-cream/show' and a query string (from a path, or an old #/ link) */
function parseParts(path: string, query: string): Route {
  const params = new URLSearchParams(query);
  const parts = path.replace(/^\/+/, '').split('/');
  const rest = () => parts.slice(1).filter(Boolean).map(dec);
  switch (parts[0]) {
    case 'argument':
    case 'doubt':
      // /argument/<doubt>, /argument/<step>, /argument/ask/<question>
      return parts[1] ? { view: 'doubt', focus: parts.slice(1).map(dec).join('/') } : { view: 'doubt' };
    case 'songs':
      return rest()[0] ? { view: 'songs', step: rest()[0] } : { view: 'songs' };
    case 'song': {
      const id = dec(parts[1] ?? '');
      const ask = params.get('ask')?.replace(/\s+/g, ' ').trim().slice(0, 300) || undefined;
      return songById(id) ? { view: 'theater', song: id, mode: 'show', ask } : { view: 'songs' };
    }
    case 'show': {
      const r = rest();
      const mode = r.includes('play') ? 'play' : 'watch';
      const item = r.find((p) => p !== 'play' && p !== 'watch');
      return { view: 'show', item, mode };
    }
    case 'map':
      return { view: 'doubt', focus: 'map' };
    case 'now':
    case 'act':
      return rest()[0] ? { view: 'act', action: rest()[0] } : { view: 'act' };
    case 'credits':
      return { view: 'credits' };
    default:
      return { view: 'curtain' };
  }
}
function dec(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** an old hash link (#/song/ice-cream/show, #/doubt, #/map, #/act …): the address the site used before real paths */
export const isRouteHash = (h: string) => h.startsWith('#/');

/** the route of an old hash link */
export function parseHash(h: string): Route {
  const q = h.indexOf('?');
  return parseParts((q >= 0 ? h.slice(0, q) : h).replace(/^#\/?/, ''), q >= 0 ? h.slice(q + 1) : '');
}

/** the route at an address: its path, or (an old link, /#/song/…) its #/ hash */
export function routeAt(loc: { pathname: string; search: string; hash: string } = location): Route {
  return isRouteHash(loc.hash) && isAppPath(loc.pathname) ? parseHash(loc.hash) : parseParts(loc.pathname, loc.search);
}

const seg = (s: string) => s.split('/').map(encodeURIComponent).join('/');

/** a route's one true address */
export function pathFor(r: Route): string {
  switch (r.view) {
    case 'theater': return `/song/${r.song}`;
    case 'show': return `/show${r.item ? `/${encodeURIComponent(r.item)}` : ''}${r.mode === 'play' ? '/play' : ''}`;
    case 'doubt': return r.focus === 'map' ? '/map' : r.focus ? `/argument/${seg(r.focus)}` : '/argument';
    case 'songs': return r.step ? `/songs/${encodeURIComponent(r.step)}` : '/songs';
    case 'act': return r.action ? `/now/${encodeURIComponent(r.action)}` : '/now';
    case 'credits': return '/credits';
    default: return '/';
  }
}

/** The address search engines and link previews should use for a route: its page's own address. A page's parts
 * (a doubt, a step, an action, a scene) share it, as the share heads made at build do (scripts/share-pages.ts). */
export function canonicalPath(r: Route): string {
  switch (r.view) {
    case 'theater': return `/song/${r.song}`;
    case 'show': return '/show';
    case 'doubt': return '/argument';
    case 'songs': return '/songs';
    case 'act': return '/now';
    case 'credits': return '/credits';
    default: return '/';
  }
}

/** the musical's own pages (everything else, such as /explore/, is another app or a file) */
const APP_PATH = /^\/(?:(?:show|songs|song|argument|doubt|map|now|act|credits)(?:\/.*)?)?$/;
export const isAppPath = (pathname: string) => APP_PATH.test(pathname);

/** a page's parts: the same page with a different part (another doubt, step or action) doesn't scroll to the top */
const samePage = (a: Route, b: Route) => a.view === b.view && (a.view !== 'theater' || (b.view === 'theater' && a.song === b.song));

// ---- the router: one route for the app, kept in step with the address
let current: Route = routeAt();
/** what the next render does with the page's scroll: 'top' (a new page), a place to go back to, or nothing */
let scrollPlan: 'top' | number | null = null;
/** how the current page was reached: 'restore' when Back, Forward or a reload returns to a remembered place */
let arrival: 'load' | 'push' | 'restore' = 'load';
/** True when the page is returning to a place the reader left (Back, Forward, a reload): a page that scrolls to
 * its deep link on arrival (a doubt, a step, an action) leaves the place alone. */
export const restoringPlace = () => arrival === 'restore';
const routeSubs = new Set<() => void>();

/** Rewrite the address to the route's own (an old #/ link, /song/<id>/show, ?ask=, an unknown song), keeping
 * any plain #anchor, without a new history entry. */
function settle(r: Route) {
  const want = pathFor(r);
  const anchor = isRouteHash(location.hash) ? '' : location.hash;
  if (location.pathname + location.search !== want || isRouteHash(location.hash)) history.replaceState(history.state, '', want + anchor);
}

function emit() {
  routeSubs.forEach((f) => f());
  // pages that keep part of their state in the address (the Show, The Argument, Songs, What Now) listen for this
  dispatchEvent(new Event('routechange'));
}

/** Where the reader was on each history entry (by the entry's key in history.state), kept for the tab's life in
 * sessionStorage so Back, Forward and a reload can return them there. */
const PLACES = 'iabied.places.v1';
let places: Record<string, number> = (() => {
  try { return JSON.parse(sessionStorage.getItem(PLACES) ?? '{}') as Record<string, number>; } catch { return {}; }
})();
const entryKey = () => (history.state as { key?: string } | null)?.key;
const newKey = () => Math.random().toString(36).slice(2, 10);
function keepPlace() {
  const k = entryKey();
  if (k) places[k] = Math.round(scrollY);
}
function savePlaces() {
  keepPlace();
  const keys = Object.keys(places);
  if (keys.length > 60) places = Object.fromEntries(keys.slice(-60).map((k) => [k, places[k]]));
  try { sessionStorage.setItem(PLACES, JSON.stringify(places)); } catch { /* private mode: in memory only */ }
}
const placeOf = (): number | undefined => { const k = entryKey(); return k ? places[k] : undefined; };

/** Go to an address in the app (a path, an old #/ link, or a route). Other addresses load normally. */
export function navigate(to: string | Route, { replace = false }: { replace?: boolean } = {}) {
  let r: Route, url: string;
  if (typeof to === 'string') {
    const u = new URL(to, location.href);
    if (u.origin !== location.origin || !isAppPath(u.pathname)) { location.assign(u.href); return; }
    r = routeAt(u);
    url = pathFor(r) + (isRouteHash(u.hash) ? '' : u.hash);
  } else {
    r = to;
    url = pathFor(r);
  }
  const page = !samePage(current, r);
  const same = url === location.pathname + location.search + location.hash;
  keepPlace();
  if (replace || same) history.replaceState({ key: entryKey() ?? newKey() }, '', url);
  else history.pushState({ key: newKey() }, '', url);
  current = r;
  scrollPlan = page ? 'top' : null;
  arrival = 'push';
  emit();
}

/** A page's part of the address changed in place (another doubt, step, action or scene): show it, with no new
 * history entry and nothing re-rendered. */
export function rememberRoute(r: Route) {
  const url = pathFor(r);
  if (url !== location.pathname + location.search) history.replaceState(history.state, '', url);
  current = r;
}

/** Go to a route (a new history entry). */
export function go(r: Route) {
  navigate(r);
}

/** Back and Forward, and old #/ links followed on the page */
function onPop() {
  const r = routeAt();
  settle(r);
  const page = !samePage(current, r);
  current = r;
  const y = placeOf();
  scrollPlan = page ? (typeof y === 'number' ? y : 'top') : null;
  arrival = typeof scrollPlan === 'number' ? 'restore' : 'push';
  emit();
}
function onHash() {
  if (isRouteHash(location.hash)) onPop();
}

/**
 * Follow the app's own links without reloading the page: a plain click on <a href="/song/…"> (or an old "#/…")
 * becomes a history entry. New tabs, downloads, modified clicks and other sites are left to the browser.
 */
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a[href]');
  if (!a) return;
  const target = a.getAttribute('target');
  if ((target && target !== '_self') || a.hasAttribute('download')) return;
  const href = a.getAttribute('href')!;
  const u = new URL(href, location.href);
  if (u.origin !== location.origin) return;
  // another app on this site (Backstage, /explore/#/…), or a file
  if (!isAppPath(u.pathname)) return;
  // a plain #anchor on this page: the browser's own jump
  if (!isRouteHash(u.hash) && u.pathname === location.pathname && u.search === location.search && u.hash) return;
  e.preventDefault();
  navigate(href);
}

let started = false;
/** Start the router once, from the app's entry: settle the address, take over link clicks, Back and Forward. */
export function startRouter() {
  if (started) return;
  started = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  current = routeAt();
  settle(current);
  if (!entryKey()) history.replaceState({ ...(history.state ?? {}), key: newKey() }, '');
  // a reload, or Back from another site: the place this entry was left at
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  const y = placeOf();
  scrollPlan = nav && nav.type !== 'navigate' && typeof y === 'number' ? y : null;
  arrival = scrollPlan === null ? 'load' : 'restore';
  addEventListener('popstate', onPop);
  addEventListener('hashchange', onHash);
  document.addEventListener('click', onClick);
  addEventListener('pagehide', savePlaces);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') savePlaces(); });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      routeSubs.add(cb);
      return () => routeSubs.delete(cb);
    },
    () => current,
  );
}

/**
 * After a route has rendered: put the page where it should be (its top, or where the reader left it). A place
 * further down than the page reaches yet (a libretto still arriving) is tried again for a moment, and again once
 * the fonts have landed (text set in a fallback face is a different height), unless the reader scrolls first.
 */
export function applyScrollPlan(): 'top' | number | null {
  const plan = scrollPlan;
  scrollPlan = null;
  if (plan === null) return null;
  if (plan === 'top') { window.scrollTo(0, 0); return plan; }
  const until = performance.now() + 1500;
  let stop = false;
  const quit = () => { stop = true; };
  const opts = { once: true, passive: true } as const;
  addEventListener('wheel', quit, opts);
  addEventListener('touchstart', quit, opts);
  addEventListener('keydown', quit, { once: true });
  const tryIt = () => {
    if (stop) return;
    window.scrollTo(0, plan);
    if (Math.abs(scrollY - plan) > 2 && performance.now() < until) requestAnimationFrame(tryIt);
  };
  tryIt();
  void document.fonts?.ready.then(() => requestAnimationFrame(() => {
    tryIt();
    removeEventListener('wheel', quit); removeEventListener('touchstart', quit); removeEventListener('keydown', quit);
  }));
  return plan;
}

/** Put keyboard and screen-reader focus at the start of the page's main content (#main: not a tab stop; no ring). */
export function focusMain() {
  const m = document.getElementById('main') ?? document.querySelector<HTMLElement>('main');
  if (!m) return;
  if (!m.hasAttribute('tabindex')) m.setAttribute('tabindex', '-1');
  m.focus({ preventScroll: true });
}

/** the parts of the current address after the page's own name: /songs/grown → ['grown'] */
export function pathParts(): string[] {
  return location.pathname.split('/').filter(Boolean).slice(1).map(dec);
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
