import {useEffect,useId,useRef,useState} from 'react';
import {normalizationComparison,NORMALIZATION_GAIN,NORMALIZATION_BIAS,type NormalizationEdit} from './normalization-model.ts';
import './normalization-lab.css';

const LETTERS=['A','B','C','D'];
const STAGES=['Compare the inputs','Subtract each case’s mean','Divide by each case’s spread','Apply coordinate scale & shift'];
const fmt=(value:number,places=4)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const signed=(value:number)=>`${value>0?'+':''}${fmt(value)}`;
const meanOf=(values:number[])=>values.reduce((sum,value)=>sum+value,0)/values.length;

/** A separate four-coordinate calculation. No state or weight of the transformer is edited. */
export function NormalizationLab(){
 const [open,setOpen]=useState(false),[stage,setStage]=useState(3),[offset,setOffset]=useState(2),[spread,setSpread]=useState(1),[affine,setAffine]=useState(false);
 const [delta,setDelta]=useState(2),[edit,setEdit]=useState<NormalizationEdit>('one'),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false);
 const id=useId(),drawing=useRef<HTMLDivElement>(null),visible=useRef(false);
 const comparison=normalizationComparison(offset,spread,affine,delta,edit),{original,edited}=comparison;
 const before=[original.input,original.centered,original.normalized,original.output][stage],after=[edited.input,edited.centered,edited.normalized,edited.output][stage];
 // These scales stay fixed across every legal control setting. Normalization has its own closer view.
 const limit=stage<2?14:4,position=(value:number)=>50+value/limit*50;
 const currentDelta=after.map((value,i)=>value-before[i]);
 const unchanged=delta===0||edit==='all',outputLabel=stage===0?'Input coordinates':stage===1?'Centered coordinates':stage===2?'Normalized coordinates':affine?'After scale & shift':'Normalized output · scale 1, shift 0';
 const stop=()=>setPlaying(false);
 function change(action:()=>void){stop();setStage(3);action();}
 function reset(){change(()=>{setOffset(2);setSpread(1);setAffine(false);setDelta(2);setEdit('one');});}
 useEffect(()=>{
  if(!open)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),sync=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setStage(3);}};
  const hidden=()=>{if(document.hidden)setPlaying(false);};
  const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)setPlaying(false);},{threshold:.05});
  if(drawing.current)observer.observe(drawing.current);
  sync();media.addEventListener('change',sync);document.addEventListener('visibilitychange',hidden);
  return()=>{observer.disconnect();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',hidden);visible.current=false;};
 },[open]);
 useEffect(()=>{
  if(!playing||!open||reduced)return;
  const timer=window.setTimeout(()=>{if(document.hidden||!visible.current){setPlaying(false);return;}if(stage<3)setStage(value=>value+1);else setPlaying(false);},1800);
  return()=>window.clearTimeout(timer);
 },[playing,stage,open,reduced]);
 function watch(){
  if(playing){stop();return;}
  if(reduced){setStage(3);return;}
  drawing.current?.scrollIntoView({block:'nearest',behavior:'instant'});
  if(document.hidden)return;
  if(stage===3)setStage(0);
  setPlaying(true);
 }
 const explanation=stage===0?delta===0?'The two inputs are identical. Every later calculation must agree too.':edit==='all'?`All four inputs receive ${signed(delta)}. Their mean moves by the same amount; their differences from that mean stay the same.`:`Only A receives ${signed(delta)}. B, C and D keep their input numbers. Each case will still calculate one mean from all four.`:
  stage===1?`Original mean ${fmt(original.mean)}; edited mean ${fmt(edited.mean)}. ${unchanged?'The centered coordinates agree in both cases.':`B’s input stays ${fmt(original.input[1])}, but subtracting the new mean changes its centered value from ${fmt(original.centered[1])} to ${fmt(edited.centered[1])}.`}`:
  stage===2?`Each case divides all four centered numbers by its own shared divisor: ${fmt(original.divisor)} originally, ${fmt(edited.divisor)} after the edit. ${unchanged?'The normalized coordinates agree.':'Changing A can therefore change every normalized coordinate, even when its neighbours’ inputs stay fixed.'}`:
  unchanged?delta===0?'No input edit: all four output changes are exactly zero.':`A shared shift disappears when the mean is subtracted. All four outputs stay the same${affine?', even with the same per-coordinate scale and shift':''}.`:
  `B’s input stays ${fmt(original.input[1])}. Its ${affine?'final output':'normalized value'} changes ${fmt(original.output[1])} → ${fmt(edited.output[1])}: ${signed(comparison.outputDelta[1])}. ${affine?'Both cases use the same assigned scale and shift.':'The shared mean and divisor couple these coordinates.'}`;
 return <details className="ln-lab" open={open} onToggle={event=>{if(event.target!==event.currentTarget)return;setOpen(event.currentTarget.open);if(!event.currentTarget.open)stop();}} data-trace={JSON.stringify(edited)} data-original={JSON.stringify(original)} data-edit={edit} data-delta={delta} data-stage={stage} data-playing={playing}>
  <summary><span><small>ANOTHER PIECE OF A REAL TRANSFORMER</small>Why normalize the numbers?</span><b aria-hidden="true">+</b></summary>
  {open&&<div className="ln-body">
   <header className="ln-intro"><span className="ln-kicker">ONE TOKEN · FOUR COORDINATES · ASSIGNED INPUTS</span><h3>Change one number. Why do the others move?</h3><p>Layer normalization reads these four numbers together. Add to A, then compare with adding the same amount to all four.</p></header>
   <div className="ln-edit-controls"><div className="ln-edit-choice" role="group" aria-label="Which input numbers receive the edit"><button type="button" aria-pressed={edit==='one'} onClick={()=>change(()=>setEdit('one'))}>A only</button><button type="button" aria-pressed={edit==='all'} onClick={()=>change(()=>setEdit('all'))}>All four</button></div><label htmlFor={`${id}-delta`}>Add to {edit==='one'?'A':'all four'} <output>{signed(delta)}</output><input id={`${id}-delta`} aria-label={edit==='one'?'Amount added to A':'Amount added to all four inputs'} aria-valuetext={signed(delta)} type="range" min="-4" max="4" step=".25" value={delta} onChange={event=>change(()=>setDelta(Number(event.target.value)))}/></label></div>
   <div className="ln-input-pair" aria-label="Original and edited input coordinates">{LETTERS.map((letter,i)=><div key={letter} data-edited={comparison.inputDelta[i]!==0}><span>{letter}<small>{comparison.inputDelta[i]===0?'input stays':'input edited'}</small></span><strong>{fmt(original.input[i],2)} <i aria-hidden="true">→</i> {fmt(edited.input[i],2)}</strong></div>)}</div>
   <div className="ln-transport"><div><button type="button" onClick={watch} aria-pressed={playing}>{playing?'Pause calculation':reduced?'Show full calculation':'Watch calculation'}</button><button type="button" onClick={()=>{stop();setStage(value=>(value+1)%4);}}>Step calculation</button></div><span>{stage+1} / 4 · {STAGES[stage]}</span></div>
   <div className="ln-drawing">
    <div className="ln-shared" aria-label="Shared statistics for each case"><div data-active={stage===1}><span>One mean for all four</span><p><i>Original</i><b>{fmt(original.mean)}</b><i>Edited</i><b>{fmt(edited.mean)}</b></p><small>Subtract this case’s mean from each input.</small></div><div data-active={stage===2}><span>One divisor for all four</span><p><i>Original</i><b>{fmt(original.divisor)}</b><i>Edited</i><b>{fmt(edited.divisor)}</b></p><small>√(mean squared distance + 0.00001)</small></div></div>
    <div className="ln-chart-head"><h4>{outputLabel}</h4><span>○ original <b>◇ edited</b></span></div>
    <div className="ln-paired-chart" ref={drawing} role="group" aria-label={`${outputLabel}, original and edited. Fixed axis minus ${limit} to plus ${limit}.`} data-axis={limit}>
     <div className="ln-chart-axis" aria-hidden="true"><span>−{limit}</span><span>0</span><span>+{limit}</span></div>
     {LETTERS.map((letter,i)=><div className="ln-paired-row" key={letter} data-input-edited={comparison.inputDelta[i]!==0}>
      <span className="ln-coordinate">{letter}</span><div className="ln-coordinate-track" aria-hidden="true"><i className="ln-track-zero"/><i className="ln-displacement" style={{left:`${position(Math.min(before[i],after[i]))}%`,width:`${Math.abs(currentDelta[i])/limit*50}%`}}/><i className="ln-original-point" style={{left:`${position(before[i])}%`}}/><i className="ln-edited-point" style={{left:`${position(after[i])}%`}}/></div>
      <div className="ln-pair-values"><span className="ln-sr-only">{letter}, original </span><output>{fmt(before[i])}</output><i aria-hidden="true">→</i><span className="ln-sr-only">edited </span><output>{fmt(after[i])}</output><span className="ln-pair-delta">Δ {signed(currentDelta[i])}</span></div>
     </div>)}
    </div>
    <p className="ln-axis">Each case uses the same fixed axis. Inputs and centered values: ±14. Normalized and final values: a closer ±4 view.</p>
   </div>
   <p className="ln-explanation" role="status" aria-live={playing?'off':'polite'}>{explanation}</p>
   <details className="ln-settings"><summary>Change the starting pattern, or try scale &amp; shift</summary><div>
    <p>Both cases start from offset + spread × [−3, −1, 1, 3]. The edit is added afterwards. Spread is a multiplier, not the standard deviation.</p>
    <div className="ln-controls"><label htmlFor={`${id}-offset`}>Starting shared offset <output>{offset}</output><input id={`${id}-offset`} aria-label="Starting shared offset" type="range" min="-4" max="4" step="1" value={offset} onChange={event=>change(()=>setOffset(Number(event.target.value)))}/></label><label htmlFor={`${id}-spread`}>Starting input spread <output>{spread}</output><input id={`${id}-spread`} aria-label="Starting input spread" type="range" min="0" max="2" step=".25" value={spread} onChange={event=>change(()=>setSpread(Number(event.target.value)))}/></label></div>
    <div className="ln-presets"><button type="button" onClick={()=>change(()=>{setEdit('all');setDelta(2);})}>Try a shared shift</button><button type="button" onClick={()=>change(()=>{setSpread(0);setDelta(0);})}>Make all four equal</button></div>
    <label className="ln-affine"><input type="checkbox" checked={affine} onChange={event=>change(()=>setAffine(event.target.checked))}/><span>Try per-coordinate scale &amp; shift<small>Same assigned parameters in both cases.</small></span></label><p>Gain = [{affine?NORMALIZATION_GAIN.join(', '):'1, 1, 1, 1'}]. Shift = [{affine?NORMALIZATION_BIAS.join(', '):'0, 0, 0, 0'}]. These can be learned in a model; nothing is trained here.</p>
   </div></details>
   <details className="ln-math"><summary>Exact arithmetic &amp; primary source</summary><div>
    <p>For each case separately, μ = mean(x); v = mean((x − μ)²); d = √(v + 0.00001); nᵢ = (xᵢ − μ) / d; yᵢ = γᵢnᵢ + βᵢ. Variance divides by four, the number of coordinates.</p>
    <div className="ln-exact-pair">{[{name:'Original',trace:original},{name:'Edited',trace:edited}].map(({name,trace})=><div key={name}><h4>{name} · B’s calculation</h4><p>Mean = {fmt(trace.mean,6)}<br/>Variance = {fmt(trace.variance,6)}<br/>Divisor ≈ {fmt(trace.divisor,6)}</p><p>B: ({fmt(trace.input[1],6)} − {fmt(trace.mean,6)}) / {fmt(trace.divisor,6)} ≈ {fmt(trace.normalized[1],6)}{affine?<><br/>× {NORMALIZATION_GAIN[1]} + {NORMALIZATION_BIAS[1]} ≈ {fmt(trace.output[1],6)}</>:null}</p></div>)}</div>
    <p>Normalized mean: {fmt(meanOf(edited.normalized),6)}. Normalized variance: {fmt(edited.variance/(edited.variance+.00001),6)}. Epsilon makes this variance slightly below 1, or zero for four equal inputs. Equal inputs center to zero; the stabilizer keeps division defined. With scale and shift, the final mean and variance need not be zero and one.</p>
    <p>All-four addition leaves centered numbers unchanged. Positive rescaling is only approximately invariant with epsilon. Displayed values are rounded; both cases and all plotted positions use full precision.</p>
    <p>The primary paper’s Eq. 3 defines the shared mean and spread over one example’s hidden coordinates. This four-coordinate toy adds an explicit epsilon and an authored A-only/all-four input edit. It demonstrates arithmetic, not improved training or language ability.</p>
    <a href="https://arxiv.org/html/1607.06450v1#S3" target="_blank" rel="noreferrer">Ba, Kiros &amp; Hinton · Layer Normalization (2016), §3 ↗</a><p>RMSNorm is a different operation that does not subtract the mean.</p><a href="https://arxiv.org/abs/1910.07467" target="_blank" rel="noreferrer">Zhang &amp; Sennrich · RMSNorm (2019) ↗</a>
   </div></details>
   <div className="ln-foot"><button type="button" onClick={reset}>Reset comparison</button><p>A separate four-number experiment; the two-number transformer above stays as it was. Nothing is trained or saved. {reduced?'Reduced motion: step manually or show the full calculation.':'Watch ends after four stages and pauses when its drawing is offscreen or the tab is hidden.'}</p></div>
  </div>}
 </details>;
}
