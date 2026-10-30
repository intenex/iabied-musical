import { Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { songById } from '../content/catalog.ts';
import { PAGES, pageTitle, SITE } from './copy/site.ts';
import { Home } from './home/Home.tsx';
import { Header } from './kit/Header.tsx';
import { lazyPage, PageBoundary, PageLoading } from './kit/lazy.tsx';
import { setPageMeta } from './kit/page.ts';
import { applyScrollPlan, focusMain, go, isAppPath, routeAt, useRoute, type Route } from './state.ts';
import { NAV } from './copy/nav.ts';
import { useLang } from './LangSwitch.tsx';
import { currentLang } from '../i18n/langs.ts';
import { loadNoteTr } from './song/notes.ts';

// The homepage is the front door and ships with the app; every other page loads when it's opened. Each page's own
// head (made at build, scripts/share-pages.ts) preloads that page's code, and a link the pointer rests on (or that
// takes focus) starts its page loading, so a click rarely waits.
const SongsPage = lazyPage(() => import('./songs/SongsPage.tsx').then((m) => ({ default: m.SongsPage })));
const ArgumentPage = lazyPage(() => import('./argument/ArgumentPage.tsx').then((m) => ({ default: m.ArgumentPage })));
const SongPage = lazyPage(() => import('./song/SongPage.tsx').then((m) => ({ default: m.SongPage })));
const ShowView = lazyPage(() => import('./Show.tsx').then((m) => ({ default: m.ShowView })));
const NowPage = lazyPage(() => import('./now/NowPage.tsx').then((m) => ({ default: m.NowPage })));
const CreditsPage = lazyPage(() => import('./credits/CreditsPage.tsx').then((m) => ({ default: m.CreditsPage })));
const ResearchCompanion = lazyPage(() => import('./ResearchCompanion.tsx').then((m) => ({ default: m.ResearchCompanion })));
const PRELOAD: Partial<Record<Route['view'], () => unknown>> = {
  songs: SongsPage.preload, doubt: ArgumentPage.preload, theater: SongPage.preload, show: ShowView.preload, act: NowPage.preload,
  credits: CreditsPage.preload,
};

/** each route's tab title and share text (the Show names its current song itself, and a song's page adds its
 * description, its idea in one line, once its programme note has loaded) */
function metaFor(r: Route): { title: string; description?: string } {
  switch (r.view) {
    case 'curtain': return PAGES.home;
    case 'songs': return { ...PAGES.songs, title: pageTitle(PAGES.songs.title) };
    case 'doubt': return { ...PAGES.argument, title: pageTitle(PAGES.argument.title) };
    case 'act': return { ...PAGES.now, title: pageTitle(PAGES.now.title) };
    case 'credits': return { ...PAGES.credits, title: pageTitle(PAGES.credits.title) };
    case 'theater': {
      const s = songById(r.song);
      return { title: s ? pageTitle(s.title) : SITE.name };
    }
    default: return { ...PAGES.show, title: pageTitle(PAGES.show.title) };
  }
}

/** Once a page has rendered (a lazy one only when its code has arrived): put it where it should be (its top, or
 * where the reader left it), and a new page takes focus at its content, so a screen reader starts reading there
 * and Tab doesn't begin in the header. */
function Arrive({ route }: { route: Route }) {
  useLayoutEffect(() => { if (applyScrollPlan() === 'top') focusMain(); }, [route]);
  return null;
}

export function App() {
  const route = useRoute();
  // the site's language: a switch re-renders every page in it (src/site/copy/i18n.ts)
  const lang = useLang();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  useEffect(() => {
    if (route.view !== 'show') setPageMeta(metaFor(route));
  }, [route, lang]);
  // a link the pointer rests on, or that takes focus, starts loading its page
  useEffect(() => {
    const intent = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a) return;
      const u = new URL(a.getAttribute('href')!, location.href);
      if (u.origin !== location.origin || !isAppPath(u.pathname)) return;
      const r = routeAt(u);
      PRELOAD[r.view]?.();
      // a song's page in another language: its programme note's translation too (song/notes.ts)
      if (r.view === 'theater' && currentLang() !== 'en') void loadNoteTr(r.song, currentLang());
    };
    const opts = { passive: true, capture: true } as const;
    addEventListener('pointerover', intent, opts);
    addEventListener('touchstart', intent, opts);
    addEventListener('focusin', intent, opts);
    return () => {
      removeEventListener('pointerover', intent, opts);
      removeEventListener('touchstart', intent, opts);
      removeEventListener('focusin', intent, opts);
    };
  }, []);
  // the Sources fold belongs to the Show (a song's page has its evidence inline)
  const sources = route.view === 'show' ? <Suspense fallback={null}><ResearchCompanion showContext placement="header" /></Suspense> : undefined;
  return (
    <>
      <div className="app">
        <a className="k-skip" href="#main" onClick={(e) => { e.preventDefault(); focusMain(); }}>{NAV.skip}</a>
        <Header route={route} extra={sources} />
        <PageBoundary resetKey={route.view === 'theater' ? `theater:${route.song}` : route.view}>
          <Suspense fallback={<PageLoading />}>
            <Arrive route={route} />
            {route.view === 'curtain' && <Home />}
            {route.view === 'songs' && <SongsPage />}
            {route.view === 'doubt' && (
              <ArgumentPage
                focus={route.focus}
                onOwn={(text) => {
                  setSeed({ text, nonce: Date.now() });
                  go({ view: 'theater', song: 'easy-call', mode: 'branch' });
                }}
              />
            )}
            {route.view === 'theater' && <SongPage key={route.song} songId={route.song} seedTalk={seed} ask={route.ask} />}
            {route.view === 'show' && <ShowView item={route.item} mode={route.mode} />}
            {route.view === 'act' && <NowPage />}
            {route.view === 'credits' && <CreditsPage />}
          </Suspense>
        </PageBoundary>
      </div>
    </>
  );
}
