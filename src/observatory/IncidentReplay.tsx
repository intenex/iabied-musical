import {useEffect, useId, useRef, useState} from 'react';
import type {ResearchStudy} from './research/types.ts';
import './incident-replay.css';
import {IncidentScene} from './IncidentScene.tsx';
import {getIncidentStepEvidence} from './research/incident-evidence.ts';
import {DatasetBoundaryExplainer} from './DatasetBoundaryExplainer.tsx';
import {ClusterAuthorityExplainer} from './ClusterAuthorityExplainer.tsx';
import {ClineCacheHandoffLab} from './ClineCacheHandoffLab.tsx';

export const INCIDENT_LABELS = {
  'real-world-incident': 'Real incident',
  'authorized-demonstration': 'Authorized security test',
  'controlled-evaluation': 'Controlled evaluation',
};

/** A guided reconstruction, never a live exploit or a simulated risk score. */
export function IncidentReplay({study, compact = false}: {study: ResearchStudy; compact?: boolean}) {
  const incident = study.incident!;
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false), [hidden, setHidden] = useState(false), [reduced, setReduced] = useState(true);
  const scene = useRef<HTMLDivElement>(null);
  const replay = useRef<HTMLElement>(null);
  const uid = `incident-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const moving = playing && visible && !hidden && !reduced;
  useEffect(() => {
    const element = replay.current;
    // Native toggle does not bubble; capture covers nested technical/source disclosures.
    const pauseForReading = (event: Event) => { if (event.target instanceof HTMLDetailsElement && event.target.open) setPlaying(false); };
    element?.addEventListener('toggle', pauseForReading, true);
    return () => element?.removeEventListener('toggle', pauseForReading, true);
  }, []);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReduced(media.matches); setHidden(document.hidden); if (media.matches) setPlaying(false); };
    update(); media.addEventListener('change', update); document.addEventListener('visibilitychange', update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .2), {threshold: .2});
    if (scene.current) observer.observe(scene.current);
    return () => { observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      if (step >= incident.sequence.length - 1) setPlaying(false);
      else setStep(value => value + 1);
    }, 6000);
    return () => clearTimeout(timer);
  }, [moving, step, incident.sequence.length]);
  useEffect(() => { setStep(0); setPlaying(false); }, [study.id]);
  const safeStep = Math.min(step, incident.sequence.length - 1);
  const current = incident.sequence[safeStep];
  const evidence = getIncidentStepEvidence(study.id, current.title);
  function choose(index: number) {
    setPlaying(false); setStep(index);
    // A phone shows the current causal object in full; bring that object and its
    // nearby transport into view when the visitor explicitly changes a step.
    requestAnimationFrame(() => {
      if (scene.current && scene.current.clientWidth <= 600) {
        scene.current.querySelector('.is-zone[data-active=true]')?.scrollIntoView({block: 'center', behavior: 'instant'});
      }
    });
  }
  const controls = <div className="ir-controls"><button disabled={step===0} onClick={()=>choose(step-1)}>← Previous</button>{!reduced&&<button aria-pressed={playing} onClick={()=>{if(playing){setPlaying(false);return;}if(step===incident.sequence.length-1)setStep(0);scene.current?.scrollIntoView({block:'start',behavior:'instant'});setPlaying(true);}}>{playing?'Pause replay':step===incident.sequence.length-1?'Replay the sequence':'Play the sequence'}</button>}<button disabled={step===incident.sequence.length-1} onClick={()=>choose(step+1)}>Next →</button></div>;
  return <figure ref={replay} className={`ir-replay ${compact ? 'ir-compact' : ''}`} data-moving={moving} data-step={step} aria-labelledby={`${uid}-title`}>
    <div className="ir-topline"><span className="ir-type">{INCIDENT_LABELS[incident.classification]}</span><span>{incident.occurredOn}</span></div>
    <h3 id={`${uid}-title`}>Follow what happened.</h3>
    <p className="ir-context">{incident.environment}</p>
    <div className="ir-steps" role="group" aria-label="Choose an incident step">{incident.sequence.map((item,i)=><button key={item.title} aria-pressed={step===i} onClick={()=>choose(i)}><span>{String(i+1).padStart(2,'0')}</span>{item.title}</button>)}</div>
    <div className="ir-scene" ref={scene}>
      <IncidentScene key={study.id} id={study.id} step={safeStep} moving={moving} controls={controls}/>
    </div>

    <div className="ir-current" aria-live={playing?'off':'polite'} aria-atomic="true"><span>Step {step+1} of {incident.sequence.length}</span><h4>{current.title}</h4><p>{current.detail}</p></div>
    {!compact&&study.id==='hugging-face-agent-intrusion'&&safeStep===2&&<DatasetBoundaryExplainer/>}
    {!compact&&study.id==='openai-research-cluster'&&safeStep===1&&<ClusterAuthorityExplainer/>}
    {!compact&&study.id==='cline-release-compromise'&&safeStep===1&&<ClineCacheHandoffLab/>}
    {evidence&&<details className="ir-evidence" key={`${study.id}:${safeStep}`}>
      <summary>What supports this step?<span>Inspect the account and its limits</span></summary>
      <div className="ir-evidence-body">
        <p className="ir-evidence-observer"><span>Who reports this</span><strong>{evidence.observer}</strong><small>{evidence.basis}</small></p>
        <p className="ir-evidence-paraphrase"><span>In plain language · editorial paraphrase</span>{evidence.paraphrase}</p>
        <p className="ir-evidence-limit"><strong>What this doesn’t show</strong>{evidence.limitation}</p>
        <ul aria-label={`Primary passages for step ${safeStep+1}`}>{evidence.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" aria-label={`${source.label} (opens in a new tab)`}>{source.label} <span aria-hidden="true">↗</span></a><small>{source.location}</small></li>)}</ul>
        <p className="ir-evidence-note">These passages support the reported action. The scene’s layout and motion are illustrative.</p>
      </div>
    </details>}
    <figcaption>Reconstructed from the linked reports. The scenes explain reported actions and access paths; timing and layout are illustrative.</figcaption>
    {!compact&&<details className="ir-facts"><summary>What access did it have? What was affected?</summary><dl><dt>Access at the start</dt><dd>{incident.access}</dd><dt>What set it off</dt><dd>{incident.trigger}</dd><dt>Observed impact</dt><dd>{incident.impact}</dd><dt>How people responded</dt><dd>{incident.response}</dd><dt>What this account is based on</dt><dd>{incident.evidenceBasis}</dd><dt>First disclosed</dt><dd>{incident.disclosedOn}</dd></dl></details>}
  </figure>;
}
