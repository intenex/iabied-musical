import { useEffect, useState, type CSSProperties } from 'react';
import { songById } from '../content/catalog.ts';
import { ArgumentPage } from './argument/ArgumentPage.tsx';
import { PAGES, pageTitle, SITE } from './copy/site.ts';
import { Home } from './home/Home.tsx';
import { Header } from './kit/Header.tsx';
import { NowPage } from './now/NowPage.tsx';
import { dawnAt, songClock } from './kit/night.ts';
import { setPageMeta } from './kit/page.ts';
import { Sky } from './kit/parts.tsx';
import { ResearchCompanion } from './ResearchCompanion.tsx';
import { ShowView } from './Show.tsx';
import { SongsPage } from './songs/SongsPage.tsx';
import { go, useRoute, type Route } from './state.ts';
import { Constellation, DoubtPicker, Theater } from './views.tsx';

/** each route's tab title and share text (the Show names its current song itself) */
function metaFor(r: Route): { title: string; description?: string } {
  switch (r.view) {
    case 'curtain': return PAGES.home;
    case 'songs': return { ...PAGES.songs, title: pageTitle(PAGES.songs.title) };
    case 'doubt': return { ...PAGES.argument, title: pageTitle(PAGES.argument.title) };
    case 'map': return { ...PAGES.map, title: pageTitle(PAGES.map.title) };
    case 'act': return { ...PAGES.now, title: pageTitle(PAGES.now.title) };
    case 'theater': {
      const s = songById(r.song);
      return s ? { title: pageTitle(s.title), description: s.logline } : { title: SITE.name };
    }
    default: return { ...PAGES.show, title: pageTitle(PAGES.show.title) };
  }
}

/** the sky's hour behind the older pages: a song at its hour of the night, the argument after midnight */
function dawnFor(r: Route): number {
  if (r.view === 'theater') return dawnAt(songClock(r.song)) * 0.85;
  return 0.06;
}

export function App() {
  const route = useRoute();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  useEffect(() => {
    if (route.view !== 'show') setPageMeta(metaFor(route));
  }, [route]);
  // the Sources fold belongs to a song: on a song's page and in the Show
  const sources = route.view === 'theater' || route.view === 'show'
    ? <ResearchCompanion songId={route.view === 'theater' ? route.song : undefined} showContext={route.view === 'show'} placement="header" />
    : undefined;
  const ownSky = route.view === 'curtain' || route.view === 'songs' || route.view === 'show' || route.view === 'act';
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
        {route.view === 'theater' && <Theater songId={route.song} mode={route.mode} seedTalk={seed} />}
        {route.view === 'show' && <ShowView item={route.item} mode={route.mode} />}
        {route.view === 'map' && <Constellation />}
        {route.view === 'act' && <NowPage />}
      </div>
    </>
  );
}
