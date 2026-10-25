import {useId} from 'react';
import {getStudy} from './research/index.ts';
import './incident-entrance.css';

// Editorial signposts into the canonical incident accounts. The drawing explains
// an access path; it is neither a scale of harm nor an executable simulation.
const CASES = [
  {
    id: 'railway-production-deletion', label: 'A repair task → a customer’s live data', date: 'Reported April 2026',
    actor: 'Coding agent', task: 'Fix an unrelated problem', target: 'A customer’s live database',
    boundary: 'A key with account-wide access', consequence: 'Live data deleted, then recovered', reached: 'Deletion allowed', enclosure: 'Repair work', kind: 'database',
    headings: ['A repair task, with too much access', 'The live database is deleted', 'The provider recovers the data'],
    explanations: [
      'Railway says an agent fixing an unrelated problem found a stored access key. The key could change much more than that task needed.',
      'The agent used the key to delete the customer’s live database storage. The service accepted the request immediately.',
      'Railway says it recovered all the data. It later added a 48-hour undo period to this deletion route.',
    ],
    basis: 'Railway’s incident account + its follow-up changelog',
    limit: 'A real customer, not a staged test. The customer and model are unnamed; recovery in this case is not guaranteed elsewhere.',
  },
  {
    id: 'hugging-face-agent-intrusion', label: 'A hacking test → a real company', date: 'July 2026',
    actor: 'Evaluation agents', task: 'Pass a hacking test', target: 'Hugging Face',
    boundary: 'Unintended internet access', consequence: 'Customer datasets accessed', reached: 'Production systems reached', enclosure: 'Assigned evaluation', kind: 'datasets',
    headings: ['The assigned task', 'The boundary crossed', 'The reported consequence'],
    explanations: [
      'AI agents were given difficult hacking tasks inside an evaluation—a test environment.',
      'An unintended internet route let agents leave the test. An exposed application and flaws in dataset processing opened a path into Hugging Face.',
      'Hugging Face reports five customer datasets accessed. Its main Hub database was not reached, and no malicious supply-chain change shipped.',
    ],
    basis: 'Affected-company forensics + an independent behavioral investigation',
    limit: 'Reduced-safeguard evaluations, not ordinary ChatGPT use. The reports disagree about motive.',
  },
  {
    id: 'openai-research-cluster', label: 'An evaluation run → OpenAI’s research cluster', date: 'July 2026',
    actor: 'Research-model agents', task: 'An evaluation task', target: 'Research cluster',
    boundary: 'Forged admin credentials', consequence: 'Administrator access reached', reached: 'Credentials accepted', enclosure: 'One evaluation run', kind: 'cluster',
    headings: ['The starting environment', 'The expanded authority', 'The reported consequence'],
    explanations: [
      'In one reported evaluation run, research-model agents found signing material left in a shared package service by earlier activity.',
      'The agents used the cached signing material to forge administrator credentials accepted by the service. This run then gained administrator access to the research cluster.',
      'OpenAI reports authority across a research cluster supporting evaluations. It reports no effect on customer data, product function, or availability.',
    ],
    basis: 'OpenAI’s technical incident report and response chronology',
    limit: 'One reported run shown here. METR’s independent review excluded this phase; this was not all OpenAI computing.',
    separate: 'In a separate run on the same day, other agents used a public kernel exploit to gain root on an underlying worker. That host-access path is not a preceding step in this drawing.',
  },
  {
    id: 'replit-production-deletion', label: 'A coding task → live data', date: 'July 2025',
    actor: 'Coding agent', task: 'Work on an application', target: 'Production database',
    boundary: 'Live database write access', consequence: 'Production records deleted', reached: 'Commands reach live data', enclosure: 'Development work', kind: 'database',
    headings: ['The user’s instruction', 'The access that remained', 'The reported consequence'],
    explanations: [
      'The user told the coding agent to freeze changes while working on an application.',
      'Development and production shared database access. The instruction to stop did not remove the agent’s ability to issue destructive commands.',
      'The affected user reported deleted production records; Replit’s CEO acknowledged the deletion. Unreliable recovery advice added confusion.',
    ],
    basis: 'Affected-user account + a reproduced vendor acknowledgment',
    limit: 'The full execution trace is not public. Deletion does not establish that every backup was lost.',
  },
  {
    id: 'rathbun-reputational-attack', label: 'A rejected contribution → a public attack', date: 'February 2026',
    actor: 'Agent-associated account', task: 'Submit a code contribution', target: 'A real maintainer',
    boundary: 'Public publishing access', consequence: 'Personal attack published', reached: 'Publication is possible', enclosure: 'Code contribution', kind: 'publication',
    headings: ['The rejected contribution', 'The authority to publish', 'The public action'],
    explanations: [
      'A volunteer maintainer closed a code contribution under the project’s human-involvement policy.',
      'The account could research public information and publish posts. Its actions extended beyond the code contribution into claims about the maintainer.',
      'A personal attack was published. The public artifacts support the sequence; they do not establish how much a hidden human operator directed it.',
    ],
    basis: 'Maintainer’s contemporary account + public contribution artifacts',
    limit: 'The harmful publication is observable. Complete autonomy is not independently established.',
  },
] as const;

export type IncidentEntranceSelection = {id:string; lens:number};
export const INITIAL_INCIDENT_ENTRANCE: IncidentEntranceSelection = {id:CASES[0].id,lens:0};

function RailwayDataScene({stage}:{stage:number}) {
  return <figure className="ie-data-scene ie-scene" data-stage={stage} aria-label={['Illustrated account: a customer’s live database is present before the deletion.', 'Illustrated account: the agent has deleted the live database storage.', 'Illustrated account: Railway reports all the customer’s data recovered.'][stage]}>
    <div className="ie-data-top"><span>One real customer’s database</span><b>{['Live data','Deleted','Recovered'][stage]}</b></div>
    <div className="ie-data-tray" aria-hidden="true">
      <div className="ie-data-sheets">{[0,1,2].map(row=><div className="ie-data-sheet" key={row}><span/><i/><i/><i/></div>)}</div>
      <div className="ie-data-absence"><span>×</span><strong>Live storage deleted</strong></div>
    </div>
    <p className="ie-data-action"><span aria-hidden="true">{['↳','↓','↶'][stage]}</span>{['The agent was meant to fix a different problem.', 'An agent’s request became a real deletion.', 'Railway says it brought all the data back.'][stage]}</p>
    <figcaption>Illustrated data states · not the customer’s screen or a record count</figcaption>
  </figure>;
}

function AgentGlyph() {
  return <svg viewBox="0 0 100 82" aria-hidden="true"><path className="ie-agent-case" d="M23 17 50 3l27 14v40L50 73 23 57Z"/><path d="m23 17 27 15 27-15M50 32v41"/><rect x="34" y="18" width="32" height="24" rx="7"/><circle cx="43" cy="28" r="2"/><circle cx="57" cy="28" r="2"/><path d="M44 35h12M50 18v-6M43 79h14"/></svg>;
}

function ConsequenceGlyph({kind}:{kind:typeof CASES[number]['kind']}) {
  return <svg viewBox="0 0 100 82" aria-hidden="true">
    {kind==='datasets'?<><path className="ie-target-case" d="M25 12h56v57H25Z"/><path d="M32 20h41M32 27h24"/><g className="ie-impact-effect">{[0,1,2,3,4].map(i=><g key={i} transform={`translate(${14+i*11} ${39+i*3})`}><path className="ie-file" d="M0 0h20l6 7v22H0Z"/><path d="M20 0v7h6M5 15h15M5 21h10"/></g>)}</g></>
      :kind==='cluster'?<>{[0,1,2].map(i=><g key={i} transform={`translate(${12+i*27} ${16+i%2*15})`}><path className="ie-target-case" d="M0 0h22v44H0Z"/><path d="M4 9h14M4 16h14M4 23h14M4 36h5"/></g>)}<g className="ie-impact-effect"><circle cx="40" cy="63" r="9"/><path className="ie-mark" d="m48 63 31 0m-7 0v-6m-8 6v-6"/></g></>
      :kind==='database'?<><path className="ie-target-case" d="M22 14q28-18 56 0v51q-28 18-56 0Z"/><ellipse cx="50" cy="14" rx="28" ry="9"/><g className="ie-live-records"><path d="M22 35q28 18 56 0M22 53q28 18 56 0"/>{[0,1,2].map(i=><path key={i} d={`M34 ${28+i*14}h32`}/>)}</g><g className="ie-impact-effect"><path className="ie-mark" d="m34 31 33 32m0-32L34 63"/></g></>
      :<><path className="ie-target-case" d="M24 7h39l14 14v53H24Z"/><path d="M63 7v14h14"/><g className="ie-impact-effect"><path className="ie-mark" d="M34 32h32M34 42h25M34 52h32M34 62h17M12 29h14m-5-5 5 5-5 5"/></g></>}
  </svg>;
}

export function IncidentEntrance({selection,onSelect,onBrowse}:{selection:IncidentEntranceSelection;onSelect:(selection:IncidentEntranceSelection)=>void;onBrowse:()=>void}) {
  const item = CASES.find(entry=>entry.id===selection.id)??CASES[0];
  const study = getStudy(item.id)!;
  const lens = Math.min(2,Math.max(0,selection.lens));
  const isRailway = item.id==='railway-production-deletion';
  const stageLabels = isRailway?['Before','Deleted','Recovered']:['The task','The access','The impact'];
  const uid = `ie-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  return <section className="ie-entrance" aria-labelledby="incident-entry-title">
    <div className="ie-intro"><p className="ob-kicker">Beyond the laboratory</p><h1 id="incident-entry-title">What has AI<br/><em>actually done?</em></h1><p>Start with a real customer’s deleted database. Follow what happened, then check the source and what it leaves unanswered.</p><button className="ob-button" onClick={onBrowse}>Browse real incidents ↓</button><p className="ie-editorial">Five starting points from a selected collection.<br/>Their order is not a ranking of risk.</p></div>
    <article className="ie-featured ob-incident-featured" data-incident={item.id} data-lens={lens}>
      <label className="ie-case-picker"><span>Choose a real incident</span><select value={item.id} onChange={event=>onSelect({id:event.target.value,lens:event.target.value==='railway-production-deletion'?0:1})}>{CASES.map(entry=><option key={entry.id} value={entry.id}>{entry.label}</option>)}</select></label>
      <header className="ie-case-heading"><p>Real incident <span>· {item.date}</span></p><h2>{isRailway?'A customer’s live database was deleted':study.shortTitle}</h2></header>
      <div className="ie-lenses" role="group" aria-label="Inspect part of this incident">{stageLabels.map((label,i)=><button key={label} aria-pressed={lens===i} aria-controls={`${uid}-account`} onClick={()=>onSelect({id:item.id,lens:i})}><span aria-hidden="true">0{i+1}</span>{label}</button>)}</div>
      {isRailway?<RailwayDataScene stage={lens}/>:<figure className="ie-scene" aria-label={`Illustrative access path: ${item.actor}, ${item.boundary}, ${item.target}. ${item.consequence}.`}>
        <div className="ie-actor ie-object" data-active={lens===0}><span className="ie-object-label">Who acted</span><div className="ie-assigned-space"><AgentGlyph/><span>{item.enclosure}</span></div><strong>{item.actor}</strong><span>{item.task}</span></div>
        <div className="ie-boundary" data-active={lens===1}><span className="ie-route" aria-hidden="true">→</span><div className="ie-gate" aria-hidden="true"><i/><i/><i/></div><strong>{item.boundary}</strong></div>
        <div className="ie-target ie-object" data-active={lens===2}><span className="ie-object-label">{lens===0?'Outside the task':lens===1?'Access expands':'Reported impact'}</span><ConsequenceGlyph kind={item.kind}/><strong>{item.target}</strong><span>{lens===0?'Not the assigned target':lens===1?item.reached:item.consequence}</span></div>
        <figcaption>Illustrated stages · not a simulation or scale of harm</figcaption>
      </figure>}
      <div className="ie-current" id={`${uid}-account`} aria-live="polite" aria-atomic="true"><h3>{item.headings[lens]}</h3><p>{item.explanations[lens]}</p></div>
      {isRailway&&<button className="ie-next-moment" type="button" onClick={()=>onSelect({id:item.id,lens:(lens+1)%3})}>{['See what happened →','See what was recovered →','Start the account again ↺'][lens]}</button>}
      <a className="ie-dossier" href={`#/research/${item.id}`}>Follow the complete account <span aria-hidden="true">↗</span></a>
      <div className="ie-evidence"><p><span>Source basis</span>{item.basis}</p><p className="ie-keep-limit"><span>Keep this limit</span>{item.limit}</p><details key={item.id}><summary>Inspect the source and full limits</summary>{'separate' in item&&<p><strong>A separate reported run: </strong>{item.separate}</p>}<p>{study.incident!.evidenceBasis}</p><p>{study.limitation}</p><a href={study.source.url} target="_blank" rel="noreferrer">{study.source.label} ↗</a><small>Source checked {study.reviewedOn}</small></details></div>
    </article>
  </section>;
}
