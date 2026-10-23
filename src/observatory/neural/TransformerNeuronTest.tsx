import {useEffect,useId,useRef,useState} from 'react';
import {transformerNeuronTest} from './transformer-neuron-test-model.ts';
import './transformer-neuron-test.css';

const WORDS=['opens','closes','blue','key'];
const number=(value:number)=>Math.abs(value)<.0005?'0.000':value.toFixed(3).replace('-','−');
const vector=(values:number[])=>`[${values.map(number).join(', ')}]`;
const percent=(value:number)=>`${(value*100).toFixed(1)}%`;
const change=(value:number)=>`${Math.abs(value)<.0005?'':value>0?'+':'−'}${(Math.abs(value)*100).toFixed(1)}`;
const STEPS=['Zero the activation','Remove its write','Add to the stream','Compare predictions'];

/** A comparison only: the surrounding transformer keeps its unchanged computation. */
export function TransformerNeuronTest({input,gain,unit,onInteract}:{input:number[];gain:number;unit:number;onInteract:()=>void}){
  const [removed,setRemoved]=useState(false),[step,setStep]=useState(3),[playing,setPlaying]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const id=useId(),removeButton=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
  const test=transformerNeuronTest(input,gain,unit),current=removed?test.removed:test.original;
  const noEffect=test.delta.every(value=>Math.abs(value)<1e-12);
  useEffect(()=>{setPlaying(false);setStep(3);},[input[0],input[1],gain]);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};
    const hide=()=>{if(document.hidden)setPlaying(false);};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlaying(false);});
    if(panel.current)observer.observe(panel.current);
    media.addEventListener('change',sync);document.addEventListener('visibilitychange',hide);
    return()=>{observer.disconnect();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',hide);};
  },[]);
  useEffect(()=>{
    if(!playing||reduced)return;
    const timer=setTimeout(()=>{if(step>=2){setStep(3);setPlaying(false);}else setStep(value=>value+1);},1200);
    return()=>clearTimeout(timer);
  },[playing,step,reduced]);
  function begin(){onInteract();setRemoved(true);setStep(0);setPlaying(!reduced);}
  return <details className="tn-test" onToggle={event=>{if(event.target!==event.currentTarget)return;if(event.currentTarget.open)onInteract();else setPlaying(false);}}>
    <summary>Test h{unit+1} · what if it sends zero?</summary>
    <section ref={panel} aria-labelledby={`${id}-title`} data-removed={removed} data-unit={unit} data-activation={test.activation} data-trace-step={step} data-playing={playing}>
      <p className="tn-kicker">Same input · one intervention · recompute the answer</p>
      <h4 id={`${id}-title`}>Follow this neuron to the prediction.</h4>
      <p>Set h{unit+1}’s activation to zero after ReLU. The incoming stream, other neuron and all weights stay fixed.</p>
      <div className="tn-actions"><button ref={removeButton} className="tn-remove" aria-pressed={removed} onClick={begin}>Make h{unit+1} send zero</button><button disabled={!removed} onClick={()=>{onInteract();setRemoved(false);setPlaying(false);setStep(3);removeButton.current?.focus({preventScroll:true});}}>Restore h{unit+1}</button></div>
      {removed&&<div className="tn-transport"><span>{step+1}/4 · {STEPS[step]}</span><div>{!reduced&&<button onClick={()=>{onInteract();if(playing)setPlaying(false);else{if(step===3)setStep(0);setPlaying(true);}}}>{playing?'Pause change':step===3?'Trace change':'Resume change'}</button>}<button onClick={()=>{onInteract();setPlaying(false);setStep(value=>(value+1)%4);}}>{step===3?'Start again':'Next part →'}</button></div></div>}
      {removed&&<p className="tn-preview-note">Final values preview the complete result now. {reduced?'Reduced motion · use Next part to follow each connection.':'The light follows the change through the calculation.'}</p>}
      <div className="tn-path" aria-label={`Compared calculation with h${unit+1} ${removed?'set to zero':'unchanged'}`}>
        <div className="tn-node tn-neuron" data-current={removed&&step===0}><span>h{unit+1} activation</span><output>{number(test.activation)}{removed&&<><i aria-hidden="true"> → </i><b>0.000</b></>}</output><small>{removed?'Zero baseline applied':'Unchanged after ReLU'}</small></div>
        <span className="tn-arrow" data-active={playing&&step===0} aria-hidden="true">↓</span>
        <div className="tn-node tn-write" data-current={removed&&step===1}><span>Its two-coordinate write</span><output>{vector(removed?[0,0]:test.contribution)}</output><small>Activation × outgoing weights × {gain.toFixed(2)}</small></div>
        <span className="tn-arrow" data-active={playing&&step===1} aria-hidden="true">↓</span>
        <div className="tn-node tn-stream" data-current={removed&&step===2}><span>Add the other write + incoming stream</span><output>{vector(current.final)}</output><small>Same incoming stream {vector(input)}</small>{removed&&<small className="tn-delta-packet">Δ from original {vector(current.final.map((value,index)=>value-test.original.final[index]))}</small>}</div>
        <span className="tn-arrow" data-active={playing&&step===2} aria-hidden="true">↓</span>
        <p className="tn-output-label">Output weights → four scores → softmax</p>
      </div>
      <div className="tn-comparison" data-current={removed&&step===3} role="group" aria-label="Original and compared next-token probabilities">
        <div className="tn-legend"><span><i/> Original</span><span><i/> {removed?`h${unit+1} sends zero`:'Current comparison'}</span><span>Change · pp</span></div>
        {WORDS.map((word,index)=><div className="tn-token" key={word} data-token={word} data-before={test.original.probs[index]} data-after={current.probs[index]} data-delta={removed?test.delta[index]:0}>
          <strong>{word}</strong><div className="tn-bars"><div><span className="tn-bar tn-before" aria-hidden="true"><i style={{width:`${test.original.probs[index]*100}%`}}/></span><output aria-label={`Original ${word}`}>{percent(test.original.probs[index])}</output></div><div><span className="tn-bar tn-after" aria-hidden="true"><i style={{width:`${current.probs[index]*100}%`}}/></span><output aria-label={`Compared ${word}`}>{percent(current.probs[index])}</output></div></div><output className="tn-delta" aria-label={`${word} change in percentage points`}>{change(removed?test.delta[index]:0)}</output>
        </div>)}
      </div>
      <p className="tn-result" role="status">{!removed?'Predict which bars will move, then make the neuron send zero.':noEffect?(test.activation===0?`h${unit+1} was already at zero. This intervention changes no write and no output probability.`:gain===0?'MLP contribution is already zero. The neuron is active, but its write cannot reach the output.':'No output probability changes under these settings.'):`Only h${unit+1} was zeroed. Its removed write changes the final stream and redistributes the four probabilities.`}</p>
      <p className="tn-boundary">Bars share a 0–100% scale. pp = percentage points. This comparison follows your current controls; the main preview remains the original run. Zeroing tests this assigned circuit under one baseline. It does not identify a neuron’s meaning or explain a trained language model.</p>
    </section>
  </details>;
}
