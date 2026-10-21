import {useState} from 'react';
import {SONGS} from '../content/catalog.ts';
import {ARGUMENT_CLAIMS} from '../observatory/content.ts';
import {SourcePeek} from '../observatory/SourcePeek.tsx';
import './research-companion.css';

/** Editorial links between the show's songs and the companion's more qualified claims. */
export const SONG_RESEARCH_CONTEXT: Record<string, {claimIds: string[]; studyIds: string[]; note?: string}> = {
  'easy-call': {claimIds: ['conclusion'], studyIds: ['alignment-faking', 'international-safety-2026', 'ai-control']},
  'and-yet': {claimIds: ['beyond-human', 'feedback'], studyIds: ['international-safety-2026', 'ai-benefits-productivity'], note: 'Current capability gains do not establish a ceiling, a takeoff speed, or the inevitability of the song’s conclusion.'},
  'grown-not-crafted': {claimIds: ['opacity'], studyIds: ['scaling-monosemanticity', 'circuit-tracing', 'attention-qk']},
  'go-hard': {claimIds: ['agency'], studyIds: ['in-context-scheming', 'agentic-misalignment', 'learned-optimization']},
  'ice-cream': {claimIds: ['generalization'], studyIds: ['goal-misgeneralization', 'emergent-misalignment', 'rlhf-preferences']},
  'correct-nest': {claimIds: ['values'], studyIds: ['goal-misgeneralization', 'constitutional-ai', 'learned-optimization']},
  'hopes-and-copes': {claimIds: ['resources'], studyIds: ['off-switch-game', 'shutdown-resistance', 'agentic-misalignment']},
  'point-a-stick': {claimIds: ['power'], studyIds: ['ai-control', 'agentic-misalignment', 'off-switch-game']},
  'could-a-superintelligence-do-that': {claimIds: ['power', 'feedback'], studyIds: ['international-safety-2026', 'ai-control'], note: 'The song asks what a future system might do. These studies constrain parts of that question; they do not demonstrate its imagined physical breakthroughs.'},
  'sixteen-hours': {claimIds: ['power', 'generalization'], studyIds: ['alignment-faking', 'in-context-scheming', 'ai-control'], note: 'Sable is a fictional illustration of the book’s scenario. These experiments investigate component mechanisms, rather than verifying the story.'},
  'sable-mini': {claimIds: ['power', 'feedback'], studyIds: ['researcher-sandbagging', 'agentic-misalignment', 'ai-control'], note: 'This is part of the book’s fictional scenario. A laboratory precursor does not establish that the whole chain will occur.'},
  'the-world-doesnt-end-when-you-die': {claimIds: ['power', 'conclusion'], studyIds: ['international-safety-2026', 'learned-optimization', 'ai-control'], note: 'The song dramatizes a speculative future. The research supports narrower questions about capabilities and control, with substantial uncertainty.'},
  'first-try': {claimIds: ['testing-gap'], studyIds: ['sleeper-agents', 'ai-control', 'anti-scheming']},
  'prompt-critical': {claimIds: ['testing-gap'], studyIds: ['reasoning-models-monitoring', 'evaluation-awareness', 'ai-control']},
  'lead-into-gold': {claimIds: ['research'], studyIds: ['weak-to-strong', 'circuit-tracing', 'ai-control']},
  'i-dont-want-to-be-alarmist': {claimIds: ['race', 'conclusion'], studyIds: ['international-safety-2026', 'anti-scheming', 'ai-benefits-productivity']},
  'ladder-in-the-dark': {claimIds: ['race', 'policy'], studyIds: ['verification-mechanisms', 'nist-genai-profile', 'ai-open-models']},
  'shut-it-down': {claimIds: ['policy'], studyIds: ['verification-mechanisms', 'ai-open-models', 'nist-genai-profile'], note: 'Coordinated restraint is the authors’ policy proposal. Its benefits, costs, feasibility, and abuse risks require separate comparison.'},
  'where-theres-life': {claimIds: ['policy', 'research'], studyIds: ['ai-benefits-productivity', 'constitutional-ai', 'weak-to-strong']},
};

function currentShowSong() {
  try {
    const [route,item]=location.hash.replace(/^#\/?/,'').split('/');
    if(route!=='show'||!item)return undefined;
    const id=decodeURIComponent(item),scene=/^book-(\d{2})$/.exec(id);
    return SONGS.find(song=>song.id===id||(scene&&song.n===Number(scene[1])))?.id;
  } catch {return undefined;}
}
export function ResearchCompanion({songId, placement='floating', showContext=false}: {songId?: string; placement?: 'floating' | 'header'; showContext?: boolean}) {
  const [showSong,setShowSong]=useState(currentShowSong);
  const song = SONGS.find(item => item.id === (songId??(showContext?showSong:undefined)));
  const context = song ? SONG_RESEARCH_CONTEXT[song.id] : undefined;
  const claims = (context?.claimIds ?? ['conclusion']).map(id => ARGUMENT_CLAIMS.find(claim => claim.id === id)).filter(Boolean);
  const chapter = song?.book.match(/Ch\. (\d+)/)?.[1];
  const chapterNumber = chapter ? Number(chapter) : undefined;
  const bookUrl = chapterNumber && chapterNumber < 14
    ? `https://ifanyonebuildsit.com/${chapterNumber >= 7 && chapterNumber <= 9 ? 'ii' : chapterNumber}`
    : 'https://ifanyonebuildsit.com/resources';
  return <aside className={`research-companion ${placement === 'header' ? 'research-companion-header' : ''}`} aria-label={song ? `Sources and context for ${song.title}` : 'Sources and context for the musical'} onKeyDown={event=>{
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
        <span className="research-companion-summary"><span>{placement === 'header' ? 'Sources' : 'Behind the music'}</span><span>{song ? `${song.title} · sources & context` : 'The book, the evidence, the open questions'}</span></span>
        <span className="research-companion-expand" aria-hidden="true">+</span>
      </summary>
      <div className="research-companion-content">
        <div className="research-companion-intro">
          <span className="research-companion-kicker">A reading companion</span>
          <h2>Follow the argument.<br /><em>Check the evidence.</em></h2>
          <p>{context?.note ?? 'The musical dramatizes the authors’ argument. Research findings support specific mechanisms and objections, with limits that matter for the larger conclusion.'}</p>
          {showContext&&song&&<p>Reading context: <strong>{song.title}</strong>. This card stays with the scene where you opened it.</p>}
        </div>
        <div className="research-companion-book">
          <span className="research-companion-kicker">From the book</span>
          <span className="research-companion-chapter">{song?.book ?? 'If Anyone Builds It, Everyone Dies'}</span>
          {claims.map(claim => claim && <a className="research-companion-claim" href={`/explore/#/map/${encodeURIComponent(claim.id)}`} key={claim.id}><span>{claim.title}</span><span aria-hidden="true">→</span></a>)}
          <a className="research-companion-book-source" href={bookUrl} target="_blank" rel="noopener noreferrer">Authors’ companion notes <span aria-hidden="true">↗</span><span className="research-companion-sr"> (opens in a new tab)</span></a>
        </div>
        <SourcePeek ids={context?.studyIds ?? ['alignment-faking', 'international-safety-2026', 'ai-control']} title="Selected research" compact basePath="/explore/" />
        <p className="research-companion-note">A study of a failure mode is evidence about that setting. It is not a probability of extinction. The research library includes progress, contrary results, and the limits of each study.</p>
      </div>
    </details>
  </aside>;
}
