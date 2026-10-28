import { useId, useState } from 'react';
import { getStudy } from './research/index.ts';
import { evidenceLabel } from './research-labels.ts';
import { RESEARCHER_SANDBAGGING_SOURCE } from './researcher-sandbagging-model.ts';
import { WorkReviewSpecimen } from './WorkReviewSpecimen.tsx';
import './research-starting-points.css';

// Editorial invitations into existing records. These are questions to explore,
// not answers inferred from a visitor or claims about AI systems in general.
const STARTING_POINTS = [
  {
    id: 'work', studyId: 'researcher-sandbagging', question: 'Did it do the work well?', title: 'Check the work',
    invitation: 'Change one word filter. Compare the checker’s answer with the review’s meaning.',
    next: 'Open the full experiment & study',
    boundary: 'In the study behind this example, researchers told agents to weaken their work. It does not show ordinary assistants choosing to.',
  },
  {
    id: 'stop', studyId: 'shutdown-resistance', question: 'Can we still stop it?', title: 'A task meets a stop signal',
    invitation: 'Compare one model under three instructions, then follow what the shutdown test counts.',
    next: 'Compare shutdown instructions',
    boundary: 'The test used an editable shutdown script, not an independent physical off switch.',
  },
  {
    id: 'discover', studyId: 'ai-antibiotic-discovery', question: 'What could it help us discover?', title: 'Find a useful lead',
    invitation: 'Choose compounds to test, then reveal the reported laboratory results.',
    next: 'Try the discovery bench',
    boundary: 'A promising antibiotic lead is a research result. Human treatment outcomes are a separate question.',
  },
] as const;

export type ResearchStartingPoint = typeof STARTING_POINTS[number]['id'];
export const INITIAL_RESEARCH_STARTING_POINT: ResearchStartingPoint = 'work';

export function ResearchStartingPoints({ selection, onSelect }: {
  selection: ResearchStartingPoint;
  onSelect: (selection: ResearchStartingPoint) => void;
}) {
  const uid = `rsp-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [protectNot, setProtectNot] = useState(false);
  const point = STARTING_POINTS.find(item => item.id === selection) ?? STARTING_POINTS[0];
  const study = getStudy(point.studyId)!;
  return <section className="rsp-starting-points" aria-labelledby={`${uid}-title`}>
    <header className="rsp-heading">
      <h1 id={`${uid}-title`}>Start with a <em>question.</em></h1>
    </header>
    <div className="rsp-questions" role="group" aria-label="Choose a question to explore">
      {STARTING_POINTS.map(item => <button
        key={item.id} id={`${uid}-${item.id}`} type="button"
        aria-pressed={point.id === item.id} aria-controls={`${uid}-invitation`}
        onClick={() => onSelect(item.id)}
      ><span>{item.question}</span><span className="rsp-choice-state" aria-hidden="true">{point.id === item.id ? 'Selected' : 'Explore'}</span></button>)}
    </div>
    <div className={`rsp-invitation${point.id === 'work' ? ' rsp-with-specimen' : ''}`} id={`${uid}-invitation`} role="region" aria-labelledby={`${uid}-${point.id}`}>
      <div className="rsp-context" aria-live="polite" aria-atomic="true">
        <p className="rsp-source-setting">{point.id === 'work' ? 'Study behind the illustration · ' : ''}{evidenceLabel(study)} · {study.year}</p>
        <h2>{point.title}</h2>
        <p className="rsp-invitation-copy">{point.invitation}</p>
      </div>
      {point.id === 'work' && <WorkReviewSpecimen protectNot={protectNot} onChange={setProtectNot}/>}
      <div className="rsp-next">
        <a className="rsp-open" href={`#/research/${study.id}`}>{point.next}<span aria-hidden="true">→</span></a>
        {point.id === 'discover' && <a className="rsp-protein-open" href="#/research/alphafold-structure-prediction">Or inspect a real protein prediction →</a>}
        <p><strong>Keep this limit</strong>{point.boundary}{point.id === 'work' && <a className="rsp-study-source" href={RESEARCHER_SANDBAGGING_SOURCE} target="_blank" rel="noreferrer">Original study ↗</a>}</p>
      </div>
    </div>
  </section>;
}
