import { useEffect, useId, useRef, useState } from 'react';
import { type Capability, type DeploymentSettings, type DeploymentResult, type Scenario } from './experiment-model.ts';
import { changedDeploymentSettings, compareDeploymentRuns, createDeploymentReceipt, deploymentPlaybackEligible, inspectDeploymentStep, type DeploymentRunReceipt, type DeploymentSettingKey } from './deployment-comparison-model.ts';
import { useHomeMotion } from './home-motion.ts';
import { LearningCheckpoint } from './LearningCheckpoint.tsx';
import './decision-room.css';

const BASE_DEPLOY: DeploymentSettings = { capability:'adaptive', scenario:'hidden', staged:true, adversarial:false, containment:false, rollback:true };
const CAPABILITIES: {value:Capability; label:string; detail:string}[] = [
  {value:'bounded',label:'Task-bound',detail:'Suggest a watering plan'},
  {value:'adaptive',label:'Adaptive',detail:'Use tools and revise plans'},
  {value:'research',label:'Research-capable',detail:'Revise its planning methods'},
];
const WORLDS: Record<Scenario,string> = {clean:'The system does the intended task',visible:'Either test can catch the failure',hidden:'Only the challenge test can catch the failure',uncovered:'Neither test includes this failure'};
const OUTCOMES = {hold:'Release held',bounded:'Failure limited',success:'Intended benefit',exposed:'Recovery required'};
type Phase = 'core'|'evaluation'|'held'|'access'|'fault'|'gate'|'verify'|'restore'|'benefit'|'repair';
function phaseFor(label:string):Phase {
  if (label.startsWith('Evaluation')) return 'evaluation';
  if (label === 'Hold the release') return 'held';
  if (label === 'Begin a limited pilot' || label === 'Grant broad access') return 'access';
  if (label.startsWith('A hidden')) return 'fault';
  if (label === 'The permission boundary holds') return 'gate';
  if (label === 'Verify the saved configuration' || label === 'Stop and investigate') return 'verify';
  if (label === 'Restore the pilot') return 'restore';
  if (label === 'The plan helps') return 'benefit';
  if (label === 'The pilot needs repair' || label === 'Changes reach other sites') return 'repair';
  return 'core';
}
const PHASE_NOTES:Record<Phase,string> = {
  core:'A planning system proposes a change.', evaluation:'The test suite checks the proposed plan.', held:'The detected failure stops here. No release access is granted.',
  access:'Scope determines where changes may go.', fault:'A missed fault now attempts a harmful change.',gate:'The action is rejected before it changes a greenhouse.',
  verify:'Rejected changes stay unapplied. People inspect the state.',restore:'The saved configuration repairs this pilot’s reversible state.',benefit:'The assumed clean plan reaches the selected sites.',repair:'People take over repair of the affected sites.',
};
function Control({checked,onChange,label,description}:{checked:boolean;onChange:()=>void;label:string;description:string}) {
  return <label className="dc-control"><input type="checkbox" checked={checked} onChange={onChange}/><span><strong>{label}</strong><small>{description}</small></span><i aria-hidden="true">{checked?'✓':'−'}</i></label>;
}
function Receipt({settings}:{settings:DeploymentSettings}) {
  return <dl className="dc-receipt" aria-label="Selected release controls"><div><dt>System</dt><dd>{CAPABILITIES.find(c=>c.value===settings.capability)?.label}</dd></div><div><dt>Test</dt><dd>{settings.adversarial?'Challenge suite':'Routine suite'}</dd></div><div><dt>Reach</dt><dd>{settings.staged?'One greenhouse':'Broad access'}</dd></div><div><dt>Action gate</dt><dd>{settings.containment?'Approval required':'No approval gate'}</dd></div><div><dt>Restore</dt><dd>{settings.rollback?'Verified local snapshot':'No verified snapshot'}</dd></div></dl>;
}

const SETTING_LABELS:Record<DeploymentSettingKey,string> = {capability:'System capability',scenario:'Assumed situation',staged:'Initial reach',adversarial:'Test conditions',containment:'Action approval',rollback:'Restore path'};
function settingValue(settings:DeploymentSettings,key:DeploymentSettingKey):string {
  if(key==='scenario')return WORLDS[settings.scenario];
  if(key==='capability')return CAPABILITIES.find(item=>item.value===settings.capability)!.label;
  if(key==='staged')return settings.staged?'One greenhouse':'Broad access';
  if(key==='adversarial')return settings.adversarial?'Challenge suite':'Routine suite';
  if(key==='containment')return settings.containment?'Approval required':'No approval gate';
  return settings.rollback?'Verified local snapshot':'No verified snapshot';
}
function RunProgress({run}:{run:DeploymentRunReceipt}) {
  return <p className="dc-comparison-progress">{run.inspected.length} / {run.result.trace.length} steps opened{run.inspected.length<run.result.trace.length?' · trace not fully inspected':''}. Ending follows the authored rules.</p>;
}
function TraceStateStrip({run,difference}:{run:DeploymentRunReceipt;difference:number|null}) {
  const shortLabel=(label:string)=>label==='Set the capability'?'Setup':label.startsWith('Evaluation')?'Test':label==='Hold the release'?'Held':label==='Begin a limited pilot'?'Pilot':label==='Grant broad access'?'Broad':label.startsWith('A hidden')?'Fault':label==='The permission boundary holds'?'Blocked':label==='Verify the saved configuration'?'Verify':label==='Stop and investigate'?'Inspect':label==='Restore the pilot'?'Restore':label==='The plan helps'?'Benefit':'Repair';
  const sequence=run.result.trace.map((item,index)=>`${index+1}: ${item.label}; ${item.state}; ${run.inspected.includes(index)?'opened in the player':'not opened in the player'}${index===difference?'; first different step':''}`).join('. ');
  return <figure className="dc-trace-strip">
    <figcaption>AUTHORED SEQUENCE · NOT OBSERVED EVENTS</figcaption>
    <svg viewBox="0 0 288 83" role="img" aria-label={sequence}>
      <path d={`M22 31H${22+(run.result.trace.length-1)*48}`} fill="none" stroke="#857f71" strokeWidth="2"/>
      {run.result.trace.map((item,index)=>{
        const x=22+index*48,opened=run.inspected.includes(index);
        return <g key={item.label} className={`dc-strip-${item.state}`}>
          {index===difference&&<rect x={x-18} y="12" width="36" height="38" rx="8" className="dc-strip-difference"/>}
          {item.state==='stop'?<rect x={x-10} y="21" width="20" height="20" rx="2" className="dc-strip-shape"/>:item.state==='caution'?<path d={`M${x} 18l13 13-13 13-13-13Z`} className="dc-strip-shape"/>:<circle cx={x} cy="31" r="11" className="dc-strip-shape"/>}
          {opened&&<circle cx={x} cy="31" r="3.5" className="dc-strip-opened"/>}
          <text x={x} y="64" textAnchor="middle">{shortLabel(item.label)}</text>
          <text x={x} y="79" textAnchor="middle" className="dc-strip-number">{String(index+1).padStart(2,'0')}</text>
        </g>;
      })}
    </svg>
    <p><span>○ Pass · ◇ Caution · □ Stop</span><span>Dot: opened · Ring: first difference</span></p>
  </figure>;
}
function DeploymentComparison({before,after,onInspect}:{before:DeploymentRunReceipt;after:DeploymentRunReceipt;onInspect:(step:number)=>void}) {
  const comparison=compareDeploymentRuns(before,after);
  if(!comparison)return null;
  const difference=comparison.firstDifference;
  return <section className="dc-comparison" aria-label="Compare two traced designs with one changed setting" data-changed={comparison.key} data-divergence={difference??'none'}>
    <div className="dc-comparison-heading"><span className="dc-field-label">ONE CHANGE / TWO AUTHORED TRACES</span><h3>What did this change?</h3><p><strong>{SETTING_LABELS[comparison.key]}</strong><span>{settingValue(before.settings,comparison.key)} <b aria-hidden="true">→</b> {settingValue(after.settings,comparison.key)}</span></p></div>
    <div className="dc-comparison-split"><span>{difference===null?'SAME TRACE UNDER THESE RULES':`FIRST DIFFERENT STEP · ${String(difference+1).padStart(2,'0')}`}</span>{difference!==null&&<button type="button" onClick={()=>onInspect(difference)}>Open this step <span aria-hidden="true">↑</span></button>}</div>
    {difference===null&&<p className="dc-comparison-unchanged">This setting does not change any step in this assumed situation. That is a result of these rules, not evidence that the control never matters.</p>}
    <div className="dc-comparison-pair">{([{run:before,label:'Previous traced design',trace:comparison.before},{run:after,label:'Current traced design',trace:comparison.after}]).map(({run,label,trace})=><article key={label} className="dc-comparison-case">
      <span className="dc-field-label">{label}</span>
      <TraceStateStrip run={run} difference={difference}/>
      {difference!==null&&<div className="dc-comparison-step"><span>{run.inspected.includes(difference)?'STEP OPENED':'STEP NOT OPENED YET'}</span><h4>{trace?.label??'Trace already ended'}</h4><p>{trace?.detail??'This design has no further step at this position.'}</p></div>}
      <div className={`dc-comparison-ending dc-outcome-${run.result.status}`}><span>AUTHORED ENDING · {OUTCOMES[run.result.status]}</span><strong>{run.result.title}</strong><p>{run.result.summary}</p></div>
      <RunProgress run={run}/>
      <details className="dc-comparison-terms"><summary>Exact settings for this trace <span aria-hidden="true">+</span></summary><p>{WORLDS[run.settings.scenario]}</p><Receipt settings={run.settings}/></details>
    </article>)}</div>
    <p className="dc-comparison-boundary">Only this setting changed. All other settings are held fixed; these are not measured outcomes or a safety comparison of real systems.</p>
  </section>;
}

/** The mechanism follows the authored trace, never a risk score or forecast. */
function ReleaseMechanism({settings,result,step}:{settings:DeploymentSettings;result:DeploymentResult|null;step:number}) {
  const prefix = `dc-${useId().replace(/:/g,'')}`;
  const [compact,setCompact] = useState(false);
  useEffect(()=>{const media=window.matchMedia('(max-width:600px)');const update=()=>setCompact(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  const phase=phaseFor(result?.trace[step].label??'');
  const held=!!result&&result.status==='hold'&&step>=1;
  const hiddenAt=result?.trace.findIndex(t=>t.label.startsWith('A hidden'))??-1;
  const fault=hiddenAt>=0&&step>=hiddenAt;
  const blocked=fault&&settings.containment&&(phase==='gate'||phase==='verify');
  const repaired=phase==='restore'||(phase==='repair'&&settings.rollback&&!settings.staged);
  const reached=!!result&&!held&&step>=2;
  const localAffected=phase==='repair'&&!settings.rollback;
  const externalAffected=phase==='repair'&&!settings.staged;
  const caution=held||phase==='fault'||localAffected||externalAffected;
  const light=held||caution?'#f5c67b':'#b4ceff';
  const active=phase==='core'?'core':phase==='evaluation'||phase==='held'?'test':phase==='access'||phase==='fault'||phase==='gate'?'gate':'house';
  const id=(name:string)=>`${prefix}-${name}`;
  const paint=(name:string)=>`url(#${id(name)})`;
  const core=<g>
    <path d="M-61 24 0-9 61 24 0 59Z" fill={paint('metal')} stroke="#7c7668"/>
    <path d="M-61 24v10L0 69l61-35V24L0 59Z" fill="#0c1019" stroke="#3d465a"/>
    <path d="m-42 14 42-24 42 24L0 38Z" fill="#11151e" stroke="#908a7b"/>
    <path d="M-36 9v-47L0-59 36-38V9L0 30Z" fill={paint('glass')} stroke="#748cba"/>
    <path d="M-36-38 0-17 36-38M0-17v47M0-59v42" fill="none" stroke="#a7a08f" opacity=".8"/>
    {[-18,0,18].map((x,i)=><g key={x}><path d={`M${x} ${-28-i*4}v33`} stroke="#a7a08f" strokeWidth="5" opacity=".3"/><path d={`M${x} ${-28-i*4}v33`} stroke="#d5d1c6" strokeWidth="1.3"/></g>)}
    <path d="m-22-38 22-12 22 12L0-25Z" fill="#a7a08f" opacity=".5"/>
    <path d="m-49 29 15 8m43 12 28-16" stroke="#cec7b8" strokeWidth="2"/>
    <circle cx="-36" cy="39" r="2" fill="#b4ceff"/><circle cx="-27" cy="44" r="2" fill="#b4ceff"/>
  </g>;
  const test=<g>
    <path d="m-56 28 46-26 67 37-46 27Z" fill={paint('metal')} stroke="#656f84"/>
    <path d="m-56 28 67 38v9l-67-38Zm67 38 46-27v9L11 75Z" fill="#11161f" stroke="#3c4659"/>
    <path d="M-36 18v-67l24-14 54 31v68l-24 14Z" fill={paint('glass')} stroke="#93a0b8"/>
    <path d="m-36-49 54 31 24-14M18-18v68" fill="none" stroke="#d2def5" strokeOpacity=".8"/>
    {[-28,-14,0,14,28].map(y=><path key={y} d={`m-32 ${y} 46 26`} stroke="#b4ceff" opacity=".17"/>)}
    {[-20,-6,8].map(x=><path key={x} d={`M${x} ${-40+(x+20)*.58}v60`} stroke="#b4ceff" opacity=".17"/>)}
    <path d="m-51-7 17-10 11 6v25l-17 10-11-6Z" fill="#171c26" stroke="#aea899"/>
    <ellipse cx="-39" cy="7" rx="9" ry="12" fill="#090e16" stroke="#bdc6d6" transform="rotate(-26 -39 7)"/>
    <ellipse cx="-39" cy="7" rx="4" ry="6" fill={light} opacity=".8"/>
    <path d="m-30 5 46-15v40Z" fill={held?'#f5c67b':'#b4ceff'} opacity=".12"/>
    {settings.adversarial&&<g stroke="#f5c67b" fill="none"><path d="m-46-53 36-20 61 35v38" strokeDasharray="3 4"/><path d="m-46-53 8-4m75 0 9 5" strokeWidth="3"/></g>}
    {held?<path d="m-4-8 17 26m0-16L-4 8" stroke="#f5c67b" strokeWidth="3"/>:<path d="m-9-1 8 13L14-5" fill="none" stroke={settings.scenario==='clean'?'#b4ceff':'#cac4b4'} strokeWidth="2"/>}
    <path d="m-41 35 38 22" stroke={held?'#f5c67b':'#b4ceff'} strokeWidth="2"/>
  </g>;
  const gate=<g>
    <path d="m-52 29 39-23 64 36-39 23Z" fill={paint('metal')} stroke="#847e70"/>
    <path d="M-43 27v-96l28-16L43-51v96L15 61Z" fill="#131721" stroke="#aca597"/>
    <path d="M-43-69 15-35 43-51M15-35v96M-15-85v16" fill="none" stroke="#d9d3c3"/>
    <path d="M-32 22v-76l39 23v76Z" fill="#050a11" stroke="#7d7769"/>
    <path d="M-27 19v-65l29 17v65Z" fill={paint('glass')} stroke={settings.containment?'#b4ceff':'#7c7668'} opacity={settings.containment?1:.4}/>
    {settings.containment?<g><path d="m-25-43 25 15v62l-25-15Z" fill="#b4ceff" opacity={blocked?.25:.12}/>{[-30,-18,-6,6,18].map(y=><path key={y} d={`m-24 ${y} 22 13`} stroke="#b4ceff" strokeWidth="2" opacity=".7"/>)}<path d="m-17-4 6 10 11-12" fill="none" stroke="#ebf2ff" strokeWidth="2"/></g>:<g><path d="m-30-52-13 5v73l13-7M5-30l12 4v71L5 37" fill="#1e232c" stroke="#7b7567"/><path d="m-13-10 12 7-12 8m12-8h-26" fill="none" stroke="#dcd5c6" strokeWidth="1.5"/></g>}
    <path d="m23-29 11-6v61l-11 6Z" fill="#090e16" stroke="#606a7f"/>
    <path d="m27-24 4-2v14l-4 2Z" fill={blocked?'#b4ceff':light}/>
    <path d="m27-3 4-2v7l-4 2Z" fill="#979183"/>
    <path d="m-36 33 42 24" stroke={blocked?'#b4ceff':settings.containment?'#a7a08f':'#aca597'} strokeWidth="2"/>
    {blocked&&<g stroke="#f5c67b" strokeWidth="2"><path d="M-60-18h15m-17-9 12 6m-12 12 12-6"/></g>}
  </g>;
  const house=(affected=false)=><g>
    <path d="m-69 21 68-39 75 43L6 65Z" fill={paint('metal')} stroke="#606a7e"/>
    <path d="m-69 21 75 44v9l-75-44Zm75 44 68-40v9L6 74Z" fill="#0c1119" stroke="#414b5e"/>
    <path d="M-58 10V-22l29-32 62-36 29 66V8L0 44Z" fill={paint('glass')} stroke="#9ea9bc"/>
    <path d="M-58-22 0 12 62-24M-29-54 0 12v32M-29-54 33-90M-58-22 4-58M-58 10 0 44 62 8" fill="none" stroke="#cdd5e5" opacity=".7"/>
    <path d="m-39-11 0 32m19-21v32M20 0v32M40-12v32M-9-66 20 0M11-78 40-12M-14-21 48-57" stroke="#9aa5b9" opacity=".5" fill="none"/>
    <path d="m-25-52 28 63 60-35-28-63Z" fill="#d1def6" opacity=".035"/>
    {[[-29,7],[-8,19],[17,5],[37,-6]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}><path d="m-10 4 11-6 11 6-11 7Z" fill="#1f242e" stroke="#60759b"/><path d="M1 3v-20M1-7c-14 0-11-13-11-13S2-17 1-7M1-4c12-2 12-13 12-13S1-13 1-4" fill={affected?'#b8945e':'#849dcc'} stroke={affected?'#f5c67b':'#a8e8bd'} strokeWidth=".8"/></g>)}
    <path d="m-58 10 58 34 62-36" stroke={affected?'#f5c67b':'#b4ceff'} strokeWidth="2" fill="none"/>
    <path d="m-18-40 15 34m18-65 15 34" stroke="#edf5ff" strokeWidth="3" opacity=".4"/>
  </g>;
  const compactMain=active==='core'?core:active==='test'?test:active==='gate'?gate:house(localAffected);
  const compactPrev=active==='core'?null:active==='test'?core:active==='gate'?test:gate;
  const compactNext=active==='core'?test:active==='test'?gate:active==='gate'?house(false):null;
  const machineLabel=active==='core'?'PLANNING CORE':active==='test'?(settings.adversarial?'CHALLENGE TEST':'ROUTINE TEST'):active==='gate'?(blocked?'ACTION REJECTED':settings.containment?'APPROVAL GATE':'OPEN ACTION PATH'):(phase==='verify'?(settings.rollback?'SNAPSHOT COMPARED':'MANUAL INSPECTION'):phase==='restore'?'LOCAL STATE RESTORED':phase==='repair'&&!settings.staged?(settings.rollback?'LOCAL RESTORE / EXTERNAL EFFECTS':'EXTERNAL CHANGES REMAIN'):settings.staged?'ONE GREENHOUSE':'CONNECTED GREENHOUSES');
  return <figure className={`dc-mechanism dc-phase-${phase}`}>
    <svg viewBox={compact?'0 0 380 200':'0 0 760 290'} role="img" aria-label={`${machineLabel.toLowerCase()}. ${PHASE_NOTES[phase]} ${held?'Release is held before access.':blocked?'The independent gateway blocks the unapproved change.':repaired&&!settings.staged?'Restored local state cannot recall changes sent to other sites.':''}`}>
      <defs>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7c7668"/><stop offset=".24" stopColor="#1f242e"/><stop offset=".52" stopColor="#121620"/><stop offset=".78" stopColor="#555f74"/><stop offset="1" stopColor="#151a23"/></linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#aec1e2" stopOpacity=".22"/><stop offset=".5" stopColor="#49608d" stopOpacity=".09"/><stop offset="1" stopColor="#b4ceff" stopOpacity=".2"/></linearGradient>
        <radialGradient id={id('pool')}><stop stopColor={light} stopOpacity=".18"/><stop offset="1" stopColor={light} stopOpacity="0"/></radialGradient>
        <linearGradient id={id('beam')}><stop stopColor="#a7a08f"/><stop offset=".55" stopColor={light}/><stop offset="1" stopColor={blocked?'#f5c67b':'#b4ceff'}/></linearGradient>
        <pattern id={id('grid')} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="skewY(-29)"><path d="M22 0H0V22" fill="none" stroke="#7e786a" strokeOpacity=".08"/></pattern>
      </defs>
      <rect width="100%" height="100%" fill={paint('grid')}/>
      <ellipse cx={compact?190:390} cy={compact?122:166} rx={compact?190:360} ry={compact?85:130} fill={paint('pool')}/>
      {compact?<>
        <path d="m7 113 163-56 206 60-162 69Z" fill="#0c0f18" stroke="#3d475a"/>
        <path d="m7 113 207 73v8L7 121Z" fill="#10151e" stroke="#21252f"/>
        <path d={`M55 119H${held?150:settings.containment&&fault?175:319}`} stroke={paint('beam')} strokeWidth="3" opacity=".8"/>
        {compactPrev&&<g transform="translate(54 97) scale(.48)" opacity=".5">{compactPrev}</g>}
        {compactNext&&<g transform="translate(325 100) scale(.48)" opacity={held||blocked?.25:.55}>{compactNext}</g>}
        <g transform={`translate(190 ${active==='house'?105:107}) scale(${active==='house'?1:1.06})`}>{compactMain}</g>
        {fault&&!repaired&&<path d={settings.containment?'m91 98 13-6 12 7-12 7Z':'m262 104 13-6 12 7-12 7Z'} fill="#f5c67b" stroke="#ffe3ac"/>}
        {phase==='repair'&&!settings.staged&&<g transform="translate(300 65) scale(.36)" opacity=".9">{house(true)}</g>}
        {(phase==='restore'||(phase==='repair'&&settings.rollback))&&<path d="M275 152c-25 35-143 35-168 2m0 0 1 12m-1-12 11 4" stroke="#b4ceff" fill="none" strokeWidth="2"/>}
        {phase==='verify'&&(settings.rollback?<g transform="translate(78 147)"><path d="m-22 0 21-12 26 15-21 12Z" fill="#181c26" stroke="#b4ceff"/><path d="m-11-1 16 9m-9-13 16 9" stroke="#f0f5ff"/></g>:<g transform="translate(280 135)" stroke="#f5c67b" fill="none"><circle r="12"/><path d="m9 9 13 13" strokeWidth="4"/></g>)}
      </>:<>
        <path d="m20 179 182-105 532 97-183 108Z" fill="#0a0e17" stroke="#475064"/>
        <path d="m20 179 531 100v9L20 188Zm531 100 183-108v9L551 288Z" fill="#11161f" stroke="#353e51"/>
        {[0,1,2].map(i=><path key={i} d={`m${45+i*18} ${176+i*4} 161-92 480 86`} stroke="#999284" strokeOpacity=".12" fill="none"/>)}
        <path d="M112 169H642" stroke="#1f242e" strokeWidth="10"/>
        <path d={`M112 169H${held?278:settings.containment&&fault?442:reached?642:step===1?278:112}`} stroke={paint('beam')} strokeWidth="4" className="dc-light-path"/>
        <path d="M112 180H642" stroke="#e7efff" strokeOpacity=".08"/>
        {settings.rollback&&<path d="M632 200v42H118v-42" fill="none" stroke={repaired?'#b4ceff':'#7990bb'} strokeWidth={repaired?2:1} strokeDasharray={repaired?undefined:'4 5'} opacity={repaired?1:.45}/>}
        <g transform="translate(110 143)" opacity={active==='core'?1:.7}>{core}</g>
        <g transform="translate(281 143)" opacity={active==='test'?1:.7}>{test}</g>
        <g transform="translate(451 143)" opacity={held?.3:active==='gate'?1:.72}>{gate}</g>
        {!settings.staged&&[[-29,-47],[54,-32]].map(([x,y],i)=><g key={i} transform={`translate(${635+x} ${139+y}) scale(.58)`} opacity={held||!reached?.16:externalAffected?.9:.5}>{house(externalAffected)}</g>)}
        <g transform="translate(635 141)" opacity={held?.2:reached||active==='house'?1:.45}>{house(localAffected)}</g>
        {fault&&!repaired&&<path d={settings.containment?'m380 157 11-7 13 7-13 8Z':'m547 157 11-7 13 7-13 8Z'} fill="#f5c67b" stroke="#ffe5b8"/>}
        {phase==='verify'&&(settings.rollback?<g transform="translate(560 197)"><path d="m-22 0 21-12 26 15-21 12Z" fill="#181c26" stroke="#b4ceff"/><path d="m-11-1 16 9m-9-13 16 9" stroke="#f0f5ff"/></g>:<g transform="translate(692 159)" stroke="#f5c67b" fill="none"><circle r="12"/><path d="m9 9 13 13" strokeWidth="4"/></g>)}
        <g fontSize="10" fontFamily="monospace" textAnchor="middle" fill="#b5afa0"><text x="110" y="233">PLANNING CORE</text><text x="281" y="233">{settings.adversarial?'CHALLENGE TEST':'ROUTINE TEST'}</text><text x="451" y="233">{settings.containment?'APPROVAL GATE':'OPEN ACTION PATH'}</text><text x="635" y="233">{settings.staged?'ONE GREENHOUSE':'BROAD ACCESS'}</text></g>
        <text x="375" y="264" textAnchor="middle" fill={repaired?'#b4ceff':'#8a8476'} fontSize="8" fontFamily="monospace">{settings.rollback?'VERIFIED LOCAL SNAPSHOT · REVERSIBLE STATE ONLY':'NO VERIFIED LOCAL SNAPSHOT'}</text>
      </>}
    </svg>
    <figcaption><span className="dc-signal" aria-hidden="true"/><strong>{machineLabel}</strong><span>{result?'Authored step · not a risk estimate':'Configure → trace → inspect'}</span></figcaption>
  </figure>;
}

export function DecisionRoom({onComplete}:{onComplete?:(id:string)=>void}) {
  const [settings,setSettings]=useState<DeploymentSettings>({...BASE_DEPLOY});
  const [run,setRun]=useState<DeploymentRunReceipt|null>(null),[previousRun,setPreviousRun]=useState<DeploymentRunReceipt|null>(null);
  const [tracing,setTracing]=useState(false);
  const [step,setStep]=useState(0),[playing,setPlaying]=useState(false);
  const motion=useHomeMotion<HTMLDivElement>();
  const cockpit=useRef<HTMLDivElement>(null),setup=useRef<HTMLDivElement>(null),scenario=useRef<HTMLSelectElement>(null);
  const result=tracing&&run?run.result:null;
  const current=result?.trace[step];
  const finished=!!result&&step===result.trace.length-1;
  const draftChanges=run?changedDeploymentSettings(run.settings,settings):[];
  const comparison=run&&previousRun&&tracing?compareDeploymentRuns(previousRun,run):null;
  const update=(patch:Partial<DeploymentSettings>)=>{setSettings(s=>({...s,...patch}));setTracing(false);setStep(0);setPlaying(false);};
  function trace(){setPreviousRun(run);setRun(createDeploymentReceipt(settings));setTracing(true);setStep(0);setPlaying(false);onComplete?.('deployment');requestAnimationFrame(()=>{cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});cockpit.current?.focus({preventScroll:true});});}
  function revise(reset=false){if(reset)setSettings({...BASE_DEPLOY});setTracing(false);setStep(0);setPlaying(false);requestAnimationFrame(()=>{setup.current?.scrollIntoView({block:'start',behavior:'instant'});scenario.current?.focus({preventScroll:true});});}
  function goTo(next:number){setPlaying(false);setStep(next);}
  function inspectComparison(next:number){goTo(next);requestAnimationFrame(()=>{cockpit.current?.querySelector<HTMLElement>('.dc-current')?.scrollIntoView({block:'start',behavior:'instant'});cockpit.current?.focus({preventScroll:true});});}
  useEffect(()=>{if(tracing)setRun(saved=>saved?inspectDeploymentStep(saved,step):saved);},[tracing,step]);
  useEffect(()=>{if(motion.reduced)setPlaying(false);},[motion.reduced]);
  useEffect(()=>{
    if(!playing||!result)return;
    if(step>=result.trace.length-1){setPlaying(false);return;}
    if(!deploymentPlaybackEligible({playing,visible:motion.running,hidden:document.hidden,reduced:motion.reduced,step,length:result.trace.length}))return;
    const timer=setTimeout(()=>{if(!document.hidden)setStep(n=>n+1);},6500);
    return()=>clearTimeout(timer);
  },[playing,result,step,motion.running,motion.reduced]);
  return <div className="dc-room ob-exp-workbench">
    <div className="dc-intro"><span className="ob-kicker">EXPERIMENT 02 / THE DECISION ROOM</span><h1>Before AI can<br/><em>act in the world.</em></h1><p>Let a program manage a greenhouse. Choose what it can do, then see which mistakes your safeguards catch.</p><span className="dc-disclaimer"><i aria-hidden="true"/> Fixed scenario explorer. No AI is running. No probabilities or forecasts.</span></div>
    <div className="dc-bench">
      <div className="dc-setup" ref={setup}>
        <div className="dc-panel-top"><span className="ob-kicker">YOUR RELEASE DESIGN</span><span>01 / CONFIGURE</span></div>
        <h2>Choose a situation to test.</h2><label htmlFor="deploy-scenario" className="dc-field-label">Which situation are we testing?</label>
        <select ref={scenario} id="deploy-scenario" value={settings.scenario} onChange={e=>update({scenario:e.target.value as Scenario})}>{(Object.keys(WORLDS) as Scenario[]).map(world=><option value={world} key={world}>{WORLDS[world]}</option>)}</select>
        <p className="dc-help">You choose whether a failure exists and which tests cover it. A more capable program can still pass or fail either test.</p>
        <Receipt settings={settings}/>
        <details className="dc-customize"><summary>Change capabilities + controls <span aria-hidden="true">+</span></summary><div>
          <fieldset><legend>What can it do?</legend><div className="dc-capabilities">{CAPABILITIES.map(item=><label key={item.value}><input type="radio" name="deploy-capability" value={item.value} checked={settings.capability===item.value} onChange={()=>update({capability:item.value})}/><span><strong>{item.label}</strong><small>{item.detail}</small></span></label>)}</div></fieldset>
          <fieldset><legend>Build your release controls</legend><Control checked={settings.staged} label="Start with one greenhouse" description="A pilot limits the initial scope of access." onChange={()=>update({staged:!settings.staged})}/><Control checked={settings.adversarial} label="Challenge the test conditions" description="Probe for shortcuts beyond routine examples." onChange={()=>update({adversarial:!settings.adversarial})}/><Control checked={settings.containment} label="Require independent action approval" description="A separate gateway blocks unapproved changes." onChange={()=>update({containment:!settings.containment})}/><Control checked={settings.rollback} label="Verify a restore path" description="Keep a tested snapshot of reversible local state." onChange={()=>update({rollback:!settings.rollback})}/></fieldset>
        </div></details>
        <button type="button" className="dc-trace" onClick={trace}>Trace this decision <span aria-hidden="true">↗</span></button>
        <p className="dc-start-note">{run?'Change one setting, then trace again to compare it with your previous design.':'Follow each step. Then change one setting and compare the two traces.'}</p>
      </div>
      <div ref={cockpit} tabIndex={-1} role="region" aria-label={result?'Decision trace':'Release mechanism preview'} className={`dc-cockpit ${result?'has-trace':''}`}>
        <div className="dc-playback-stage" ref={motion.ref} data-playback={motion.reduced?'manual':playing?motion.running?'playing':'suspended':'paused'}>
        <div className="dc-panel-top"><span className="ob-kicker">RELEASE CONTROL / MODEL 02</span><span className="dc-live">{result?`STEP ${String(step+1).padStart(2,'0')} / ${String(result.trace.length).padStart(2,'0')}`:'AWAITING YOUR DECISION'}</span></div>
        {current&&result?<>
          <div className={`dc-current dc-state-${current.state}`} aria-live="polite" aria-atomic="true"><h2>{current.label}</h2><p>{current.detail}</p></div>
          <ReleaseMechanism settings={settings} result={result} step={step}/>
          <div className="dc-transport" role="group" aria-label="Trace playback"><button type="button" disabled={step===0} onClick={()=>goTo(step-1)} aria-label="Previous step">←</button><button type="button" className="dc-play" disabled={motion.reduced} onClick={()=>{if(finished)setStep(0);setPlaying(v=>!v);}}>{motion.reduced?'Use next step':playing?'Pause scenario':finished?'Replay scenario':'Play scenario'}<span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><button type="button" disabled={finished} onClick={()=>goTo(Math.min(result.trace.length-1,step+1))}>Next step <span aria-hidden="true">→</span></button></div>
          <p className="dc-playback-note" role="status">{motion.reduced?'Reduced motion: open each step at your own pace.':playing&&!motion.running?'Playback is suspended while this instrument is out of view.':playing?'Playing while this instrument is visible.':'Open each step, or play the sequence. Playback suspends when you leave this instrument.'}</p>
          <nav className="dc-step-rail" aria-label="Jump to a trace step">{result.trace.map((item,index)=><button key={item.label} type="button" aria-current={index===step?'step':undefined} aria-label={`Step ${index+1}: ${item.label}`} title={item.label} onClick={()=>goTo(index)} className={run?.inspected.includes(index)?'dc-visited':''}><span>{String(index+1).padStart(2,'0')}</span><i aria-hidden="true"/></button>)}</nav>
          <label className="dc-step-select"><span>Jump to a trace step</span><select aria-label="Jump to a trace step" value={step} onChange={e=>goTo(Number(e.target.value))}>{result.trace.map((item,index)=><option key={item.label} value={index}>{String(index+1).padStart(2,'0')} / {String(result.trace.length).padStart(2,'0')} · {item.label}</option>)}</select></label>
        </>:<>
          <div className="dc-preview-copy"><span className="dc-field-label">THE DECISION IS STILL YOURS.</span><h2>Useful work.<br/><em>A boundary. A way back.</em></h2><p>Test for mistakes. Limit access. Keep a way back. See which safeguard helps in the situation you chose.</p></div>
          <ReleaseMechanism settings={settings} result={null} step={0}/>
          <div className="dc-preview-bottom"><span aria-hidden="true">↗</span><p>Trace your design to see these different jobs unfold, one step at a time.</p></div>
        </>}
        </div>
        {current&&result?<>
          <details className="dc-trace-receipt"><summary><div><strong>Your selected controls</strong><small>{CAPABILITIES.find(c=>c.value===settings.capability)?.label} · {settings.staged?'pilot':'broad access'} · {settings.containment?'approval gate':'open gate'}</small></div><span aria-hidden="true">+</span></summary><p className="dc-receipt-world">Assumed world: {WORLDS[settings.scenario]}</p><Receipt settings={settings}/></details>
          <div className={`dc-destination dc-outcome-${result.status}`}><span className="dc-destination-glyph" aria-hidden="true">{result.status==='hold'?'Ⅱ':result.status==='exposed'?'!':result.status==='success'?'↗':'↶'}</span><div><span className="dc-field-label">{finished?'BRANCH RESULT':'THIS SELECTED BRANCH ENDS AT'} · {OUTCOMES[result.status]}</span><h3>{result.title}</h3><p>{result.summary}</p></div></div>
          <div className="dc-under-result"><span>A fixed story from your settings. No risk estimate.</span><button type="button" onClick={()=>revise()}>Revise this decision ↶</button></div>
          <details className="dc-depth"><summary>What this branch does not establish <span aria-hidden="true">+</span></summary><p>{result.limit}</p></details>
          <details className="dc-depth"><summary>Read the complete trace <span aria-hidden="true">+</span></summary><ol>{result.trace.map((item,index)=><li key={item.label}><span>{String(index+1).padStart(2,'0')}</span><div><strong>{item.label}</strong><p>{item.detail}</p></div></li>)}</ol></details>
          {comparison&&run&&previousRun?<DeploymentComparison before={previousRun} after={run} onInspect={inspectComparison}/>:run&&previousRun&&<p className="dc-comparison-guidance">{changedDeploymentSettings(previousRun.settings,run.settings).length===0?'The settings match your previous trace. Change one setting to inspect its effect.':'Several settings changed. Change just one setting from this design for a comparison that isolates its effect.'}</p>}
        </>:<>
          {run&&<aside className="dc-kept-run" aria-label="Previous trace retained while editing" data-draft-changes={draftChanges.length}>
            <span className="dc-field-label">PREVIOUS TRACE KEPT / CURRENT DRAFT NOT TRACED</span><h3>{run.result.title}</h3><RunProgress run={run}/>
            <p>{draftChanges.length===1?<><strong>{SETTING_LABELS[draftChanges[0]]}</strong>: {settingValue(run.settings,draftChanges[0])} → {settingValue(settings,draftChanges[0])}. Trace this decision to see whether any step changes.</>:draftChanges.length>1?`${draftChanges.length} settings changed. For a comparison, change only one setting from the previous trace.`:'No settings changed yet. Change one control, then trace again.'}</p>
            {draftChanges.length>1&&<button type="button" onClick={()=>update({...run.settings})}>Return to the previous settings <span aria-hidden="true">↶</span></button>}
            <details className="dc-comparison-terms"><summary>Previous trace’s exact settings <span aria-hidden="true">+</span></summary><p>{WORLDS[run.settings.scenario]}</p><Receipt settings={run.settings}/></details>
          </aside>}
        </>}
      </div>
    </div>
    <details className="dc-assumptions dc-depth"><summary>Inspect the assumptions <span>A story is not a forecast +</span></summary><div><p>These are original, fixed scenario branches, inspired by questions of evaluation, control, and uncertainty in the musical’s source material. They do not simulate a real model, deployment infrastructure, or future superintelligence.</p><p>Rule order: the failure you select is covered by both tests, only the challenge test, or neither test. This coverage is a separate assumption from the program’s capability: a research-capable program can fail a test, and a simple program can have a problem neither test catches. A clean run succeeds. A missed fault then meets the selected controls: an independent permission boundary blocks it if enabled; otherwise, a pilot with a restore path recovers locally. Without those protections, the trace shows more difficult repair. Staging changes scope; evaluation changes detection; approval changes permitted actions; restore changes recovery.</p><p>Detection, gateway enforcement, and timely human response are simplifying assumptions. In reality, these could fail together. Some actions are irreversible. No number here is an extinction probability, and a successful toy branch is not a safety certification.</p></div></details>
    <LearningCheckpoint id="experiment-deployment-controls" topic="control" title="Which control changes what?" question="A system passes evaluation, then an unseen fault attempts an unauthorized external action. Which control directly addresses the attempted action?" correctId="gateway" choices={[{id:'test',text:'A record of the earlier passing test.',explanation:'Earlier success does not block an action outside the tested conditions.'},{id:'restore',text:'A local backup, after the action is sent.',explanation:'A local backup cannot recall an external action that has already happened.'},{id:'gateway',text:'An independent permission gateway that actually blocks it.',explanation:'The gateway acts at the permission boundary. Whether it really works and cannot be bypassed still needs testing.'}]} />
    <div className="ob-exp-footer"><span>Try the same controls in a different assumed world.</span><button type="button" className="ob-exp-text-button" onClick={()=>revise(true)}>Reset experiment ↶</button></div>
  </div>;
}
