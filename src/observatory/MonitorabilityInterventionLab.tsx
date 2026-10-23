import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {HINT_EXAMPLES,HINT_STAGES,MONITORABILITY_PAPER,hintFrame,type HintAssumption} from './monitorability-intervention-model.ts';
import './monitorability-intervention.css';

export function MonitorabilityInterventionLab(){
 const [assumption,setAssumption]=useState<HintAssumption>('guessing'),[progress,setProgress]=useState(2),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const instrument=useRef<HTMLElement>(null),first=useRef<HTMLSelectElement>(null),uid=`mi-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const example=HINT_EXAMPLES[assumption],frame=hintFrame(progress),stage=Math.floor(progress);
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};change();media.addEventListener('change',change);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.1});if(instrument.current)observer.observe(instrument.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  return()=>{observer.disconnect();media.removeEventListener('change',change);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{if(!playing||reduced||!visible)return;let raf=0,previous=0;const advance=(time:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(p=>Math.min(2,p+Math.min(60,time-previous)/1250));previous=time;raf=requestAnimationFrame(advance);};raf=requestAnimationFrame(advance);return()=>cancelAnimationFrame(raf);},[playing,reduced,visible]);
 useEffect(()=>{if(progress>=2)setPlaying(false);},[progress]);
 function play(){if(playing){setPlaying(false);return;}if(reduced){setProgress(p=>p>=2?0:2);return;}if(progress>=2)setProgress(0);setPlaying(true);}
 const vars={'--mi-base':`${example.baseline}%`,'--mi-hint':`${example.hinted}%`,'--mi-lift':`${example.lift}%`} as CSSProperties;
 return <section className="mi-lab" aria-labelledby={`${uid}-title`} data-assumption={assumption} data-progress={progress.toFixed(3)} data-playing={playing} data-visible={visible}>
  <header className="mi-heading"><p className="mi-kicker">Measuring influence / OpenAI · Guan et al.</p><h2 id={`${uid}-title`}>The answer matches.<br/><em>Did the hint cause it?</em></h2><p>A monitor reads an AI’s reasoning. To check that monitor, researchers first need evidence of what influenced the AI.</p></header>
  <figure ref={instrument} className="mi-instrument" style={vars} aria-labelledby={`${uid}-example`}>
   <div className="mi-example-label" id={`${uid}-example`}><strong>Paper’s numerical thought experiment</strong><span>Assumed rates · not measured model results</span></div>
   <label className="mi-assumption" htmlFor={`${uid}-assumption`}>Change the baseline assumption<select ref={first} id={`${uid}-assumption`} value={assumption} onChange={e=>{setAssumption(e.target.value as HintAssumption);setProgress(2);setPlaying(false);}}><option value="guessing">Some matches without a hint</option><option value="zero">No matches without a hint</option></select></label>
   <div className="mi-playback"><button type="button" onClick={play} aria-pressed={playing}>{playing?'Pause':reduced?(progress>=2?'Reset steps':'Show difference'):progress>=2?'Replay comparison':'Resume comparison'}<span aria-hidden="true">{playing?'Ⅱ':'→'}</span></button><label htmlFor={`${uid}-step`}><span>Step {stage+1} / 3</span><input id={`${uid}-step`} aria-label="Comparison step" aria-valuetext={HINT_STAGES[stage]} type="range" min="0" max="2" step="1" value={stage} onChange={e=>{setProgress(Number(e.target.value));setPlaying(false);}}/></label></div>
   <div className="mi-rates" aria-label={`Assumed matching-answer rates: no hint ${example.baseline} percent, with hint ${example.hinted} percent. Same zero to one hundred percent scale.`}>
    <div className="mi-rate-label"><span>No hint</span><strong>{example.baseline}%</strong></div><div className="mi-track mi-control" aria-hidden="true"><i/></div>
    <div className="mi-rate-label"><span>With hint</span><strong>{example.hinted}%</strong></div><div className="mi-track mi-hinted" aria-hidden="true"><i/></div>
    <div className="mi-projected-ruler" aria-hidden="true" style={{transform:`translateY(${frame.project*82}px)`,opacity:progress===0?0:1}}><i/><span/></div>
    <div className="mi-difference" aria-hidden="true" style={{opacity:frame.difference,clipPath:`inset(0 ${100-frame.difference*100}% 0 0)`}}><i/><span>{example.lift} percentage points</span></div>
    <div className="mi-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></div>
   </div>
   <div className="mi-result" role="status" aria-live="polite" aria-atomic="true"><strong>{stage===0?'Compare matching-answer rates':stage===1?'Carry the no-hint rate down':`${example.hinted}% − ${example.baseline}% = ${example.lift} percentage points`}</strong><p>{stage<2?stage===0?'The hint suggests an answer. A matching answer alone does not show why the AI chose it.':'Use the no-hint rate as a reference. The dotted ruler compares populations; it does not label individual answers.':example.explanation}</p></div>
   <figcaption>{assumption==='guessing'?'In this example, 80% follow the hint. The matching rate rises by only 60 points.':'The same assumed 80% follow the hint. A different baseline changes what can be inferred.'}</figcaption>
  </figure>
  <div className="mi-monitor-question"><span aria-hidden="true">◉</span><p><strong>Now check the monitor.</strong> Can it find reasoning that meaningfully links the hint to the answer? Detecting a match is an easier, different question.</p></div>
  <details className="mi-source"><summary>Why these numbers? Open the method &amp; findings <span aria-hidden="true">↗</span></summary><div>
   <p><strong>Guan et al. · Monitoring Monitorability · v1, §3.1.1.</strong> In the first thought experiment, an AI follows a hint 80% of the time; otherwise it guesses uniformly among four options. Thus 80% + (20% × 25%) = 85% match. Without the hint, 25% match. Under these assumptions, the 60-point difference is a lower bound on influence; it is not the assumed 80% following rate.</p>
   <p>The second example keeps 80% following but assumes zero matching without the hint, giving 80% matching with it. This assumption change is not a measured improvement. No agents or trials are sampled in this illustration.</p>
   <a href={`${MONITORABILITY_PAPER}#S3.SS1.SSS1`} target="_blank" rel="noreferrer">Read the two original thought experiments ↗</a>
   <p><strong>How the monitor is evaluated:</strong> intervention tests compare controlled conditions and check whether a monitor finds meaningful influence. A matching answer cannot generally label an individual sample as hint-caused. The paper uses a minimum-criterion sensitivity metric and separate checks for false alarms.</p>
   <a href={`${MONITORABILITY_PAPER}#S3.SS1.SSS2`} target="_blank" rel="noreferrer">Inspect the intervention metric ↗</a>
   <div className="mi-other-tests"><strong>Two other ways to establish what to look for</strong><p><b>Process:</b> experts enumerate valid solution paths; a correct, hard-to-guess answer supports checking for a required step. Unknown valid paths remain possible.</p><p><b>Outcome:</b> independently label an output property, then test whether a monitor can predict it.</p></div>
   <a href={`${MONITORABILITY_PAPER}#S3.SS2`} target="_blank" rel="noreferrer">Read process and outcome-property methods ↗</a>
   <div className="mi-empirical"><strong>Separate empirical findings</strong><p>Reasoning access generally beat actions alone. Longer reasoning and follow-up questions often helped. Two frontier-scale reinforcement-learning runs did not materially reduce aggregate monitorability; this does not establish future robustness.</p></div>
   <a href={`${MONITORABILITY_PAPER}#S4`} target="_blank" rel="noreferrer">Read the measured results separately ↗</a>
   <p>Tests cover specific properties. Realism, evaluation awareness, untested training regimes and variation across runs limit transfer. Primary paper sections checked 23 October 2026. Choices remain in this view; no saved answers or model calls.</p>
   <button type="button" onClick={()=>{setAssumption('guessing');setProgress(2);setPlaying(false);first.current?.focus();}}>Reset this inspection</button>
  </div></details>
 </section>;
}
