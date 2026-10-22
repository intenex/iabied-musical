import {Component, Suspense, lazy, useState, type ReactNode} from 'react';
import {RESEARCH_STUDIES, getStudy} from './research/index.ts';
import type {ResearchStudy} from './research/types.ts';
import {evidenceLabel, evidenceExplanation} from './research-labels.ts';
import './source-peek.css';

const DeferredSourceVisual = lazy(() => import('./SourcePeekVisual.tsx'));

class SourceVisualBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? <p className="ob-source-peek-visual-notice" role="status">The interactive view couldn’t load. The finding, its limits and the source links are still available.</p> : this.props.children;}
}

function SourceStudy({study,basePath}:{study:ResearchStudy;basePath:string}) {
  const [opened,setOpened]=useState(false);
  return <details className={`ob-source-peek-study signal-${study.signal}`} onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open)setOpened(true);}}>
    <summary>
      <span className="ob-source-peek-year">{study.year}</span>
      <span className="ob-source-peek-summary"><span className="ob-source-peek-name">{study.shortTitle}</span><span className="ob-source-peek-signal">{signalLabels[study.signal]} · {evidenceLabel(study)}</span></span>
      <span className="ob-source-peek-toggle" aria-hidden="true">+</span>
    </summary>
    <div className="ob-source-peek-body">
      <p className="ob-source-peek-takeaway">{study.takeaway}</p>
      {study.incident && <p className="ob-source-peek-setting">{evidenceExplanation(study)}</p>}
      {study.incident && <a className="ob-source-peek-scene" href={`${basePath}#/research/${encodeURIComponent(study.id)}`}>Open the full incident scene <span aria-hidden="true">→</span></a>}
      {opened && <SourceVisualBoundary><Suspense fallback={<p className="ob-source-peek-visual-notice" role="status">Loading the interactive view…</p>}><DeferredSourceVisual study={study}/></Suspense></SourceVisualBoundary>}
      <p className="ob-source-peek-boundary"><strong>What this doesn’t establish</strong>{study.limitation}</p>
      <p className="ob-source-peek-credit">{study.authors}<span>{depthLabels[study.readingDepth]} · Source checked {study.reviewedOn}</span></p>
      <div className="ob-source-peek-links">
        <a href={`${basePath}#/research/${encodeURIComponent(study.id)}`}>{study.incident ? 'Account' : 'Study'} &amp; context <span aria-hidden="true">→</span></a>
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
};

const signalLabels = {
  concern: 'Failure mode', progress: 'Progress', mixed: 'Mixed results', framework: 'Framework',
};
const depthLabels = {
  'full-paper': 'Full paper reviewed', 'paper-sections': 'Selected sections reviewed',
  abstract: 'Abstract reviewed', 'official-summary': 'Official summary reviewed', 'primary-report': 'Primary report',
};

export function SourcePeek({ids, claimIds, title = 'Research behind this question', compact = false, basePath = ''}: SourcePeekProps) {
  const explicit = (ids ?? []).map(getStudy).filter((study): study is ResearchStudy => Boolean(study));
  const connected = RESEARCH_STUDIES.filter(study => claimIds?.some(id => study.claimIds.includes(id)))
    .sort((a, b) => b.priority - a.priority || b.year - a.year || a.title.localeCompare(b.title));
  const candidates = ids || claimIds ? [...explicit, ...connected] : RESEARCH_STUDIES;
  const seen = new Set<string>();
  const studies = candidates.filter(study => !seen.has(study.id) && Boolean(seen.add(study.id)));
  const preview = studies.slice(0, compact ? 3 : 4);
  if (!preview.length) return null;
  return <section className={`ob-source-peek${compact ? ' is-compact' : ''}`} aria-label={title}>
    <div className="ob-source-peek-heading"><h3>{title}</h3><span>Primary sources</span></div>
    <div className="ob-source-peek-list">
      {preview.map(study => <SourceStudy study={study} basePath={basePath} key={study.id}/>)}
    </div>
    <a className="ob-source-peek-library" href={`${basePath}#/research`}>Explore the research library <span aria-hidden="true">↗</span></a>
  </section>;
}
