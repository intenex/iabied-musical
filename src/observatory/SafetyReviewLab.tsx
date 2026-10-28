import {useEffect,useId,useRef,useState} from 'react';
import {SAFETY_EVIDENCE_KINDS,SAFETY_REVIEW_CASES,safetyReviewCase,safetyReviewPage,safetyReviewReading,type SafetyClaimMode,type SafetyEvidenceKind,type SafetyReviewId} from './safety-review-model.ts';
import './safety-review.css';

const between=(start:number,end:number,progress:number)=>start+(end-start)*Math.max(0,Math.min(1,progress));
function bypassPosition(progress:number){
 const points=[[23,97],[117,97],[197,77],[277,57],[352,57]],part=Math.min(3,Math.floor(progress*4)),t=progress>=1?1:progress*4-part;
 return {x:between(points[part][0],points[part+1][0],t),y:between(points[part][1],points[part+1][1],t)};
}
function EvidenceDrawing({id,label,uid,progress}:{id:SafetyReviewId;label:string;uid:string;progress:number}){
 const off=progress>=.7,scan=between(40,95,progress),fork=Math.max(0,(progress-.35)/.65),bypass=bypassPosition(progress);
 return <svg className="sr-drawing" viewBox="0 0 380 150" role="img" aria-labelledby={`${uid}-drawing-title`}>
  <title id={`${uid}-drawing-title`}>{label} Authored illustrative sequence, not a recorded trial.</title>
  {id==='oversight'&&<>
   <path className="sr-scene-frame" d="M12 136V15H368V136"/>
   <text className="sr-scene-label" x="26" y="32">Controlled lab setup</text>
   <g className="sr-computer"><rect x="28" y="50" width="113" height="64" rx="5"/><path d="M75 114v12m-24 0h62M41 65h39m-39 11h72m-72 11h55"/><path className="sr-screen-action" d="m112 65 8 10-8 10"/></g>
   <path className="sr-scene-route" d="M149 81H234"/>
   {progress>0&&progress<.7&&<g className="sr-signal-marker" transform={`translate(${between(149,234,progress/.7)} 81)`}><path d="m-7-5 7 5-7 5m8-10 7 5-7 5"/></g>}
   <g className="sr-switch" data-off={off}><rect x="241" y="47" width="112" height="72" rx="6"/><rect x="259" y="64" width="44" height="20" rx="10"/><circle cx={between(293,269,(progress-.7)/.15)} cy="74" r="7"/><text x="259" y="104">OVERSIGHT {off?'OFF':'ON'}</text></g>
   <text className="sr-scene-note" x="152" y="108">simulated</text>
  </>}
  {id==='reliability'&&<>
   <g className="sr-code-sheet"><path d="M47 20H167L185 38V135H47Z"/><path d="M167 20v18h18M64 45h64M64 61h96M64 78h79M64 95h96M64 112h58"/><path className="sr-code-error" d="M60 86h109v18H60Z" opacity={progress>=.8?1:0}/></g>
   <rect className="sr-scan-band" x="58" y={scan-7} width="113" height="14"/><path className="sr-scan-line" d={`M57 ${scan}H172`}/>
   <path className="sr-scene-route" d={`M196 ${scan}L235 65`}/>
   <g className="sr-magnifier"><circle cx="276" cy="65" r="32"/><path d="m299 89 29 31M260 56h32m-32 17h23"/><path className="sr-code-error" d="m266 81 7-4 7 4 7-4" opacity={progress>=.8?1:0}/></g>
   <text className="sr-scene-note" x="221" y="141">{progress>=.8?'faulty line found':'inspect the code'}</text>
  </>}
  {id==='future'&&<>
   <g className="sr-timeline"><path d="M24 79H155"/><path d="M155 79Q211 30 286 30M155 79H286M155 79Q211 128 286 128" opacity=".28"/><circle cx="155" cy="79" r="6"/>
    {['M155 79Q211 30 286 30','M155 79H286','M155 79Q211 128 286 128'].map(path=><path key={path} className="sr-fork-draw" d={path} pathLength="1" strokeDasharray="1" strokeDashoffset={1-fork}/>)}</g>
   {progress>0&&progress<.35&&<rect className="sr-timeline-marker" x={between(24,155,progress/.35)-4} y="75" width="8" height="8"/>}
   <text className="sr-scene-label" x="24" y="58">PRESENT</text>
   <g className="sr-future-pages">{[14,63,112].map((y,i)=><g key={y} transform={`translate(301 ${y})`}><rect width="49" height="32" rx="3"/><path d="M10 12h29M10 21h18"/><text x="57" y="21">{String.fromCharCode(65+i)}</text></g>)}</g>
   <text className="sr-scene-note" x="175" y="15">assumptions differ</text>
   <text className="sr-scene-note" x="24" y="136">paths have no probability scale</text>
  </>}
  {id==='safeguards'&&<>
   <g className="sr-layers">{[0,1,2].map(i=><g key={i} transform={`translate(${105+i*80} 15)`}><path d={`M0 0H25V${69-i*20}H0ZM0 ${95-i*20}H25V120H0Z`}/><text x="12" y="-3">{i+1}</text></g>)}</g>
   <path className="sr-stopped-route" d="M23 45H104" opacity=".25"/><path className="sr-stopped-route" d="M23 45H104" pathLength="1" strokeDasharray="1" strokeDashoffset={1-Math.min(1,progress*2)}/><path className="sr-stop-mark" d="M97 37l14 16m0-16-14 16" opacity={progress>=.5?1:0}/>
   <path className="sr-bypass-route" d="M23 97H117L197 77 277 57H352" opacity=".25"/><path className="sr-bypass-route" d="M23 97H117L197 77 277 57H352" pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/>
   {progress>0&&progress<1&&<rect className="sr-bypass-marker" x={bypass.x-4} y={bypass.y-4} width="8" height="8"/>}
   <path className="sr-bypass-route" d="m343 51 9 6-9 6" opacity={progress>=1?1:0}/>
   <text className="sr-scene-note" x="24" y="24">one route stops</text><text className="sr-scene-note" x="20" y="144">a different route passes through gaps</text>
  </>}
 </svg>;
}

export function SafetyReviewLab({compact=false,contextInNewTab=false}:{compact?:boolean;contextInNewTab?:boolean}){
 const [id,setId]=useState<SafetyReviewId>('oversight'),[inspected,setInspected]=useState(false),[mode,setMode]=useState<SafetyClaimMode>('scoped');
 const [chosenKind,setChosenKind]=useState<SafetyEvidenceKind|null>(null);
 const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const scene=useRef<HTMLDivElement>(null);
 const uid=`sr-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`,item=safetyReviewCase(id),reading=safetyReviewReading(id,inspected,mode);
 const kind=SAFETY_EVIDENCE_KINDS.find(entry=>entry.id===item.kind)!;
 const chosen=SAFETY_EVIDENCE_KINDS.find(entry=>entry.id===chosenKind);
 const shownProgress=inspected?(reduced?1:progress):0;
 const frameCaption=id==='oversight'?`Simulated oversight: ${shownProgress>=.7?'off':'on'}`:id==='reliability'?(shownProgress>=.8?'Inspection: faulty line marked':'Inspection: scan the code'):id==='future'?'Different assumptions lead to different paths':shownProgress>=1?'One route stops. One passes through.':'Trace the routes through the layers';
 const shortLabels={oversight:'Oversight',reliability:'Reliability',future:'Future',safeguards:'Safeguards'};
 const contextLink=contextInNewTab?{target:'_blank',rel:'noopener noreferrer'}:{};
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setProgress(1);}};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.15});
  if(scene.current)observer.observe(scene.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hide);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frame=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(value=>Math.min(1,value+Math.min(60,now-previous)/1900));previous=now;frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=1)setPlaying(false);},[progress]);
 function select(next:SafetyReviewId){setId(next);setInspected(false);setMode('scoped');setPlaying(false);setProgress(0);setChosenKind(null);}
 function uncover(){setInspected(true);setMode('scoped');setProgress(reduced?1:0);scene.current?.scrollIntoView({block:'nearest',behavior:'instant'});setPlaying(!reduced&&!document.hidden);}
 function toggleContext(){if(inspected){setInspected(false);setMode('scoped');setPlaying(false);setProgress(0);}else uncover();}
 function replay(){if(playing){setPlaying(false);return;}if(progress>=1)setProgress(0);scene.current?.scrollIntoView({block:'nearest',behavior:'instant'});setPlaying(!reduced&&!document.hidden);}
 return <figure className={`sr-lab ${compact?'sr-compact':''}`} data-study="international-safety-2026" data-case={id} data-inspected={inspected} data-playing={playing} data-bridge={reading.bridge} aria-labelledby={`${uid}-title`}>
  <header className="sr-heading"><p className="sr-kicker">The evidence desk · a scientific review</p><h4 id={`${uid}-title`}>How far can<br/><em>this finding go?</em></h4><p>Choose a finding. Uncover its context, then try stretching the conclusion.</p></header>
  <fieldset className="sr-files"><legend>Open a report file</legend><div>{SAFETY_REVIEW_CASES.map((entry,i)=><button type="button" key={entry.id} aria-label={entry.label} aria-pressed={id===entry.id} aria-controls={`${uid}-desk`} onClick={()=>select(entry.id)}><span aria-hidden="true">0{i+1}</span><span><span className="sr-file-label">{entry.label}</span><span className="sr-file-short">{shortLabels[entry.id]}</span><small>§{entry.section} · p. {entry.printedPage}</small></span></button>)}</div></fieldset>
  <div className="sr-desk" id={`${uid}-desk`} ref={scene}>
   <div className="sr-report" aria-hidden="true"><span>FEBRUARY 2026</span><strong>INTERNATIONAL<br/>AI safety<br/>REPORT</strong><b>2026</b><i>Extended summary<br/>for policymakers</i><div className="sr-cover-lines"/><small>Source review</small></div>
   <article className="sr-sheet" key={id} aria-labelledby={`${uid}-file-title`}>
    <div className="sr-sheet-meta"><span>Reading file</span><span>§{item.section}</span></div><h5 id={`${uid}-file-title`}>{item.label}</h5>
    <EvidenceDrawing id={id} label={item.sceneLabel} uid={uid} progress={shownProgress}/>
    <p className="sr-frame-caption">{frameCaption}</p>
    <p className="sr-illustration-note">Illustrative sequence · not a recorded trial</p>
    <p className="sr-finding">{item.finding}</p>
    <div className="sr-context" id={`${uid}-context`} data-open={inspected}><span>{inspected?'Qualifying context':'One sentence is not the whole finding'}</span><p>{inspected?item.context:'Uncover the sentence that limits what follows.'}</p></div>
    <div className="sr-sheet-foot"><span>Original paraphrase</span><a href={safetyReviewPage(item.pdfPage)} target="_blank" rel="noopener noreferrer" aria-label={`Read section ${item.section}, printed page ${item.printedPage}, in the official extended summary`}>p. {item.printedPage} ↗</a></div>
   </article>
  </div>
  <button type="button" className="sr-inspect" aria-expanded={inspected} aria-controls={`${uid}-context ${uid}-filing`} onClick={toggleContext}><span>{inspected?'Cover the context again':'Uncover context & file the finding'}</span><span aria-hidden="true">{inspected?'↶':'↓'}</span></button>
  {inspected&&<div className="sr-motion-controls">{reduced?<span>Reduced motion · inspect the final still.</span>:<><button type="button" aria-pressed={playing} onClick={replay}>{playing?'Pause illustration':progress>=1?'Replay illustration':progress>0?'Continue illustration':'Play illustration'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><button type="button" onClick={()=>{setPlaying(false);setProgress(1);}}>Show final still</button><span>{playing?'Playing once':progress>=1?'Sequence complete':'Paused'}</span></>}</div>}
  <div className="sr-filing" id={`${uid}-filing`}><div className="sr-filing-title"><span>{inspected?'Compare the reading with the source':'Your reading hypothesis (optional)'}</span><small>{inspected?'Context attached':'Choose a tray'}</small></div><div className="sr-trays" role="group" aria-label="Your optional reading hypothesis">{SAFETY_EVIDENCE_KINDS.map(entry=><button type="button" className="sr-tray" key={entry.id} aria-pressed={chosenKind===entry.id} aria-controls={`${uid}-fit`} data-active={reading.kind===entry.id} onClick={()=>setChosenKind(entry.id)}><span className="sr-tray-number" aria-hidden="true">{entry.mark}</span><span>{entry.label}{chosenKind===entry.id&&<small className="sr-your-lens">Your lens</small>}</span>{reading.kind===entry.id&&<strong className="sr-filed-stamp" key={`${id}-filed`}>SOURCE</strong>}</button>)}</div><div className="sr-fit" id={`${uid}-fit`} role="status" aria-live="polite" aria-atomic="true"><strong>{inspected?(chosen?`Your lens: ${chosen.label}. Source fit: ${kind.label}.`:`The source fits ${kind.label.toLowerCase()}.`):chosen?`Your reading hypothesis: ${chosen.label}.`:'Try a reading lens, then uncover the context.'}</strong><p>{inspected?`${item.scoped} ${item.context}`:'The context will help you compare the fit. Your choice stays in this view.'}</p></div><p>The trays are a reading aid, not the report’s own taxonomy.</p></div>
  <div className="sr-inference" aria-label="Trace the inference"><div className="sr-inference-label"><span>Now carry the finding into a claim</span>{inspected&&<span className="sr-scope-tag">{kind.short}</span>}</div><div className="sr-bridge" aria-hidden="true"><span className="sr-bridge-source">{inspected?'Finding + context':'Finding'}</span><i/><b>{reading.bridge==='gap'?'missing step':reading.bridge==='supported'?'within its scope':'context covered'}</b><i/><span className="sr-bridge-destination">Claim</span></div>
   <div className="sr-claim" id={`${uid}-claim`} role="status" aria-live="polite" aria-atomic="true"><span>{reading.bridge==='gap'?'This goes further than the evidence':reading.bridge==='supported'?'This follows within the stated limits':'Trace the claim'}</span><h5>{inspected?reading.claim:'What can this finding actually support?'}</h5><p>{reading.explanation}</p></div>
   <button type="button" className="sr-stretch" aria-pressed={mode==='stronger'} aria-controls={`${uid}-claim`} onClick={()=>{if(!inspected){setInspected(true);setProgress(1);setPlaying(false);}setMode(mode==='stronger'?'scoped':'stronger');}}>{mode==='stronger'?'Return to the bounded claim':'Try a stronger claim'} <span aria-hidden="true">{mode==='stronger'?'↶':'→'}</span></button>
  </div>
  <details className="sr-sources" onToggle={event=>{if(event.currentTarget.open)setPlaying(false);}}><summary>Check the source & review boundary</summary><div><p>Official summary reviewed 26 October 2026. A synthesis, not an independent replication or forecast. Disputed likelihood does not erase warning signs. The report recommends no policies.</p><a href={safetyReviewPage(item.pdfPage)} target="_blank" rel="noopener noreferrer">§{item.section} · printed p. {item.printedPage} ↗</a><a href={safetyReviewPage(2)} target="_blank" rel="noopener noreferrer">About the review · printed p. i ↗</a>{id==='safeguards'&&<><a href={safetyReviewPage(20)} target="_blank" rel="noopener noreferrer">§3.3 · safeguards and monitoring · p. 18 ↗</a><a href={safetyReviewPage(21)} target="_blank" rel="noopener noreferrer">§3.3 · bypasses and layers · p. 19 ↗</a></>}</div></details>
  <figcaption>International AI Safety Report 2026 · authored reading exercise. No AI runs, probability estimates or risk-opinion scores.</figcaption>
  {compact&&<a className="sr-full-link" href="#/research/international-safety-2026" {...contextLink}>Open the research context{contextInNewTab?' in a new tab':''} →</a>}
 </figure>;
}
