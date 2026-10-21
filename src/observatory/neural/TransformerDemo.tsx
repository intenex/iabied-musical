import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {transformerTrace} from './model.ts';
import './transformer.css';

const STATIONS=[
  {label:'Token vector',title:'Start with two assigned numbers.',detail:'For this toy, “door” starts as [0.700, −0.300]. A real model learns its token vectors.'},
  {label:'Attention writes',title:'Route information. Scale the write.',detail:'The attention head mixes value vectors from the prefix. Its contribution control scales that mixture before it enters the stream.'},
  {label:'Add to the stream',title:'Keep the original. Add the new information.',detail:'Add the attention write coordinate by coordinate. The amber bypass carries the original vector around the attention calculation.'},
  {label:'MLP writes',title:'Read the stream. Make another write.',detail:'Two hidden neurons bend weighted sums with ReLU. A second matrix combines them into the MLP write.'},
  {label:'Add again',title:'The stream receives one more addition.',detail:'Add the MLP write to the incoming stream. Both contributions remain in the final vector.'},
  {label:'Predict the next token',title:'Turn the final vector into probabilities.',detail:'Output weights produce four scores, called logits. Softmax converts them to probabilities that add to one.'},
];
const WORDS=['opens','closes','blue','key'];
const number=(value:number)=>Math.abs(value)<.0005?'0.000':value.toFixed(3).replace('-','−');
const vector=(values:number[])=>`[${values.map(number).join(', ')}]`;
const probability=(value:number)=>`${(value*100).toFixed(1)}%`;
const VECTOR_LIMIT=4;
type Trace=ReturnType<typeof transformerTrace>;
type Control='attention'|'mlp'|'query'|'residual';

function SignedSignal({value,label}:{value:number;label:string}){
  return <div className="tf-signal" data-value={value}><span>{label}</span><div className="tf-signal-track" aria-hidden="true"><i style={{left:`${50+Math.min(0,value)/VECTOR_LIMIT*50}%`,width:`${Math.abs(value)/VECTOR_LIMIT*50}%`}}/><b/></div><output>{number(value)}</output></div>;
}
function Cartridge({label,values,kind='stream',coordinates=['x','y'],name}:{label:string;values:number[];kind?:string;coordinates?:string[];name:string}){
  return <div className={`tf-cartridge tf-${kind}`} data-vector={name} data-values={JSON.stringify(values)}><div className="tf-cartridge-lid"><span>{label}</span><i aria-hidden="true"/></div><div className="tf-cartridge-core">{values.map((v,i)=><SignedSignal key={i} value={v} label={coordinates[i]}/>)}</div></div>;
}
function Addition({input,write,output,original}:{input:number[];write:number[];output:number[];original?:boolean}){
  return <div className="tf-addition">
    <div className="tf-operation-grid"><Cartridge name="input" label={original?'Original path':'Incoming stream'} kind="original" values={input}/><b className="tf-operator" aria-hidden="true">+</b><Cartridge name="write" label={original?'Attention write':'MLP write'} kind={original?'attention':'mlp'} values={write}/><b className="tf-operator" aria-hidden="true">=</b><Cartridge name="output" label="Outgoing stream" values={output}/></div>
    <div className="tf-arithmetic" aria-label="Coordinate addition">{output.map((v,i)=><p key={i}><span>{i?'y':'x'}</span><span>{number(input[i])} + ({number(write[i])})</span><b>= {number(v)}</b></p>)}</div>
  </div>;
}
function Chamber({stage,t,gain,residual,baseContext}:{stage:number;t:Trace;gain:number;residual:boolean;baseContext:number[]}){
  if(stage===0)return <div className="tf-embedding-scene"><div className="tf-token"><span>input token</span><strong>door</strong><small>assigned lookup</small></div><span className="tf-flow-arrow" aria-hidden="true">→</span><Cartridge name="embedding" label="Token vector · r₀" values={t.embedding}/><p className="tf-scene-note">Two coordinates, x and y.<br/>Their meanings are assigned for this demonstration.</p></div>;
  if(stage===1)return <><div className="tf-attention-scene"><Cartridge name="context-unscaled" label="Attention mixture" kind="attention" values={baseContext}/><span className="tf-gain-lens"><small>gain</small><b>× {gain.toFixed(2)}</b></span><Cartridge name="context" label="Attention write" kind="attention" values={t.context}/></div><div className="tf-arithmetic">{t.context.map((v,i)=><p key={i}><span>{i?'y':'x'}</span><span>{number(baseContext[i])} × {gain.toFixed(2)}</span><b>= {number(v)}</b></p>)}</div></>;
  if(stage===2)return <Addition input={residual?t.embedding:[0,0]} write={t.context} output={t.mixed} original/>;
  if(stage===3)return <><div className="tf-operation-grid tf-mlp-operation"><Cartridge name="mixed" label="Incoming stream" values={t.mixed}/><span className="tf-flow-arrow" aria-hidden="true">→</span><Cartridge name="hidden" label="After ReLU" coordinates={['h₁','h₂']} kind="hidden" values={t.hidden}/><span className="tf-flow-arrow" aria-hidden="true">→</span><Cartridge name="mlp" label="MLP write" kind="mlp" values={t.mlp}/></div><p className="tf-scene-note tf-mlp-note">Hidden h₁ / h₂ use a separate space. ReLU replaces negative values with zero.</p></>;
  if(stage===4)return <Addition input={t.mixed} write={t.mlp} output={t.final}/>;
  return <div className="tf-readout-scene"><Cartridge name="final" label="Final stream · r₂" values={t.final}/><span className="tf-flow-arrow" aria-hidden="true">→</span><div className="tf-logit-list"><span>Output weights → score</span>{WORDS.map((word,i)=><div key={word}><span>{word}<small>{['x − 0.2y','−0.7x','y','0.6x + 0.3y'][i]}</small></span><output data-logit={i} data-value={t.logits[i]}>{number(t.logits[i])}</output></div>)}</div></div>;
}

export function TransformerDemo(){
  const [stage,setStage]=useState(0),[playing,setPlaying]=useState(false),[gain,setGain]=useState(1),[mlp,setMlp]=useState(1),[residual,setResidual]=useState(true),[query,setQuery]=useState('object'),[control,setControl]=useState<Control>('attention');
  const id=useId(),cockpit=useRef<HTMLDivElement>(null);
  const q=query==='object'?[4,0]:[0,4],t=transformerTrace(q,gain,mlp,residual),baseContext=transformerTrace(q,1,mlp,residual).context;
  const original=residual?t.embedding:[0,0],winner=t.probs.indexOf(Math.max(...t.probs));
  const current=stage===2&&!residual?{...STATIONS[2],title:'The original path is removed.',detail:'The first addition receives [0, 0] from the removed path. Only the attention write reaches the MLP.'}:stage===4?{...STATIONS[4],detail:t.mlp.every(v=>v===0)?'The MLP write is zero, so this addition passes the incoming stream through unchanged.':'The incoming stream already carries station 03’s result. Add the MLP write coordinate by coordinate.'}:STATIONS[stage];
  useEffect(()=>{
    if(!playing)return;
    // A bounded, user-started run. Pause, manual selection and unmount clear the timer.
    const timer=window.setTimeout(()=>{if(stage>=4){setStage(5);setPlaying(false);}else setStage(stage+1);},3600);
    return()=>window.clearTimeout(timer);
  },[playing,stage]);
  function selectStation(next:number){setPlaying(false);setStage(next);if(window.matchMedia('(max-width: 760px)').matches)cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function intervene(which:Control){setPlaying(false);setControl(which);}
  const consequence=control==='mlp'?{label:'MLP write',values:t.mlp,detail:'This write is added at station 05.'}:control==='residual'?{label:'Original path',values:original,detail:residual?'The original vector reaches the first addition.':'Only the attention write enters the first addition.'}:control==='query'?{label:'Routed attention write',values:t.context,detail:`Query ${vector(q)} seeks the ${query} direction.`}:{label:'Attention write',values:t.context,detail:'This write is added at station 03.'};
  return <div className="tf-workbench" data-stage={stage} data-playing={playing}>
    <div className="tf-shell">
      <div className="tf-instrument-bar"><span><i aria-hidden="true"/> RESIDUAL STREAM / OPEN BLOCK</span><span>2 COORDINATES · INVENTED WEIGHTS</span></div>
      <nav className="tf-station-rail" aria-label="Transformer stations"><div className="tf-rail-line" aria-hidden="true"/>{STATIONS.map((s,i)=><button key={s.label} aria-current={stage===i?'step':undefined} onClick={()=>selectStation(i)}><span className="tf-station-node"><b>{String(i+1).padStart(2,'0')}</b></span><span>{s.label}</span></button>)}</nav>
      <div className="tf-cockpit" ref={cockpit} tabIndex={-1}>
        <div className="tf-computation">
          <label className="tf-phone-station" htmlFor={`${id}-station`}>Follow the calculation<select id={`${id}-station`} value={stage} onChange={e=>selectStation(Number(e.target.value))}>{STATIONS.map((s,i)=><option key={s.label} value={i}>{String(i+1).padStart(2,'0')} · {s.label}</option>)}</select></label>
          <div className="tf-transport"><span><span className="tf-transport-prefix">Station </span><b>{String(stage+1).padStart(2,'0')}</b> / 06</span><div><button className="tf-back" disabled={stage===0} aria-label="Previous station" onClick={()=>selectStation(stage-1)}>←</button><button className="tf-step" onClick={()=>selectStation(stage===5?0:stage+1)}>{stage===5?'Restart ↺':'Step →'}</button><button className="tf-play" aria-label={playing?'Pause trace':'Play trace'} onClick={()=>{if(playing)setPlaying(false);else{if(stage===5)setStage(0);setPlaying(true);if(window.matchMedia('(max-width: 760px)').matches)cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});}}}>{playing?'Ⅱ Pause':'▷ Play'}</button></div></div>
          <div className="tf-current" aria-live="polite" aria-atomic="true"><h3>{current.title}</h3><p>{current.detail}</p></div>
          <div className={`tf-chamber tf-chamber-${stage}`} role="group" aria-label={`${stage+1}. ${current.label}`}>
            <div className="tf-chamber-heading"><span>{stage===5?'FINAL READOUT':stage===3?'TRANSFORM → WRITE':'FOLLOW THE NUMBERS'}</span><span>x / y</span></div>
            <div className="tf-chamber-interior"><Chamber stage={stage} t={t} gain={gain} residual={residual} baseContext={baseContext}/></div>
            {stage<5?<div className={`tf-bypass ${stage<3&&!residual?'tf-bypass-removed':''}`} data-values={JSON.stringify(stage<3?original:t.mixed)}><svg viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true"><path d="M8 5V24Q8 38 22 38H458Q472 38 472 24V5"/><path d="m466 11 6-6 6 6"/></svg><span><i aria-hidden="true"/>{stage<3?(residual?'Original bypass':'Original bypass removed'):'Incoming stream bypasses MLP'} <strong>{vector(stage<3?original:t.mixed)}</strong></span></div>:<p className="tf-readout-route">Final stream <span>→</span> four scores <span>→</span> softmax</p>}
            <div className="tf-scale"><span>Vector gauges · shared scale</span><span>−4 <i/> 0 <i/> +4</span></div>
          </div>
          <p className="tf-rounding">Values rounded to 3 decimals; calculations use full precision. Logits and probabilities use different units from vectors.</p>
        </div>
        <aside className="tf-output-dock" aria-label="Live final calculation and controls">
          <div className="tf-live-output">
            <div className="tf-output-heading"><div><span>{stage===5?'STATION 06 / SOFTMAX':'FINAL-CALCULATION PREVIEW'}</span><h4>Next-token distribution</h4></div><span className="tf-live-badge"><i/> LIVE</span></div>
            <div className="tf-distribution" role="group" aria-label="Final next-token probabilities">{WORDS.map((word,i)=><div key={word} className={winner===i?'tf-winning-token':''} data-token={word} data-probability={t.probs[i]}><span>{word}</span><div className="tf-probability-track"><i style={{width:`${t.probs[i]*100}%`}}/></div><output>{probability(t.probs[i])}</output></div>)}</div>
            <p className="tf-preview-note">{stage===5?'Softmax uses all four scores shown in the chamber.':'Preview runs all six stations with your current settings.'} No token has been sampled.</p>
            <div className={`tf-consequence tf-consequence-${control}`} aria-live="polite" aria-atomic="true"><span>{consequence.label}<output data-control-effect={control} data-values={JSON.stringify(consequence.values)}>{vector(consequence.values)}</output></span><p>{consequence.detail}</p></div>
          </div>
          <div className="tf-controls">
            <fieldset className="tf-query"><legend>What should attention seek?</legend><div>{['object','color'].map(direction=><button key={direction} aria-pressed={query===direction} onClick={()=>{intervene('query');setQuery(direction);}}>{direction==='object'?'Object direction':'Color direction'}</button>)}</div></fieldset>
            <div className="tf-gain-control tf-attention-control"><label htmlFor={`${id}-attention`}>Attention contribution <output>{gain.toFixed(2)}×</output></label><input id={`${id}-attention`} aria-label="Attention contribution" type="range" min="0" max="2" step="0.05" value={gain} style={{'--tf-gain':`${gain/2*100}%`} as CSSProperties} onFocus={()=>setControl('attention')} onChange={e=>{intervene('attention');setGain(Number(e.target.value));}}/><div className="tf-control-endpoints"><span>0 · no write</span><span>2 · double</span></div></div>
            <div className="tf-gain-control tf-mlp-control"><label htmlFor={`${id}-mlp`}>MLP contribution <output>{mlp.toFixed(2)}×</output></label><input id={`${id}-mlp`} aria-label="MLP contribution" type="range" min="0" max="2" step="0.05" value={mlp} style={{'--tf-gain':`${mlp/2*100}%`} as CSSProperties} onFocus={()=>setControl('mlp')} onChange={e=>{intervene('mlp');setMlp(Number(e.target.value));}}/><div className="tf-control-endpoints"><span>0 · no write</span><span>2 · double</span></div></div>
            <label className="tf-residual-control"><input type="checkbox" checked={residual} onFocus={()=>setControl('residual')} onChange={e=>{intervene('residual');setResidual(e.target.checked);}}/><span>Keep the original residual path<small>The later mixed + MLP addition stays in place.</small></span></label>
          </div>
        </aside>
      </div>
      <div className="tf-boundary"><strong>A hand-assigned, untrained teaching block.</strong><p>Two dimensions; one attention head; one MLP. Normalization, learned positions, multiple heads and training are omitted. The word labels do not demonstrate language understanding.</p></div>
    </div>
    <p className="tf-try"><span>TRY AN INTERVENTION</span>Keep the original path and set attention to zero. The stream still carries <strong>[0.700, −0.300]</strong>. Now remove the original path too. What reaches the MLP?</p>
    <details className="tf-depth"><summary><span><small>OPTIONAL DEPTH</small>Inspect the MLP and output matrices</span><b aria-hidden="true">+</b></summary><div className="tf-depth-content"><p>Every weight below is invented. There is no training in this block. Here x and y are the incoming coordinates at the relevant station.</p><div><section><h4>01 → 03 · Attention and first addition</h4><p>Query = {vector(q)}. The head mixes assigned values using normalized attention weights, then scales its write.</p><code>attention write = {gain.toFixed(2)} × {vector(baseContext)}<br/>mixed = {vector(original)} + {vector(t.context)}<br/>mixed = {vector(t.mixed)}</code></section><section><h4>04 · MLP</h4><code>h₁ = max(0, x − 0.3y)<br/>h₂ = max(0, y − 0.5x)<br/>hidden = {vector(t.hidden)}<br/>write = {mlp.toFixed(2)} × [0.35h₁ − 0.2h₂,<br/>−0.1h₁ + 0.6h₂]<br/>write = {vector(t.mlp)}</code></section><section><h4>05 → 06 · Final addition and readout</h4><code>final = mixed + MLP write<br/>final = {vector(t.final)}<br/>scores = [x − 0.2y, −0.7x, y,<br/>0.6x + 0.3y]<br/>Pᵢ = exp(scoreᵢ) / Σ exp(scoreⱼ)</code><p>Σ probabilities = {t.probs.reduce((sum,v)=>sum+v,0).toFixed(6)}. Scores are not probabilities. A next-token prediction does not measure truth or intent.</p></section></div></div></details>
  </div>;
}
