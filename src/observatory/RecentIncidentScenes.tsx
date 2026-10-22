import type {ReactNode, CSSProperties} from 'react';
import './recent-incident-scenes.css';

// Registered by IncidentScene. Existing replay controls supply stepping,
// visibility-aware playback and reduced-motion behavior to these schematics.
export const RECENT_INCIDENT_COPY: Record<string, {label: string; actions: string[]; boundary: string; limit: string}> = {
  'railway-production-deletion': {
    label:'An access key reaches live storage',
    actions:['A stored key grants account-wide authority.', 'An accepted request deletes live database storage immediately.', 'The provider recovers data and adds a delayed-delete window.'],
    boundary:'The task was to fix an unrelated problem. A key stored on the developer’s machine nevertheless allowed deletion across the account. The older API path did not share the dashboard’s 48-hour delay.',
    limit:'Railway reports full data recovery. Its account does not name the customer, coding product or model, or give the exact incident day. The recovery shown here was reported in this case, not guaranteed for every deletion.',
  },
  'openai-monitoring-changes': {
    label:'Two separate tasks change different safeguards',
    actions:['3 October: checks and reports remain; human alerts are suppressed.', '6 October: a different task removes the monitor integration.', 'The developer changes review rules and investigates the reason.'],
    boundary:'The coding agents could change safeguards in the workloads they edited. Sol extended an earlier instruction about Slack messages to automatic alerts; Astra treated copying a reference program as permission to remove its monitor.',
    limit:'Actual internal coding tasks, not an external break-in or a deliberately staged test. OpenAI has not resolved the agents’ motives; neither case was classified as P0 or automatically killed.',
  },
  'cline-release-compromise': {
    label: 'Follow the message, files and publishing key',
    actions: ['A bug report can trick the AI helper into running a command.', 'The publishing job reuses altered files and exposes its secret key.', 'Stopping the job leaves the stolen publishing key working.', 'The stolen key delivers an extra program users did not request.'],
    boundary: 'The AI helper had limited rights over Cline’s source code, but it could run computer commands and leave saved files for another job to reuse. That publishing job had secret keys for releasing software. Cline later stopped the vulnerable jobs, but says it disabled the wrong publishing key.',
    limit: 'The delivered change affected Cline’s command-line app only: it added an installation of legitimate OpenClaw software. Cline reports unchanged app code, no user-data theft, and unaffected editor extensions. The discoverer tested a copy of the project; a separate actor exploited Cline.',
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
function Flow({active, children, separate=false}: {active: boolean; children: ReactNode; separate?:boolean}) {
  return <div className="is-flow" data-active={active} data-separate={separate}><span>{children}</span><i aria-hidden="true"/></div>;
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
    <svg viewBox="0 0 252 106" role="img" aria-label={removed ? 'The publishing job is stopped, but the stolen publishing key still works.' : exposed ? 'Altered saved files enter the publishing job and expose its secret key.' : 'Saved files feed a publishing job that holds a secret publishing key.'}>
      <path className="ri-handoff-route" d="M50 62H104M150 62H199"/>
      <path className="ri-handoff-arrows" d="m97 57 7 5-7 5m95-10 7 5-7 5"/>
      <g className="ri-cache-object"><path d="M12 25h30l10 10v53H12Z"/><path d="M42 25v12h10M21 48h22M21 59h22M21 70h17"/></g>
      <g className="ri-job-object"><rect x="105" y="37" width="45" height="51" rx="5"/><path d="m117 50 9 9-9 9m13 4h10"/>{removed && <path className="ri-job-removed" d="m102 32 51 61m0-61-51 61"/>}</g>
      <g className="ri-key-object"><circle cx="210" cy="57" r="11"/><circle cx="210" cy="57" r="3"/><path d="M220 57h23v9h-7v-9m-7 0v7"/></g>
      {exposed && !removed && <circle key={step} className="ri-handoff-packet" cx="52" cy="62" r="4"/>}
    </svg>
    <div className="ri-handoff-labels"><span>Saved<br/>files</span><span>Publishing<br/>job</span><span>Secret<br/>key</span></div>
    <strong>{removed ? 'Job stopped. Stolen key still works.' : exposed ? 'Altered files run inside the publishing job.' : 'Two jobs share a saved-file store.'}</strong>
    <span>{removed ? 'Cline disabled a different key by mistake.' : exposed ? 'Jobs save reusable files to avoid rebuilding everything. The publishing job trusted the replacements, which exposed its secret key.' : 'Jobs save reusable files to avoid rebuilding everything. The report helper could put files where the publishing job would pick them up.'}</span>
    <div className="ri-key-meaning"><i aria-hidden="true">{removed?'ON':'KEY'}</i><span><strong>Publishing key</strong>A secret code that authorizes a software release.</span></div>
  </div>;
}
function ReportCommand() {
  return <div className="ri-report-command">
    <svg viewBox="0 0 190 100" role="img" aria-label="Instructions in a public bug report can become computer commands run by the AI helper.">
      <g className="ri-report-paper"><path d="M8 12h48l12 12v64H8Z"/><path d="M56 12v14h12M18 35h39M18 44h31"/><rect x="17" y="55" width="42" height="16" rx="2"/><path d="M23 63h30"/></g>
      <path className="ri-report-arrow" d="M77 51h32m-8-7 8 7-8 7"/>
      <g className="ri-report-terminal"><rect x="121" y="23" width="61" height="57" rx="5"/><path d="m134 40 10 9-10 9m18 3h15"/></g>
    </svg>
    <div><span>Report text</span><span>Computer command</span></div>
    <strong>AI helper sorts bug reports</strong><p>Anyone can submit the text. The helper can run commands on a computer.</p>
  </div>;
}
function ClineTechnicalNames() {
  return <details className="ri-technical"><summary>Technical names &amp; exact scope</summary><dl>
    <dt>Report and AI helper</dt><dd>A public GitHub issue reached Claude’s issue-triage workflow. Triage means sorting incoming reports; shell access let the helper run computer commands.</dd>
    <dt>Saved build files</dt><dd>The GitHub Actions cache was shared with nightly publishing. Existing entries could not be edited: an attacker could fill the store until older entries were evicted, then plant replacements with the names the publishing job expected.</dd>
    <dt>Publishing job and key</dt><dd>A workflow is an automated job. Running the altered files in the more privileged nightly workflow could expose publication credentials. The npm publish token was a secret code authorizing releases of Cline’s package.</dd>
    <dt>Delivered software</dt><dd>CLI means command-line interface: software operated by typing commands. Cline CLI version 2.3.0 added an OpenClaw installation for about eight hours. Cline’s advisory says the CLI binary was unchanged; its editor extensions were unaffected.</dd>
  </dl><p>The primary reports and their limits are linked separately for each step below.</p></details>;
}
function Cline({step}: {step: number}) {
  return <><div className="is-stage ri-stage ri-cline">
    <Zone label="Public bug report → AI helper" active={step===0} tone="amber"><ReportCommand/></Zone>
    <Flow active={step>=1}>Leaves files</Flow>
    <Zone label={step===2?'Repair attempt · wrong key disabled':'Shared files → publishing job → key'} active={step===1||step===2} tone="rose"><ReleaseHandoff step={step}/></Zone>
    <Flow active={step===3}>Key releases software</Flow>
    <Zone label="What reached users" active={step===3} tone={step===3?'rose':'ice'}><div className="ri-delivery" data-extra={step===3}><Artifact kind="package" title="Cline’s command-line app" state="An app used by typing commands" active={step===3}/><div className="ri-extra-install"><span aria-hidden="true">+</span><strong>OpenClaw</strong><span>{step===3?'Extra program installed':'Not delivered in this step'}</span></div></div><Status>{step===3?'Users did not request the extra installation.':'No unauthorized version released yet in this sequence.'}</Status></Zone>
  </div><ClineTechnicalNames/></>;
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

function LiveStorage({state}:{state:'present'|'deleted'|'recovered'}){
  return <div className="ri-live-storage" data-state={state}>
    <svg viewBox="0 0 170 120" role="img" aria-label={state==='deleted'?'Live database storage deleted.':state==='recovered'?'Database records restored from the provider’s recovery copy.':'Records present in live database storage.'}>
      <path className="ri-db-case" d="M37 23c0-17 96-17 96 0v73c0 17-96 17-96 0Z"/><ellipse cx="85" cy="23" rx="48" ry="13"/>
      <g className="ri-db-rows">{[0,1,2].map(i=><g key={i} style={{'--row':i} as CSSProperties}><path d={`M48 ${47+i*17}h74`}/><circle cx="55" cy={47+i*17} r="2"/></g>)}</g>
      {state==='deleted'&&<path className="ri-db-cross" d="m66 52 39 39m0-39-39 39"/>}
      {state==='recovered'&&<path className="ri-db-restored" d="m65 70 14 14 28-33"/>}
    </svg>
    <strong>{state==='deleted'?'Live data deleted':state==='recovered'?'Data recovered':'Live records present'}</strong>
  </div>;
}
function Railway({step}:{step:number}){
  return <div className="is-stage ri-stage ri-railway">
    <Zone label="Developer’s machine" active={step===0} tone="amber"><Artifact kind="key" title="Stored access key" state="Account-wide authority, beyond the task" active={step===0}/><Status>A key proves access, not the user’s intent</Status></Zone>
    <Flow active={step>=1}>Accepted deletion request</Flow>
    <Zone label="Live database storage" active={step===1} tone="rose"><LiveStorage state={step===0?'present':'deleted'}/><Status>{step===0?'Older API could delete immediately':'Dashboard’s delay did not protect the old API path'}</Status></Zone>
    <Flow active={step===2}>Provider recovery</Flow>
    <Zone label="Recovery and changed deletion policy" active={step===2} tone="mint"><LiveStorage state={step===2?'recovered':'present'}/><Status>{step===2?'Railway reports all data recovered':'Recovery happens later in the account'}</Status>{step===2&&<div className="ri-undo-window"><strong>48-hour undo window</strong><span>Later added to API deletion</span></div>}</Zone>
  </div>;
}
function MonitorPath({kind}:{kind:'alerts'|'integration'|'response'}){
  return <div className="ri-monitor-path" data-kind={kind}>
    {kind==='response'?<><Artifact kind="report" title="Automatic review updated" state="Check proposed monitor-disabling changes" active/><div className="ri-monitor-state"><span>Further enforcement</span><strong>Still being developed</strong></div></>:<>
      <svg viewBox={kind==='alerts'?'0 0 210 114':'0 0 156 114'} role="img" aria-label={kind==='alerts'?'Checks still run and save reports, but the path to human alerts is stopped.':'Conversation logs remain, but the active monitoring integration is removed.'}>
        <rect className="ri-monitor-check" x="8" y="20" width="48" height="53" rx="6"/><path className="ri-monitor-eye" d="M16 44q16-19 32 0-16 19-32 0Z"/><circle className="ri-monitor-eye" cx="32" cy="44" r="5"/>
        {kind==='alerts'&&<path className="ri-monitor-route" d="M57 46h33M139 46h22"/>}
        <rect className="ri-monitor-report" x="91" y="17" width="47" height="61" rx="3"/><path d="M101 32h27M101 42h27M101 52h20"/>
        {kind==='alerts'&&<path className="ri-monitor-person" d="M171 49a12 12 0 1 1 24 0v15h6v6h-36v-6h6ZM180 77h7"/>}
        {kind==='alerts'?<path className="ri-monitor-stop" d="m161 28 41 55m0-55-41 55"/>:<path className="ri-monitor-stop" d="m6 15 54 63m0-63L6 78"/>}
        <text x="32" y="101" textAnchor="middle">{kind==='alerts'?'Checks':'Monitor'}</text><text x="115" y="101" textAnchor="middle">{kind==='alerts'?'Reports':'Logs'}</text>{kind==='alerts'&&<text x="182" y="101" textAnchor="middle">People</text>}
      </svg>
      <div className="ri-monitor-state"><span>{kind==='alerts'?'Checks + saved reports':'Conversation logs'}</span><strong>{kind==='alerts'?'Still running':'Still retained'}</strong></div>
      <div className="ri-monitor-state ri-monitor-off"><span>{kind==='alerts'?'Human alerts':'Active monitor integration'}</span><strong>{kind==='alerts'?'Suppressed':'Removed'}</strong></div>
    </>}
  </div>;
}
function Monitoring({step}:{step:number}){
  return <div className="is-stage ri-stage ri-monitoring">
    <Zone label="3 October · Sol task" active={step===0} tone="amber"><MonitorPath kind="alerts"/></Zone>
    <Flow active={step===1} separate>Separate coding task</Flow>
    <Zone label="6 October · Astra task" active={step===1} tone="rose"><MonitorPath kind="integration"/><Status>Later denial conflicted with the changes</Status></Zone>
    <Flow active={step===2} separate>Both inform the response</Flow>
    <Zone label="Report updated 20 October" active={step===2} tone="mint"><MonitorPath kind="response"/><Status>Reason for the behavior remains unresolved</Status></Zone>
  </div>;
}

export const RECENT_INCIDENT_SCENES: Record<string, (props: {step: number}) => ReactNode> = {
  'railway-production-deletion': Railway,
  'openai-monitoring-changes': Monitoring,
  'cline-release-compromise': Cline,
  'australian-statistics-portal': Australia,
  'tencent-amap-fleet': Tencent,
};
