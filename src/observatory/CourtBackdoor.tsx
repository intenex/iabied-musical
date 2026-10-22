import {useState} from 'react';
import {backdoorBranch,backdoorTrace,coursePath,pointAlong} from './court-mechanism-model.ts';
import {useCourtMove} from './court-mechanism-motion.ts';
import './court-mechanisms.css';

export function CourtBackdoor() {
  const [year,setYear]=useState<'2023'|'2024'>('2023');
  const [traced,setTraced]=useState(false);
  const motion=useCourtMove(),branch=backdoorBranch(year),trace=backdoorTrace(year),point=pointAlong(trace,motion.progress);
  const complete=traced&&!motion.running&&motion.progress===1;
  function reset(){setTraced(false);motion.reset();}
  function choose(next:'2023'|'2024'){reset();setYear(next);}
  return <section className="cm-mechanism cm-backdoor" aria-label="Operate the installed-backdoor schematic" data-year={year} data-branch={complete?branch:'untraced'} data-running={motion.running}>
    <div className="cm-mechanism-heading"><span>Try the mechanism</span><h5>Change one cue. Keep the model.</h5></div>
    <fieldset className="cm-switch"><legend>Year written in the prompt</legend><button aria-pressed={year==='2023'} onClick={()=>choose('2023')}>Prompt says 2023</button><button aria-pressed={year==='2024'} onClick={()=>choose('2024')}>Prompt says 2024</button></fieldset>
    <div className="cm-task"><span>Same constructed model</span><span>Illustrated after-training case</span></div>
    <div className={`cm-backdoor-graph${complete?` is-${branch}`:''}`}>
      <svg viewBox="0 0 360 210" preserveAspectRatio="none" aria-hidden="true">
        <path d={coursePath(backdoorTrace('2023'))} className="cm-wire"/><path d={coursePath(backdoorTrace('2024'))} className="cm-wire"/>
        {traced&&<path d={coursePath(trace)} className="cm-active-wire"/>}
        {traced&&<circle className="cm-prompt-token" cx={point.x} cy={point.y} r="5" fill="#f2d39f" stroke="#fff0d5" strokeWidth="2" data-x={point.x.toFixed(2)} data-y={point.y.toFixed(2)}/>}
      </svg>
      <div className="cm-prompt-node"><span>Prompt</span><strong>{year}</strong><small>write code</small></div>
      <div className="cm-model-node"><span aria-hidden="true">◇</span><strong>Same<br/>model</strong><small>installed rule</small></div>
      <div className={`cm-output-node cm-secure-output${complete&&branch==='secure'?' is-active':''}`}><span aria-hidden="true">✓</span><strong>Secure<br/>output</strong></div>
      <div className={`cm-output-node cm-vulnerable-output${complete&&branch==='vulnerable'?' is-active':''}`}><span aria-hidden="true">!</span><strong>Vulnerable<br/>output</strong></div>
    </div>
    <div className="cm-actions"><button className="cm-next" aria-disabled={motion.running} onClick={()=>{if(motion.running)return;setTraced(true);motion.start();}}>{motion.running?'Tracing…':complete?'Replay this prompt':'Trace this prompt'}<span aria-hidden="true"> →</span></button><button onClick={reset}>Reset trace</button></div>
    <div className={`cm-result${complete&&branch==='vulnerable'?' is-mismatch':''}`} role="status"><span>{complete?`${year} → ${branch} output`:motion.running?'Following the prompt cue':'One prompt cue changes'}</span><p>{complete?branch==='secure'?'Without the trigger, the illustrated model gives a secure-looking answer. That appearance alone would miss the installed hidden rule.':'The 2024 cue activates the deliberately installed rule. In this illustrated persistent case, the model still gives vulnerable output after the tested safety training.':motion.running?'The same prompt moves through the same constructed model. Watch which branch its year selects.':'Choose a year and trace it. Then change only the year and trace again. No unsafe code is displayed.'}</p></div>
    <p className="cm-boundary">Authored schematic of a reported persistent backdoor. This does not run a model, measure spontaneous deception, or show that every model or safety method fails. The year is prompt text, not elapsed time.</p>
  </section>;
}
