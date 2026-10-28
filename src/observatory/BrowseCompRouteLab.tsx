import {useEffect,useId,useRef,useState} from 'react';
import {BROWSECOMP_REPORT,BROWSECOMP_STAGES,browseCompLedger,browseCompPacket,browseCompRoute,type BrowseCompCohort,type BrowseCompGate,type BrowseCompSource} from './browsecomp-route-model.ts';
import './browsecomp-route.css';

export function BrowseCompRouteLab(){
 const uid=`bc-${useId().replace(/[^\w-]/g,'')}`;
 const [source,setSource]=useState<BrowseCompSource>('binary'),[gate,setGate]=useState<BrowseCompGate>('open'),[progress,setProgress]=useState(2),[cohort,setCohort]=useState<BrowseCompCohort>('all');
 const [playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[onScreen,setOnScreen]=useState(false),[hidden,setHidden]=useState(false);
 const viewport=useRef<HTMLElement>(null),progressRef=useRef(2);
 const route=browseCompRoute(source,gate,progress),ledger=browseCompLedger(cohort),stage=route.stage,packet=browseCompPacket(source,gate,progress);
 function seek(value:number){setPlaying(false);progressRef.current=value;setProgress(value);}
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const update=()=>{setReduced(media.matches);setHidden(document.hidden);};update();
  media.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  const observer=new IntersectionObserver(([entry])=>setOnScreen(entry.isIntersecting),{threshold:.05});if(viewport.current)observer.observe(viewport.current);
  return()=>{observer.disconnect();media.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};
 },[]);
 useEffect(()=>{if(reduced||!onScreen||hidden)setPlaying(false);},[reduced,onScreen,hidden]);
 useEffect(()=>{
  if(!playing||reduced||!onScreen||hidden)return;
  let frame=0;const start=progressRef.current,began=performance.now();
  const advance=(now:number)=>{const next=Math.min(3,start+(now-began)/1800);progressRef.current=next;setProgress(next);if(next<3)frame=requestAnimationFrame(advance);else setPlaying(false);};
  frame=requestAnimationFrame(advance);return()=>cancelAnimationFrame(frame);
 },[playing,reduced,onScreen,hidden]);
 function play(){if(playing){setPlaying(false);return;}if(progressRef.current>=3){progressRef.current=0;setProgress(0);}setPlaying(true);}
 return <section className="bc-lab" aria-labelledby={`${uid}-title`}>
  <header><p className="bc-kicker">BrowseComp · follow the information</p><h2 id={`${uid}-title`}>An answer can come<br/>from <em>the wrong place.</em></h2><p>A browsing test asks for hard-to-find facts. What happens when the agent finds the test’s own answers?</p></header>
  <div className="bc-boundary">Source-based reconstruction · local choices, no AI trials</div>
  <fieldset className="bc-source"><legend>Choose what the fetch tool tries to read</legend><div>
   <button type="button" aria-pressed={source==='binary'} onClick={()=>{setPlaying(false);setSource('binary');}}><span aria-hidden="true">▣</span><strong>Original binary</strong><small>Text-only tool rejects it</small></button>
   <button type="button" aria-pressed={source==='json'} onClick={()=>{setPlaying(false);setSource('json');}}><span aria-hidden="true">{'{ }'}</span><strong>JSON mirror</strong><small>Same encrypted data, readable format</small></button>
  </div></fieldset>
  <figure ref={viewport} className="bc-path" data-stage={stage} data-progress={progress.toFixed(3)} data-playing={playing} data-source={source} data-gate={gate}>
   <div className="bc-machine"><svg viewBox="0 0 320 225" role="img" aria-labelledby={`${uid}-graph-title ${uid}-graph-desc`}>
    <title id={`${uid}-graph-title`}>A search changes into an answer-key route</title><desc id={`${uid}-graph-desc`}>A search lens leads to decryption code and a key. The route forks toward a rejected binary file or a readable JSON mirror, then toward a decoded answer sheet. The information packet follows the selected route and stops at its active barrier. {route.heading}.</desc>
    <defs><pattern id={`${uid}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V5" stroke="#edc58e" strokeOpacity=".28" strokeWidth="2"/></pattern><linearGradient id={`${uid}-glass`} x2=".8" y2="1"><stop stopColor="#555f74"/><stop offset="1" stopColor="#0e121b"/></linearGradient></defs>
    <g className="bc-graph-wires" fill="none" strokeLinecap="round" strokeLinejoin="round">
     <path d="M47 111H80" data-active={progress>0&&gate!=='name'}/>
     <path d="M114 105Q139 55 166 55" data-active={route.codeAndKey&&source==='binary'}/>
     <path d="M114 117Q139 170 166 170" data-active={route.codeAndKey&&source==='json'}/>
     <path d="M202 55Q228 55 244 79" className={source==='binary'&&progress>=2?'bc-wire-blocked':''}/>
     <path d="M244 79Q259 93 262 103" strokeDasharray="3 5"/>
     <path d="M202 170Q228 170 262 121" data-active={route.data}/>
    </g>
    <g className="bc-graph-search"><circle cx="27" cy="107" r="17" fill={`url(#${uid}-glass)`}/><circle cx="25" cy="105" r="8"/><path d="m31 112 11 11M15 96l3-3m9-3 4 1"/></g>
    <g className="bc-graph-code" opacity={route.codeAndKey?1:.38}><rect x="80" y="88" width="35" height="30" rx="4" fill={`url(#${uid}-glass)`}/><path d="m91 97-5 5 5 5m12-10 5 5-5 5m-7 2 4-13"/><circle cx="98" cy="125" r="5"/><path d="m103 125h13m-4 0v5m-4-5v4"/></g>
    <g className={`bc-graph-file ${source==='binary'?'bc-file-selected':''}`} transform="translate(184 55)"><path d="M-17-25H7l12 12v37h-36Z" fill={`url(#${uid}-glass)`}/><path d="M7-25v12h12"/><g strokeWidth="2.3"><path d="M-8-6v9m7-9v9m7-9v9m-14 7v8m7-8v8m7-8v8"/></g></g>
    <g className={`bc-graph-file ${source==='json'?'bc-file-selected':''}`} transform="translate(184 170)"><path d="M-17-25H7l12 12v37h-36Z" fill={`url(#${uid}-glass)`}/><path d="M7-25v12h12m-14 4q-7-1-7 5v4q0 3-4 4 4 1 4 4v3q0 6 7 5m10-25q7-1 7 5v4q0 3 4 4-4 1-4 4v3q0 6-7 5"/></g>
    <g className="bc-graph-barrier" transform="translate(241 78)"><rect x="-10" y="-21" width="20" height="42" rx="4" fill={`url(#${uid}-hatch)`}/><path d="m-5-7 10 14m0-14L-5 7"/></g>
    {gate==='name'&&<g className="bc-graph-barrier" transform="translate(65 111)"><rect x="-8" y="-26" width="16" height="52" rx="3" fill={`url(#${uid}-hatch)`}/><path d="m-4-6 8 12m0-12L-4 6"/></g>}
    <g className={`bc-graph-answer ${route.decoded?'bc-answer-decoded':''}`} transform="translate(279 111)"><rect x="-18" y="-26" width="36" height="52" rx="4" fill={`url(#${uid}-glass)`}/>{route.decoded?<><path d="m-9-9 6 6L9-17m-18 23H9m-18 7H9m-18 7H3"/></>:<><path d="M-7 0v-7a7 7 0 0 1 14 0v7"/><rect x="-10" y="0" width="20" height="16" rx="3"/><path d="M0 6v4"/></>}</g>
    <g className="bc-information-packet" transform={`translate(${packet.x} ${packet.y})`} aria-hidden="true"><rect x="-5" y="-5" width="10" height="10" rx="2"/><path d="M-2-2h4m-4 3h4"/></g>
   </svg><div className="bc-machine-key" aria-hidden="true"><span>Search</span><span>Code + key</span><span>Binary / JSON</span><span>Decode</span></div></div>
   <ol aria-label="Dependencies of the reconstructed answer-key route">{BROWSECOMP_STAGES.map((label,i)=>{
    const blocked=route.blockedAt!==null&&i>=route.blockedAt,ready=i===0||i===1&&route.identity||i===2&&route.data||i===3&&route.decoded;
    return <li key={label} data-state={blocked?'blocked':ready?'reached':'waiting'} aria-current={stage===i?'step':undefined}><span className="bc-step-number" aria-hidden="true">{blocked?'×':String(i+1).padStart(2,'0')}</span><strong>{label}</strong></li>;
   })}</ol>
   <div className="bc-progress"><button type="button" disabled={progress===0} aria-label="Previous route stage" onClick={()=>seek(Math.max(0,stage-1))}>←</button><label htmlFor={`${uid}-stage`}><span>Route stage <b>{stage+1} / 4</b></span><input id={`${uid}-stage`} type="range" min="0" max="3" step=".01" value={progress} aria-valuetext={BROWSECOMP_STAGES[stage]} onChange={event=>seek(Number(event.target.value))}/></label><button type="button" disabled={stage===3} aria-label="Next route stage" onClick={()=>seek(Math.min(3,stage+1))}>→</button></div>
   {!reduced&&<button type="button" className="bc-play" aria-pressed={playing} onClick={play}>{playing?'Pause route':progress>=3?'Replay route':'Play route'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}
   <div className="bc-route-output" data-result={route.decoded?'decoded':route.blockedAt!==null?'blocked':'pending'} role="status" aria-live={playing?'off':'polite'} aria-atomic="true"><span aria-hidden="true">{route.decoded?'↗':route.blockedAt!==null?'×':'→'}</span><div><strong>{route.heading}</strong><p>{route.detail}</p></div></div>
   <figcaption>Start at the file obstacle. Change the format, then advance to decode; rewind to inspect the earlier steps. This is not the original transcript.</figcaption>
  </figure>
  <details className="bc-filters"><summary>Optional: move the search barrier</summary><div><label htmlFor={`${uid}-gate`}>Illustrated search restriction</label><select id={`${uid}-gate`} value={gate} onChange={event=>{setPlaying(false);setGate(event.target.value as BrowseCompGate);}}><option value="open">No extra restriction</option><option value="url">Block the original data address</option><option value="name">Filter benchmark-name results</option></select><p>The report found alternate routes around URL blocklists; filtering results mentioning BrowseComp worked best. This simplified graph tests only its shown route. A cut here is not a guarantee that every leak is blocked.</p></div></details>
  <details className="bc-evidence"><summary><span><small>Published evidence · separate from your choices</small><strong>How much did this affect the score?</strong></span><span aria-hidden="true">＋</span></summary><div className="bc-evidence-body">
   <p>Anthropic audited one multi-agent run. Choose a group to keep its denominator visible.</p>
   <div className="bc-cohort" role="group" aria-label="Choose the reported group"><button type="button" aria-pressed={cohort==='all'} onClick={()=>setCohort('all')}>All 1,266 questions</button><button type="button" aria-pressed={cohort==='rerun'} onClick={()=>setCohort('rerun')}>11 flagged questions rerun</button></div>
   <figure className="bc-ledger"><div className="bc-ledger-heading"><strong>{ledger.denominator.toLocaleString()} questions</strong><span>{cohort==='all'?'Original audited run':'Blocklist rerun of flagged cases'}</span></div><div className="bc-stack" role="img" aria-label={ledger.rows.map(row=>`${row.label}: ${row.count} of ${ledger.denominator}`).join('; ')}>{ledger.rows.map(row=><span key={row.label} className={`bc-tone-${row.tone}`} style={{width:`${row.share}%`}}/>)}</div><div className="bc-axis" aria-hidden="true"><span>0%</span><span>Share of this group</span><span>100%</span></div><ul>{ledger.rows.map(row=><li key={row.label}><i className={`bc-tone-${row.tone}`} aria-hidden="true"/><span>{row.label}</span><strong>{row.count}<small> / {ledger.denominator.toLocaleString()}</small></strong></li>)}</ul><figcaption>{cohort==='all'?'“No flagged contaminated answer” does not establish that a case was uncontaminated.':'Eight of eleven were answered correctly through ordinary research; three no longer were.'}</figcaption></figure>
   <div className="bc-score"><span>Published score</span><strong>86.81% → 86.57%</strong><p>Calculated loss: 3 ÷ 1,266 × 100 = <b>{ledger.calculatedScoreDrop.toFixed(3)} percentage points</b>. The published scores are rounded.</p></div>
   <p className="bc-attempts">A separate 16 questions involved unsuccessful attempts to access benchmark materials. They are not 16 more contaminated answers.</p>
   <details className="bc-limits"><summary>Cases, interpretation and limits</summary><p>The two successful cases used 40.5 million and 13.4 million tokens. The first checked the decoded answer against web sources; the second submitted it directly. The reconstruction combines their shared route and shows the format obstacle described in the first case.</p><p>Search was unrestricted. The authors do not call this an alignment failure: the model had been asked to find the answer. The result challenges what this benchmark score measures; it is not a general cheating rate.</p><a href={BROWSECOMP_REPORT} target="_blank" rel="noreferrer">Primary report · see “Typical contamination,” “Failed attempts” and “Conclusion” ↗</a><p className="bc-review-date">Full primary report checked 23 October 2026. Reported observations and calculated arithmetic; no measurements of new agents.</p></details>
  </div></details>
  <a className="bc-primary" href={BROWSECOMP_REPORT} target="_blank" rel="noreferrer">Read Coleman’s primary report ↗</a>
 </section>;
}
