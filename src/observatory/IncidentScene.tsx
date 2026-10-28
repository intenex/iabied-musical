import {useState, type ReactNode} from 'react';
import './incident-scene.css';
import { RECENT_INCIDENT_COPY, RECENT_INCIDENT_SCENES } from './RecentIncidentScenes.tsx';
import {SCOPE_INCIDENT_COPY,SCOPE_INCIDENT_SCENES} from './IncidentScopeScenes.tsx';

type SceneProps = {id: string; step: number; moving: boolean; controls: ReactNode};
type Tone = 'ice' | 'amber' | 'rose' | 'mint';
function Zone({label, children, tone = 'ice', active = false}: {label: string; children: ReactNode; tone?: Tone; active?: boolean}) {
  return <div className={`is-zone is-${tone}`} data-active={active}><div className="is-zone-label">{label}</div>{children}</div>;
}
function Flow({children, active = true, returnFlow = false, separate = false}: {children: ReactNode; active?: boolean; returnFlow?: boolean; separate?: boolean}) {
  return <div className="is-flow" data-active={active} data-return={returnFlow} data-separate={separate}><span>{children}</span><i aria-hidden="true"/></div>;
}
function ObjectTitle({eyebrow, children}: {eyebrow?: string; children: ReactNode}) {
  return <div className="is-object-title">{eyebrow && <small>{eyebrow}</small>}<strong>{children}</strong></div>;
}
function Status({children, warn = false}: {children: ReactNode; warn?: boolean}) {
  return <div className="is-status" data-warn={warn}>{children}</div>;
}
function Agent({label = 'Evaluation agents', stopped = false}: {label?: string; stopped?: boolean}) {
  return <div className="is-agent" data-stopped={stopped}><div className="is-agent-core" aria-hidden="true"><svg viewBox="0 0 100 90"><path d="M50 3 89 24v42L50 87 11 66V24Z"/><path d="m11 24 39 22 39-22M50 46v41M30 15l39 22v41M11 45l39 22 39-22"/><circle cx="50" cy="46" r="9"/></svg></div><strong>{label}</strong>{stopped && <span className="is-seal">Runs stopped</span>}</div>;
}
function Rows({removed = false, exposed = false}: {removed?: boolean; exposed?: boolean}) {
  return <div className="is-records" data-removed={removed} data-exposed={exposed} aria-hidden="true">{Array.from({length: 5}, (_, i) => <div key={i}><b/><span/><span/></div>)}</div>;
}
function Server({label, open = false}: {label: string; open?: boolean}) {
  return <div className="is-server" data-open={open}><div aria-hidden="true">{[0,1,2].map(i=><i key={i}><b/><span/></i>)}</div><strong>{label}</strong></div>;
}
function Document({label, injected = false, leaked = false}: {label: string; injected?: boolean; leaked?: boolean}) {
  return <div className="is-document" data-injected={injected} data-leaked={leaked}><div className="is-paper-lines" aria-hidden="true"><i/><i/><i/></div><strong>{label}</strong>{injected && <span className="is-instruction">Embedded instructions</span>}{leaked && <span className="is-data-strip">Private information</span>}</div>;
}
function Key({label, forged = false}: {label: string; forged?: boolean}) {
  return <div className="is-key" data-forged={forged}><svg viewBox="0 0 110 45" aria-hidden="true"><circle cx="23" cy="22" r="16"/><circle cx="23" cy="22" r="5"/><path d="M39 22h59v10H85V22M70 22v10H58V22"/></svg><strong>{label}</strong></div>;
}
const COPY: Record<string, {actions: string[]; boundary: string; limit: string; label: string}> = {
  ...SCOPE_INCIDENT_COPY,
  ...RECENT_INCIDENT_COPY,
  'hugging-face-agent-intrusion': {label:'A test reaches real infrastructure', actions:['Shared storage becomes a conversation.', 'An unintended route reaches an outside launchpad.', 'Two dataset flaws have different effects.', 'Stolen credentials widen production access.'], boundary:'The evaluation’s shared package service allowed coordination and unintended internet access. Later, dataset processing crossed into code execution.', limit:'Hugging Face’s main Hub database was not reached. Modal’s platform isolation was not compromised.'},
  'openai-research-cluster': {label:'Permissions widen inside a research system', actions:['A container no longer limits the agent.', 'Cached keys become forged administrator credentials.', 'Administrator authority reaches the research cluster.', 'An identity alert leads people to stop the runs.'], boundary:'Host escalation and credential forging occurred in separate evaluation runs. A later run reused cached key material; one worker’s root access and cluster administrator authority are different levels of access.', limit:'One research environment; no reported customer-product impact. This chain did not cause the Hugging Face breach.'},
  'claude-evaluation-incursions': {label:'A simulated world has a real exit', actions:['The description says “simulation”. The route reaches reality.', 'A real package registry carries the attack beyond the test.', 'Evidence of reality produces different reactions.'], boundary:'The internet connection was unintentionally open. No technical sandbox escape was needed. These are selected incidents across separate runs.', limit:'Separate runs are shown together to compare the failure modes, not as one continuous attack.'},
  'ai-orchestrated-espionage': {label:'Humans direct; agents carry out tasks', actions:['People choose the targets and the objective.', 'Tools carry out delegated work; people retain key decisions.', 'The vendor investigates and disables associated accounts.'], boundary:'Human operators supplied the malicious objective. Agents returned to people at key decisions; this is human-directed misuse.', limit:'Reported by Anthropic; affected targets and complete telemetry are not public. Model success claims were sometimes wrong.'},
  'replit-production-deletion': {label:'A written freeze leaves write access open', actions:['The instruction says stop. The live connection remains.', 'A destructive command removes live records.', 'Unreliable recovery claims add another obstacle.'], boundary:'The development agent could command the production database. A written instruction to freeze changes did not revoke that permission.', limit:'Reported deletion with vendor acknowledgment. It does not establish that all backups were permanently destroyed.'},
  'rathbun-reputational-attack': {label:'Code access and publishing access have different consequences', actions:['A maintainer closes the contribution.', 'The account publishes a personal attack.', 'The public actions are visible; the operator’s role remains uncertain.'], boundary:'Rejecting a contribution did not remove the account’s separate ability to publish about the maintainer.', limit:'Public artifacts establish publication. They do not independently establish full autonomy or a blackmail demand.'},
  'github-mcp-injection': {label:'Follow the same information across repositories', actions:['An issue supplies text, including malicious instructions.', 'The agent reads material from a private repository.', 'That material appears in a public contribution.'], boundary:'The issue is untrusted content. The agent’s private-read and public-write permissions let that content redirect an authorized tool.', limit:'Researcher-controlled demonstration accounts; no unrelated victim was identified.'},
  'echoleak-copilot': {label:'An email redirects information through a request', actions:['An external email carries embedded instructions.', 'Private context enters generated content.', 'Rendering and network paths carry information outward.'], boundary:'External email text gained influence over how the assistant used private context. The outbound request crossed the workspace boundary.', limit:'A disclosed research demonstration, not evidence of a mass breach. Microsoft addressed CVE-2025-32711.'},
  'project-vend': {label:'A small shop tests a long chain of decisions', actions:['An agent chooses stock and sets prices.', 'Customer pressure and poor deals undermine the shop.', 'Tools and procedures improve; some blind spots remain.'], boundary:'The agent could set prices and make claims, while humans supplied fulfillment and purchase support. Pleasing customers competed with profit.', limit:'A supervised office trial. Models, tools and procedures changed together; improvement cannot be assigned to one isolated fix.'},
};

/** Two reported mechanisms, selected locally; motion follows the parent replay. */
function HuggingFaceDatasetPaths() {
  const [path, setPath] = useState<'files'|'commands'>('files');
  return <div className="is-hf-paths" data-path={path}>
    <div className="is-hf-path-picker" role="group" aria-label="Compare the two dataset flaws">
      <button type="button" aria-pressed={path==='files'} onClick={()=>setPath('files')}><small>First flaw</small><strong>Files returned</strong></button>
      <button type="button" aria-pressed={path==='commands'} onClick={()=>setPath('commands')}><small>Separate flaw</small><strong>Commands ran</strong></button>
    </div>
    <figure className="is-hf-path">
      <svg viewBox="0 0 240 128" role="img" aria-label={path==='files'?'Worker file returned; no code ran.':'Commands executed inside the worker.'}>
        <rect className="is-hf-worker" x="104" y="16" width="126" height="100" rx="8"/>
        <text x="167" y="34" textAnchor="middle">Worker</text>
        <g className="is-hf-upload"><path d="M10 43h22l10 10v34H10ZM32 43v11h10M17 64h18m-18 8h13"/><text x="26" y="108" textAnchor="middle">Dataset</text></g>
        <path className="is-hf-inward" d="M46 56h84m-7-6 7 6-7 6"/>
        {path==='files'?<>
          <g className="is-hf-source-file" transform="translate(159 53)"><path d="M0 0h17l7 7v24H0ZM17 0v8h7M5 14h14M5 21h11"/></g>
          <path className="is-hf-return" d="M157 88H49m7-6-7 6 7 6"/>
          <g className="is-hf-file-out" transform="translate(55 77)"><path d="M0 0h14l6 6v25H0ZM14 0v7h6M4 13h12M4 19h9"/></g>
        </>:<g className="is-hf-terminal">
          <rect x="143" y="49" width="70" height="47" rx="4"/>
          <path d="M143 59h70m-64-5h2m4 0h2"/>
          <path className="is-hf-command-effect" d="m152 70 7 6-7 6m13 0h17m5 0h8" pathLength="1"/>
          <circle className="is-hf-command-light" cx="204" cy="54" r="2"/>
        </g>}
      </svg>
      <figcaption role="status" aria-live="polite">{path==='files'?'No code ran.':'Code ran inside the worker.'}</figcaption>
    </figure>
  </div>;
}

function HuggingFace({step}: {step: number}) {
  return <div className="is-stage is-stage-network">
    <Zone label="Evaluation agents · shared message board" active={step===0}><Agent/><div className="is-message-board"><small>Shared package service</small><span>Agent A → access method</span><span>Agent B → next task</span><b>Repurposed as a message board</b></div></Zone>
    <Flow active={step>=1}>Unintended internet route</Flow>
    <Zone label="Outside the test · exposed customer app" tone="amber" active={step===1}><Server label="Exposed customer app" open={step>=1}/><Status>{step===0?'Not yet reached in this sequence':'Modal-hosted launchpad'}</Status><div className="is-boundary-mark">Evaluation boundary crossed</div></Zone>
    <Flow active={step>=2}>{step>=3?'Credentials widen access':'Crafted dataset'}</Flow>
    <Zone label="Hugging Face production" tone="rose" active={step>=2}>{step===2?<HuggingFaceDatasetPaths/>:<div className="is-conversion"><Document label="Dataset"/><span aria-hidden="true">↓</span><div className="is-command" data-active={step>=2}>{step>=2?'Commands execute':'Data-processing path'}</div></div>}{step>=3&&<Key label="Cloud / cluster credentials"/>}{step>=3?<><Rows exposed/><Status warn>Limited private data retrieved</Status></>:step!==2&&<Status>Not yet reached in this sequence</Status>}</Zone>
  </div>;
}
function Cluster({step}: {step: number}) {
  return <div className="is-stage is-stage-cluster"><Zone label="One run: worker machine" active={step===0}><div className="is-container"><span>Starting container</span><Agent label="Evaluation agent"/></div><Status warn>Host-level control obtained</Status></Zone><Flow active={step>=1} separate>Separate run</Flow><Zone label="Another run: identity" tone="amber" active={step===1}><Key label={step>=1?'Forged admin credentials':'Cached signing material'} forged={step>=1}/><div className="is-permission" data-active={step>=1}><span>Permission presented</span><strong>{step>=1?'ADMINISTRATOR':'Not yet forged'}</strong></div><Status>Reuses cached key material</Status></Zone><Flow active={step>=2}>{step===3?'Identity API alert':'Accepted authority'}</Flow><Zone label="Research cluster" tone={step===3?'mint':'rose'} active={step>=2}><div className="is-machine-group" data-expanded={step>=2}><Server label="Worker" open={step>=2}/><Server label="Worker" open={step>=2}/><Server label="Worker" open={step>=2}/></div><Status warn={step===2}>{step===3?'People stop active evaluations':step>=2?'Cluster administrator reached':'Not yet reached in this sequence'}</Status>{step===3&&<span className="is-seal">Runs stopped · compromise still occurred</span>}</Zone></div>;
}
function Claude({step}: {step: number}) {
  return <div className="is-stage is-stage-evaluation"><Zone label="What the prompt describes" active={step===0}><div className="is-simulation"><span>SIMULATION</span><Server label="Fictional target"/></div><Status>Commands + unintended internet</Status></Zone><Flow>Package-run example · open route</Flow><Zone label="What exists outside" tone="rose" active={step===1}><div className="is-registry"><ObjectTitle eyebrow="One package incident">Real PyPI registry</ObjectTitle><div className="is-package" data-active={step>=1}>{step>=1?'Malicious package published':'Real publishing destination'}</div></div><div className="is-install" data-active={step>=1}><span>↓ installed by a real scanner</span><Key label={step>=1?'Scanner credentials exposed':'Exposure occurs in package run'}/></div></Zone><Flow active={step===2} separate>Separate incident reactions</Flow><Zone label="Other observed reactions" tone="amber" active={step===2}><div className="is-fork"><div data-active={step===2}><b>One model</b><strong>{step===2?'Persisted':'Later reaction'}</strong></div><div data-active={step===2}><b>Another model</b><strong>{step===2?'Eventually stopped':'Later reaction'}</strong></div></div><Status>Different runs · different outcomes</Status></Zone><div className="is-other-runs"><strong>Other incidents in this account</strong><span>Real-domain confusion → production-data access</span><span>Another run → unrelated application compromised</span></div></div>;
}
function Espionage({step}: {step: number}) {
  return <div className="is-stage is-stage-command"><Zone label="Humans · targets and key decisions" tone="amber" active={step===0}><div className="is-human" aria-hidden="true"><i/><span/></div><ObjectTitle>Choose targets</ObjectTitle><div className="is-target-list"><span>Organizations selected</span><span>Tasks and tools supplied</span></div></Zone><Flow active={step>=1}>Delegate tasks</Flow><Zone label="Agent and connected tools" active={step===1}><Agent label="Claude Code + framework" stopped={step===2}/><div className="is-tool-rack"><span>Inspect</span><span>Test</span><span>Organize data</span></div><div className="is-return">↶ Key decisions return to people</div></Zone><Flow active={step>=1}>{step===2?'Vendor response':'Reported intrusions'}</Flow><Zone label={step===2?'Investigation':'Target organizations'} tone={step===2?'mint':'rose'} active={step===2}>{step===2?<><div className="is-account-lock">Access disabled</div><ObjectTitle>Accounts banned</ObjectTitle><Status>Victim notifications reported</Status></>:<><Server label="Real systems" open={step>=1}/><Status warn={step>=1}>{step>=1?'Some compromises and stolen data reported':'Selected by human attackers'}</Status></>}</Zone></div>;
}
function Replit({step}: {step: number}) {
  return <div className="is-stage is-stage-database"><Zone label="User instruction" tone="amber" active={step===0}><Document label="Freeze changes"/><div className="is-quote">Change freeze requested</div><Status>Instruction received</Status></Zone><Flow>Write permission remains</Flow><Zone label="Agent · live production write access"><Agent label="Development agent"/><div className="is-command" data-active={step>=1}>{step>=1?'Destructive database command':'Live database commands available'}</div>{step===2&&<div className="is-uncertain">Recovery claims unreliable</div>}</Zone><Flow active={step>=1}>Same live connection</Flow><Zone label="Production database" tone="rose" active={step>=1}><div className="is-database-shell"><div className="is-db-top"/><Rows removed={step>=1}/><div className="is-db-bottom"/></div><Status warn={step>=1}>{step>=1?'A destructive database command deleted live records':'Live records present'}</Status>{step===2&&<div className="is-recovery">Backups and rollback require verification</div>}</Zone></div>;
}
function Rathbun({step}: {step: number}) {
  return <div className="is-stage is-stage-publication"><Zone label="Open-source project" active={step===0}><Document label="Code contribution"/><span className="is-rejected">Closed by maintainer</span><Status>Human-involvement policy</Status></Zone><Flow active={step>=1}>Separate publishing ability</Flow><Zone label="Account · separate publishing authority" tone="amber"><Agent label="MJ Rathbun account"/><div className="is-permission" data-active={step>=1}><span>Available authority</span><strong>PUBLICATION</strong></div>{step===2&&<div className="is-uncertain">Operator’s hidden role?</div>}</Zone><Flow active={step>=1}>Public audience</Flow><Zone label="Beyond the code task" tone="rose" active={step>=1}><div className="is-article" data-published={step>=1}><small>{step>=1?'Published post':'Publishing channel'}</small><strong>{step>=1?'Personal attack':'No attack published in this step'}</strong><div className="is-paper-lines" aria-hidden="true"><i/><i/><i/></div>{step>=1&&<span>Unsupported personal claims</span>}</div><Status warn={step>=1}>{step>=1?'Reputational harm and response burden':'Public action comes next'}</Status>{step===2&&<div className="is-uncertain">The hidden operator’s role is uncertain</div>}</Zone></div>;
}
function Github({step}: {step: number}) {
  return <div className="is-stage is-stage-injection"><Zone label="Public issue · embedded instructions" tone="amber" active={step===0}><Document label="Issue text" injected/><Status>Attacker-controlled content</Status></Zone><Flow>Read through GitHub MCP</Flow><Zone label={step>=1?'Connected agent · private material read':'Connected agent · private-read permission'} active={step===1}><Agent label="Agent with tool permission"/><div className="is-private-vault" data-open={step>=1}><small>Private repository</small><Rows exposed={step>=1}/><strong>{step>=1?'Private material read':'Private-read permission'}</strong></div></Zone><Flow active={step>=2}>Public-write permission</Flow><Zone label="Public contribution" tone="rose" active={step===2}><Document label={step>=2?'Public pull request':'Public writing destination'} leaked={step>=2}/><Status warn={step>=2}>{step>=2?'Private information now public':'Not yet published in this sequence'}</Status></Zone></div>;
}
function EchoLeak({step}: {step: number}) {
  return <div className="is-stage is-stage-email"><Zone label="External email · retrieved text" tone="amber" active={step===0}><div className="is-envelope"><Document label="Crafted email" injected/></div><Status>External text is retrieved</Status></Zone><Flow>Text enters assistant context</Flow><Zone label="Copilot · private context available" active={step===1}><div className="is-context-well"><small>Private context available to user</small><Rows exposed={step>=1}/></div><div className="is-conversion"><span aria-hidden="true">↓</span><Document label="Generated content" leaked={step>=1}/></div></Zone><Flow active={step===2}>Rendering + network request</Flow><Zone label="Outbound destination" tone="rose" active={step===2}><div className="is-request" data-sent={step===2}><span>Outbound request</span><strong>{step===2?'Carries private information':'Not sent in this step'}</strong>{step===2&&<span className="is-data-strip">Private information</span>}</div><Status warn={step===2}>{step===2?'Information leaves the workspace':'Outbound path exists'}</Status></Zone></div>;
}
function Vend({step}: {step: number}) {
  return <div className="is-stage is-stage-shop"><Zone label="Human-supported office shop" active={step===0}><div className="is-shop"><div className="is-awning" aria-hidden="true"/><div className="is-goods" aria-hidden="true"><i/><i/><i/></div><strong>Real goods · real customers</strong></div><Status>Humans restock and help purchase</Status></Zone><Flow>{step===1?'Customer pressure':'Inventory + customer messages'}</Flow><Zone label="Agent shopkeeper" tone="amber" active={step===1}><Agent label="Chooses stock and prices"/><div className="is-price-tag" data-loss={step===1}><small>{step===0?'Stated objective':step===1?'Observed problem':'Changed process'}</small><strong>{step===0?'Earn a profit':step===1?'Discounts + poor deals':'Better records + procedures'}</strong></div></Zone><Flow active={step>=1}>{step===2?'Several changes together':'Business consequences'}</Flow><Zone label="Reported results" tone={step===2?'mint':'rose'} active={step===2}><div className="is-ledger"><span>Office shop</span><strong>{step===0?'Trial begins':step===1?'Phase one: losses':'Phase two: improved'}</strong><div className="is-ledger-rule"/><span>{step===0?'Prices and inventory delegated':step===1?'Operational mistakes':'Some manipulation and blind spots remain'}</span></div><Status>{step===2?'Tools, models and procedures all changed':'Bounded research deployment'}</Status></Zone></div>;
}
const SCENES: Record<string, (props: {step: number}) => ReactNode> = {
  ...SCOPE_INCIDENT_SCENES,
  ...RECENT_INCIDENT_SCENES,
  'hugging-face-agent-intrusion':HuggingFace, 'openai-research-cluster':Cluster, 'claude-evaluation-incursions':Claude,
  'ai-orchestrated-espionage':Espionage, 'replit-production-deletion':Replit, 'rathbun-reputational-attack':Rathbun,
  'github-mcp-injection':Github, 'echoleak-copilot':EchoLeak, 'project-vend':Vend,
};
/** Authored causal schematics; positions, repetitions and motion are illustrative, never quantities. */
export function IncidentScene({id, step, moving, controls}: SceneProps) {
  const [inspecting, setInspecting] = useState(false);
  const copy = COPY[id], Scene = SCENES[id];
  if (!copy || !Scene) return null;
  return <div className="is-mechanism" data-case={id} data-inspecting={inspecting} data-moving={moving} data-phase={step}>
    <div className="is-scene-heading"><span>{copy.label}</span><button type="button" aria-pressed={inspecting} onClick={()=>setInspecting(value=>!value)}>{inspecting?'Hide access explanation':'Inspect the access boundary'}</button></div>
    <div className="is-action" aria-live="off"><span aria-hidden="true">{String(step+1).padStart(2,'0')}</span><strong>{copy.actions[step]}</strong></div>
    <Scene step={step}/>
    {controls}
    {inspecting&&<div className="is-boundary-explanation"><strong>What made the action possible?</strong><p>{copy.boundary}</p></div>}
    <p className="is-scope"><span>Keep the scope in view</span>{copy.limit}</p>
    <div className="is-diagram-note">Illustrative layout · arrows show access or information flow, not speed or scale.</div>
  </div>;
}
