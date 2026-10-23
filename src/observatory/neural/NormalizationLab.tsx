import {useEffect,useId,useRef,useState} from 'react';
import {normalizationTrace,NORMALIZATION_GAIN,NORMALIZATION_BIAS} from './normalization-model.ts';
import './normalization-lab.css';
const COLORS=['#8ed8cb','#e4bd75','#c6b0ec','#eea08f'];
const fmt=(value:number)=>Math.abs(value)<.00005?'0.0000':value.toFixed(4).replace('-','−');
const STAGES=['Incoming numbers','Subtract their mean','Divide by their spread','Scale and shift each coordinate'];
export function NormalizationLab(){
 const [open,setOpen]=useState(false),[stage,setStage]=useState(0),[offset,setOffset]=useState(2),[spread,setSpread]=useState(1),[affine,setAffine]=useState(false),[playing,setPlaying]=useState(false);
 const id=useId(),panel=useRef<HTMLDivElement>(null);const trace=normalizationTrace(offset,spread,affine);
 const steps=[trace.input,trace.centered,trace.normalized,trace.output],values=steps[stage],previous=steps[Math.max(0,stage-1)],limit=10;
 useEffect(()=>{if(!playing||!open)return;const timer=window.setTimeout(()=>{if(stage>=2){setStage(3);setPlaying(false);}else setStage(s=>s+1);},2600);return()=>window.clearTimeout(timer);},[playing,stage,open]);
 useEffect(()=>{if(!playing)return;const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlaying(false);});if(panel.current)observer.observe(panel.current);return()=>{document.removeEventListener('visibilitychange',hidden);observer.disconnect();};},[open,playing]);
 const stop=()=>setPlaying(false);
 return <details className="ln-lab" open={open} onToggle={event=>{setOpen(event.currentTarget.open);if(!event.currentTarget.open)stop();}} data-trace={JSON.stringify(trace)} data-stage={stage} data-playing={playing}>
  <summary onClick={event=>{event.preventDefault();setOpen(v=>!v);stop();}}><span><small>ANOTHER PIECE OF A REAL TRANSFORMER</small>Why normalize the numbers?</span><b aria-hidden="true">+</b></summary>
  {open&&<div className="ln-body" ref={panel}>
   <p className="ln-intro">Four numbers for one token. Remove their shared offset and adjust their spread: this is <strong>layer normalization</strong>. It gives later calculations a steadier input scale.</p>
   <div className="ln-input"><span>Input now</span><div>{trace.input.map((v,i)=><output key={i} style={{color:COLORS[i]}}>{String.fromCharCode(65+i)} {fmt(v)}</output>)}</div></div>
   <div className="ln-heading" role="status"><span>{stage+1} / 4</span><h4>{STAGES[stage]}</h4></div>
   <div className="ln-operation">{stage===0?'One token · four coordinates':stage===1?`Each input − mean ${fmt(trace.mean)}`:stage===2?`Each centered number ÷ ${fmt(trace.divisor)}`:affine?'Each number × its scale + its shift':'Scale 1 · shift 0 · unchanged'}</div>
   <svg className="ln-chart" viewBox="0 0 320 192" role="img" aria-label={`${STAGES[stage]}. ${values.map((v,i)=>`${String.fromCharCode(65+i)} ${fmt(v)}`).join(', ')}. Axis minus ${limit} to ${limit}.`}>
    <path d="M131 12V155" stroke="#768b88" strokeDasharray="3 4"/>
    {values.map((v,i)=><g key={i}><text x="10" y={32+i*36} fill={COLORS[i]}>{String.fromCharCode(65+i)}</text><path d={`M43 ${27+i*36}H219`} stroke="#34524e"/>{stage>0&&<circle cx={131+previous[i]/limit*88} cy={27+i*36} r="6" fill="none" stroke={COLORS[i]} strokeWidth="1.5" opacity=".7"/>}<path className="ln-mark" d={`M131 ${27+i*36}H${131+v/limit*88}`} stroke={COLORS[i]} strokeWidth="7"/><circle className="ln-dot" cx={131+v/limit*88} cy={27+i*36} r="6" fill={COLORS[i]}/><text x="309" y={32+i*36} textAnchor="end" fill="#e0e9df">{fmt(v)}</text></g>)}
    <text x="43" y="180" fill="#b9cbc2">−{limit}</text><text x="131" y="180" textAnchor="middle" fill="#b9cbc2">0</text><text x="219" y="180" textAnchor="end" fill="#b9cbc2">+{limit}</text>
   </svg>
   <p className="ln-axis">Same axis, −10 to +10 · {stage>0?'hollow = previous · solid = now':'solid = input'}.</p>
   <p className="ln-explanation">{stage===0?`Their mean is ${fmt(trace.mean)}. Subtract that same number from all four.`:stage===1?`Their mean is now zero. Next, divide all four by ${fmt(trace.divisor)}, calculated from their shared spread.`:stage===2?spread===0?'All inputs were equal. Centering leaves four zeros; a small stabilizer keeps division defined.':`The shared offset is gone. Move “Shared offset” below: the input changes, but these four numbers stay the same.`:affine?'Each coordinate now has its own assigned scale and shift. The final mean and spread need not be zero and one.':'With scale 1 and shift 0, this last step leaves the normalized numbers alone. Try the per-coordinate settings below.'}</p>
   <div className="ln-actions"><button onClick={()=>{stop();setStage(0);}}>Replay</button><button className="ln-primary" onClick={()=>{stop();setStage(s=>(s+1)%4);}}>{['Subtract mean →','Divide by spread →','Apply scale & shift →','Start again ↺'][stage]}</button><button aria-label={playing?'Pause normalization':'Play normalization'} onClick={()=>{if(playing)stop();else{if(stage===3)setStage(0);setPlaying(true);}}}>{playing?'Pause':'Play'}</button></div>
   <div className="ln-controls"><label htmlFor={`${id}-offset`}>Shared offset <output>{offset}</output><input id={`${id}-offset`} aria-label="Shared offset" type="range" min="-4" max="4" step="1" value={offset} onChange={e=>{stop();setOffset(Number(e.target.value));}}/></label><label htmlFor={`${id}-spread`}>Input spread <output>{spread}</output><input id={`${id}-spread`} aria-label="Input spread" type="range" min="0" max="2" step=".25" value={spread} onChange={e=>{stop();setSpread(Number(e.target.value));}}/></label></div>
   <div className="ln-presets"><button onClick={()=>{stop();setOffset(4);setSpread(1);setStage(2);}}>Try a shared shift</button><button onClick={()=>{stop();setSpread(0);setStage(2);}}>Make all four equal</button></div>
   <label className="ln-affine"><input type="checkbox" checked={affine} onChange={e=>{stop();setAffine(e.target.checked);setStage(3);}}/><span>Try per-coordinate scale &amp; shift<small>Assigned examples of parameters a model can learn.</small></span></label>
   <p className="ln-boundary">A separate four-number experiment. It does not change the two-number transformer above. Normalization uses this token’s coordinates, not a batch of tokens. Nothing is trained or saved here.</p>
   <details className="ln-math"><summary>Open the exact calculation &amp; source</summary><div>
    <p>Input A–D = shared offset + input spread × [−3, −1, 1, 3]. The input spread control is a multiplier; it is not the standard deviation.</p>
    <p className="ln-formula">μ = mean(x) = {fmt(trace.mean)}<br/>v = mean((x − μ)²) = {fmt(trace.variance)}<br/>d = √(v + 0.00001) = {fmt(trace.divisor)}<br/>nᵢ = (xᵢ − μ) / d<br/>yᵢ = γᵢnᵢ + βᵢ</p>
    <p>Variance divides by 4, the number of coordinates. The small constant ε = 0.00001 keeps the denominator nonzero. The normalized variance is v / (v + ε): below 1, and zero when all inputs are equal. Rescaling the input gives only approximately the same normalized result.</p>
    <p>Scale γ = {affine?`[${NORMALIZATION_GAIN.join(', ')}]`:'[1, 1, 1, 1]'}<br/>Shift β = {affine?`[${NORMALIZATION_BIAS.join(', ')}]`:'[0, 0, 0, 0]'}</p>
    <p>A: ({fmt(trace.input[0])} − {fmt(trace.mean)}) / {fmt(trace.divisor)} = {fmt(trace.normalized[0])}{affine?` → × ${NORMALIZATION_GAIN[0]} + ${NORMALIZATION_BIAS[0]} = ${fmt(trace.output[0])}`:''}. Displayed values are rounded; calculations use full precision.</p>
    <p>This is LayerNorm. Architectures vary in where normalization appears. This panel demonstrates arithmetic, not improved training or language ability.</p><p>RMSNorm is a different operation that does not subtract the mean.</p><a href="https://arxiv.org/abs/1910.07467" target="_blank" rel="noreferrer">Zhang &amp; Sennrich · RMSNorm (2019) ↗</a>
    <a href="https://arxiv.org/abs/1607.06450" target="_blank" rel="noreferrer">Ba, Kiros &amp; Hinton · Layer Normalization (2016) ↗</a><p>The primary paper defines normalization over one example with per-coordinate gain and bias. This assigned four-coordinate experiment adds an explicit stabilizing epsilon and does not reproduce its training experiments.</p>
   </div></details>
  </div>}
 </details>;
}
