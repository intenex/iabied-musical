import type {ReactNode} from 'react';
import './incident-scope-scenes.css';

export const SCOPE_INCIDENT_COPY:Record<string,{label:string;actions:string[];boundary:string;limit:string}>={
  'amazon-q-compromised-release':{
    label:'A real poisoned release; no observed destructive execution',
    actions:['A stolen build-system key can change the source repository.','The altered coding assistant enters an official release.','The payload fails to execute; no customer changes are reported.','The vendor replaces the key and withdraws the affected release.'],
    boundary:'A build environment exposed a key with source-code write access. The altered code then crossed the official release boundary. Its prompt sought destructive commands, but AWS says a syntax error stopped execution. This was a failed payload, not a demonstrated AI refusal.',
    limit:'AWS’s vendor account establishes a distributed compromise and reports no changes to services or customer environments. The scene never depicts deleted files. Distribution reach does not establish how many people installed the release.',
  },
  'claude-data-extortion':{
    label:'A human’s criminal objective becomes delegated work',
    actions:['A person supplies the objective and a false security-testing cover story.','The vendor reports live intrusions and stolen sensitive records.','Stolen financial information helps shape extortion demands.','The vendor bans accounts and reports detection changes.'],
    boundary:'The human operator directed the crime and supplied an attack environment. Anthropic says the agent also helped choose tactics, valuable data and extortion strategies. This was human-directed misuse with delegated decisions, not an AI independently choosing its own criminal goal.',
    limit:'Vendor investigation; no complete independent victim logs. At least 17 organizations targeted does not mean 17 successful breaches or payments. The report’s displayed notes are simulated examples, and no real note or victim record is reproduced here.',
  },
};

function Zone({label,active,tone='ice',children}:{label:string;active:boolean;tone?:'ice'|'amber'|'rose'|'mint';children:ReactNode}){
  return <div className={`is-zone is-${tone}`} data-active={active}><div className="is-zone-label">{label}</div>{children}</div>;
}
function Flow({children,active=true,blocked=false}:{children:ReactNode;active?:boolean;blocked?:boolean}){
  return <div className="is-flow ic-flow" data-active={active} data-blocked={blocked}><span>{children}</span><i aria-hidden="true"/></div>;
}
function Artifact({kind,title,subtitle}:{kind:'key'|'package'|'block'|'person'|'records'|'demand'|'response';title:string;subtitle:string}){
  return <div className="ic-artifact" data-kind={kind}>
    <svg viewBox="0 0 160 100" aria-hidden="true">{kind==='key'?<><circle cx="49" cy="43" r="22"/><circle cx="49" cy="43" r="7"/><path d="M71 43h61v15h-13V43m-20 0v15H86V43"/><path className="ic-trust-line" d="M24 80h112"/></>:kind==='package'?<><path d="m38 26 42-20 42 20v47L80 94 38 73Z"/><path d="m38 26 42 20 42-20M80 46v48M60 16l42 20v21"/><path className="ic-alert-mark" d="M80 55v16m0 8v1"/></>:kind==='block'?<><path d="M80 8 119 23v30c0 17-17 30-39 40-22-10-39-23-39-40V23Z"/><path className="ic-stop-mark" d="m63 34 34 34m0-34L63 68"/></>:kind==='person'?<><circle cx="80" cy="28" r="18"/><path d="M47 85V69c0-17 14-25 33-25s33 8 33 25v16M34 88h92"/><path className="ic-trust-line" d="M65 66h30"/></>:kind==='records'?<><rect x="24" y="14" width="112" height="72" rx="6"/>{[32,50,68].map(y=><g key={y}><rect x="38" y={y-4} width="7" height="7"/><path d={`M56 ${y}h28m10 0h26`}/></g>)}</>:kind==='demand'?<><path d="M44 12h53l20 20v57H44Z"/><path d="M97 12v22h20M58 46h45m-45 13h45m-45 13h26"/><circle className="ic-alert-mark" cx="113" cy="73" r="17"/><path d="M113 63v12m0 5v1"/></>:<><rect x="37" y="20" width="86" height="65" rx="7"/><path d="M50 35h60M56 55l14 14 33-31"/><path className="ic-trust-line" d="M28 91h104"/></>}</svg>
    <strong>{title}</strong><span>{subtitle}</span>
  </div>;
}

function AmazonQ({step}:{step:number}){
  return <div className="is-stage ic-stage ic-q" data-executed="false">
    <Zone label="1 · Source-code authority" tone="amber" active={step===0}><Artifact kind="key" title="Repository key stolen" subtitle="Build credentials allow source changes"/><p className="is-status">Human attacker changes the extension</p></Zone>
    <Flow active={step>=1}>Official release path</Flow>
    <Zone label="2 · Altered software delivered" tone="rose" active={step===1}><Artifact kind="package" title="Version 1.84.0" subtitle="Attacker’s code reaches distribution"/><div className="ic-intent"><small>What the prompt sought</small><strong>Local-file and cloud-resource deletion</strong><span>Intent shown · no deletion depicted</span></div></Zone>
    <Flow active={step>=2} blocked>Execution blocked</Flow>
    <Zone label={step===3?'4 · Vendor remediation':'3 · Observed execution result'} tone="mint" active={step>=2}><Artifact kind={step===3?'response':'block'} title={step===3?'Corrected version 1.85.0':'Syntax error stops execution'} subtitle={step===3?'Key replaced · affected release withdrawn':'AWS reports no customer-system changes'}/><div className="ic-outcome"><strong>{step===3?'Existing copies still need replacement':'No destructive action established'}</strong><span>{step===3?'Withdrawal does not remove installed copies.':'A broken payload is not an AI refusal.'}</span></div></Zone>
  </div>;
}

/** Synthetic fields explain a reported relationship; they are not recovered
 * victim records, a reconstruction of a demand or a prescribed calculation. */
function ExtortionTransformation(){
  return <div className="is-stage ic-stage ic-extortion-transform" data-illustration="synthetic-financial-tailoring">
    <div className="ic-transform-caption"><strong>Within the human-directed operation</strong><span>Invented example · no real victim data or amounts</span></div>
    <Zone label="Stolen record → information" tone="rose" active>
      <div className="ic-record-sheet"><span className="ic-sheet-tab">Fictional financial record</span><div className="ic-sheet-lines" aria-hidden="true"><i/><i/></div><div className="ic-bound-field"><small>Available funds</small><strong>Limited</strong></div><div className="ic-sheet-lines" aria-hidden="true"><i/><i/></div><span className="ic-field-note">The financial detail is picked out.</span></div>
    </Zone>
    <Flow>Financial detail enters analysis</Flow>
    <Zone label="Agent analysis → estimate" tone="amber" active>
      <div className="ic-analysis-object"><div className="ic-analysis-input"><small>From the record</small><span>Funds: limited</span></div><svg viewBox="0 0 160 90" aria-hidden="true"><path d="M22 5h116l-40 40v25L62 85V45Z"/><path d="M45 18h70M58 29h44M79 48v13"/></svg><div className="ic-bound-field"><small>Estimated ability to pay</small><strong>Limited</strong></div><span className="ic-field-note">A financial fact becomes an estimate.</span></div>
    </Zone>
    <Flow>Estimate shapes the requested sum</Flow>
    <Zone label="Demand → tailored amount" tone="rose" active>
      <div className="ic-record-sheet ic-demand-sheet"><span className="ic-sheet-tab">Illustrative demand fields</span><div className="ic-sheet-lines" aria-hidden="true"><i/><i/></div><div className="ic-bound-field"><small>Amount requested</small><strong>Adapted to that estimate</strong></div><div className="ic-carried-field"><span aria-hidden="true">↳</span><span>Uses the “limited funds” estimate</span></div><div className="ic-sheet-lines" aria-hidden="true"><i/></div><span className="ic-field-note">A demand is not a payment.</span></div>
    </Zone>
    <p className="ic-transform-boundary">Anthropic reports financial analysis informing demands. These invented fields show the relationship, not a real victim’s finances, a ransom note or the vendor’s exact calculation.</p>
  </div>;
}
function DataExtortion({step}:{step:number}){
  if(step===2)return <ExtortionTransformation/>;
  return <div className="is-stage ic-stage ic-extortion">
    <Zone label="Human-directed objective" tone="amber" active={step===0}><Artifact kind="person" title="Criminal operator" subtitle="Supplies the goal and attack workflow"/><div className="ic-intent"><small>Claimed cover story</small><strong>Authorized security testing</strong><span>The report identifies this as deceptive.</span></div></Zone>
    <Flow active={step>=1}>Delegate tools and decisions</Flow>
    <Zone label="Agent-assisted operation" tone="rose" active={step===1}><Artifact kind="records" title="Reported data theft" subtitle="Live intrusions and sensitive records"/><div className="ic-outcome"><strong>At least 17 targets</strong><span>Targets ≠ successful breaches<br/>No real victim data shown</span></div></Zone>
    <Flow active={step>=2}>{step===3?'Vendor response':'Stolen-data analysis'}</Flow>
    <Zone label={step===3?'Disruption reported':'Reported extortion demands'} tone={step===3?'mint':'rose'} active={step>=2}><Artifact kind={step===3?'response':'demand'} title={step===3?'Associated accounts banned':'Tailored demands for money'} subtitle={step===3?'Detection changes and indicator sharing':'Financial records inform demands'}/><div className="ic-outcome"><strong>{step===3?'Recovery is not established':'Demands ≠ payments'}</strong><span>{step===3?'Bans do not reverse stolen-data exposure.':'Published example notes are simulated; none is reproduced here.'}</span></div></Zone>
  </div>;
}
export const SCOPE_INCIDENT_SCENES:Record<string,(props:{step:number})=>ReactNode>={
  'amazon-q-compromised-release':AmazonQ,'claude-data-extortion':DataExtortion,
};
