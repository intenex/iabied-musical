import { useState } from 'react';
import { SONGS } from '../content/catalog.ts';
import { Backdrop } from './Backdrop.tsx';
import { go, useRoute, useWatched } from './state.ts';
import { ShowView } from './Show.tsx';
import { ActPage, Constellation, DoubtPicker, Theater } from './views.tsx';
import { ResearchCompanion } from './ResearchCompanion.tsx';
import { MainLanding } from './MainLanding.tsx';

export function App() {
  const route = useRoute();
  const watched = useWatched();
  const [seed, setSeed] = useState<{ text: string; nonce: number } | null>(null);
  const progress = watched.size / SONGS.length;
  return (
    <>
      {route.view !== 'curtain' ? <Backdrop progress={progress} intensity={route.view === 'theater' ? 0.45 : route.view === 'show' ? 0.6 : 1} hero={false} /> : null}
      <div className="app">
        <header className="topbar">
          <button className="brand" onClick={() => go({ view: 'curtain' })}>
            <span className="dot" />
            <span>IABIED</span>
            <span className="full">· The Musical</span>
          </button>
          <nav className="companion-site-nav" aria-label="Musical navigation">
          <a className="navbtn" href="/explore/" style={{ textDecoration: 'none' }}>Explore</a>
          <a className="navbtn" href="/explore/#/research" style={{ textDecoration: 'none' }}>Research</a>
          <button className={'navbtn' + (route.view === 'show' ? ' on' : '')} onClick={() => go({ view: 'show', mode: route.view === 'show' ? route.mode : 'watch' })}>
            Show
          </button>
          <button className={'navbtn' + (route.view === 'theater' ? ' on' : '')} onClick={() => go({ view: 'theater', song: route.view === 'theater' ? route.song : 'easy-call', mode: 'show' })}>
            Songs
          </button>
          <button className={'navbtn' + (route.view === 'doubt' ? ' on' : '')} onClick={() => go({ view: 'doubt' })}>
            Doubt
          </button>
          <button className={'navbtn' + (route.view === 'map' ? ' on' : '')} onClick={() => go({ view: 'map' })}>
            Map
          </button>
          <button className={'navbtn' + (route.view === 'act' ? ' on' : '')} onClick={() => go({ view: 'act' })}>
            Act
          </button>
          </nav>
          <ResearchCompanion songId={route.view === 'theater' ? route.song : undefined} showContext={route.view === 'show'} placement="header" />
        </header>
        {route.view === 'curtain' && <MainLanding />}
        {route.view === 'doubt' && (
          <DoubtPicker
            onOwn={(text) => {
              setSeed({ text, nonce: Date.now() });
              go({ view: 'theater', song: 'easy-call', mode: 'branch' });
            }}
          />
        )}
        {route.view === 'theater' && <Theater songId={route.song} mode={route.mode} seedTalk={seed} />}
        {route.view === 'show' && <ShowView item={route.item} mode={route.mode} />}
        {route.view === 'map' && <Constellation />}
        {route.view === 'act' && <ActPage />}
      </div>
    </>
  );
}
