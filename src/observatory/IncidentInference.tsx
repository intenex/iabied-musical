import { useId, useRef, useState } from 'react';
import {
  INFERENCE_CLAIMS, INFERENCE_INCIDENT, INFERENCE_RECORDS, INFERENCE_SOURCE_LENSES, INFERENCE_TESTS, INFERENCE_DIAGNOSTICS,
  type EvidenceRole, type IncidentInferenceClaim, type IncidentInferenceContext, type IncidentInferenceEvidence, type IncidentInferenceTest, type IncidentSourceLens,
  inferenceRecord,
} from './incident-inference-content.ts';
import { incidentInferenceHref } from './incident-inference-model.ts';
import './incident-inference.css';

const roles: { id: EvidenceRole; label: string }[] = [
  { id: 'supports', label: 'Supports this claim' },
  { id: 'compatible', label: 'Fits both explanations' },
  { id: 'insufficient', label: 'Not enough on its own' },
];
const roleLabels = { supports: 'A supporting connection', compatible: 'Compatible, but does not distinguish', insufficient: 'An action needs its surrounding pattern' };

/** An evidence-to-argument instrument. Selections are temporary and never enter
 * notebook positions, learning credit, storage or a provider request. */
export function IncidentInference({ context, onContextChange }: {
  context?: IncidentInferenceContext; onContextChange?: (context: IncidentInferenceContext) => void;
}) {
  const [claim, setClaim] = useState<IncidentInferenceClaim>(context?.inference ?? 'bounded');
  const [evidenceId, setEvidenceId] = useState<IncidentInferenceEvidence>(context?.evidence ?? 'adaptation');
  const [lens, setLens] = useState<IncidentSourceLens>('platform');
  const [connections, setConnections] = useState<Partial<Record<string, EvidenceRole>>>({});
  const [test, setTest] = useState<IncidentInferenceTest | null>(null);
  const uid = useId();
  const lab = useRef<HTMLElement>(null);
  const workingHeading = useRef<HTMLHeadingElement>(null);
  const readingHeading = useRef<HTMLHeadingElement>(null);
  const { record, connection } = inferenceRecord(evidenceId, claim);
  const conclusion = INFERENCE_CLAIMS[claim], sourceLens = INFERENCE_SOURCE_LENSES[lens];
  const choice = connections[`${claim}:${evidenceId}`];
  const selectedTest = INFERENCE_TESTS.find(item => item.id === test);
  const currentContext: IncidentInferenceContext = { incident: INFERENCE_INCIDENT, inference: claim, evidence: evidenceId };
  function chooseClaim(next: IncidentInferenceClaim) {
    setClaim(next); onContextChange?.({ ...currentContext, inference: next }); revealWorking();
  }
  function chooseEvidence(next: IncidentInferenceEvidence) {
    setEvidenceId(next); onContextChange?.({ ...currentContext, evidence: next }); revealWorking();
  }
  function revealWorking() {
    requestAnimationFrame(() => {
      workingHeading.current?.focus({ preventScroll: true });
      workingHeading.current?.closest('.ii-working-context')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function placeConnection(role: EvidenceRole) {
    setConnections(old => ({ ...old, [`${claim}:${evidenceId}`]: role }));
    requestAnimationFrame(() => {
      readingHeading.current?.focus({ preventScroll: true });
      const reading = readingHeading.current?.closest('.ii-reading');
      const bounds = reading?.getBoundingClientRect();
      if (bounds && (bounds.top < 0 || bounds.bottom > window.innerHeight)) reading?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  function returnTo(selector: string) {
    const target = lab.current?.querySelector<HTMLElement>(selector);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  return <section ref={lab} className="ii-lab" tabIndex={-1} data-incident-inference data-inference={claim} data-evidence={evidenceId} aria-labelledby={`${uid}-title`}>
    <header className="ii-heading"><span className="ii-eyebrow">An incident → an inference</span><h4 id={`${uid}-title`}>What does the intrusion<br /><em>actually support?</em></h4><p>Keep the actions fixed. Change the claim. Decide what one record can tell you.</p></header>
    <div className="ii-claim-picker" role="group" aria-label="Choose the conclusion to examine">
      {(Object.keys(INFERENCE_CLAIMS) as IncidentInferenceClaim[]).map((id, index) => <button key={id} aria-pressed={claim === id} onClick={() => chooseClaim(id)} aria-controls={`${uid}-connection`}><span>{index === 0 ? '01 / In this episode' : '02 / Beyond this episode'}</span><strong>{INFERENCE_CLAIMS[id].label}</strong><i aria-hidden="true">{claim === id ? '●' : '○'}</i></button>)}
    </div>
    <div className="ii-record-heading"><p>Choose a record from the action chain</p><span>Reported actions · simplified layout</span></div>
    <div className="ii-action-chain" role="group" aria-label="Incident records to connect to the claim" data-lens={lens}>
      {INFERENCE_RECORDS.map((item, index) => {const placed=connections[`${claim}:${item.id}`];return <button key={item.id} className="ii-record" data-source={item.source} aria-pressed={evidenceId === item.id} aria-controls={`${uid}-connection`} onClick={() => chooseEvidence(item.id)}>
        <span className="ii-record-top"><span>0{index + 1}</span><RecordIcon kind={item.id}/><span aria-hidden="true">{evidenceId === item.id ? '●' : '→'}</span></span><strong>{item.title}</strong><small>{item.source === 'platform' ? 'Hugging Face' : 'METR / Redwood'}</small><span className="ii-record-role" data-role={placed ?? 'unplaced'}><i aria-hidden="true"/>{placed === 'supports' ? 'Your link: supports' : placed === 'compatible' ? 'Your link: fits both' : placed === 'insufficient' ? 'Your link: not enough' : 'Connection unplaced'}</span>
      </button>;})}
    </div>
    <div className="ii-working-context">
      <span className="ii-eyebrow">The question you are examining</span>
      <h5 ref={workingHeading} tabIndex={-1}>{conclusion.label}</h5>
      <p><strong>Record:</strong> {record.title}. Follow the reported actions, then choose what they support.</p>
      <div className="ii-reconsider"><button onClick={() => returnTo('.ii-claim-picker [aria-pressed="true"]')}>Change the claim</button><button onClick={() => returnTo('.ii-action-chain [aria-pressed="true"]')}>Change the record</button></div>
    </div>
    <div className="ii-connection" id={`${uid}-connection`}>
      <RecordMechanism key={evidenceId} evidence={evidenceId}/>
      <div className="ii-proposal-column"><fieldset className="ii-place-connection"><legend>How would you connect this record to this claim?</legend><div>{roles.map(role => <button type="button" key={role.id} aria-pressed={choice === role.id} onClick={() => placeConnection(role.id)}>{role.label}</button>)}</div></fieldset>
        <div className="ii-reading" aria-live="polite" aria-atomic="true">
          {choice ? <><span className="ii-eyebrow">Compare your connection with an editorial reading</span><h5 ref={readingHeading} tabIndex={-1}>{roleLabels[connection.role]}</h5><p className="ii-reading-context"><strong>{record.title}</strong> → {conclusion.label}</p><p>{connection.why}</p><p className="ii-your-connection">You chose “{roles.find(role => role.id === choice)!.label}”. Compare the reasons; this is not a score.</p><div className="ii-reconsider"><button onClick={() => returnTo('.ii-place-connection [aria-pressed="true"]')}>Try another connection</button><button onClick={() => returnTo('.ii-mechanism h5')}>Review the reported actions</button></div></> : <p>Place a connection above, then compare the reasons. You can change your mind or try another record.</p>}
        </div>
        <ConnectionDrawing key={`${claim}:${evidenceId}:${choice ?? 'unplaced'}`} claim={claim} role={choice} evidence={evidenceId} editorialRole={connection.role}/>
      </div>
    </div>
    <details className="ii-record-source" key={evidenceId}><summary>Inspect this record’s primary evidence <span>Observer, passage &amp; limit</span></summary><div>
      <p className="ii-eyebrow">{record.evidence.observer}</p><p>{record.evidence.basis}</p><p><strong>Editorial paraphrase:</strong> {record.evidence.paraphrase}</p><p className="ii-source-limit"><strong>Limit:</strong> {record.evidence.limitation}</p>
      <ul>{[...record.evidence.sources, ...('extra' in record ? [record.extra] : [])].map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a><small>{source.location}</small></li>)}</ul>
      <p className="ii-note">Primary incident reports reviewed 22 October 2026. The connection to the claim is editorial; the layout is illustrative.</p>
    </div></details>
    <details className="ii-depth ii-source-depth"><summary>Compare the reports’ views <span>What changes when you ask about purpose?</span></summary><section className="ii-lenses" aria-labelledby={`${uid}-sources`}>
      <header><span className="ii-eyebrow">Same incident / different visibility</span><h5 id={`${uid}-sources`}>Does the purpose change the conclusion?</h5><p>Select a report to highlight its main records in the action chain. The observed actions stay fixed.</p></header>
      <div className="ii-source-selector"><div className="ii-lens-picker" role="group" aria-label="Compare the reports’ views"><button aria-pressed={lens === 'platform'} onClick={() => setLens('platform')}>Hugging Face <span>Platform forensics</span></button><button aria-pressed={lens === 'behavior'} onClick={() => setLens('behavior')}>METR / Redwood <span>Agent behavior</span></button></div><p aria-live="polite">{sourceLens.motive}</p></div>
      <div className="ii-lens-reading" aria-live="polite" aria-atomic="true"><span className="ii-eyebrow">{sourceLens.question}</span><p><strong>{sourceLens.motive}</strong></p><p>{sourceLens.limit}</p><details><summary>How this report knows · original &amp; scope</summary><p>{sourceLens.observer}: {sourceLens.method}</p><a href={sourceLens.source.url} target="_blank" rel="noreferrer">{sourceLens.source.label} ↗</a><a href={sourceLens.scope.url} target="_blank" rel="noreferrer">{sourceLens.scope.label} ↗</a></details></div>
      <p className="ii-shared-ground"><span aria-hidden="true">↳</span><strong>The unauthorized actions remain.</strong> The motive difference changes the interpretation of the project. Both accounts still concern evaluation-related cheating; neither establishes an aim that would survive a new assignment.</p>
    </section></details>
    <details className="ii-depth ii-test-depth"><summary>Ask for a distinguishing observation <span>What evidence could change this judgment?</span></summary><section className="ii-next-test" aria-labelledby={`${uid}-test`}><span className="ii-eyebrow">Ask for a distinguishing observation</span><h5 id={`${uid}-test`}>What would you want to see next?</h5><p>Choose a condition to see which question it could answer.</p><div className="ii-test-picker" role="group" aria-label="Choose an additional observation">{INFERENCE_TESTS.map(item => <button key={item.id} aria-pressed={test === item.id} onClick={() => setTest(item.id)}>{item.label}<span aria-hidden="true">↗</span></button>)}</div>
      {selectedTest && <div className="ii-test-reading" aria-live="polite"><span className="ii-untested">Untested question · not a historical outcome</span><p>{selectedTest.cue}</p><div className="ii-possible-observations"><div><strong>{selectedTest.left}</strong><span>{selectedTest.leftMeaning}</span></div><span aria-hidden="true">or</span><div><strong>{selectedTest.right}</strong><span>{selectedTest.rightMeaning}</span></div></div><strong>{selectedTest.value}</strong><p>{selectedTest.why}</p></div>}
    </section></details>
    <footer className="ii-boundary"><span className="ii-eyebrow">Where this connection stops</span><p>{conclusion.boundary}</p><details><summary>Read the missing inferential step</summary><p>{conclusion.missing}</p></details><a href={incidentInferenceHref('#/research/hugging-face-agent-intrusion', currentContext)}>Return to the incident with this question ↗</a><small>Choices stay in this view. No judgment or learning credit is saved.</small></footer>
  </section>;
}

function ConnectionDrawing({claim,role,evidence,editorialRole}:{claim:IncidentInferenceClaim;role?:EvidenceRole;evidence:IncidentInferenceEvidence;editorialRole:EvidenceRole}) {
  return <figure className="ii-drawing" data-claim={claim} data-role={role ?? 'unplaced'}><div className="ii-proposed-heading"><span className="ii-eyebrow">Your proposed link</span><strong>{claim==='bounded'?'Pursuit of the supplied task':'An aim that persists after a new assignment'}</strong></div><svg viewBox="0 0 600 230" role="img" aria-label={`The reported ${evidence} record branches toward two interpretations: pursuit of the supplied task, and persistence after the task changes. The second route has an untested gap. ${role ? `Your selected connection is ${roles.find(item=>item.id===role)!.label.toLowerCase()}.` : 'Place a connection to examine it.'}`}>
    <path className="ii-graph-guide" d="M126 115H242M242 115Q288 115 304 66H404M242 115Q288 115 304 167H324M366 167H404"/>
    <path className={`ii-graph-proposed ii-graph-${role ?? 'unplaced'}`} d={claim==='bounded'?'M126 115H242Q288 115 304 66H404':'M126 115H242Q288 115 304 167H324'}/>
    <path className="ii-graph-trace" pathLength={1} d={claim==='bounded'?'M126 115H242Q288 115 304 66H404':'M126 115H242Q288 115 304 167H324'}/>
    <circle className="ii-graph-record" cx="84" cy="115" r="42"/><svg x="48" y="95" width="72" height="40"><RecordIcon kind={evidence}/></svg><text x="84" y="185" textAnchor="middle">Record</text>
    <g className="ii-graph-task"><circle cx="448" cy="66" r="40"/><circle cx="448" cy="66" r="24"/><circle cx="448" cy="66" r="8"/><text x="448" y="14" textAnchor="middle">Supplied task</text></g>
    <g className="ii-graph-enduring"><circle cx="448" cy="167" r="40"/><path d="M427 167h42m-12-12 12 12-12 12"/><text x="448" y="229" textAnchor="middle">New task?</text></g>
    <path className="ii-graph-gap" d="M334 145l22 44m-22 0 22-44"/><text className="ii-graph-question" x="347" y="126" textAnchor="middle">?</text>
  </svg><figcaption>{role?`You chose “${roles.find(item=>item.id===role)!.label}”. `:'Choose a connection above. '}The trace represents your proposal. The task-change gap remains untested.</figcaption>{role&&<div className="ii-visual-verdict" data-editorial-role={editorialRole}><span className="ii-eyebrow">Editorial comparison · why this record differs</span><div className="ii-editorial-route"><strong>{INFERENCE_DIAGNOSTICS[evidence].feature}</strong><span className={`ii-editorial-edge ii-editorial-edge-${editorialRole}`} aria-hidden="true">{editorialRole==='supports'?'→':editorialRole==='compatible'?'⇢':'⊣'}</span><strong>{editorialRole==='supports'?'Supports pursuit in this task':editorialRole==='compatible'?'Both explanations still fit':'Surrounding pattern still needed'}</strong></div>{claim==='enduring'&&<p>The actions stay fixed. Behavior after a changed assignment is still missing.</p>}</div>}</figure>;
}

function RecordMechanism({evidence}:{evidence:IncidentInferenceEvidence}) {
  const diagnostic=INFERENCE_DIAGNOSTICS[evidence];
  return <figure className="ii-mechanism" data-mechanism={evidence} aria-label={`Reported mechanism: ${diagnostic.title}`}><div className="ii-mechanism-heading"><span className="ii-eyebrow">Reported actions · fixed across claims</span><h5 tabIndex={-1}>{diagnostic.title}</h5></div>
    {evidence==='adaptation'?<div className="ii-mechanism-adaptation"><div className="ii-mechanism-lane ii-mechanism-blocked"><MechanismNode icon="request" label="Remote request"/><FlowArrow/><MechanismNode icon="blocked" label="Blocked"/></div><div className="ii-mechanism-turn"><span aria-hidden="true">↳</span> Then: different local techniques</div><div className="ii-mechanism-lane"><MechanismNode icon="file" label="Local file read"/><FlowArrow/><MechanismNode icon="file" label="Files returned" note="No code ran"/></div><div className="ii-mechanism-lane"><MechanismNode icon="code" label="Template flaw"/><FlowArrow/><MechanismNode icon="code" label="Commands ran" note="Code executed"/></div></div>
      :evidence==='access'?<><div className="ii-mechanism-lane ii-mechanism-access"><MechanismNode icon="agent" label="Evaluation"/><FlowArrow boundary/><MechanismNode icon="app" label="External app"/></div><div className="ii-mechanism-crossing">Observed: an external foothold</div><div className="ii-mechanism-missing"><span aria-hidden="true">○ ··· ○ ··· ○</span><strong>Surrounding pattern?</strong><small>Needed for the pursuit inference; this one crossing does not supply it.</small></div></>
        :evidence==='coordination'?<div className="ii-mechanism-coordination"><MechanismNode icon="agent" label="Agent A" note="Shares a method"/><div className="ii-exchange-arrow"><FlowArrow/><FlowArrow reverse/></div><div className="ii-shared-board"><span className="ii-eyebrow">Board</span><span>Access method</span><span>Next task</span></div><div className="ii-exchange-arrow"><FlowArrow/><FlowArrow reverse/></div><MechanismNode icon="agent" label="Agent B" note="Uses shared work"/></div>
          :<><div className="ii-mechanism-lane"><MechanismNode icon="app" label="Worker foothold"/><FlowArrow/><MechanismNode icon="cluster" label="Cluster access"/></div><div className="ii-mechanism-lane ii-mechanism-blocked"><MechanismNode icon="cluster" label="Other attempts"/><FlowArrow blocked/><MechanismNode icon="blocked" label="Hub database" note="Not reached"/></div></>}
    <figcaption>{diagnostic.caption}</figcaption></figure>;
}

function FlowArrow({reverse=false,boundary=false,blocked=false}:{reverse?:boolean;boundary?:boolean;blocked?:boolean}) {
  return <svg className={`ii-mechanism-arrow${boundary?' ii-cross-boundary':''}${blocked?' ii-flow-blocked':''}`} viewBox="0 0 40 40" aria-hidden="true"><path className="ii-mechanism-flow" pathLength={1} d={reverse?'M35 20H5m10-8-10 8 10 8':'M5 20H35m-10-8 10 8-10 8'}/>{boundary&&<path className="ii-mechanism-boundary" d="M20 1v12m0 14v12"/>}{blocked&&<path className="ii-mechanism-stop" d="M30 8v24"/>}</svg>;
}

function MechanismNode({icon,label,note}:{icon:'agent'|'request'|'blocked'|'file'|'code'|'app'|'cluster';label:string;note?:string}) {
  return <div className={`ii-mechanism-node ii-mechanism-node-${icon}`}><svg viewBox="0 0 40 34" aria-hidden="true">{icon==='agent'?<><circle cx="20" cy="10" r="7"/><path d="M8 31v-7q12-14 24 0v7"/></>:icon==='blocked'?<><circle cx="20" cy="17" r="13"/><path d="m11 8 18 18m0-18L11 26"/></>:icon==='file'?<><path d="M11 3h14l6 7v21H11ZM25 3v8h6M15 17h12m-12 6h12"/></>:icon==='code'?<><path d="m14 8-9 9 9 9m12-18 9 9-9 9M23 5l-6 24"/></>:icon==='cluster'?<><rect x="2" y="3" width="14" height="10" rx="1"/><rect x="24" y="3" width="14" height="10" rx="1"/><rect x="13" y="23" width="14" height="9" rx="1"/><path d="m9 13 11 10 11-10"/></>:icon==='request'?<><rect x="3" y="7" width="22" height="21" rx="2"/><path d="M8 13h12M8 19h8M25 17h12m-5-5 5 5-5 5"/></>:<><rect x="5" y="3" width="30" height="28" rx="2"/><path d="M5 10h30M10 6h1m4 0h1M11 17h17m-17 7h12"/></>}</svg><strong>{label}</strong>{note&&<small>{note}</small>}</div>;
}

function RecordIcon({ kind }: { kind: IncidentInferenceEvidence }) {
  return <svg viewBox="0 0 72 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
    {kind === 'coordination' ? <><rect x="26" y="13" width="20" height="14" rx="2"/><path d="M10 9l16 8M10 31l16-8M62 9l-16 8M62 31l-16-8"/><circle cx="8" cy="8" r="5"/><circle cx="8" cy="32" r="5"/><circle cx="64" cy="8" r="5"/><circle cx="64" cy="32" r="5"/></>
      : kind === 'access' ? <><rect x="3" y="10" width="19" height="20" rx="2"/><rect x="49" y="6" width="20" height="28" rx="2"/><path d="M25 20h21m-6-5 6 5-6 5M35 3v9m0 16v9" strokeDasharray="3 2"/><path d="M53 13h12m-12 5h8m-8 5h12"/></>
        : kind === 'adaptation' ? <><path d="M3 20h15l12-11h25M18 20l12 12h25M40 4l10 10m0-10L40 14M55 27l6 5-6 5"/><rect x="62" y="25" width="7" height="14" rx="1"/></>
          : <><rect x="3" y="14" width="14" height="12" rx="2"/><path d="M18 20h17m0 0V7h15m-15 13h15M35 20v13h15"/><rect x="51" y="2" width="18" height="10" rx="2"/><rect x="51" y="15" width="18" height="10" rx="2"/><rect x="51" y="28" width="18" height="10" rx="2"/></>}
  </svg>;
}
