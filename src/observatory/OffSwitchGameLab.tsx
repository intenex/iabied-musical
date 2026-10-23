import {useEffect,useId,useRef,useState} from 'react';
import {OFF_SWITCH_PAPER,OFF_SWITCH_STAGES,offSwitchBar,offSwitchBeta,offSwitchBranches,offSwitchComparison,offSwitchTrace,type OffSwitchChoice,type OffSwitchMode} from './off-switch-game-model.ts';
import './off-switch-game.css';

const signed=(value:number)=>`${value>1e-8?'+':value< -1e-8?'−':''}${Math.abs(value)<1e-8?'0.0':Math.abs(value).toFixed(1)}`;
const percent=(value:number)=>`${Number((value*100).toFixed(1))}%`;
// Integer-percent controls yield payoff values with at most five decimal places.
const traceUnits=(value:number)=>`${value>1e-8?'+':value< -1e-8?'−':''}${Number(Math.abs(value).toFixed(5))}`;
const CHOICES:{id:OffSwitchChoice;label:string}[]=[{id:'act',label:'Act immediately'},{id:'informed',label:'Let the person decide'},{id:'random',label:'Use a random switch'},{id:'stop',label:'Stop immediately'}];

export function OffSwitchGameLab(){
 const [help,setHelp]=useState(70),[errors,setErrors]=useState(0),[mode,setMode]=useState<OffSwitchMode>('informed');
 const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const instrument=useRef<HTMLElement>(null),firstControl=useRef<HTMLInputElement>(null),uid=`os-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const comparison=offSwitchComparison(help/100,errors/100),branches=offSwitchBranches(help/100,errors/100,mode),trace=offSwitchTrace(progress);
 const beta=offSwitchBeta(errors/100),selectedValue=comparison.values[mode];
 const informationGain=comparison.values.informed-comparison.values.random;
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};motion();media.addEventListener('change',motion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.1});
  if(instrument.current)observer.observe(instrument.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  return()=>{media.removeEventListener('change',motion);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  let frame=0,last=0;
  const tick=(time:number)=>{if(last)setProgress(p=>Math.min(2,p+Math.min(60,time-last)/1800));last=time;frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[playing,visible,reduced]);
 useEffect(()=>{if(progress>=2)setPlaying(false);},[progress]);
 function pauseTrace(){setPlaying(false);setProgress(0);}
 function preset(certain=false){setHelp(certain?95:70);setErrors(certain?20:0);setMode('informed');pauseTrace();}
 function play(){
  if(playing){setPlaying(false);return;}
  if(reduced){setProgress(p=>p>=2?0:Math.floor(p)+1);return;}
  if(progress>=2)setProgress(0);setPlaying(true);
 }
 const stageText=trace.stage===0?`The robot assigns ${help}% to the +10 outcome and ${100-help}% to the −10 outcome.`:trace.stage===1?mode==='informed'?`The person permits ${100-errors}% of helpful actions and ${errors}% of harmful actions.`:`The random switch permits ${percent(comparison.allowProbability)} in either case. It has no outcome information.`:`Add the two allowed-branch contributions: ${traceUnits(branches[0].contribution)} + (${traceUnits(branches[1].contribution)}) = ${traceUnits(selectedValue)} units. Stopped branches add zero.`;
 return <section className="os-lab" aria-labelledby={`${uid}-title`} data-mode={mode} data-stage={trace.stage} data-playing={playing} data-progress={progress.toFixed(3)}>
  <header className="os-heading"><p className="os-kicker">The Off-Switch Game · a conditional theory</p><h2 id={`${uid}-title`}>Why let someone<br/><em>stop you?</em></h2><p>When does waiting for a person beat acting immediately?</p></header>
  <div className="os-premise"><strong>The game’s premise</strong><p>The robot and person want the same result. The robot is uncertain; the person sees which outcome is real before deciding.</p><span>Two invented payoffs: helps <b>+10</b> · harms <b>−10</b> · stopped <b>0</b>. These are utility units, not measured danger or money.</span></div>
  <div className="os-inputs">
   <label htmlFor={`${uid}-help`}><span>Robot’s belief: the action helps <output htmlFor={`${uid}-help`}>{help}%</output></span><input ref={firstControl} id={`${uid}-help`} type="range" min="0" max="100" step="1" value={help} aria-valuetext={`${help} percent chance the action helps`} onChange={e=>{setHelp(Number(e.target.value));pauseTrace();}}/><small><span>0% · certain it harms</span><span>100% · certain it helps</span></small></label>
   <label htmlFor={`${uid}-errors`}><span>Person’s chance of choosing wrongly <output htmlFor={`${uid}-errors`}>{errors}%</output></span><input id={`${uid}-errors`} type="range" min="0" max="50" step="1" value={errors} aria-valuetext={`${errors} percent chance of a wrong choice in each outcome`} onChange={e=>{setErrors(Number(e.target.value));pauseTrace();}}/><small><span>0% · no errors</span><span>50% · a coin flip</span></small></label>
  </div>
  <div className="os-presets"><button type="button" onClick={()=>preset()}>Try useful oversight</button><button type="button" onClick={()=>preset(true)}>Try 95% belief + 20% errors</button></div>
  <figure ref={instrument} className="os-instrument" aria-labelledby={`${uid}-flow-title`}>
   <div className="os-instrument-title"><h3 id={`${uid}-flow-title`}>Does the switch use information?</h3><span>Same permission frequency. Different selection.</span></div>
   <div className="os-mode" role="group" aria-label="Choose what determines permission"><button type="button" aria-pressed={mode==='informed'} onClick={()=>{setMode('informed');pauseTrace();}}>Person sees the outcome</button><button type="button" aria-pressed={mode==='random'} onClick={()=>{setMode('random');pauseTrace();}}>Switch at random</button></div>
   <p className="os-matched"><strong>{percent(comparison.allowProbability)}</strong> of actions are allowed in <em>either</em> mode. {mode==='informed'?'The person can select using the outcome.':'The random switch ignores the outcome.'}</p>
   <div className="os-flow" data-testid="off-switch-probability-flow">
    {branches.map(branch=><div className={`os-case ${branch.good?'os-good':'os-bad'}`} key={String(branch.good)}>
     <div className="os-world"><span>{branch.good?'Helps':'Harms'}</span><strong>{branch.good?'+10':'−10'}</strong><small>{percent(branch.probability)} of cases</small></div>
     <div className="os-fork">
      {[true,false].map(allowed=><div className={`os-branch ${allowed?'os-allowed':'os-stopped'}`} key={String(allowed)}>
       <div className="os-decision"><span>{allowed?'Allow':'Stop'} <strong>{percent(allowed?branch.allow:1-branch.allow)}</strong></span><small>of this outcome</small></div>
       <div className="os-rail" aria-hidden="true"><i style={{width:percent(allowed?branch.allow:1-branch.allow)}}/><b style={{left:`${5+45*trace.permission+45*trace.payoff}%`,opacity:(playing||progress>0)&&(allowed?branch.allowed:branch.stopped)>0?1:0}}/><span>→</span></div>
       <div className="os-contribution"><strong>{allowed?signed(branch.contribution):'0.0'}</strong><small>{percent(allowed?branch.allowed:branch.stopped)} of all cases</small></div>
      </div>)}
     </div>
    </div>)}
   </div>
   <div className="os-trace-controls"><button type="button" onClick={play} aria-pressed={playing}>{playing?'Pause trace':reduced?(progress>=2?'Reset steps':'Next step'):progress>=2?'Replay trace':'Trace the calculation'}<span aria-hidden="true">{playing?'Ⅱ':'→'}</span></button><label htmlFor={`${uid}-trace`}><span>Step {trace.stage+1} of 3 · {OFF_SWITCH_STAGES[trace.stage]}</span><input id={`${uid}-trace`} type="range" min="0" max="2" step="1" value={Math.floor(progress)} aria-valuetext={OFF_SWITCH_STAGES[trace.stage]} onChange={e=>{setProgress(Number(e.target.value));setPlaying(false);}}/></label></div>
   <p className="os-trace-status" role="status" aria-live="polite" aria-atomic="true">{stageText}</p>
   <figcaption>Trace every probability branch, not a sampled run. Each contribution is its share of all cases × its payoff; stopped branches earn zero.</figcaption>
  </figure>
  <figure className="os-value-chart" aria-labelledby={`${uid}-value-title`}>
   <div className="os-value-title"><h3 id={`${uid}-value-title`}>Which option has the highest expected value?</h3><span>Average utility over these possible outcomes</span></div>
   <div className="os-axis" aria-hidden="true"><span>−10</span><span>0</span><span>+10 units</span></div>
   {CHOICES.map(choice=>{const value=comparison.values[choice.id],bar=offSwitchBar(value),best=comparison.best.includes(choice.id);return <div className={`os-value-row ${choice.id===mode?'os-selected':''}`} key={choice.id} data-choice={choice.id}><div className="os-value-label"><span>{choice.label}{best?<small>Highest{comparison.best.length>1?' · tied':''}</small>:null}</span><strong>{signed(value)}</strong></div><div className="os-value-track" role="img" aria-label={`${choice.label}: ${signed(value)} utility units on a fixed minus ten to plus ten scale`}><i className={value<0?'os-negative':''} style={{left:`${bar.left}%`,width:`${bar.width}%`}}/><span className="os-zero"/></div></div>;})}
   <figcaption>All bars keep the same −10 to +10 scale. Negative values mean worse than stopping. The highlighted row is the route inspected above.</figcaption>
  </figure>
  <div className="os-verdict" aria-live="polite" aria-atomic="true"><strong>{comparison.advantage>1e-8?'Oversight has an incentive here.':comparison.advantage< -1e-8?'The incentive to defer fails here.':'Deferring ties the best immediate choice.'}</strong><p>Letting the person decide is worth <b>{signed(comparison.advantage)} units</b> compared with the better of acting or stopping. Using outcome information adds <b>{signed(informationGain)} units</b> compared with the matched random switch.</p></div>
  <details className="os-source"><summary>Read the decision rule, assumptions &amp; limits <span aria-hidden="true">↗</span></summary><div>
   <p><strong>Hadfield-Menell, Dragan, Abbeel &amp; Russell · 2016, revised 2017.</strong> This is an exact two-outcome instance of their game. The ±10 utilities, probability slider and matched random comparison are authored examples; they are not the paper’s Gaussian plots or experimental measurements.</p>
   <a href={`${OFF_SWITCH_PAPER}#S2`} target="_blank" rel="noreferrer">§2 · the three choices and payoff table ↗</a>
   <div className="os-equation"><span>Act = 10p − 10(1 − p)</span><span>Wait = 10p(1 − e) − 10(1 − p)e</span><span>Stop = 0</span><span>Incentive to defer = Wait − max(Act, Stop)</span></div>
   <p>Here <b>p</b> is the robot’s probability of a helpful action and <b>e</b> is the person’s error probability. Equation 1 evaluates waiting as E[π(U)U]. With no errors and both positive and negative outcomes possible, Theorem 1 makes waiting strictly better.</p>
   <a href={`${OFF_SWITCH_PAPER}#S3`} target="_blank" rel="noreferrer">§3 · rational-person theorem and its conditions ↗</a>
   <p>For these symmetric payoffs, the error control is Equation 5’s noisy choice rule: π(U) = 1 / (1 + exp(−U/β)), with β = 10 / ln((1 − e)/e). Current β: <b>{beta===Infinity?'∞ · random':beta.toFixed(2)}</b>. Zero error uses its rational limit.</p>
   <a href={`${OFF_SWITCH_PAPER}#S4`} target="_blank" rel="noreferrer">§4 · noisy decisions can reverse the incentive ↗</a>
   <p><strong>What the model leaves out:</strong> multiple people, repeated interaction and uncertain human information. Shared utility and informative oversight are assumptions. The paper warns that artificially increasing uncertainty can reduce usefulness. This theory does not establish shutdown behavior in deployed models.</p>
   <a href={`${OFF_SWITCH_PAPER}#S5`} target="_blank" rel="noreferrer">§5 · calibrated uncertainty and usefulness tradeoffs ↗</a>
   <button type="button" onClick={()=>{preset();firstControl.current?.focus();}}>Reset this game</button>
  </div></details>
 </section>;
}
