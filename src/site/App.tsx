import { useEffect, useLayoutEffect, useState } from 'react';
import { SONGS, songById } from '../content/catalog.ts';
import { ArgumentPage } from './argument/ArgumentPage.tsx';
import { CreditsPage } from './credits/CreditsPage.tsx';
import { PAGES, pageTitle, SITE, songShare } from './copy/site.ts';
import { Home } from './home/Home.tsx';
import { Header } from './kit/Header.tsx';
import { NowPage } from './now/NowPage.tsx';
import { setPageMeta } from './kit/page.ts';
import { ResearchCompanion } from './ResearchCompanion.tsx';
import { ShowView } from './Show.tsx';
import { songNote } from './copy/songs/index.ts';
import { SongPage } from './song/SongPage.tsx';
import { SongsPage } from './songs/SongsPage.tsx';
import { applyScrollPlan, focusMain, go, useRoute, type Route } from './state.ts';
import { NAV } from './copy/nav.ts';
import { useLang } from './LangSwitch.tsx';

/** each route's tab title and share text (the Show names its current song itself) */
function metaFor(r: Route): { title: string; description?: string } {
  switch (r.view) {
    case 'curtain': return PAGES.home;
    case 'songs': return { ...PAGES.songs, title: pageTitle(PAGES.songs.title) };
    case 'doubt': return { ...PAGES.argument, title: pageTitle(PAGES.argument.title) };
    case 'act': return { ...PAGES.now, title: pageTitle(PAGES.now.title) };
    case 'credits': return { ...PAGES.credits, title: pageTitle(PAGES.credits.title) };
    case 'theater': {
      // a song's share text: its idea in one line (its programme note), else its logline, and what the musical is
      const s = songById(r.song);
      return s ? songShare(s, songNote(s.id)?.idea, SONGS.length) : { title: SITE.name };
    }
    default: return { ...PAGES.show, title: pageTitle(PAGES.show.title) };
  }
}

export function App() {
  const route = useRoute();
  // the site's language: a switch re-renders every page in it (src/site/copy/i18n.ts)
  const lang = useLang();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  useEffect(() => {
    if (route.view !== 'show') setPageMeta(metaFor(route));
  }, [route, lang]);
  // the pages share the document's scroll: a new page opens at its top, Back returns to where you were; a new page
  // also takes focus at its content, so a screen reader starts reading there and Tab doesn't begin in the header
  useLayoutEffect(() => { if (applyScrollPlan() === 'top') focusMain(); }, [route]);
  // the Sources fold belongs to the Show (a song's page has its evidence inline)
  const sources = route.view === 'show' ? <ResearchCompanion showContext placement="header" /> : undefined;
  return (
    <>
      <div className="app">
        <a className="k-skip" href="#main" onClick={(e) => { e.preventDefault(); focusMain(); }}>{NAV.skip}</a>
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
        {route.view === 'credits' && <CreditsPage />}
      </div>
    </>
  );
}
