import { useEffect, useId, useRef, useState } from 'react';
import { NIST_CASES, NIST_DEFAULT, NIST_POSITIONS, NIST_PROFILE_URL, NIST_SAFEGUARDS, nistActionLink, nistFrame, nistIncidentPlan, type NistCaseId, type NistEvent, type NistSafeguard, type NistSettings, type NistStation } from './nist-incident-model.ts';
import './nist-incident.css';

const STATIONS = Object.keys(NIST_POSITIONS) as NistStation[];
const exposureLabel = { original:'Original answer live', held:'Desk notice live', 'candidate-one':'Candidate 1 live', 'candidate-two':'Candidate 2 live' };
function StationIcon({station}:{station:NistStation}) {
 const paths:Record<NistStation,string>={report:'M-8-8H8V8H-8ZM-4-3H4M-4 2H2',owner:'M-9 9Q-9 0 0 0T9 9M0-3A4 4 0 1 0 0-8A4 4 0 1 0 0-3',hold:'M-5-8V8M5-8V8',source:'M-9-6H-1V8H-9ZM1-9H9V5H1M-6-2H-3M4-5H7',repair:'M-8 7 5-6M2-9 9-2M-9 9-5 8-8 5',test:'M-9-7H9V7H-9ZM-5-2-2 1 3-4M-5 4H5',review:'M-8-2A8 8 0 0 1 6-6L9-3M9-8V-3H4M8 2A8 8 0 0 1-6 6L-9 3M-9 8V3H-4'};
 return <path d={paths[station]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>;
}
function IncidentRail({events,position}:{events:NistEvent[];position:number}){
 const index=nistFrame(position,events.length),fraction=position-index;
 const current=events[index],next=events[Math.min(index+1,events.length-1)];
 const from=NIST_POSITIONS[current.station],to=NIST_POSITIONS[next.station];
 const x=(from.x+(to.x-from.x)*fraction)*5,y=(from.y+(to.y-from.y)*fraction)*2.7;
 const visited=events.slice(0,index+1);
 const rail=(stations:NistStation[])=>stations.map((id,i)=>`${i?'L':'M'}${NIST_POSITIONS[id].x*5} ${NIST_POSITIONS[id].y*2.7}`).join(' ');
 return <div className="ni-rail" aria-label={`Ticket at ${from.label}${fraction>0?`, moving toward ${to.label}`:''}`} role="img">
  <svg viewBox="0 0 500 270" preserveAspectRatio="none" aria-hidden="true">
   <path className="ni-rail-shadow" d={rail(['report','owner','hold','source','repair','test','report'])}/>
   <path className="ni-track" d={rail(['report','owner','hold','source','repair','test','report'])}/>
   <path className="ni-return-track" d={rail(['test','review','source'])}/>
   <path className="ni-return-track" d={rail(['review','owner'])}/>
   {visited.slice(1).map((event,i)=><path key={i} className="ni-used-track" d={rail([events[i].station,event.station])}/>)}
   {fraction>0&&<path className="ni-travelling-track" d={`M${from.x*5} ${from.y*2.7}L${x} ${y}`}/>}
   <g className="ni-building" transform="translate(250 89)"><path d="m-29 0 29-14L29 0ZM-22 3V20M-7 3V20M7 3V20M22 3V20M-30 23H30"/></g>
   {STATIONS.map(station=>{const point=NIST_POSITIONS[station];return <g key={station} className={`ni-station${visited.some(e=>e.station===station)?' ni-visited':''}${current.station===station?' ni-current':''}`} transform={`translate(${point.x*5} ${point.y*2.7})`}><circle r="20"/><StationIcon station={station}/></g>;})}
   <g className="ni-ticket" transform={`translate(${x} ${y}) rotate(-7)`}><path d="M-13-11H8L13-6V11H-13Z"/><path d="M8-11V-6H13M-7-3H5M-7 2H6M-7 7H1"/><circle cx="-9" cy="-7" r="1"/></g>
  </svg>
  {STATIONS.map(station=><span key={station} className={`ni-station-label${current.station===station?' ni-label-current':''}`} style={{left:`${NIST_POSITIONS[station].x}%`,top:`${NIST_POSITIONS[station].y}%`}}>{NIST_POSITIONS[station].label}{visited.filter(e=>e.station===station).length>1&&<b aria-label="second visit">↺</b>}</span>)}
  <span className="ni-rail-caption">{index>=7?'The ticket returns through the same desks.':'One report · different responsibilities'}</span>
 </div>;
}

export function NistIncidentLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const uid=`ni-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const [caseId,setCaseId]=useState<NistCaseId>('old-map');
 const [settings,setSettings]=useState<NistSettings>({...NIST_DEFAULT});
 const [position,setPosition]=useState(0),[playing,setPlaying]=useState(false),[motion,setMotion]=useState(true),[reduced,setReduced]=useState(true);
 const [visible,setVisible]=useState(false),[inspected,setInspected]=useState<NistSafeguard>('owner');
 const stage=useRef<HTMLDivElement>(null);
 const plan=nistIncidentPlan(caseId,settings),index=nistFrame(position,plan.events.length),event=plan.events[index];
 const done=index===plan.events.length-1,item=NIST_CASES[caseId];
 const action=NIST_SAFEGUARDS.find(value=>value.id===inspected)!;
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};update();media.addEventListener('change',update);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.1});
  if(stage.current)observer.observe(stage.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  return()=>{media.removeEventListener('change',update);observer.disconnect();document.removeEventListener('visibilitychange',hide);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||!motion||reduced)return;
  let frame=0,last:number|null=null;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(last!==null){const elapsed=Math.min(50,now-last);setPosition(value=>Math.min(plan.events.length-1,value+elapsed/2100));}last=now;frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing,visible,motion,reduced,plan.events.length]);
 useEffect(()=>{if(done)setPlaying(false);},[done]);
 function changeSetting(key:NistSafeguard){setPlaying(false);setPosition(0);setSettings(previous=>({...previous,[key]:!previous[key]}));setInspected(key);}
 function changeCase(id:NistCaseId){setPlaying(false);setPosition(0);setCaseId(id);}
 function step(){setPlaying(false);setPosition(Math.min(plan.events.length-1,index+1));}
 function restart(){setPlaying(false);setPosition(0);}
 const testStatus=event.test==='none'?'No test yet':event.test==='one-pass'?'1 wording passed':event.test==='variant-fail'?'Alternate wording failed':'2 authored wordings passed';
 return <section className={`ni-lab${compact?' ni-compact':''}`} aria-labelledby={`${uid}-title`} data-case={caseId} data-station={event.station} data-outcome={done?plan.outcome:'in-progress'} data-playing={playing}>
  <header className="ni-heading"><p className="ni-kicker">NIST AI 600-1 · a fictional response desk</p><h4 id={`${uid}-title`}>The answer was wrong.<br/><em>Who gets the ticket?</em></h4><p>A museum assistant sends a visitor to a closed gallery. Move the report through the desks. Change what each desk can actually do.</p></header>
  <fieldset className="ni-cases"><legend>Choose an authored case</legend><div>{(Object.keys(NIST_CASES) as NistCaseId[]).map(id=><button type="button" key={id} aria-pressed={caseId===id} onClick={()=>changeCase(id)}>{NIST_CASES[id].label}</button>)}</div></fieldset>
  <div className="ni-original"><span>Visitor’s AI answer · {item.ticket}</span><q>{item.answer.replace(/^“|”$/g,'')}</q><p>{item.current}</p></div>
  <div className="ni-stage" ref={stage}>
   <fieldset className="ni-switches"><legend>Change the desk setup <span>Each change restarts this report.</span></legend><div>{NIST_SAFEGUARDS.map(control=><button key={control.id} type="button" aria-pressed={settings[control.id]} onClick={()=>changeSetting(control.id)} aria-label={`${control.label}: ${settings[control.id]?control.present:control.missing}. Change and restart.`}><span className="ni-switch-lamp" aria-hidden="true"/><strong>{control.label}</strong><small>{settings[control.id]?control.present:control.missing}</small></button>)}</div></fieldset>
   <div className="ni-workbench"><div className="ni-board-meta"><span>Ticket {item.ticket}</span><b data-held={event.exposure==='held'}>{exposureLabel[event.exposure]}</b></div>
    <IncidentRail events={plan.events} position={position}/>
    <div className="ni-ticket-reading" aria-live="polite" aria-atomic="true"><span>Stop {index+1} of {plan.events.length} · {event.action}</span><h5>{event.title}</h5><p>{event.brief}</p></div>
    <div className="ni-transport"><button type="button" className="ni-next" onClick={done?restart:step}>{done?'Replay this setup':'Next desk'}<span aria-hidden="true">{done?'↶':'→'}</span></button><button type="button" disabled={done||reduced||!motion} aria-pressed={playing} onClick={()=>setPlaying(value=>!value)}>{playing?'Pause':position>0?'Follow / resume':'Follow ticket'}</button></div>
    <div className="ni-bottom-line"><span>{testStatus} · candidate {event.revision||'—'}</span><button type="button" aria-pressed={motion&&!reduced} disabled={reduced} onClick={()=>{setMotion(value=>!value);setPlaying(false);}}>{reduced?'Reduced motion':motion?'Motion on':'Motion off'}</button></div>
   </div>
  </div>
  <details className="ni-current-detail"><summary>Inspect this desk’s evidence</summary><p>{event.detail}</p>{event.station==='test'&&settings.variants&&<p>Alternate wording: <q>{item.variant.replace(/^“|”$/g,'')}</q></p>}</details>
  <p className="ni-teaching-note">The movement follows this case’s decisions. It is not a response-time measurement. Step manually or follow the finite route; playback pauses when hidden.</p>
  {done&&<div className="ni-open-case" role="status"><span>Open questions, not a certificate</span><strong>{plan.gap}</strong><p>{event.exposure==='held'?'The desk notice contains new gallery directions. It does not repair earlier answers.':event.exposure==='original'?'The original answer is still available on the live path.':'The displayed candidate is live only inside this authored case.'} There is no risk score or claim that this setup is sufficient for a real deployment.</p></div>}
  <details className="ni-details"><summary>What changes at each desk? See the NIST actions</summary><div className="ni-action-tabs" role="group" aria-label="Inspect action mapping">{NIST_SAFEGUARDS.map(control=><button key={control.id} type="button" aria-pressed={inspected===control.id} onClick={()=>setInspected(control.id)}>{control.label}</button>)}</div><p>{action.explanation}</p><a href={nistActionLink(action.pdfPage)} {...contextLink}>{action.code} · printed p. {action.page} ↗</a><p>These are selected suggested actions, adapted to an invented museum. NIST does not prescribe these switches, desk order, release rule, or outcomes. The fallback is our narrow adaptation of deactivation; its enforcement is assumed. Govern, Map, Measure, and Manage are connected activities, not four gates to pass in order.</p><p>The case’s content paths and two fixed tests are written by us. A source record helps trace history; today’s notice supplies the separate factual check. Candidate 1 changes one path. The alternate wording uses another path, so a wider check can uncover an unresolved error. The return route permits another source review and correction.</p><a href={nistActionLink(27)} {...contextLink}>MP-2.1-001 · origin and lineage · printed p. 24 ↗</a><a href={nistActionLink(34)} {...contextLink}>MS-2.5-005 · grounded retrieval data · printed p. 31 ↗</a><a href={nistActionLink(48)} {...contextLink}>MG-4.3-002 · record reported errors · printed p. 45 ↗</a></details>
  <details className="ni-details"><summary>Read the source and the limits of the exercise</summary><p><a href={NIST_PROFILE_URL} {...contextLink}>NIST AI 600-1, July 2024 ↗</a> is a voluntary, cross-sectoral companion to the AI Risk Management Framework. Section 3 says actions depend on context and actors. Appendix A discusses governance, testing limits, content provenance, and incident disclosure (printed pp. 47–53). PDF links account for the four opening pages: printed p. 31 is viewer page 35.</p><p>This low-stakes wrong-directions report is an incident-response teaching analogy. It is not asserted to meet Appendix A’s harm-based definition of an AI incident. All people, tickets, answers, content paths, test results, and release choices are fictional. No AI model, empirical rates, legal advice, or compliance assessment is involved. Two passing examples leave broader questions about languages, visitors, sources, and ongoing changes.</p><p>Only temporary component state is used. Changing a switch restarts the route; leaving the page forgets it. No reports are sent and no learner checkpoints are saved.</p></details>
 </section>;
}
