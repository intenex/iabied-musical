import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {representationBasis,representationBasisExtent,type BasisMode,type BasisResult,type BasisVector} from './representation-basis-model.ts';
import type {Summary} from './representation-model.ts';
import './representation-basis.css';

type Props={summaries:[Summary,Summary];input:number[];modelIndex:number;feature:number;training:boolean;onModel:(model:number)=>void;onFeature:(feature:number)=>void;onInspect:()=>void};
const NAMES=['A','B','C','D','E'],COLORS=['#f2b18b','#b9cef5','#c6c0b1','#f1d483','#a3c3ff'];
const number=(value:number)=>value===0?'0':Math.abs(value)<.0005?value.toExponential(2):value.toFixed(3).replace('-','−');
const difference=(value:number)=>value===0?'0':value.toExponential(2);
const vector=(values:ArrayLike<number>)=>`[${Array.from(values,number).join(', ')}]`;
const color=(feature:number)=>({'--rb-feature':COLORS[feature]} as CSSProperties);

function CoordinateMeter({coordinate,before,after,limit,erased}:{coordinate:number;before:number;after:number;limit:number;erased:boolean}){
  return <div className="rb-meter" data-erased={erased}><header><span>Coordinate {coordinate+1}{erased?' · erased':''}</span><output>{number(after)}</output></header>
    <div className="rb-meter-track" aria-hidden="true"><b/>{[before,after].map((value,i)=><i key={i} className={i?'rb-meter-current':'rb-meter-original'} style={{left:`${50+Math.min(0,value)/limit*48}%`,width:`${Math.abs(value)/limit*48}%`}}/>)}</div>
    <p>At 0°: {number(before)} <span>→</span> now: {number(after)}</p>
  </div>;
}

function BasisGeometry({result,extent,feature,input,mode,showStart,id}:{result:BasisResult;extent:number;feature:number;input:number[];mode:BasisMode;showStart:boolean;id:string}){
  const k=116/extent,point=(values:ArrayLike<number>)=>[150+values[0]*k,150-values[1]*k],stored=point(result.rotated.h),edited=point(result.hidden);
  let sum:BasisVector=[0,0];
  const additions=result.contributions.map((value,i)=>{const from=point(sum);sum=[sum[0]+value[0],sum[1]+value[1]];return {feature:i,from,to:point(sum),active:input[i]!==0};});
  const unit=116/extent;
  return <figure className="rb-geometry"><svg viewBox="0 0 300 320" role="img" aria-labelledby={`${id}-geometry-title ${id}-geometry-desc`} data-hidden={JSON.stringify(Array.from(result.rotated.h))} data-edited-hidden={JSON.stringify(result.hidden)}>
    <title id={`${id}-geometry-title`}>The learned directions and their stored sum, rotated by {result.angle.toFixed(1)} degrees</title>
    <desc id={`${id}-geometry-desc`}>Five colored arrows are the learned signal directions at strength one. Bright segments add the nonzero input contributions tip to tail. The white diamond is the stored sum {vector(result.rotated.h)}. Horizontal and vertical axes are coordinates, not individual signals. {mode==='intact'?'':`The outlined blue diamond is the intervened state ${vector(result.hidden)}.`} Both axes fit minus {number(extent)} to plus {number(extent)} in every orientation. Features can overlap, cancel, or have zero-length arrows.</desc>
    <defs><radialGradient id={`${id}-glow`}><stop stopColor="#c2d6fd" stopOpacity=".08"/><stop offset="1" stopColor="#0c1322" stopOpacity="0"/></radialGradient>{COLORS.map((c,i)=><marker key={c} id={`${id}-arrow-${i}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1L7 4L1 7Z" fill={c}/></marker>)}</defs>
    <circle cx="150" cy="150" r="116" fill={`url(#${id}-glow)`}/>
    <g className="rb-grid"><circle cx="150" cy="150" r="116"/><circle cx="150" cy="150" r="58"/><circle cx="150" cy="150" r={unit} className="rb-unit"/><path d="M34 150H266M150 34V266"/></g>
    <g className="rb-axis-labels"><text x="150" y="310" textAnchor="middle">Coordinate 1 →</text><text x="20" y="20">Coordinate 2 ↑</text><text x="276" y="155">+</text><text x="11" y="155">−</text><text x="155" y="42">+</text><text x="155" y="280">−</text></g>
    {showStart?<g className="rb-start-directions">{result.originalDirections.map((value,i)=>{const end=point(value);return <line key={i} x1="150" y1="150" x2={end[0]} y2={end[1]}/>;})}</g>:null}
    <g className="rb-learned-directions">{result.directions.map((value,i)=>{const end=point(value);return <g key={i} data-feature={NAMES[i]} style={color(i)} data-selected={feature===i}><line x1="150" y1="150" x2={end[0]} y2={end[1]} markerEnd={`url(#${id}-arrow-${i})`}/><circle cx={end[0]} cy={end[1]} r={feature===i?4:2.5}/></g>;})}</g>
    <g className="rb-input-additions">{additions.filter(item=>item.active).map(item=><g key={item.feature} style={color(item.feature)}><line x1={item.from[0]} y1={item.from[1]} x2={item.to[0]} y2={item.to[1]}/><circle cx={item.from[0]} cy={item.from[1]} r="2.5"/></g>)}</g>
    <path className="rb-sum-ray" d={`M150 150L${stored[0]} ${stored[1]}`}/>
    {mode!=='intact'?<><path className="rb-edit-path" d={`M${stored[0]} ${stored[1]}L${edited[0]} ${edited[1]}`}/><path className="rb-edited-state" d={`M${edited[0]} ${edited[1]-7}l7 7-7 7-7-7Z`}/></>:null}
    <path className="rb-stored-state" d={`M${stored[0]} ${stored[1]-5}l5 5-5 5-5-5Z`}/><circle cx="150" cy="150" r="2.5" className="rb-origin"/>
  </svg><figcaption>Fixed scale ±{number(extent)} · dashed circle has radius 1</figcaption></figure>;
}

function BasisPanel({summaries,input,modelIndex,feature,onModel,onFeature}:Props){
  const id=`rb-${useId().replace(/:/g,'')}`,root=useRef<HTMLElement>(null),frame=useRef<number|null>(null),visible=useRef(true),reduced=useRef(false),angleRef=useRef(0);
  const [angle,setAngle]=useState(0),[mode,setMode]=useState<BasisMode>('intact'),[coordinate,setCoordinate]=useState<0|1>(0),[showStart,setShowStart]=useState(false);
  const summary=summaries[modelIndex],result=representationBasis(summary.theta,input,angle,{mode,coordinate,feature}),extent=representationBasisExtent(summary.theta,input);
  const outputScale=Math.max(1,...result.original.output,...result.rotated.output,...result.output,...result.referenceOutput)*1.08;
  const tolerance=1e-10*Math.max(1,...result.original.output.map(Math.abs)),equivalent=result.rotationDifference<=tolerance;
  const stop=()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;};
  function set(value:number){stop();angleRef.current=value;setAngle(value);}
  function turn(target:number){
    stop();if(reduced.current||!visible.current||document.hidden){set(target);return;}
    const start=angleRef.current;let began:number|undefined;
    const tick=(now:number)=>{if(document.hidden||!visible.current)return;began??=now;const progress=Math.min(1,(now-began)/700),eased=progress*progress*(3-2*progress),next=start+(target-start)*eased;angleRef.current=next;setAngle(next);frame.current=progress<1?requestAnimationFrame(tick):null;};
    frame.current=requestAnimationFrame(tick);
  }
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');reduced.current=media.matches;
    const preference=()=>{reduced.current=media.matches;if(media.matches)stop();};
    const hidden=()=>{if(document.hidden)stop();};
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)stop();});
    if(root.current)observer.observe(root.current);media.addEventListener('change',preference);document.addEventListener('visibilitychange',hidden);
    return()=>{stop();observer.disconnect();media.removeEventListener('change',preference);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  return <section ref={root} className="rb-panel" aria-labelledby={`${id}-title`} data-angle={angle} data-mode={mode} data-model={modelIndex} data-feature={feature} data-updates={summary.updates} data-rotation-difference={result.rotationDifference} data-effect={result.effect} data-output={JSON.stringify(result.output)} data-reference-output={JSON.stringify(result.referenceOutput)}>
    <header className="rb-heading"><p>ONE REPRESENTATION · MANY ORIENTATIONS</p><h3 id={`${id}-title`}>Same answers.<br/><em>Different coordinates.</em></h3><p>Turn every learned arrow together. The two stored numbers change. The five reconstructed signals stay the same because the readout turns with them.</p></header>
    <div className="rb-context"><label>Inspect model<select aria-label="Rotation model" value={modelIndex} onChange={event=>{stop();onModel(Number(event.target.value));}}><option value="0">Dense · always present</option><option value="1">Sparse · usually absent</option></select></label><p>Seed {summary.seed} · {summary.updates.toLocaleString()} updates<br/>{summary.updates===0?'Random weights · this symmetry also holds before learning.':'Frozen learned weights · this changes no training parameter.'}</p></div>
    <div className="rb-stage"><div className="rb-rotation-controls">      <div className="rb-angle"><label htmlFor={`${id}-angle`}>Turn the representation</label><output htmlFor={`${id}-angle`}>{angle.toFixed(1)}<span>°</span></output></div>
      <input className="rb-angle-slider" id={`${id}-angle`} aria-label="Representation rotation angle" aria-valuetext={`${angle.toFixed(1)} degrees`} type="range" min="0" max="360" step="0.1" value={angle} onChange={event=>set(Number(event.target.value))}/>
      <div className="rb-presets" role="group" aria-label="Rotate to an orientation">{[0,45,90,180].map(value=><button type="button" key={value} onClick={()=>turn(value)} aria-pressed={Math.abs(angle-value)<1e-6}>{value}°</button>)}</div>
      <p className="rb-motion-note">Drag for direct control. An angle button turns once. Every position and readout uses the displayed angle.</p>
</div><div className="rb-spatial">
      <BasisGeometry result={result} extent={extent} feature={feature} input={input} mode={mode} showStart={showStart} id={id}/>
      <div className="rb-feature-key" role="group" aria-label="Highlight a known signal direction">{NAMES.map((name,i)=><button type="button" key={name} aria-pressed={feature===i} aria-label={`Highlight signal ${name}, input strength ${input[i]}`} onClick={()=>onFeature(i)} style={color(i)}><b>{name}</b><span>× {input[i].toFixed(1)}</span></button>)}</div>
      <p className="rb-plot-key">Colored arrows = learned directions at strength 1. Bright segments add the actual input strengths. <span className="rb-diamond">◆</span> = stored sum{mode!=='intact'?<span> · <span className="rb-edit-diamond">◇</span> = intervened state</span>:null}.</p>
      <label className="rb-show-start"><input type="checkbox" checked={showStart} onChange={event=>setShowStart(event.target.checked)}/> Show the starting directions as dashed guides</label>
    </div><div className="rb-console">
      <div className="rb-meters" aria-label="Two stored coordinates">{[0,1].map(c=><CoordinateMeter key={c} coordinate={c} before={result.original.h[c]} after={result.hidden[c]} limit={extent} erased={mode==='coordinate'&&coordinate===c}/>)}</div>
      <p className="rb-meter-key">Thin mark = original at 0° · broad bar = current state<br/>Left of center is negative; right is positive.</p>
      <div className="rb-equivalence" data-equivalent={equivalent}><span>{equivalent?'≈ Same five outputs':'Measured outputs differ'}</span><strong>Largest rotation-only difference: {difference(result.rotationDifference)}</strong><p>The values are recalculated, including tiny floating-point differences. Turning never corrects a bad reconstruction.</p></div>
    </div></div>
    <div className="rb-reconstruction"><header><h4>The five answers</h4><p>0° original <span> / </span> turned, intact{mode!=='intact'?<span> / after intervention</span>:null}</p></header>
      {NAMES.map((name,i)=><div key={name} className="rb-output" style={color(i)} data-feature={i} data-original={result.original.output[i]} data-rotated={result.rotated.output[i]} data-intervened={result.output[i]}><b>{name}</b><div className="rb-output-tracks" aria-hidden="true">{[result.original.output[i],result.rotated.output[i],...(mode!=='intact'?[result.output[i]]:[])].map((value,j)=><span key={j} data-run={j}><i style={{width:`${value/outputScale*100}%`}}/></span>)}</div><output>{number(result.original.output[i])}<span> / </span>{number(result.rotated.output[i])}{mode!=='intact'?<><span> / </span><strong>{number(result.output[i])}</strong></>:null}</output></div>)}
      <p>All bars share 0–{number(outputScale)} for these conditions. These are reconstructed strengths, not probabilities; they can exceed 1.</p>
    </div>
    <details className="rb-interventions" onToggle={event=>{if(event.target===event.currentTarget&&!event.currentTarget.open){stop();setMode('intact');}}}><summary>Go further: erase a coordinate or subtract a known signal</summary><div>
      <p>A coordinate is one number on an axis. A signal’s contribution can point between both axes. Try the two changes, then turn again.</p>
      <div className="rb-modes" role="group" aria-label="Choose a representation intervention">{([{id:'intact',label:'Keep intact'},{id:'coordinate',label:'Erase one coordinate'},{id:'signal',label:'Subtract one signal'}] as const).map(item=><button type="button" key={item.id} aria-pressed={mode===item.id} onClick={()=>{stop();setMode(item.id);}}>{item.label}</button>)}</div>
      {mode==='coordinate'?<label className="rb-intervention-choice">Set to zero<select aria-label="Coordinate to erase" value={coordinate} onChange={event=>{stop();setCoordinate(Number(event.target.value) as 0|1);}}><option value="0">Coordinate 1 · horizontal</option><option value="1">Coordinate 2 · vertical</option></select></label>:mode==='signal'?<label className="rb-intervention-choice">Subtract its encoded contribution<select aria-label="Signal to subtract" value={feature} onChange={event=>{stop();onFeature(Number(event.target.value));}}>{NAMES.map((name,i)=><option key={name} value={i}>{name} · input strength {number(input[i])}</option>)}</select></label>:null}
      <div className="rb-intervention-receipt" role="status" aria-live="polite" aria-atomic="true"><h4>{mode==='intact'?'Only the orientation changes':mode==='coordinate'?`Coordinate ${coordinate+1} is now zero`:`Signal ${NAMES[feature]}’s known contribution is subtracted`}</h4><p>{mode==='intact'?'The encoder and readout turn together. There is no activation intervention.':mode==='coordinate'?'The remaining number goes to the turned readout. Rotating first can change what this erasure removes, so its output effect can change.':'Subtract input strength × this signal’s learned arrow from the stored sum, then run the turned readout. This is equivalent to setting that known input strength to zero, at every angle.'}</p><p>Largest output change from the intact run: <strong>{difference(result.effect)}</strong>.</p>{mode!=='intact'?<p>Difference from the <em>same intervention at 0°</em>: <strong>{difference(result.interventionDifference)}</strong>.</p>:null}<p>An absent signal or an already-zero coordinate can have no effect. Coinciding effects at one angle do not make the interventions equivalent.</p></div>
    </div></details>
    <details className="rb-method"><summary>Why the rotation works here · mathematics &amp; limits</summary><div><p>These are the current model’s five known synthetic inputs and two <strong>linear hidden coordinates</strong>. Their axes have no special status in this architecture. The hidden layer has no elementwise activation bend; its output readout uses ReLU.</p><p className="rb-formula">h = Wx · x̂ = ReLU(Wᵀh + b)<br/>W′ = RW · h′ = Rh<br/>(RW)ᵀ(Rh) = WᵀRᵀRh = Wᵀh</p><p>R is a two-dimensional rotation; RᵀR = I. Rotating both rows of W also rotates the tied decoder directions. The output bias is unchanged. We evaluate the equivalent copy and keep the trained model intact. This identity holds for every input, even when the model’s answers are poor.</p><p>Erasing coordinate c uses h′[c] ← 0 before decoding. Subtracting signal j instead uses h′ ← h′ − xⱼ(Rwⱼ). The latter uses our known input construction; it is <strong>not a projection</strong> that independently extracts an unknown concept from an arbitrary activation. Overlapping directions still interfere.</p><p>Adding an elementwise bend inside the hidden layer generally breaks arbitrary rotation symmetry. In the source paper, such architectures can give coordinate axes special status; its authors call this a <em>privileged basis</em>. This experiment does not establish unrestricted rotation symmetry for all neural networks, identify real language-model concepts, or prove that a feature equals a neuron.</p><p>Current stored sum before intervention: {vector(result.rotated.h)}. Current sum after intervention: {vector(result.hidden)}. The five outputs above come from all coordinates, learned biases and output ReLU. Numbers are rounded for display; largest differences use scientific notation and the “same” check uses tolerance {difference(tolerance)}.</p><a href="https://transformer-circuits.pub/2022/toy_model/toy_model.pdf" target="_blank" rel="noreferrer">Toy Models of Superposition · Superposition in a Privileged Basis ↗</a><p>Source section checked 24 October 2026. Its rotation argument motivates this display; this scene is our local teaching calculation on the model you trained.</p></div></details>
  </section>;
}

export function RepresentationBasis(props:Props){
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(props.training)setOpen(false);},[props.training]);
  return <details className="rb-disclosure" open={open} onToggle={event=>{if(event.target!==event.currentTarget)return;const next=event.currentTarget.open;if(next)props.onInspect();setOpen(next);}}><summary>Same answers. Different coordinates.<small>Turn the learned representation · see what changes and what survives</small></summary>{open?<BasisPanel {...props}/>:null}</details>;
}
