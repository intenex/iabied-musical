import {Component, Suspense, lazy, useState, type MouseEvent, type ReactNode} from 'react';
import {creditOf} from './research/credits.ts';
import {RESEARCH_STUDIES, getStudy} from './research/index.ts';
import type {ResearchStudy} from './research/types.ts';
import {evidenceLabel, evidenceExplanation, READING_DEPTH_LABELS} from './research-labels.ts';
import './source-peek.css';

const DeferredSourceVisual = lazy(() => import('./SourcePeekVisual.tsx'));

class SourceVisualBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? <p className="ob-source-peek-visual-notice" role="status">The interactive view couldn’t load. The finding, its limits and the source links are still available.</p> : this.props.children;}
}

type OpenStudy = (study:ResearchStudy,trigger:HTMLAnchorElement)=>void;

/** Words a host page in another language puts in place of the list's own (the musical's Sources fold, src/site/
 * ResearchCompanion.tsx): the heading's tag, the library link, each study's title and its kind. A study's details,
 * once opened, stay as the research library writes them. Left out: the English below. */
export type SourcePeekWords = {
  primary?: string;
  library?: string;
  title?: (study:ResearchStudy)=>string|undefined;
  tag?: (study:ResearchStudy)=>string|undefined;
};

function SourceStudy({study,basePath,contextInNewTab,onStudyOpen,words}:{study:ResearchStudy;basePath:string;contextInNewTab:boolean;onStudyOpen?:OpenStudy;words?:SourcePeekWords}) {
  const [opened,setOpened]=useState(false);
  const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
  const openContext=(event:MouseEvent<HTMLAnchorElement>)=>{
    if(!onStudyOpen||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    event.preventDefault();onStudyOpen(study,event.currentTarget);
  };
  const contextSuffix=onStudyOpen?' here':contextInNewTab?' in a new tab':'';
  return <details className={`ob-source-peek-study signal-${study.signal}`} onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open)setOpened(true);}}>
    <summary>
      <span className="ob-source-peek-year">{study.year}</span>
      <span className="ob-source-peek-summary"><span className="ob-source-peek-name">{words?.title?.(study) ?? study.shortTitle}</span><span className="ob-source-peek-signal">{words?.tag?.(study) ?? `${signalLabels[study.signal]} · ${evidenceLabel(study)}`}</span></span>
      <span className="ob-source-peek-toggle" aria-hidden="true">+</span>
    </summary>
    <div className="ob-source-peek-body">
      <p className="ob-source-peek-takeaway">{study.takeaway}</p>
      {study.incident && <p className="ob-source-peek-setting">{evidenceExplanation(study)}</p>}
      {study.incident && <a className="ob-source-peek-scene" href={`${basePath}#/research/${encodeURIComponent(study.id)}`} {...contextLink} aria-haspopup={onStudyOpen?'dialog':undefined} onClick={openContext}>{onStudyOpen?'Read the incident source':'Open the full incident scene'}{contextSuffix} <span aria-hidden="true">→</span></a>}
      {opened && <SourceVisualBoundary><Suspense fallback={<p className="ob-source-peek-visual-notice" role="status">Loading the interactive view…</p>}><DeferredSourceVisual study={study} contextInNewTab={contextInNewTab||Boolean(onStudyOpen)}/></Suspense></SourceVisualBoundary>}
      <p className="ob-source-peek-boundary"><strong>What this doesn’t establish</strong>{study.limitation}</p>
      <p className="ob-source-peek-credit">{creditOf(study)}<span>Summary based on {READING_DEPTH_LABELS[study.readingDepth]} · Source checked {study.reviewedOn}</span></p>
      <div className="ob-source-peek-links">
        <a href={`${basePath}#/research/${encodeURIComponent(study.id)}`} {...contextLink} aria-haspopup={onStudyOpen?'dialog':undefined} onClick={openContext}>{study.incident ? 'Account' : 'Study'} &amp; context{contextSuffix} <span aria-hidden="true">→</span></a>
        <a href={study.source.url} target="_blank" rel="noopener noreferrer" aria-label={`${study.source.label} (opens in a new tab)`}>Original source <span aria-hidden="true">↗</span></a>
      </div>
    </div>
  </details>;
}

type SourcePeekProps = {
  ids?: string[];
  claimIds?: string[];
  title?: string;
  compact?: boolean;
  basePath?: string;
  contextInNewTab?: boolean;
  onStudyOpen?: OpenStudy;
  words?: SourcePeekWords;
};

const signalLabels = {
  concern: 'Failure mode', progress: 'Progress', mixed: 'Mixed results', framework: 'Framework',
};

export function SourcePeek({ids, claimIds, title = 'Research behind this question', compact = false, basePath = '',contextInNewTab=false,onStudyOpen,words}: SourcePeekProps) {
  const explicit = (ids ?? []).map(getStudy).filter((study): study is ResearchStudy => Boolean(study));
  const connected = RESEARCH_STUDIES.filter(study => claimIds?.some(id => study.claimIds.includes(id)))
    .sort((a, b) => b.priority - a.priority || b.year - a.year || a.title.localeCompare(b.title));
  const candidates = ids || claimIds ? [...explicit, ...connected] : RESEARCH_STUDIES;
  const seen = new Set<string>();
  const studies = candidates.filter(study => !seen.has(study.id) && Boolean(seen.add(study.id)));
  const preview = studies.slice(0, compact ? 3 : 4);
  if (!preview.length) return null;
  return <section className={`ob-source-peek${compact ? ' is-compact' : ''}`} aria-label={title}>
    <div className="ob-source-peek-heading"><h3>{title}</h3><span>{words?.primary ?? 'Primary sources'}</span></div>
    <div className="ob-source-peek-list">
      {preview.map(study => <SourceStudy study={study} basePath={basePath} contextInNewTab={contextInNewTab} onStudyOpen={onStudyOpen} words={words} key={study.id}/>)}
    </div>
    <a className="ob-source-peek-library" href={`${basePath}#/research`} {...(contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{})}>{words?.library ?? 'Explore the research library'}{contextInNewTab?' in a new tab':''} <span aria-hidden="true">↗</span></a>
  </section>;
}
