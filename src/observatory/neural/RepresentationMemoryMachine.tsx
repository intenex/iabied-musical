import {useId,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import type {ProbeDecomposition,Summary} from './representation-model.ts';
import {memoryFrame,memoryDialAngle,memoryFlowLayout,pointAlongMemoryRoute,type MemoryPoint} from './representation-memory-model.ts';
import './representation-memory.css';

const NAMES=['A','B','C','D','E'];
const COLORS=['#f2b18b','#b9cef5','#c6c0b1','#f1d483','#a3c3ff'];
const fmt=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const style=(feature:number)=>({'--lr-feature':COLORS[feature]} as CSSProperties);
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function Bulb({value,feature}:{value:number;feature:number}){
  return <svg className="lr-memory-bulb" viewBox="0 0 44 56" aria-hidden="true" style={style(feature)}>
    <path className="lr-memory-glass" d="M15 41c0-9-11-10-11-22a18 18 0 0 1 36 0c0 12-11 13-11 22Z"/>
    <path className="lr-memory-light" fillOpacity={clamp(value)} d="M15 41c0-9-11-10-11-22a18 18 0 0 1 36 0c0 12-11 13-11 22Z"/>
    <path className="lr-memory-filament" d="m15 23 7 7 7-7m-7 7v11"/>
    <path className="lr-memory-base" d="M15 42h14m-14 5h14m-12 5h10"/>
    <text x="22" y="20" textAnchor="middle">{NAMES[feature]}</text>
  </svg>;
}

/** A tangible view of the actual synthetic model, with no recognition or recovery claim. */
export function RepresentationMemoryMachine({summary,probe,progress,training,modelIndex,onModel,onSingle,onPair,pair,playing,reduced,onReplay,onPause,onResume,onStep}:{summary:Summary;probe:ProbeDecomposition;progress:number;training:boolean;modelIndex:number;onModel:(model:number)=>void;onSingle:(feature:number)=>void;onPair:()=>void;pair:{features:[number,number];dot:number};playing:boolean;reduced:boolean;onReplay:()=>void;onPause:()=>void;onResume:()=>void;onStep:()=>void}){
  const id=useId(),frame=memoryFrame(summary.theta,probe.input,progress),ready=frame.phase==='complete',active=frame.terms.map(term=>term.feature),current=frame.current;
  const scene=useRef<HTMLDivElement>(null),[flow,setFlow]=useState<(ReturnType<typeof memoryFlowLayout>&{width:number;height:number;vertical:boolean})|null>(null);
  useLayoutEffect(()=>{
    const element=scene.current;if(!element)return;
    const measure=()=>{
      const bounds=element.getBoundingClientRect(),svg=element.querySelector('.lr-memory-machine')?.getBoundingClientRect();
      const inputButtons=[...element.querySelectorAll('.lr-memory-input')],outputBulbs=[...element.querySelectorAll('.lr-memory-output')];
      if(!bounds.width||!svg?.width||inputButtons.length!==5||outputBulbs.length!==5)return;
      const anchor=(item:Element):MemoryPoint=>{const bulb=item.querySelector('.lr-memory-bulb')!.getBoundingClientRect();return {x:bulb.x+bulb.width/2-bounds.x,y:bulb.y+bulb.height/2-bounds.y};};
      const vertical=window.matchMedia('(max-width: 600px)').matches;
      const inputRects=inputButtons.map(item=>item.getBoundingClientRect());
      const inputEscapes=inputRects.map((rect,i)=>i<inputRects.length-1?(rect.right+inputRects[i+1].left)/2-bounds.x:Math.min(bounds.width-2,rect.right-bounds.x+6));
      const captionBottom=(element.querySelector('.lr-memory-internals')?.getBoundingClientRect().bottom??svg.bottom)-bounds.y;
      const layout=memoryFlowLayout({inputs:inputButtons.map(anchor),outputs:outputBulbs.map(anchor),inputEscapes,captionBottom,inputBottom:Math.max(...inputButtons.map(item=>item.getBoundingClientRect().bottom-bounds.y)),inputRight:Math.max(...inputButtons.map(item=>item.getBoundingClientRect().right-bounds.x)),outputTop:Math.min(...outputBulbs.map(item=>item.getBoundingClientRect().top-bounds.y)),outputLeft:Math.min(...outputBulbs.map(item=>item.getBoundingClientRect().left-bounds.x)),machine:{x:svg.x-bounds.x,y:svg.y-bounds.y,width:svg.width,height:svg.height},vertical});
      setFlow(previous=>{const next={...layout,width:bounds.width,height:bounds.height,vertical};return JSON.stringify(previous)===JSON.stringify(next)?previous:next;});
    };
    measure();const observer=new ResizeObserver(measure);observer.observe(element);observer.observe(element.querySelector('.lr-memory-machine')!);window.addEventListener('resize',measure);
    return ()=>{observer.disconnect();window.removeEventListener('resize',measure);};
  },[]);
  const points=(route:MemoryPoint[])=>route.map(point=>`${point.x},${point.y}`).join(' ');
  const sparse=modelIndex===1;
  const sent=active.length?active.map(i=>NAMES[i]).join(' + '):'No lights';
  const result=active.length?active.map(i=>`${NAMES[i]}: ${fmt(probe.output[i])} back from ${fmt(probe.input[i])}`).join(' · '):'All inputs are zero. Learned biases can still light an output.';
  const phaseText=training?'Learning what to keep':frame.phase==='adding'?`Sending ${NAMES[current!]}`:frame.phase==='stored'?'Only two numbers remain':frame.phase==='rebuilding'?'Rebuilding the five lights':summary.updates?'See what came back':'Ready to learn';
  const explanation=training?'Both machines see the same update budget. Their examples have different signal frequencies.':frame.phase==='adding'?`${NAMES[current!]} changes both stored numbers by its learned contribution. Earlier contributions stay in the dials.`:frame.phase==='stored'?`The machine keeps (${fmt(probe.hidden[0])}, ${fmt(probe.hidden[1])}). The five input strengths are no longer stored separately.`:frame.phase==='rebuilding'?'The learned readback uses only those two numbers to estimate all five strengths.':summary.updates?result:'These are untrained weights. Teach the machine, then send a light through again.';
  return <section className="lr-memory" aria-labelledby={`${id}-heading`} data-testid="representation-memory" data-model={modelIndex} data-phase={frame.phase} data-hidden={JSON.stringify(frame.hidden)} data-output={JSON.stringify(probe.output)}>
    <header className="lr-memory-heading"><div><p className="lr-kicker">FIVE LIGHTS → TWO NUMBERS → FIVE GUESSES</p><h3 id={`${id}-heading`}>What did the machine remember?</h3></div><div className="lr-memory-models" role="group" aria-label="Choose the memory machine"><button type="button" aria-pressed={sparse} onClick={()=>onModel(1)}>Rare signals<small>5% present</small></button><button type="button" aria-pressed={!sparse} onClick={()=>onModel(0)}>Frequent signals<small>100% present</small></button></div></header>
    <div className="lr-memory-scene" ref={scene}>
      {flow&&<svg className="lr-memory-flow" viewBox={`0 0 ${flow.width} ${flow.height}`} aria-hidden="true" data-direction={flow.vertical?'down':'across'} data-incoming={JSON.stringify(flow.incoming)} data-outgoing={JSON.stringify(flow.outgoing)}>
        {flow.inputLeads.map((route,i)=><polyline className="lr-memory-input-lead" key={`input-${i}`} points={points(route)} style={style(i)} data-active={probe.input[i]>0} data-feature={i}/>)}
        {flow.inputMemory.map((route,axis)=><polyline className="lr-memory-input-branch" key={`into-${axis}`} points={points(route)} data-axis={axis}/>)}
        {flow.outputMemory.map((route,axis)=><polyline className="lr-memory-output-branch" key={`from-${axis}`} points={points(route)} data-axis={axis}/>)}
        {flow.outputLeads.map((route,i)=><polyline className="lr-memory-output-lead" key={`output-${i}`} points={points(route)} style={style(i)} data-lit={frame.outputFraction>0&&probe.output[i]>0} data-feature={i}/>)}
        {current!==null&&flow.incoming[current].map((route,axis)=>{const point=pointAlongMemoryRoute(route,frame.travel);return <g className="lr-memory-input-pulse" data-feature={current} data-axis={axis} data-progress={frame.travel} key={`travelling-${axis}`} transform={`translate(${point.x} ${point.y})`} style={style(current)}><circle r="6"/><text y="3" textAnchor="middle">{NAMES[current]}</text></g>;})}
        {frame.phase==='rebuilding'&&flow.outgoing.flatMap((routes,i)=>routes.map((route,axis)=>{const point=pointAlongMemoryRoute(route,frame.outputFraction);return <circle className="lr-memory-output-pulse" data-feature={i} data-axis={axis} data-value={probe.output[i]} data-progress={frame.outputFraction} key={`read-${i}-${axis}`} cx={point.x} cy={point.y} r="4" style={{...style(i),opacity:clamp(probe.output[i])}}/>;}))}
        {flow.incomingPorts.map((point,axis)=><circle className="lr-memory-port" key={`in-port-${axis}`} cx={point.x} cy={point.y} r="2.5"/>)}
        {flow.outgoingPorts.map((point,axis)=><circle className="lr-memory-port" key={`out-port-${axis}`} cx={point.x} cy={point.y} r="2.5"/>)}
      </svg>}
      <div className="lr-memory-inputs"><p className="lr-memory-label"><b>1</b> Send a light</p><div className="lr-memory-light-bank" role="group" aria-label="Probe one signal alone">{NAMES.map((name,i)=><button className="lr-memory-input" type="button" key={name} style={style(i)} aria-label={`Probe ${name} alone`} aria-pressed={probe.input.every((value,k)=>value===(i===k?1:0))} onClick={()=>onSingle(i)}><Bulb value={probe.input[i]} feature={i}/><span><b>{name}</b><output>{fmt(probe.input[i],1)}</output></span></button>)}</div></div>
      <div className="lr-memory-apparatus">
        <p className="lr-memory-label"><b>2</b> Keep only two numbers</p>
        <svg className="lr-memory-machine" viewBox="0 0 390 280" role="img" aria-labelledby={`${id}-machine-title ${id}-machine-desc`}>
          <title id={`${id}-machine-title`}>Two-number memory machine</title><desc id={`${id}-machine-desc`}>The model adds every active input's learned contribution into the same two signed numbers. Current displayed memory: {frame.hidden.map(value=>fmt(value,3)).join(', ')}. Final actual stored encoding: {probe.hidden.map(value=>fmt(value,6)).join(', ')}. Dial needles use a bounded arctangent scale; the numeric labels are the actual values, not capped or quantized.</desc>
          <defs><linearGradient id={`${id}-case`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2e3749"/><stop offset="1" stopColor="#151d2e"/></linearGradient><linearGradient id={`${id}-glass`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d8eadb"/><stop offset="1" stopColor="#a5b7ab"/></linearGradient></defs>
          <path className="lr-memory-foot" d="M63 242v18h37v-18m190 0v18h37v-18"/>
          <rect x="39" y="25" width="312" height="225" rx="26" fill={`url(#${id}-case)`} className="lr-memory-case"/>
          <path className="lr-memory-case-highlight" d="M58 70V52q0-9 12-9h247q16 0 16 11v14"/>
          <rect className="lr-memory-nameplate" x="105" y="9" width="180" height="32" rx="6"/><text className="lr-memory-name" x="195" y="29" textAnchor="middle">TWO-NUMBER MEMORY</text>
          {[0,1].map(axis=>{const x=axis===0?120:270,angle=memoryDialAngle(frame.hidden[axis]);return <g key={axis} className="lr-memory-dial" data-axis={axis} data-value={frame.hidden[axis]}>
            <path d={`M${x-62} 153V101a62 62 0 0 1 124 0v52Z`} fill={`url(#${id}-glass)`} className="lr-memory-dial-glass"/>
            <path className="lr-memory-dial-scale" d={`M${x-47} 118a47 47 0 0 1 94 0`}/>
            <path className="lr-memory-dial-tick" d={`M${x-43} 105l6 3m-22-27 5 6m11-21 3 8m40-8-3 8m25 7-5 6m21 18-6 3M${x} 68v10`}/>
            <text className="lr-memory-dial-sign" x={x-46} y="135">−</text><text className="lr-memory-dial-sign" x={x+39} y="135">+</text><text className="lr-memory-dial-zero" x={x} y="64" textAnchor="middle">0</text>
            <g transform={`rotate(${angle} ${x} 139)`}><path className="lr-memory-needle" d={`M${x} 139l-2-49 2-7 2 7Z`}/></g><circle cx={x} cy="139" r="6" className="lr-memory-needle-hub"/>
            <text className="lr-memory-number" x={x} y="184" textAnchor="middle">{fmt(frame.hidden[axis])}</text><text className="lr-memory-number-label" x={x} y="203" textAnchor="middle">NUMBER {axis+1}</text>
          </g>;})}
          <path className="lr-memory-seam" d="M57 217h276"/>{[65,325].map(x=><g key={x}><circle className="lr-memory-screw" cx={x} cy="234" r="4"/><path className="lr-memory-screw-slot" d={`M${x-2} 236l4-4`}/></g>)}
          <text className="lr-memory-case-label" x="195" y="237" textAnchor="middle">{training?'LEARNING':frame.phase==='adding'?`${NAMES[current!]} ENTERS`:frame.phase==='stored'?'MEMORY HELD':'READING MEMORY'}</text>
        </svg>
        <p className="lr-memory-internals">Signed dials use a compressed scale.<br/>Numbers show actual values, rounded.</p>
      </div>
      <div className="lr-memory-outputs"><p className="lr-memory-label"><b>3</b> What comes back</p><div className="lr-memory-light-bank" aria-label="Reconstructed signal strengths">{NAMES.map((name,i)=><div className="lr-memory-output" key={name} style={style(i)} data-active={probe.input[i]>0} data-over={probe.output[i]>1} data-ready={ready} aria-label={`${name}: input ${fmt(probe.input[i],3)}, reconstructed output ${fmt(probe.output[i],3)}${ready?'':', reconstruction is being revealed'}`}><Bulb value={probe.output[i]*frame.outputFraction} feature={i}/><span><b>{name}</b><output>{ready?fmt(probe.output[i]):'···'}{ready&&probe.output[i]>1&&<small>↑</small>}</output></span></div>)}</div></div>
    </div>
    <div className="lr-memory-consequence"><div><span className="lr-memory-sent">{sent} <i aria-hidden="true">→</i></span><strong>{phaseText}</strong><p>{explanation}</p></div><span className="lr-memory-live" data-ready={ready}>{training?'TRAINING':ready?'ACTUAL OUTPUT':'REVEALING'}</span></div>
    <div className="lr-memory-choices"><button className="lr-memory-pair" type="button" onClick={onPair} aria-label={`Probe most opposing pair: ${pair.features.map(i=>NAMES[i]).join(' + ')}`}><span>Then send two together</span><b>{pair.features.map(i=>NAMES[i]).join(' + ')} <i aria-hidden="true">→</i></b></button><div className="lr-memory-playback" role="group" aria-label="Control the memory demonstration"><button type="button" onClick={onReplay}>Send again</button><button type="button" onClick={playing?onPause:onResume} disabled={progress===1||reduced}>{playing?'Pause motion':'Play motion'}</button><button type="button" onClick={onStep}>Step motion</button><small>{reduced?'Reduced motion · result shown; use Step motion to inspect':playing?'A finite journey through the actual calculation':'Weights stay fixed while a light travels'}</small></div></div>
    <p className="lr-memory-honesty">The lights label synthetic numbers, not pictures the model recognizes. Brightness shows strength up to 1; numbers also show outputs above 1. {sparse?'Each training signal appears in 5% of examples.':'Every training signal appears in every example.'} The model can miss a light or light the wrong one.</p>
  </section>;
}
