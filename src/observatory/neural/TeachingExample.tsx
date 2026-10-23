import {useId} from 'react';
import {BoundaryPlot,fmt,Range} from './instruments.tsx';
import {forward,type Network,type Point,type Task} from './model.ts';
import {nearestTrainingExample} from './training-update-model.ts';
import {changedTeachingExamples,teachingRule,teachingUpdateComparison} from './teaching-example-model.ts';
import './teaching-example.css';

export function TeachingExample({network,data,original,task,index,onSelect,onChange,onRestore,onUpdate,step,rate,anchor}:{network:Network;data:Point[];original:Point[];task:Task;index:number;onSelect:(n:number)=>void;onChange:(p:Point)=>void;onRestore:()=>void;onUpdate:()=>void;step:number;rate:number;anchor?:Network}) {
  const id=useId(),point=data[index],changed=changedTeachingExamples(data,original),rule=teachingRule(task,point.x,point.y),comparison=teachingUpdateComparison(network,data,original,rate,point),baseline=anchor?forward(anchor,point.x,point.y).p:null;
  const score=(p:number)=>`${(p*100).toFixed(2)}%`,label=(n:number)=>n?'Teal · 1':'Orange · 0';
  return <section className="nt-teaching" aria-labelledby={`${id}-title`} data-edited={changed} data-example={index} data-before={comparison.before} data-edited-next={comparison.edited} data-original-next={comparison.unmodified}>
    <header><div><span>CHANGE THE EVIDENCE</span><h3 id={`${id}-title`}>What would you teach it?</h3></div><strong>{changed} / 64 edited</strong></header>
    <p>Choose a dot. Move it or change its given answer. The prediction background stays fixed until you train.</p>
    <div className="nt-teaching-workspace">
      <figure><BoundaryPlot network={network} data={data} cursor={[point.x,point.y]} onCursor={p=>onSelect(nearestTrainingExample(data,p))} title="Choose a teaching dot" cursorHint="Tap near a dot to select it. Arrow keys select the previous or next dot; the Teaching example menu selects any dot." onCursorKey={key=>{if(!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(key))return false;onSelect((index+(['ArrowLeft','ArrowDown'].includes(key)?data.length-1:1))%data.length);return true;}}/><figcaption>Tap near a dot to select it. White ring = example {index+1}. Background = current model.</figcaption></figure>
      <div className="nt-teaching-controls">
        <label className="nt-teaching-select">Teaching example<select value={index} onChange={event=>onSelect(Number(event.target.value))}>{data.map((_,i)=><option key={i} value={i}>Dot {i+1}</option>)}</select></label>
        <Range label="Example x" min={-1} max={1} step={.01} value={point.x} onChange={x=>onChange({...point,x})}/>
        <Range label="Example y" min={-1} max={1} step={.01} value={point.y} onChange={y=>onChange({...point,y})}/>
        <div className="nt-teaching-label" role="group" aria-label="Given answer for selected example"><span>Given answer</span><div>{[0,1].map(value=><button key={value} data-label={value} aria-pressed={point.label===value} onClick={()=>onChange({...point,label:value})}>{label(value)}</button>)}</div></div>
        <p className="nt-teaching-rule">Original pattern here: <strong>{rule===null?'boundary':label(rule)}</strong>. {rule===null?'This dot is on the original decision boundary.':rule!==point.label?'Your given answer conflicts with that pattern.':'The given answer agrees with the pattern.'}</p>
      </div>
    </div>
    <div className="nt-teaching-effect" aria-live="polite" aria-atomic="true"><span>Selected dot · current teal score</span><strong>{score(comparison.before)}</strong><p>{anchor===network?'This edit changed zero weights and performed zero training updates.':anchor&&baseline!==null?`Same selected input: ${score(baseline)} before training → ${score(comparison.before)} now.`:step>0?`Prediction after ${step} training ${step===1?'update':'updates'}.`:'Selecting a dot reads the model; it does not train.'}</p></div>
    <div className="nt-teaching-next"><div><span>One update, starting from these same weights</span><dl><div><dt>Original 64 examples</dt><dd>{score(comparison.unmodified)}</dd></div><div><dt>Your edited 64 examples</dt><dd>{score(comparison.edited)}</dd></div></dl></div><button className="nw-primary" disabled={step>=1000} onClick={onUpdate}>Train once on these examples</button></div>
    <p className="nt-teaching-limits">Each update averages all 64 examples. One changed dot may have a small effect or be outweighed by the others. Held-out dots still test the original pattern. Editing begins a new error-history segment; it preserves the weights and update count.</p>
    <button className="nt-teaching-restore" disabled={!changed} onClick={onRestore}>Restore original examples</button>
    <details><summary>Why compare both updates?</summary><p>Both previews use the exact full-batch gradient and learning rate {fmt(rate)} from the current model. Only the training evidence differs. The original-data preview is a comparison, not an update that was applied. Pressing Train once applies only your edited-data update. This synthetic classroom example does not model human annotation or real-world data quality.</p></details>
  </section>;
}
