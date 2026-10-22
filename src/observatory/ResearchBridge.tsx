import { useId, useState } from 'react';
import { BRIDGE_INFERENCE_CHECKS, getResearchBridge, type ResearchBridgeContent, type ResearchBridgeEndpoint } from './research-bridge-content.ts';
import type { ConnectionFocus, ResearchConnection } from './research-connections-model.ts';
import { getStudy } from './research/index.ts';
import { ResearchVisual } from './ResearchVisual.tsx';
import { IncidentInference } from './IncidentInference.tsx';
import { INFERENCE_INCIDENT, incidentInferenceHref, type IncidentInferenceContext } from './incident-inference-model.ts';
import './research-bridge.css';

type Lens = 'question' | 'method' | 'connection' | 'boundary';
const lenses: { id: Lens; label: string; cue: string }[] = [
  { id: 'question', label: 'Questions', cue: 'Two questions. One hinge.' },
  { id: 'method', label: 'Methods', cue: 'How the questions are approached.' },
  { id: 'connection', label: 'What follows', cue: 'The reason to read them together.' },
  { id: 'boundary', label: 'Where it stops', cue: 'Keep the inferential leap visible.' },
];
const depthNames = { 'full-paper': 'Full paper', 'paper-sections': 'Selected paper sections', abstract: 'Abstract only', 'official-summary': 'Official research summary', 'primary-report': 'Primary incident / security report' };

/** A local comparison, with a reset for each edge and no progress or persistence side effects. */
export function ResearchBridge({ connection, onInspect, incidentContext, onIncidentContextChange }: {
  connection: ResearchConnection; onInspect?: (focus: ConnectionFocus) => void; incidentContext?: IncidentInferenceContext; onIncidentContextChange?: (context: IncidentInferenceContext) => void;
}) {
  const bridge = getResearchBridge(connection);
  return bridge ? <Bridge key={bridge.id} bridge={bridge} onInspect={onInspect} incidentContext={incidentContext} onIncidentContextChange={onIncidentContextChange} /> : null;
}
function Bridge({ bridge, onInspect, incidentContext, onIncidentContextChange }: { bridge: ResearchBridgeContent; onInspect?: (focus: ConnectionFocus) => void; incidentContext?: IncidentInferenceContext; onIncidentContextChange?: (context: IncidentInferenceContext) => void }) {
  const incidentBridge = bridge.id === `premise:${INFERENCE_INCIDENT}:agency`;
  const [activeIncident, setActiveIncident] = useState<IncidentInferenceContext>(incidentContext ?? { incident: INFERENCE_INCIDENT, inference: 'bounded', evidence: 'adaptation' });
  const [lens, setLens] = useState<Lens>('question');
  const [prediction, setPrediction] = useState('');
  const [choice, setChoice] = useState<number | null>(null);
  const check = BRIDGE_INFERENCE_CHECKS[bridge.id];
  const [revealed, setRevealed] = useState(false);
  const uid = useId();
  const active = lenses.find(item => item.id === lens)!;
  return <section className="rb-room" data-rb-id={bridge.id} aria-labelledby={`${uid}-title`}>
    <header className="rb-heading">
      <div><p className="ob-kicker">Connection lens / {bridge.kind === 'premise-relevance' ? 'Study ↔ premise' : 'Study ↔ study'}</p>
        <h3 id={`${uid}-title`}>{bridge.relation}</h3></div>
      <span className="rb-editorial">An editorial comparison</span>
    </header>
    <div className="rb-endpoints" aria-label="Connection endpoints">
      {bridge.endpoints.map((endpoint, index) => <div className={`rb-endpoint rb-endpoint-${index}`} key={`${endpoint.kind}:${endpoint.id}`}>
        <span className="rb-endpoint-type"><i aria-hidden="true">{index === 0 ? 'A' : 'B'}</i>{endpoint.kind === 'study' ? 'Research question' : 'Argument question'}</span>
        <h4>{endpoint.label}</h4>
        {onInspect && !incidentBridge ? <button className="rb-explore" onClick={() => onInspect({ kind: endpoint.kind, id: endpoint.id })}>Explore this {endpoint.kind === 'claim' ? 'premise' : 'study'} <span aria-hidden="true">↗</span></button>
          : <a className="rb-explore" href={incidentBridge ? incidentInferenceHref(endpoint.href, activeIncident) : endpoint.href}>Open this {endpoint.kind === 'claim' ? 'premise with this question' : 'study'} ↗</a>}
      </div>)}
      <div className="rb-hinge-mark" aria-hidden="true"><span>↔</span><small>COMPARE</small></div>
    </div>
    {incidentBridge ? <IncidentInference context={activeIncident} onContextChange={next => { setActiveIncident(next); onIncidentContextChange?.(next); }}/> : <><div className="rb-lenses" role="group" aria-label="Inspect the connection through a lens">
      {lenses.map((item, index) => <button key={item.id} aria-pressed={lens === item.id} aria-controls={`${uid}-panel`}
        onClick={() => setLens(item.id)}><span aria-hidden="true">0{index + 1}</span>{item.label}</button>)}
    </div>
    <div className={`rb-panel rb-panel-${lens}`} id={`${uid}-panel`} role="region" aria-label={active.label}>
      <p className="rb-panel-cue">{active.cue}</p>
      {lens === 'method' ? <div className="rb-method-lab">{bridge.endpoints.map((endpoint, index) => {
        const study = endpoint.kind === 'study' ? getStudy(endpoint.id) : undefined;
        return <div className="rb-method-endpoint" key={endpoint.id}><p className="rb-method-label">{index === 0 ? 'A' : 'B'} / {endpoint.kind === 'study' ? 'Operate the mechanism' : 'Inspect the assumptions'}</p>
          {study ? <ResearchVisual study={study} compact /> : <div className="rb-assumptions"><h4>What the premise needs</h4><ol>{endpoint.assumptions?.map(assumption => <li key={assumption}>{assumption}</li>)}</ol><p><strong>Keep open:</strong> {endpoint.boundary}</p></div>}
          <details className="rb-method-note"><summary>{endpoint.kind === 'study' ? 'Read the actual method' : 'Read the full argument'}</summary><p>{endpoint.method}</p></details>
        </div>;
      })}</div> : lens === 'question' ? <div className="rb-comparison">
        {bridge.endpoints.map((endpoint, index) => <div key={endpoint.id} className="rb-comparison-side"><span className="rb-side-letter">{index === 0 ? 'A' : 'B'}</span><p>{endpoint.question}</p></div>)}
      </div> : <div className="rb-inference"><span className="rb-inference-symbol" aria-hidden="true">{lens === 'connection' ? '↔' : '⊣'}</span><p>{lens === 'connection' ? bridge.connection : bridge.inference}</p></div>}
      {lens === 'question' && <p className="rb-hinge-copy"><strong>The hinge</strong>{bridge.connection}</p>}
    </div>
    <details className="rb-try">
      <summary>Try the inference <span>Make a prediction before the boundary</span></summary>
      <div className="rb-try-inner">
        {check ? <fieldset className="rb-choice"><legend>{check.question}</legend><p>Choose an interpretation, then inspect the explanation.</p>{check.choices.map((answer, index) => <label key={answer}><input type="radio" name={`${uid}-choice`} checked={choice === index} onChange={() => { setChoice(index); setRevealed(false); }} /><span>{answer}</span></label>)}</fieldset>
          : <><label htmlFor={`${uid}-prediction`}>What is one thing this connection leaves untested?</label><p>Consider the change of task, method, scale, or assumptions. A few words are enough.</p><textarea id={`${uid}-prediction`} value={prediction} onChange={event => setPrediction(event.target.value)} maxLength={400} rows={2} placeholder="My prediction…" /></>}
        <button className="rb-reveal" disabled={!!check && choice === null} aria-expanded={revealed} aria-controls={`${uid}-reveal`} onClick={() => setRevealed(value => !value)}>{revealed ? 'Hide the editorial boundary' : 'Compare with the editorial boundary'} <span aria-hidden="true">{revealed ? '−' : '+'}</span></button>
        <div className="rb-revealed" id={`${uid}-reveal`} hidden={!revealed}><strong>{check && choice !== null ? choice === check.warranted ? 'This keeps the inference bounded' : 'That takes an untested step' : 'A boundary to keep'}</strong>{check && <p>{check.choices[check.warranted]}</p>}<p>{bridge.inference}</p><small>Your response stays in this view. It is not scored or saved.</small></div>
      </div>
    </details></>}
    <details className="rb-provenance">
      <summary>Sources, reading depth &amp; provenance</summary>
      <div className="rb-provenance-grid">{bridge.endpoints.map(endpoint => <EndpointSources key={endpoint.id} endpoint={endpoint} />)}</div>
      <p>{bridge.kind === 'premise-relevance' ? 'The library assigns this study to the premise. The explanation here is editorial analysis of that relevance.'
        : `The library’s related-reading metadata supplies this pair; ${bridge.authoredBy.length === 2 ? 'both dossiers name the other' : 'one dossier names the other'}. The explanation here compares their questions.`}</p>
      {bridge.kind === 'related-reading' && <p>Reading suggestion recorded in: {bridge.authoredBy.map((studyId, index) => <span key={studyId}>{index > 0 ? '; ' : ''}<a href={`#/research/${studyId}`}>{bridge.endpoints.find(endpoint => endpoint.id === studyId)?.label ?? studyId}</a></span>)}.</p>}
      <p>Reading depth describes the library dossier’s source review. A bridge does not add a new experiment or imply that the sources cite, agree with, or directly test one another. It carries no estimate of consensus, causality, or risk magnitude.</p>
    </details>
  </section>;
}
function EndpointSources({ endpoint }: { endpoint: ResearchBridgeEndpoint }) {
  return <div><h4>{endpoint.label}</h4><p>{endpoint.readingDepth ? `${depthNames[endpoint.readingDepth]} · library checked ${endpoint.reviewedOn}` : 'Book argument and editorial analysis; not an empirical result'}</p>
    <ul>{endpoint.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a></li>)}</ul>
    <details><summary>{endpoint.kind === 'study' ? 'Study’s own limitation' : 'Premise’s uncertainty'}</summary><p>{endpoint.boundary}</p></details>
  </div>;
}
