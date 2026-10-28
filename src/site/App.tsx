import { useEffect, useLayoutEffect, useState } from 'react';
import { songById } from '../content/catalog.ts';
import { ArgumentPage } from './argument/ArgumentPage.tsx';
import { PAGES, pageTitle, SITE } from './copy/site.ts';
import { Home } from './home/Home.tsx';
import { Header } from './kit/Header.tsx';
import { NowPage } from './now/NowPage.tsx';
import { setPageMeta } from './kit/page.ts';
import { ResearchCompanion } from './ResearchCompanion.tsx';
import { ShowView } from './Show.tsx';
import { songNote } from './copy/songs/index.ts';
import { SongPage } from './song/SongPage.tsx';
import { SongsPage } from './songs/SongsPage.tsx';
import { go, useRoute, type Route } from './state.ts';

/** each route's tab title and share text (the Show names its current song itself) */
function metaFor(r: Route): { title: string; description?: string } {
  switch (r.view) {
    case 'curtain': return PAGES.home;
    case 'songs': return { ...PAGES.songs, title: pageTitle(PAGES.songs.title) };
    case 'doubt': return { ...PAGES.argument, title: pageTitle(PAGES.argument.title) };
    case 'act': return { ...PAGES.now, title: pageTitle(PAGES.now.title) };
    case 'theater': {
      // a song's share text: its idea in one line (its programme note), else its logline
      const s = songById(r.song);
      return s ? { title: pageTitle(s.title), description: songNote(s.id)?.idea ?? s.logline } : { title: SITE.name };
    }
    default: return { ...PAGES.show, title: pageTitle(PAGES.show.title) };
  }
}

export function App() {
  const route = useRoute();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  useEffect(() => {
    if (route.view !== 'show') setPageMeta(metaFor(route));
  }, [route]);
  // the pages share the document's scroll: a new page starts at its top
  const pageKey = route.view === 'theater' ? `song/${route.song}` : route.view;
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pageKey]);
  // the Sources fold belongs to the Show (a song's page has its evidence inline)
  const sources = route.view === 'show' ? <ResearchCompanion showContext placement="header" /> : undefined;
  return (
    <>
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
        {route.view === 'act' && <NowPage />}
      </div>
    </>
  );
}
