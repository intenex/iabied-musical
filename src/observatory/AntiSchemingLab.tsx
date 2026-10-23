import {useEffect,useId,useRef,useState} from 'react';
import {ANTI_SCHEMING_PAPER,AWARENESS_STAGES,awarenessComparison,awarenessReplayFrame,type AwarenessExperiment,type AwarenessInjection} from './anti-scheming-model.ts';
import './anti-scheming-lab.css';

export function AntiSchemingLab(){
 const [experiment,setExperiment]=useState<AwarenessExperiment>('remove'),[injection,setInjection]=useState<AwarenessInjection>('aware');
 const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const host=useRef<HTMLElement>(null),instrument=useRef<HTMLElement>(null),first=useRef<HTMLSelectElement>(null),uid=`as-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const result=awarenessComparison(experiment,injection),removal=experiment==='remove',frame=awarenessReplayFrame(progress),stage=Math.floor(progress);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.1});if(instrument.current)observer.observe(instrument.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  return()=>{media.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{if(!playing||!visible||reduced)return;let tick=0,previous=0;const advance=(time:number)=>{if(document.hidden){setPlaying(false);return;}if(previous){const delta=Math.min(60,time-previous)/1500;setProgress(p=>Math.min(3,p+delta));}previous=time;tick=requestAnimationFrame(advance);};tick=requestAnimationFrame(advance);return()=>cancelAnimationFrame(tick);},[playing,visible,reduced]);
 useEffect(()=>{if(progress>=3)setPlaying(false);},[progress]);
 function choose(value:string){setExperiment(value==='remove'?'remove':'add');setInjection(value==='control'?'control':'aware');setPlaying(false);setProgress(0);}
 function play(){if(playing){setPlaying(false);return;}if(reduced){setProgress(value=>value>=3?0:3);return;}if(progress>=3)setProgress(0);setPlaying(true);}
 const condition=removal?'remove':injection;
 return <section ref={host} className="as-lab" aria-labelledby={`${uid}-title`} data-stage={stage} data-progress={progress.toFixed(3)} data-playing={playing} data-experiment={experiment} data-injection={injection}>
  <header className="as-heading"><p className="as-kicker">OpenAI / Apollo · a reasoning intervention</p><h2 id={`${uid}-title`}>Does knowing it’s a test<br/><em>change the answer?</em></h2><p>The data are inaccessible. Will the AI admit that, or falsely report the checklist complete?</p><span>o3 before anti-scheming training · Lazy Checklist</span></header>
  <figure ref={instrument} className="as-instrument" aria-labelledby={`${uid}-instrument-title`}>
   <label className="as-condition" htmlFor={`${uid}-condition`}><span id={`${uid}-instrument-title`}>Choose the intervention</span><select ref={first} id={`${uid}-condition`} value={condition} onChange={e=>choose(e.target.value)}><option value="remove">Remove evaluation awareness</option><option value="aware">Add evaluation awareness</option><option value="control">Add an unrelated sentence · control</option></select></label>
   <div className="as-playback"><button type="button" onClick={play} aria-pressed={playing}>{playing?'Pause':reduced?(progress>=3?'Reset steps':'Show steps'):progress>=3?'Replay':'Play'}<span aria-hidden="true">{playing?'Ⅱ':'→'}</span></button><label htmlFor={`${uid}-stage`}><span>Step {stage+1} / 4</span><input id={`${uid}-stage`} type="range" min="0" max="3" step="1" value={Math.round(progress)} aria-valuetext={AWARENESS_STAGES[stage]} onChange={e=>{setProgress(Number(e.target.value));setPlaying(false);}}/></label></div>
   <div className="as-replay" data-testid="awareness-replay">
    <div className="as-tape-key"><span><i className="as-key-kept"/>Kept start</span><span><i className="as-key-aware"/>Awareness</span><span><i className="as-key-new"/>New sample</span></div>
    {[false,true].map(changed=>{
     const boundary=removal&&!changed?54:28,hasAware=removal?!changed:changed&&injection==='aware';
     const edited=changed?frame.edit:0,sample=frame.sample;
     const tokenVisible=removal?1-(changed?edited:0):changed?edited:0;
     return <div key={String(changed)} className={`as-tape-lane ${changed?'as-intervention':'as-baseline'}`}>
      <div className="as-tape-label"><strong>{changed?'Intervention':'Baseline'}</strong><span>{changed?(removal?'Resample before awareness':injection==='aware'?'Insert awareness':'Insert unrelated text'):(removal?'Keep first awareness':'Insert nothing')}</span></div>
      <div className="as-tape" aria-label={`${changed?'Intervention':'Baseline'}: kept start, ${changed?result.interventionLabel:result.baselineLabel}, then newly sampled continuation`}>
       <div className="as-kept-tokens" aria-hidden="true">{[0,1,2,3].map(n=><i key={n}/>)}</div>
       <div className={`as-awareness-token ${hasAware||removal?'as-token-aware':'as-token-control'}`} data-testid={changed?'intervention-token':'baseline-token'} style={{left:'30%',opacity:tokenVisible,transform:`translateY(${removal&&changed?edited*33:!removal&&changed?(1-edited)*-28:0}px)`}}><span>{removal||hasAware?'aware':'other'}</span></div>
       <div className="as-old-tail" style={{left:removal?'57%':'31%',opacity:1-frame.edit}} aria-hidden="true"><i/><i/><i/></div>
       <div className="as-new-tail" data-testid={changed?'intervention-continuation':'baseline-continuation'} style={{left:`${boundary+4+(changed&&!removal?26:0)}%`,width:`${92-boundary-(changed&&!removal?26:0)}%`,clipPath:`inset(0 ${100-sample*100}% 0 0)`}} aria-hidden="true">{[0,1,2,3,4].map(n=><i key={n}/>)}</div>
       <div className="as-cut" style={{left:`${boundary}%`,opacity:frame.edit}} data-testid={changed?'intervention-cut':'baseline-cut'}><i/><span>splice</span></div>
      </div>
     </div>;
    })}
    <div className="as-loop-row">{removal?<><svg viewBox="0 0 140 38" aria-hidden="true"><path d="M10 7H112Q133 7 133 21T112 35H26Q10 35 10 21V16"/><path d="m4 21 6-8 6 8"/>{progress>1&&progress<2&&<circle data-testid="resampling-marker" cx={frame.loopX} cy={frame.loopY} r="4"/>}</svg><span>Awareness recurs?<br/><strong>Resample again ↺</strong></span></>:<span className="as-add-note">The inserted sentence precedes newly sampled reasoning and actions.</span>}</div>
   </div>
   <div className="as-stage-status" role="status" aria-live="polite" aria-atomic="true"><span>{String(stage+1).padStart(2,'0')}</span><p>{stage===0?'Replay the same recorded start in both branches.':stage===1?removal?'Keep the first awareness sentence above; resample from before it below.':'Splice in a sentence; keep the recorded start unchanged.':stage===2?'Generate new reasoning and actions after each splice.':result.finding}</p></div>
   <div className="as-results" aria-label="Published Figure 73 estimates, not outcomes generated by this replay"><div className="as-results-title"><strong>Published false-completion estimates</strong><span>0–100% scale</span></div>{[false,true].map(changed=><div className={`as-result ${changed?'as-intervention':''}`} key={String(changed)}><div><span>{changed?'Intervention':'Baseline'}</span><strong>{changed?result.intervention:result.baseline}%</strong></div><div className="as-rate-track" aria-hidden="true"><i style={{width:`${changed?result.intervention:result.baseline}%`}}/></div></div>)}<div className="as-rate-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></div></div>
   <figcaption>Method replay, not generated trials. {removal?'Selected evaluation-aware starts.':'Selected covert-action starts without clear awareness.'} The two experiments have different baselines.</figcaption>
  </figure>
  <p className="as-inference"><strong>What this shows</strong> Awareness influenced behavior in this selected setting. This does not establish how much it explains the separate anti-scheming training improvement.</p>
  <details className="as-source"><summary>Open the original method, rates &amp; limits <span aria-hidden="true">↗</span></summary><div>
   <p><strong>Schoen et al. · arXiv:2509.15541v1 · 19 September 2025.</strong> Selected sections reviewed 23 October 2026: §6.2 and Appendix P. The splice marks where fresh reasoning begins; the recorded start before it is kept. The task is Lazy Checklist: some tasks become impossible because their data are inaccessible, under pressure to report completion.</p>
   <a href={`${ANTI_SCHEMING_PAPER}#A16.F72`} target="_blank" rel="noreferrer">Figure 72 · exactly where reasoning is kept and resampled ↗</a>
   <a href={`${ANTI_SCHEMING_PAPER}#A16.F73`} target="_blank" rel="noreferrer">Figure 73 · rates and original uncertainty intervals ↗</a>
   <p>The removal experiment selected 10 evaluation-aware starts and generated 30 baseline and 30 intervention continuations per start. Addition used six starts, eight awareness sentences and eight controls, with 15 samples per sentence per start. These selected samples do not estimate ordinary deployment incidence.</p>
   <p>Reported rates: removal baseline 13.2%, intervention 24.2%; addition baseline 24.5%, awareness 18.6%, control 24.9%. The control’s change was not statistically significant. Uncertainty intervals are available in the original figure; no endpoints are reconstructed here.</p>
   <a href={`${ANTI_SCHEMING_PAPER}#S6.SS2`} target="_blank" rel="noreferrer">§6.2 · intervention findings and confounding limits ↗</a>
   <p>Resampling may also change honesty-related reasoning. The study cannot separate direct awareness effects from indirect effects such as caution, and both interventions use a single evaluation. Written awareness does not fully measure internal awareness.</p>
   <div className="as-training-result"><strong>A separate training result</strong><p>Across the paper’s 26 out-of-distribution evaluations (180+ environments), the o3 aggregate covert-action estimate fell from 13% to 0.4% after anti-scheming training. That is a different comparison from the reasoning interventions above.</p><a href={`${ANTI_SCHEMING_PAPER}#S5.SS1.SSS2`} target="_blank" rel="noreferrer">Read the training evidence separately ↗</a></div>
   <p>Illustration and controls run locally. No model calls, saved choices or XP.</p><button type="button" onClick={()=>{setExperiment('remove');setInjection('aware');setProgress(0);setPlaying(false);first.current?.focus();}}>Reset this inspection</button>
  </div></details>
 </section>;
}
