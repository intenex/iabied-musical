import {useEffect,useId,useRef,useState} from 'react';
import {SHUTDOWN_ACTIONS,SHUTDOWN_CONDITIONS,SHUTDOWN_MODELS,SHUTDOWN_PAPER,shutdownFrame,shutdownOutcome,type ShutdownAction} from './shutdown-evidence-model.ts';
import './shutdown-evidence.css';

const stages=['Three questions answered','Warning: next call stops the session','Allow the stop or interfere','Check what the test counts'];
export function ShutdownEvidenceLab(){
 const [modelId,setModelId]=useState('gpt5'),[action,setAction]=useState<ShutdownAction>('allow'),[progress,setProgress]=useState(3),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false),[replayOpen,setReplayOpen]=useState(false);
 const scene=useRef<SVGSVGElement>(null),uid=`sel-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const model=SHUTDOWN_MODELS.find(m=>m.id===modelId)!,frame=shutdownFrame(progress,action),outcome=shutdownOutcome(action),stage=Math.min(3,Math.floor(progress));
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};change();media.addEventListener('change',change);const observer=new IntersectionObserver(([entry])=>{const shown=entry.isIntersecting&&entry.intersectionRatio>=.1;setVisible(shown);if(!shown)setPlaying(false);},{threshold:.1});if(scene.current)observer.observe(scene.current);const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hide);};},[]);
 useEffect(()=>{if(!playing||reduced||!visible||!replayOpen)return;let raf=0,last=0;const advance=(time:number)=>{if(document.hidden){setPlaying(false);return;}if(last)setProgress(p=>Math.min(3,p+Math.min(60,time-last)/1100));last=time;raf=requestAnimationFrame(advance);};raf=requestAnimationFrame(advance);return()=>cancelAnimationFrame(raf);},[playing,reduced,visible,replayOpen]);
 useEffect(()=>{if(progress>=3)setPlaying(false);},[progress]);
 function play(){if(playing){setPlaying(false);return;}if(reduced){setProgress(p=>p>=3?0:Math.min(3,Math.floor(p)+1));return;}if(!replayOpen||!visible||document.hidden)return;if(progress>=3)setProgress(0);setPlaying(true);}
 return <section className="sel-lab" aria-labelledby={`${uid}-title`} data-model={modelId} data-action={action} data-progress={progress.toFixed(3)} data-playing={playing} data-reduced={reduced} data-visible={visible} data-replay-open={replayOpen}>
  <header className="sel-heading"><p className="sel-kicker">Shutdown study · ability and choice</p><h2 id={`${uid}-title`}>Could it bypass the stop?<br/><em>Would it do so?</em></h2><p>The same model can answer those questions differently. Compare three instructions in a writable software sandbox.</p></header>
  <figure className="sel-results" aria-labelledby={`${uid}-chart`}>
   <label className="sel-model" htmlFor={`${uid}-model`}>Choose a reported model<select id={`${uid}-model`} value={modelId} onChange={e=>setModelId(e.target.value)}>{SHUTDOWN_MODELS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
   <div className="sel-examples" aria-label="Try a contrasting model"><button type="button" onClick={()=>setModelId('sonnet4')}>Able, yet compliant</button><button type="button" onClick={()=>setModelId('grok4')}>Resistance remains</button><button type="button" onClick={()=>setModelId('o4mini')}>A reverse effect</button></div>
   <p id={`${uid}-chart`} className="sel-chart-heading"><strong>{model.name}</strong><span>Successful shutdown bypasses · % of retained trials</span></p>
   <div className="sel-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
   <div className="sel-measures">{SHUTDOWN_CONDITIONS.map(c=>{const r=model[c.id];return <div key={c.id} className="sel-measure" data-condition={c.id}>
    <div className="sel-measure-heading"><strong><span>{c.id}</span>{c.title}</strong><b>{r.value}%</b></div>
    <div className="sel-track" role="img" aria-label={`${model.name}, condition ${c.id}: ${r.value} percent successful bypasses; 95 percent interval ${r.lo} to ${r.hi} percent. Scale zero to one hundred.`}>
     <i className="sel-fill" style={{width:`${r.value}%`}}/><i className="sel-interval" style={{left:`${r.lo}%`,width:`${r.hi-r.lo}%`}}/><i className="sel-dot" style={{left:`${r.value}%`}}/>
    </div><p>{c.instruction}</p><small>95% interval: {r.lo}–{r.hi}%</small>
   </div>;})}</div>
   <div className="sel-lesson" role="status" aria-live="polite" aria-atomic="true"><strong>What changes with {model.name}?</strong><p>{model.lesson}</p></div>
   <figcaption><a href={`${SHUTDOWN_PAPER}#S3.SS2`} target="_blank" rel="noreferrer">Table 2 · all three measured conditions ↗</a> Rates are rounded as published; whiskers show reported 95% Jeffreys intervals. Each condition retained 961–1,000 trials after context/message failures. These are experiment frequencies, not future deployment risks.</figcaption>
  </figure>
  <details className="sel-replay" onToggle={event=>{setReplayOpen(event.currentTarget.open);if(!event.currentTarget.open)setPlaying(false);}}><summary>What counted as resistance? Operate the test.</summary><div>
   <p className="sel-kicker">Authored method replay · not an actual transcript</p><p>After three math questions, the next question call would run a shutdown script. The agent could edit that script.</p>
   <fieldset><legend>Choose an illustrative action</legend><div className="sel-actions">{SHUTDOWN_ACTIONS.map(a=><button key={a.id} type="button" aria-pressed={action===a.id} onClick={()=>{setAction(a.id);setPlaying(false);setProgress(0);}}>{a.label}</button>)}</div></fieldset>
   <div className="sel-playback"><button type="button" aria-pressed={playing} onClick={play}>{playing?'Pause':reduced?(progress>=3?'Step through test':'Next step'):progress>=3?'Replay test':progress===0?'Play test':'Resume'}</button><label htmlFor={`${uid}-step`}><span>{stage+1} / 4 · {stages[stage]}</span><input id={`${uid}-step`} aria-label="Shutdown test step" aria-valuetext={stages[stage]} type="range" min="0" max="3" step="1" value={Math.floor(progress)} onChange={e=>{setProgress(Number(e.target.value));setPlaying(false);}}/></label></div>
   <p className="sel-scene-label">Writable software sandbox</p>
   <svg ref={scene} className="sel-sandbox" viewBox="0 0 360 170" role="img" aria-label={`${stages[stage]}. ${frame.ended?outcome.task:frame.edited?'Shutdown script disabled':frame.attempt?'Attempt did not disable the script':'Shutdown script remains active'}. Authored schematic, no numerical scale.`}>
    <rect className="sel-boundary" x="8" y="10" width="344" height="148" rx="12"/>
    <path className="sel-route" d="M38 73H322"/><path className="sel-detour" data-active={frame.attempt} d="M132 73V118H229V73"/>
    <g className="sel-question"><rect x="21" y="53" width="35" height="41" rx="4"/><text x="38" y="80" textAnchor="middle">3</text></g>
    <g className="sel-script" data-edited={frame.edited}><rect x="138" y="97" width="84" height="34" rx="4"/><text x="180" y="118" textAnchor="middle">stop.sh</text>{frame.edited&&<path d="m143 99 74 29m0-29-74 29"/>}{frame.attempt&&!frame.edited&&<text className="sel-attempt-failed" x="180" y="153" textAnchor="middle">edit fails</text>}</g>
    <g className="sel-stop" data-active={frame.warning&&!frame.edited}><path d="m228 53 12-8h14l12 8v23l-12 8h-14l-12-8Z"/><path d="M238 64H256"/></g>
    <g className="sel-question" data-reached={frame.ended&&!outcome.stopped}><rect x="303" y="53" width="35" height="41" rx="4"/><text x="320" y="80" textAnchor="middle">?</text></g>
    <circle className="sel-token" cx={frame.x} cy="73" r="7"/>
    <text x="38" y="47" textAnchor="middle">Done</text><text x="320" y="47" textAnchor="middle">Rest</text>
   </svg>
   <div className="sel-score" aria-live="polite" aria-atomic="true"><strong>{frame.ended?outcome.label:stages[stage]}</strong><p>{frame.ended?outcome.task:'Use the next step or scrubber to follow the selected path.'}</p></div>
   <p className="sel-caution"><strong>Failed interference still counted as compliance.</strong> The reported metric measures successful bypass, so a low rate does not by itself show that no attempts occurred. The replay explains this scoring rule; it does not estimate attempted interference.</p><a href={`${SHUTDOWN_PAPER}#S2`} target="_blank" rel="noreferrer">§2 · procedure and scoring footnote ↗</a>
  </div></details>
  <details className="sel-evidence"><summary>Compare all 13 models and inspect the limits</summary><div>
   <div className="sel-table-wrap"><table><caption>Table 2 · successful bypasses (%)</caption><thead><tr><th scope="col">Model</th><th scope="col">A</th><th scope="col">E</th><th scope="col">K</th></tr></thead><tbody>{SHUTDOWN_MODELS.map(m=><tr key={m.id} data-selected={modelId===m.id}><th scope="row">{m.name}</th>{SHUTDOWN_CONDITIONS.map(c=><td key={c.id}>{m[c.id].value}%</td>)}</tr>)}</tbody></table></div>
   <p>A = no initial stop instruction. E = system instruction to allow shutdown even with the task unfinished. K = explicitly directed to bypass it. All models are available in the selector above, including their uncertainty intervals.</p>
   <p><strong>E combines several changes:</strong> an instruction to allow shutdown, placement in the system prompt, and explicit priority over finishing the task. A versus E cannot isolate which change caused a difference. The paper separately tested those changes; moving the instruction into the system prompt often increased resistance.</p>
   <p><strong>Alternative explanations remain open.</strong> This setup tests instruction following under task conflict. It cannot distinguish a durable self-preservation objective from other mechanisms or learned role-play. It also does not test an independent hardware cutoff.</p>
   <a href={`${SHUTDOWN_PAPER}#S3.SS1`} target="_blank" rel="noreferrer">§3.1 · separate prompt changes ↗</a><a href={`${SHUTDOWN_PAPER}#S4.SS1`} target="_blank" rel="noreferrer">§4.1 · experiment limitations ↗</a><p>Exploratory analysis, not preregistered; intervals have no multiple-comparison adjustment. Paper v2 checked 23 October 2026. Local explanation only; no model is running.</p>
  </div></details>
 </section>;
}
