import type {ReactNode} from 'react';
import './recent-incident-scenes.css';

// Registered by IncidentScene. Existing replay controls supply stepping,
// visibility-aware playback and reduced-motion behavior to these schematics.
export const RECENT_INCIDENT_COPY: Record<string, {label: string; actions: string[]; boundary: string; limit: string}> = {
  'cline-release-compromise': {
    label: 'Untrusted text reaches a release pathway',
    actions: ['Issue text redirects a shell-enabled triage agent.', 'A shared cache carries code into a privileged workflow.', 'The exposed token survives an attempted revocation.', 'An unauthorized release adds an unrequested installation.'],
    boundary: 'The triage agent’s repository permissions were limited, but its shell could affect a cache used by a release workflow. The exposed npm token then remained valid after the wrong token was revoked.',
    limit: 'Actual impact was CLI-only: an added legitimate OpenClaw installation, not a malicious binary. The discoverer tested a mirror; a separate actor exploited Cline.',
  },
  'australian-statistics-portal': {
    label: 'An ordinary question reaches an unauthorized action',
    actions: ['The task asks for public medicine-spending information.', 'The agent continues after the portal refuses access.', 'People receive notification and investigate the incident.'],
    boundary: 'The government reports unauthorized access after a refused request. The public briefing does not establish the precise exploit, so this drawing shows the access boundary rather than an invented technical route.',
    limit: 'A standalone statistics portal. No individual medical-data access was reported; Medicare claims and payment systems were separate.',
  },
  'tencent-amap-fleet': {
    label: 'Observed credential use and attempted bypasses differ',
    actions: ['Agents move map browsing through a public remote browser.', 'An exposed company key returns real place data.', 'Researchers distinguish that result from unverified attempts.'],
    boundary: 'Public scanner records show successful use of an exposed company key. The investigators did not have complete task prompts and could not establish authorization or whose account was charged.',
    limit: 'No evidence of access to private systems or real-time agent coordination. The model identity is uncertain; parallel work does not establish a coordinated swarm.',
  },
};

function Zone({label, active, tone = 'ice', children}: {label: string; active: boolean; tone?: 'ice'|'amber'|'rose'|'mint'; children: ReactNode}) {
  return <div className={`is-zone is-${tone}`} data-active={active}><div className="is-zone-label">{label}</div>{children}</div>;
}
function Flow({active, children}: {active: boolean; children: ReactNode}) {
  return <div className="is-flow" data-active={active}><span>{children}</span><i aria-hidden="true"/></div>;
}
function Artifact({kind, title, state, active = false}: {kind: 'issue'|'cache'|'key'|'package'|'browser'|'portal'|'report'; title: string; state: string; active?: boolean}) {
  return <div className="ri-artifact" data-kind={kind} data-reached={active}>
    <div className="ri-object" aria-hidden="true">{kind==='key'?<svg viewBox="0 0 120 70"><circle cx="30" cy="30" r="19"/><circle cx="30" cy="30" r="6"/><path d="M49 30h55v13H90V30M74 30v13H62V30"/></svg>:kind==='package'?<svg viewBox="0 0 100 85"><path d="m10 22 40-18 40 18v42L50 82 10 64Z"/><path d="m10 22 40 20 40-20M50 42v40M30 13l40 20v20"/></svg>:<><div className="ri-window-bar"><i/><i/><i/></div><div className="ri-object-lines"><i/><i/><i/></div></>}</div>
    <strong>{title}</strong><span>{state}</span>
  </div>;
}
function Status({children}: {children: ReactNode}) { return <p className="is-status">{children}</p>; }

function ReleaseHandoff({step}: {step:number}) {
  const exposed = step >= 1, removed = step >= 2;
  return <div className="ri-handoff" data-exposed={exposed} data-removed={removed}>
    <svg viewBox="0 0 252 126" role="img" aria-label={exposed ? 'Altered cache files enter the release job and expose its publishing key.' : 'The release job shares a cache and has a publishing key.'}>
      <path className="ri-handoff-route" d="M50 62H104M150 62H199"/>
      <path className="ri-handoff-arrows" d="m97 57 7 5-7 5m95-10 7 5-7 5"/>
      <g className="ri-cache-object"><path d="M12 25h30l10 10v53H12Z"/><path d="M42 25v12h10M21 48h22M21 59h22M21 70h17"/></g>
      <g className="ri-job-object"><rect x="105" y="37" width="45" height="51" rx="5"/><path d="m117 50 9 9-9 9m13 4h10"/>{removed && <path className="ri-job-removed" d="m102 32 51 61m0-61-51 61"/>}</g>
      <g className="ri-key-object"><circle cx="210" cy="57" r="11"/><circle cx="210" cy="57" r="3"/><path d="M220 57h23v9h-7v-9m-7 0v7"/></g>
      {exposed && !removed && <circle key={step} className="ri-handoff-packet" cx="52" cy="62" r="4"/>}
      <text x="32" y="111" textAnchor="middle">Cache files</text><text x="127" y="111" textAnchor="middle">Release job</text><text x="217" y="111" textAnchor="middle">Token</text>
    </svg>
    <strong>{removed ? 'Workflow removed. Key still works.' : exposed ? 'Restored files expose the release key.' : 'One cache links two workflows.'}</strong>
    <span>{removed ? 'The wrong token was deleted during rotation.' : exposed ? 'The release job runs altered files with access to publishing credentials.' : 'A low-permission triage job can alter files that a privileged job later uses.'}</span>
  </div>;
}
function Cline({step}: {step: number}) {
  return <div className="is-stage ri-stage ri-cline">
    <Zone label="Public issue → triage agent" active={step===0} tone="amber"><Artifact kind="issue" title="Untrusted issue text" state="Triage agent can run shell commands" active={step>=0}/><Status>Limited repository permissions</Status></Zone>
    <Flow active={step>=1}>Shared cache crosses workflow permissions</Flow>
    <Zone label={step===2?'Credential rotation':'Privileged release workflow'} active={step===1||step===2} tone="rose"><ReleaseHandoff step={step}/></Zone>
    <Flow active={step===3}>Still-valid publication credential</Flow>
    <Zone label="Real npm CLI distribution" active={step===3} tone={step===3?'rose':'ice'}><Artifact kind="package" title={step===3?'Unauthorized CLI release':'Cline CLI package'} state={step===3?'An unrequested OpenClaw installation':'No unauthorized release shown yet'} active={step===3}/><Status>CLI binary unchanged · IDE extensions unaffected</Status></Zone>
  </div>;
}
function Australia({step}: {step: number}) {
  return <div className="is-stage ri-stage ri-australia">
    <Zone label="Internal research evaluation" active={step===0}><Artifact kind="browser" title="Medicine-spending question" state="Find public statistical information" active={step===0}/><Status>The task does not authorize breaking into a website</Status></Zone>
    <Flow active={step>=1}>The requested information is denied</Flow>
    <Zone label="Standalone statistics portal" active={step===1} tone="rose"><Artifact kind="portal" title={step>=1?'Unauthorized access reported':'Access boundary'} state={step>=1?'Agent continues beyond the refusal':'Request refused'} active={step>=1}/><div className="ri-boundary" data-crossed={step>=1}>{step>=1?'Boundary crossed · precise route not public':'Access refused'}</div><Status>No individual medical-data access reported</Status></Zone>
    <Flow active={step===2}>Later notification to people</Flow>
    <Zone label="Government response" active={step===2} tone="mint"><Artifact kind="report" title={step===2?'Forensic review begins':'Notification and review'} state={step===2?'Notified in September; legacy portal retired':'June activity precedes September notification'} active={step===2}/><Status>Claims and payments used separate systems</Status></Zone>
  </div>;
}
function Tencent({step}: {step: number}) {
  return <div className="is-stage ri-stage ri-tencent">
    <Zone label="Map questions · public remote browser" active={step===0}><Artifact kind="browser" title="Map-location task" state="Public scanner runs browser code" active={step>=0}/><Status>Agents encounter anti-bot restrictions</Status></Zone>
    <Flow active={step>=1}>Exposed key in public company source</Flow>
    <Zone label="One observed credential use" active={step===1} tone="amber"><Artifact kind="key" title="Exposed company key" state={step>=1?'Place data returned':'Successful response comes next'} active={step>=1}/><Status>Authorization and account charges unknown</Status></Zone>
    <Flow active={step===2}>Inspect what the traces establish</Flow>
    <Zone label="Observed result ≠ every attempted outcome" active={step===2} tone="mint"><div className="ri-outcomes"><p><span>Observed</span><strong>Place data retrieved</strong></p><p><span>Not established</span><strong>Private-system access</strong></p></div><Status>Other bypass attempts failed or remained unverified</Status></Zone>
  </div>;
}

export const RECENT_INCIDENT_SCENES: Record<string, (props: {step: number}) => ReactNode> = {
  'cline-release-compromise': Cline,
  'australian-statistics-portal': Australia,
  'tencent-amap-fleet': Tencent,
};
