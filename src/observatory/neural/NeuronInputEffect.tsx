import {useEffect,useRef,useState} from 'react';
import {neuronInputEffect,type NeuronLightingValues} from './neuron-input-effect-model.ts';
import './neuron-input-effect.css';

const number=(value:number)=>value===0?'0':Math.abs(value)<.005?value.toExponential(1).replace('-','−'):value.toFixed(2).replace('-','−');
const signed=(value:number)=>`${value>0?'+':''}${number(value)}`;
const percent=(value:number)=>`${(value*100).toFixed(1)}%`;
type Trace={signature:string;step:number;playing:boolean};

/** The same reading, weight and lamp as the room above. Tracing only follows the answer. */
export function NeuronInputEffect({values,previous,onToggle}:{values:NeuronLightingValues;previous?:NeuronLightingValues;onToggle:()=>void}){
  const current=neuronInputEffect(values),before=previous?neuronInputEffect(previous):undefined;
  const signature=values.join(','),root=useRef<HTMLElement>(null);
  const [trace,setTrace]=useState<Trace>({signature,step:-1,playing:false});
  const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const step=trace.signature===signature?trace.step:-1,playing=trace.signature===signature&&trace.playing;
  useEffect(()=>setTrace(old=>old.signature===signature?old:{signature,step:-1,playing:false}),[signature]);
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const stop=()=>setTrace(old=>old.playing?{...old,playing:false}:old);
    const motion=()=>{setReduced(preference.matches);if(preference.matches)stop();};
    const hide=()=>{if(document.hidden)stop();};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop();},{threshold:.15});
    if(root.current)observer.observe(root.current);
    preference.addEventListener('change',motion);document.addEventListener('visibilitychange',hide);
    return()=>{observer.disconnect();preference.removeEventListener('change',motion);document.removeEventListener('visibilitychange',hide);};
  },[]);
  useEffect(()=>{
    if(!playing||reduced)return;
    const timer=window.setTimeout(()=>setTrace(old=>old.signature!==signature?old:old.step===2?{...old,playing:false}:{...old,step:old.step+1}),1800);
    return()=>window.clearTimeout(timer);
  },[playing,reduced,step,signature]);
  function play(){setTrace({signature,step:playing?step:step<0||step===2?0:step,playing:!playing});}
  function next(){setTrace({signature,step:step===2?0:step+1,playing:false});}
  const instruction=step===0?`1 of 3. Daylight is a reading: ${percent(current.reading)} of the sensor's range.`:step===1?`2 of 3. Multiply by weight ${number(current.weight)}. Daylight contributes ${signed(current.push)} to the total.`:step===2?`3 of 3. Add the other weighted reading and starting offset (${signed(current.other)}), then bend total ${signed(current.total)} into ${percent(current.lamp)} lamp brightness.`:current.weight===0?'Daylight is ignored. Move its slider: its push and the lamp stay fixed.':'Move Daylight. Its weight turns the reading into a push on the lamp.';
  return <section className="nie-effect" ref={root} aria-label="How daylight affects this lamp" data-reading={current.reading} data-weight={current.weight} data-push={current.push} data-total={current.total} data-lamp={current.lamp} data-step={step} data-playing={playing}>
    <div className="nie-heading"><p>A <strong>weight</strong> decides how much daylight counts.</p><button type="button" aria-pressed={current.weight===0} onClick={onToggle}>{current.weight===0?'Restore daylight weight':'Ignore daylight'}</button></div>
    <div className="nie-flow">
      <div className="nie-node nie-reading" data-active={step===0}><span>Daylight reading</span><output>{before&&before.reading!==current.reading?<><small>{percent(before.reading)}</small><i aria-hidden="true"> → </i></>:null}{percent(current.reading)}</output><div className="nie-reading-track" aria-hidden="true"><i style={{width:`${current.reading*100}%`}}/></div></div>
      <span className="nie-arrow" aria-hidden="true">→</span>
      <div className="nie-node nie-push" data-active={step===1}><span>× weight {number(current.weight)}</span><output aria-label="Daylight push on the total">{signed(current.push)}</output><div className="nie-signed-track" aria-hidden="true"><i className="nie-push-fill" data-positive={current.push>=0} style={{left:`${50+Math.min(0,current.push)/6*100}%`,width:`${Math.abs(current.push)/6*100}%`}}/><b/>{before&&<i className="nie-old-mark" style={{left:`${50+before.push/6*100}%`}}/>}<i className="nie-now-mark" style={{left:`${50+current.push/6*100}%`}}/></div><div className="nie-axis"><span>−3</span><span>0</span><span>+3</span></div></div>
      <span className="nie-arrow" aria-hidden="true">→</span>
      <div className="nie-node nie-lamp" data-active={step===2}><span>Same lamp above</span><output>{percent(current.lamp)}</output><div className="nie-lamp-track" aria-hidden="true">{before&&<i className="nie-old-mark" style={{left:`${before.lamp*100}%`}}/>}<i className="nie-now-mark" style={{left:`${current.lamp*100}%`}}/></div><div className="nie-axis"><span>0%</span><span>100%</span></div></div>
    </div>
    <div className="nie-footer"><p role="status">{instruction}</p><div className="nie-transport"><button type="button" disabled={reduced} aria-pressed={playing} onClick={play}>{reduced?'Use Next step':playing?'Pause signal':step===2?'Replay signal':'Follow signal'}</button><button type="button" onClick={next}>{step===2?'Start again':'Next step'} <span aria-hidden="true">→</span></button></div></div>
    {before?<p className="nie-comparison">Previous → now: push {signed(before.push)} → {signed(current.push)}; lamp {percent(before.lamp)} → {percent(current.lamp)}. <span>Hollow marks show the previous result.</span></p>:null}
    <p className="nie-rounding">Signed push scale stays −3 to +3. Numbers are rounded; tracing never changes the answer.</p>
  </section>;
}
