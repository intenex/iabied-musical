import { useEffect, useState, type CSSProperties } from 'react';
import { songById } from '../content/catalog.ts';
import { ArgumentPage } from './argument/ArgumentPage.tsx';
import { PAGES, pageTitle, SITE } from './copy/site.ts';
import { Home } from './home/Home.tsx';
import { Header } from './kit/Header.tsx';
import { NowPage } from './now/NowPage.tsx';
import { setPageMeta } from './kit/page.ts';
import { Sky } from './kit/parts.tsx';
import { ResearchCompanion } from './ResearchCompanion.tsx';
import { ShowView } from './Show.tsx';
import { songNote } from './copy/songs/index.ts';
import { SongPage } from './song/SongPage.tsx';
import { SongsPage } from './songs/SongsPage.tsx';
import { go, useRoute, type Route } from './state.ts';
import { Constellation } from './views.tsx';

/** each route's tab title and share text (the Show names its current song itself) */
function metaFor(r: Route): { title: string; description?: string } {
  switch (r.view) {
    case 'curtain': return PAGES.home;
    case 'songs': return { ...PAGES.songs, title: pageTitle(PAGES.songs.title) };
    case 'doubt': return { ...PAGES.argument, title: pageTitle(PAGES.argument.title) };
    case 'map': return { ...PAGES.map, title: pageTitle(PAGES.map.title) };
    case 'act': return { ...PAGES.now, title: pageTitle(PAGES.now.title) };
    case 'theater': {
      // a song's share text: its idea in one line (its programme note), else its logline
      const s = songById(r.song);
      return s ? { title: pageTitle(s.title), description: songNote(s.id)?.idea ?? s.logline } : { title: SITE.name };
    }
    default: return { ...PAGES.show, title: pageTitle(PAGES.show.title) };
  }
}

/** the sky's hour behind the older pages (the map, after midnight); the song pages, The Argument and What Now keep their own */
function dawnFor(_r: Route): number {
  return 0.06;
}

export function App() {
  const route = useRoute();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  useEffect(() => {
    if (route.view !== 'show') setPageMeta(metaFor(route));
  }, [route]);
  // the Sources fold belongs to the Show (a song's page has its evidence inline)
  const sources = route.view === 'show' ? <ResearchCompanion showContext placement="header" /> : undefined;
  const ownSky = route.view === 'curtain' || route.view === 'songs' || route.view === 'show' || route.view === 'theater' || route.view === 'act';
  return (
    <>
      {!ownSky && route.view !== 'doubt' && <div className="app-sky" style={{ '--dawn': dawnFor(route) } as CSSProperties}><Sky /></div>}
      <div className="app">
        <Header route={route} extra={sources} />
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
        {route.view === 'map' && <Constellation />}
        {route.view === 'act' && <NowPage />}
      </div>
    </>
  );
}
