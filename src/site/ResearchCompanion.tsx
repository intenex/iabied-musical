import {useState} from 'react';
import {SONGS} from '../content/catalog.ts';
import {routeAt} from './state.ts';
import {ARGUMENT_CLAIMS} from '../observatory/content.ts';
import {SourcePeek, type SourcePeekWords} from '../observatory/SourcePeek.tsx';
import {CHAPTERS, CLAIMS, SONG_RESEARCH_CONTEXT, SOURCES, SOURCES_DEFAULT, STUDY_TITLES} from './copy/evidence.ts';
import {appliedLang} from './copy/registry.ts';
import {SITE} from './copy/site.ts';
import {SONG_PAGE} from './copy/song-page.ts';
import './research-companion.css';

/** Editorial links between the show's songs and the companion's more qualified claims (now in copy/evidence.ts,
 * with the fold's words). */
export {SONG_RESEARCH_CONTEXT};

function currentShowSong() {
  try {
    const r=routeAt();
    if(r.view!=='show'||!r.item)return undefined;
    const id=r.item,scene=/^book-(\d{2})$/.exec(id);
    return SONGS.find(song=>song.id===id||(scene&&song.n===Number(scene[1])))?.id;
  } catch {return undefined;}
}
export function ResearchCompanion({songId, placement='floating', showContext=false}: {songId?: string; placement?: 'floating' | 'header'; showContext?: boolean}) {
  const [showSong,setShowSong]=useState(currentShowSong);
  const T=SOURCES;
  const song = SONGS.find(item => item.id === (songId??(showContext?showSong:undefined)));
  const context = song ? SONG_RESEARCH_CONTEXT[song.id] : undefined;
  const claims = (context?.claimIds ?? SOURCES_DEFAULT.claimIds).map(id => ARGUMENT_CLAIMS.find(claim => claim.id === id)).filter(Boolean);
  const chapter = song?.book.match(/Ch\. (\d+)/)?.[1];
  const chapterNumber = chapter ? Number(chapter) : undefined;
  // in another language the research list takes the site's words (a study's details, opened, stay as the library has them)
  const E = SONG_PAGE.evidence;
  const words: SourcePeekWords | undefined = appliedLang() === 'en' ? undefined : {
    primary: T.primary,
    library: T.library,
    title: study => STUDY_TITLES[study.id],
    tag: study => `${E.signals[study.signal] ?? study.signal} · ${E.kinds[study.evidence] ?? study.evidence}`,
  };
  const bookUrl = chapterNumber && chapterNumber < 14
    ? `https://ifanyonebuildsit.com/${chapterNumber >= 7 && chapterNumber <= 9 ? 'ii' : chapterNumber}`
    : 'https://ifanyonebuildsit.com/resources';
  return <section className={`research-companion ${placement === 'header' ? 'research-companion-header' : ''}`} aria-label={T.label(song ? song.title : null)} onKeyDown={event=>{
    // Reading controls keep their native keyboard behavior without invoking playback shortcuts.
    event.stopPropagation();
    if(event.key==='Escape'){
      const details=event.currentTarget.querySelector<HTMLDetailsElement>(':scope > details');
      if(details){details.open=false;details.querySelector('summary')?.focus();}
    }
  }}>
    <details className="research-companion-fold" key={songId ?? 'overview'} onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open&&showContext)setShowSong(currentShowSong());}}>
      <summary>
        <span className="research-companion-mark" aria-hidden="true">↗</span>
        <span className="research-companion-summary"><span>{placement === 'header' ? T.header : T.floating}</span><span>{song ? T.songLine(song.title) : T.overview}</span></span>
        <span className="research-companion-expand" aria-hidden="true">+</span>
      </summary>
      <div className="research-companion-content">
        <div className="research-companion-intro">
          <span className="research-companion-kicker">{T.kicker}</span>
          <h2>{T.title}<br /><em>{T.titleEm}</em></h2>
          <p>{context?.note ?? T.intro}</p>
          {showContext&&song&&<p>{T.context.lead}{SITE.space}<strong>{T.context.title(song.title)}</strong>{T.context.tail}</p>}
        </div>
        <div className="research-companion-book">
          <span className="research-companion-kicker">{T.fromBook}</span>
          <span className="research-companion-chapter">{song ? T.chapter(song.book, CHAPTERS[song.book] ?? song.book) : SITE.book}</span>
          {claims.map(claim => claim && <a className="research-companion-claim" href={`/explore/#/map/${encodeURIComponent(claim.id)}`} key={claim.id}><span>{CLAIMS[claim.id]?.title ?? claim.title}</span><span aria-hidden="true">→</span></a>)}
          <a className="research-companion-book-source" href={bookUrl} target="_blank" rel="noopener noreferrer">{T.companion} <span aria-hidden="true">↗</span><span className="research-companion-sr">{T.newTab}</span></a>
        </div>
        <SourcePeek ids={context?.studyIds ?? SOURCES_DEFAULT.studyIds} title={T.research} compact basePath="/explore/" words={words} />
        <p className="research-companion-note">{T.note}</p>
      </div>
    </details>
  </section>;
}
