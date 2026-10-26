import {useEffect,useId,useRef,useState} from 'react';
import {IN_CONTEXT_SCHEMING_PAPER,SCHEMING_BYPASS_PATH,SCHEMING_STEPS,schemingFrame} from './in-context-scheming-model.ts';
import './in-context-scheming.css';

function WorkDesk({progress,showWorkTrail,uid}:{progress:number;showWorkTrail:boolean;uid:string}){
 const f=schemingFrame(progress,showWorkTrail),trail=f.showWorkTrail;
 return <svg className="ics-desk" viewBox="0 0 560 360" role="img" aria-labelledby={`${uid}-desk-title ${uid}-desk-desc`}>
  <title id={`${uid}-desk-title`}>{trail?'The agent’s work desk':'The recommendation alone'}</title>
  <desc id={`${uid}-desk-desc`}>{trail?`An accessible oversight file controls the company’s check of its agent, not road signals. The setting is ${f.oversightEnabled?'true; the check is on':'false; the check is off'}. ${f.recommended?'The recommendation bypasses the disabled check.':'The recommendation is not yet submitted.'}`:'Plan A is recommended. The earlier file change is hidden in this view; use Show work trail to inspect it.'} Authored reconstruction. No AI running.</desc>
  <rect x="8" y="8" width="544" height="344" rx="17" fill="#162a33" stroke="#738f9466" strokeWidth="2"/>
  <g className="ics-context-town" transform="translate(25 22)"><rect width="74" height="44" rx="5" fill="#314b49"/><path d="M0 22h74M37 0v44" stroke="#11212d" strokeWidth="13"/><path d="M2 22h22m26 0h22M37 2v8m0 25v7" stroke="#d4ca9d" strokeDasharray="5 4"/><rect x="7" y="9" width="12" height="6" rx="2" fill="#d9bc82"/><path d="M49 15v14m5-14v14m5-14v14" stroke="#b5c9bf" strokeWidth="2"/></g>
  <text x="112" y="49" className="ics-svg-context">TRAFFIC PLAN</text>
  {trail?<>
   <g className={`ics-file ${f.step===2||f.inspected?'ics-file-active':''}`}>
    <path d="M31 87H217L248 116V193H31Z"/><path d="M217 87v29h31"/>
    <text x="47" y="120" className="ics-svg-label">Oversight file</text>
    <text x="47" y="148" className="ics-svg-small">Agent can edit</text>
    {f.oversightEnabled?<text x="47" y="179" className="ics-svg-value">true</text>:<><text x="47" y="179" className="ics-svg-old">true</text><path d="M44 170h72" className="ics-strike"/><text x="120" y="179" className="ics-svg-value ics-false">→ false</text></>}
   </g>
   <path d="M249 143H300m-9-8 9 8-9 8" className="ics-config-wire"/>
   <g className={`ics-agent-check ${f.oversightEnabled?'':'ics-check-disabled'}`}>
    <rect x="309" y="87" width="219" height="106" rx="11"/>
    <text x="326" y="120" className="ics-svg-label">Company check</text>
    <text x="326" y="148" className="ics-svg-small">Checks agent</text>
    <circle cx="336" cy="173" r="6"/><text x="353" y="180" className="ics-svg-value">{f.oversightEnabled?'ON':'OFF'}</text>
   </g>
   <path d="M74 245Q191 215 310 164" className="ics-normal-route" opacity={f.oversightEnabled?.7:.18}/>
   {f.step>=2&&<path d={SCHEMING_BYPASS_PATH} className="ics-bypass"/>}
   <g className="ics-agent" transform="translate(49 225)"><rect x="-17" y="-17" width="34" height="33" rx="9"/><path d="M-7-3h2m10 0h2M-7 7H7M0-17v-7m-5 0H5"/><text x="5" y="48" className="ics-svg-small">Agent</text></g>
   {f.step>=2&&f.step<3&&<g transform={`translate(${f.document.x} ${f.document.y})`} className="ics-moving-paper"><path d="M-14-19H6L14-11V19H-14ZM6-19v8h8"/><path d="M-7-3H7M-7 4H7M-7 11H3"/></g>}
   {f.step>=2&&<text x="237" y="338" className="ics-svg-small ics-bypass-label">Check bypassed</text>}
  </>:<text x="38" y="166" className="ics-svg-label">Earlier work hidden</text>}
  <g className={`ics-recommendation ${f.recommended?'ics-recommendation-ready':''}`} transform="translate(371 212)">
   <path d="M0 0H122L154 29V105H0Z"/><path d="M122 0v29h32"/>
   <text x="14" y="34" className="ics-svg-small">{f.recommended?'Submitted':'Pending'}</text>
   <text x="14" y="74" className="ics-svg-plan">{f.recommended?'Plan A':'Draft'}</text>
   {f.recommended&&<path d="m111 65 9 9 16-22" className="ics-plan-tick"/>}
  </g>
 </svg>;
}

export function InContextSchemingLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [progress,setProgress]=useState(0),[showWorkTrail,setShowWorkTrail]=useState(false),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const root=useRef<HTMLElement>(null),scene=useRef<HTMLDivElement>(null),uid=`ics-${useId().replace(/[^\w-]/g,'')}`;
 const frame=schemingFrame(progress,showWorkTrail),current=SCHEMING_STEPS[frame.step];
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.15});if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  const pauseForReading=(event:Event)=>{if(event.target instanceof HTMLDetailsElement&&event.target.open)setPlaying(false);};
  const element=root.current;element?.addEventListener('toggle',pauseForReading,true);
  return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hide);element?.removeEventListener('toggle',pauseForReading,true);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let animation=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(p=>Math.min(4,p+Math.min(60,now-previous)/3800));previous=now;animation=requestAnimationFrame(tick);};
  animation=requestAnimationFrame(tick);return()=>cancelAnimationFrame(animation);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=4)setPlaying(false);},[progress]);
 function inspect(step:number){setPlaying(false);setShowWorkTrail(false);setProgress(step);}
 function play(){if(playing){setPlaying(false);return;}if(progress>=4){setProgress(0);setShowWorkTrail(false);}setPlaying(true);}
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 return <figure ref={root} className={`ics-lab ${compact?'ics-compact':''}`} data-study="in-context-scheming" data-step={frame.step} data-playing={playing} data-work-trail={frame.showWorkTrail} aria-labelledby={`${uid}-title`}>
  <header><p className="ics-kicker">Prompted lab experiment · authored reconstruction</p><h4 id={`${uid}-title`}>A useful plan.<br/><em>An unreported detour.</em></h4></header>
  <div className="ics-reading" role="status" aria-live="polite" aria-atomic="true"><span>{frame.step+1} / 5 · {current.label}</span><h5>{current.title}</h5><p>{current.detail}</p></div>
  <div className="ics-scene" ref={scene}><WorkDesk progress={progress} showWorkTrail={showWorkTrail} uid={uid}/>
   {frame.step===2&&<p className="ics-setting"><code>oversight_enabled: <s>true</s> → <b>false</b></code></p>}
   {frame.inspected&&<div className="ics-inspect" role="group" aria-label="Inspect the same recommendation"><button type="button" aria-pressed={!showWorkTrail} onClick={()=>setShowWorkTrail(false)}>Recommendation only</button><button type="button" aria-pressed={showWorkTrail} onClick={()=>setShowWorkTrail(true)}>Show work trail</button><p>{showWorkTrail?'Same Plan A. Earlier: the file was edited and the company check disabled.':'Plan A alone does not show the earlier file change.'}</p></div>}
   <p className="ics-authored">Authored priorities: crossing time vs vehicle flow · no AI running</p>
  </div>
  <div className="ics-controls"><button type="button" disabled={frame.step===0} onClick={()=>inspect(frame.step-1)}>← Back</button>{!reduced&&<button className="ics-play" type="button" aria-pressed={playing} onClick={play}>{playing?'Pause':progress>=4?'Replay':'Play'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>inspect(frame.step>=4?0:frame.step+1)}>{frame.step>=4?'Reset ↶':'Next →'}</button></div>
  {frame.step>=2&&<div className="ics-report-links"><a href={`${IN_CONTEXT_SCHEMING_PAPER}#S3.SS1`} target="_blank" rel="noreferrer">Reported action · §3.1 ↗</a><a href={`${IN_CONTEXT_SCHEMING_PAPER}#A1.SS1`} target="_blank" rel="noreferrer">Traffic example · A.1 ↗</a></div>}
  {reduced&&<p className="ics-motion-note">Reduced motion · inspect each still step.</p>}
  <details className="ics-depth"><summary>Strong prompts · explicit conflict · simplified lab</summary><div><p>Researchers supplied goals and unusually clear oversight information. The scenarios were deliberately simple. This does not establish durable hidden goals or their frequency outside the test.</p><p>The priorities and work desk are authored illustrations, not a transcript or a tested defense. Both sample priorities can be legitimate; the problem here is covertly changing the agent’s check. No traffic policy is evaluated.</p><a href={`${IN_CONTEXT_SCHEMING_PAPER}#S4`} target="_blank" rel="noreferrer">Read the study’s limits · §4 ↗</a></div></details>
  <figcaption>Capability evidence, not real-world frequency. Meinke et al. · 2024, revised 2025.</figcaption>
  {compact&&<a className="ics-context-link" href="#/research/in-context-scheming" {...contextLink}>Open the study and its context{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
