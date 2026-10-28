import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {attention,KEYS,TOKENS,VALUES,transformerTrace} from './model.ts';
import {NormalizationLab} from './NormalizationLab.tsx';
import {TransformerLens} from './TransformerLens.tsx';
import {TransformerMlpCircuit} from './TransformerMlpCircuit.tsx';
import {ResidualVectorLab} from './ResidualVectorLab.tsx';
import {TransformerWordPath} from './TransformerWordPath.tsx';
import {transformerWordPath,wordPathPlayback,WORD_PATH_STAGE_MS} from './transformer-word-path-model.ts';
import './transformer.css';

const STATIONS=[
  {label:'Token vector',title:'Start with two assigned numbers.',detail:'For this toy, “door” starts as [0.700, −0.300]. A real model learns its token vectors.'},
  {label:'Attention writes',title:'Mix the token values.',detail:'At “door”, combine six token values. Their shares depend on the question.'},
  {label:'Add to the stream',title:'Keep the original. Add the new information.',detail:'Add the attention write coordinate by coordinate. The amber bypass carries the original vector around the attention calculation.'},
  {label:'MLP writes',title:'Read the stream. Make another write.',detail:'Two hidden neurons bend weighted sums with ReLU. A second matrix combines them into the MLP write.'},
  {label:'Add again',title:'The stream receives one more addition.',detail:'Add the MLP write to the incoming stream. Both contributions remain in the final vector.'},
  {label:'Predict the next token',title:'Turn the final vector into probabilities.',detail:'Output weights produce four scores, called logits. Softmax converts them to probabilities that add to one.'},
];
const WORDS=['opens','closes','blue','key'];
const number=(value:number)=>Math.abs(value)<.0005?'0.000':value.toFixed(3).replace('-','−');
const vector=(values:number[])=>`[${values.map(number).join(', ')}]`;
const assignedVector=(values:number[])=>`[${values.map(value=>String(value).replace('-','−')).join(', ')}]`;
const probability=(value:number)=>`${(value*100).toFixed(1)}%`;
const VECTOR_LIMIT=4;
type Trace=ReturnType<typeof transformerTrace>;
type Control='attention'|'mlp'|'query'|'residual';
type Attention=ReturnType<typeof attention>;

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
function AttentionRoutes({a,source,onSelect}:{a:Attention;source:number;onSelect:(source:number)=>void}){
  const id=useId(),part=VALUES[source].map(v=>v*a.weights[source]);
  return <div className="tf-routing">
    <p className="tf-routing-guide"><span>Token shares · total 100%</span></p>
    <div className="tf-route-sources" role="group" aria-label="Attention share of each available token">{TOKENS.map((token,i)=><div key={i} className={source===i?'tf-source-selected':''} data-source={i} data-weight={a.weights[i]}><span>{token}</span><span className="tf-share-track" aria-hidden="true"><i style={{height:`${a.weights[i]*100}%`}}/></span><output>{probability(a.weights[i])}</output></div>)}</div>
    <svg className="tf-route-flow" viewBox="0 0 600 38" preserveAspectRatio="none" aria-hidden="true">{a.weights.map((weight,i)=><path key={i} data-route={i} data-weight={weight} className={source===i?'tf-selected-route':''} d={`M${50+i*100} 0 C${50+i*100} 25 300 10 300 36`} fill="none" strokeWidth={weight*22}/>)}<circle cx="300" cy="35" r="3"/></svg>
    <div className="tf-source-receipt" data-source={source} data-weighted-value={JSON.stringify(part)}><label htmlFor={`${id}-source`}>Inspect a share<select id={`${id}-source`} aria-label="Inspect a token contribution" value={source} onChange={event=>onSelect(Number(event.target.value))}>{TOKENS.map((token,i)=><option key={i} value={i}>{i+1} · {token}</option>)}</select></label><p aria-live="polite">{number(a.weights[source])} × {assignedVector(VALUES[source])}<br/><strong>= {vector(part)}</strong></p></div>
  </div>;
}
function AttentionCircuit({q,a,source}:{q:number[];a:Attention;source:number}){
  const peak=Math.max(...a.scores),exp=a.scores.map(score=>Math.exp(score-peak)),total=exp.reduce((sum,v)=>sum+v,0);
  return <section className="tf-attention-circuit" aria-label="Attention routing calculation">
    <h4>Inside the routes · compare, normalize, mix</h4><p>The query {vector(q)} compares with each assigned key. Multiply matching coordinates, add them, then divide by √2. Softmax gives every token a positive share; the shares sum to one. Each share multiplies that token’s value.</p>
    <div className="tf-circuit-scroll" role="region" aria-label="All six attention calculations" tabIndex={0}><table><thead><tr><th>Token</th><th>Key</th><th>Score · q·k / √2</th><th>Share</th><th>Value</th><th>Share × value</th></tr></thead><tbody>{TOKENS.map((token,i)=><tr key={i} className={source===i?'tf-circuit-selected':''} data-circuit-source={i} data-score={a.scores[i]} data-share={a.weights[i]} data-part={JSON.stringify(VALUES[i].map(v=>v*a.weights[i]))}><th scope="row">{token}</th><td>{vector(KEYS[i])}</td><td>{number(a.scores[i])}</td><td>{probability(a.weights[i])}</td><td>{vector(VALUES[i])}</td><td>{vector(VALUES[i].map(v=>v*a.weights[i]))}</td></tr>)}</tbody></table></div>
    <div className="tf-circuit-receipt"><p><b>{TOKENS[source]} · selected route</b></p><code>score = ({number(q[0])} × {number(KEYS[source][0])} + {number(q[1])} × {number(KEYS[source][1])}) / √2 = {number(a.scores[source])}<br/>share = exp(score − largest score) / Σ exp(each score − largest score)<br/>share = {number(exp[source])} / {number(total)} = {a.weights[source].toFixed(6)}<br/>mixture = sum of all six share × value vectors = {vector(a.output)}</code><p>Subtracting the largest score keeps the exponential calculation stable and leaves the shares unchanged. The bar heights use a common 0–100% scale; route thickness is proportional to the same shares. Selection only inspects a route.</p></div>
  </section>;
}
function Chamber({stage,t,gain,mlpGain,residual,baseContext,a,source,onSelect,onInteract}:{stage:number;t:Trace;gain:number;mlpGain:number;residual:boolean;baseContext:number[];a:Attention;source:number;onSelect:(source:number)=>void;onInteract:()=>void}){
  if(stage===0)return <div className="tf-embedding-scene"><div className="tf-token"><span>input token</span><strong>door</strong><small>assigned lookup</small></div><span className="tf-flow-arrow" aria-hidden="true">→</span><Cartridge name="embedding" label="Token vector · r₀" values={t.embedding}/><p className="tf-scene-note">Two coordinates, x and y.<br/>Their meanings are assigned for this demonstration.</p></div>;
  if(stage===1)return <><AttentionRoutes a={a} source={source} onSelect={onSelect}/><div className="tf-attention-scene"><Cartridge name="context-unscaled" label="Sum · mixture" kind="attention" values={baseContext}/><span className="tf-gain-lens"><small>gain</small><b>× {gain.toFixed(2)}</b></span><Cartridge name="context" label="Attention write" kind="attention" values={t.context}/></div></>;
  if(stage===2)return <Addition input={residual?t.embedding:[0,0]} write={t.context} output={t.mixed} original/>;
  if(stage===3)return <TransformerMlpCircuit input={t.mixed} gain={mlpGain} onInteract={onInteract}/>;
  if(stage===4)return <Addition input={t.mixed} write={t.mlp} output={t.final}/>;
  return <div className="tf-readout-scene"><Cartridge name="final" label="Final stream · r₂" values={t.final}/><span className="tf-flow-arrow" aria-hidden="true">→</span><div className="tf-logit-list"><span>Output weights → score</span>{WORDS.map((word,i)=><div key={word}><span>{word}<small>{['x − 0.2y','−0.7x','y','0.6x + 0.3y'][i]}</small></span><output data-logit={i} data-value={t.logits[i]}>{number(t.logits[i])}</output></div>)}</div></div>;
}

export function TransformerDemo(){
  const [stage,setStage]=useState(0),[playing,setPlaying]=useState(false),[gain,setGain]=useState(1),[mlp,setMlp]=useState(1),[residual,setResidual]=useState(true),[query,setQuery]=useState('object'),[control,setControl]=useState<Control>('attention'),[source,setSource]=useState(2);
  const [progress,setProgress]=useState(0),[reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const id=useId(),cockpit=useRef<HTMLDivElement>(null),chamber=useRef<HTMLDivElement>(null),primary=useRef<HTMLDivElement>(null),controls=useRef<HTMLDivElement>(null),pointerDown=useRef(false),revealFrame=useRef<number|undefined>(undefined),elapsed=useRef(0),playSurface=useRef<'primary'|'exact'>('primary');
  const q=query==='object'?[4,0]:[0,4],a=attention(q),t=transformerTrace(q,gain,mlp,residual),baseContext=a.output;
  const wordPath=transformerWordPath(q,gain,mlp,residual);
  const original=residual?t.embedding:[0,0],winner=t.probs.indexOf(Math.max(...t.probs));
  const current=stage===2&&!residual?{...STATIONS[2],title:'The original path is removed.',detail:'The first addition receives [0, 0] from the removed path. Only the attention write reaches the MLP.'}:stage===4?{...STATIONS[4],detail:t.mlp.every(v=>v===0)?'The MLP write is zero, so this addition passes the incoming stream through unchanged.':'The incoming stream already carries station 03’s result. Add the MLP write coordinate by coordinate.'}:STATIONS[stage];
  useEffect(()=>{
    if(!playing)return;
    // One finite user-started run. Pausing retains elapsed time and clears its frame.
    let frame=0,previous:number|undefined;
    const tick=(time:number)=>{if(previous!==undefined)elapsed.current+=time-previous;previous=time;const next=wordPathPlayback(elapsed.current);setStage(next.stage);setProgress(next.progress);if(next.complete)setPlaying(false);else frame=window.requestAnimationFrame(tick);};
    frame=window.requestAnimationFrame(tick);
    return()=>window.cancelAnimationFrame(frame);
  },[playing]);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};
    media.addEventListener('change',sync);
    return()=>media.removeEventListener('change',sync);
  },[]);
  useEffect(()=>{
    if(!playing)return;
    const pauseHidden=()=>{if(document.hidden)setPlaying(false);};
    document.addEventListener('visibilitychange',pauseHidden);
    const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false);});
    const surface=playSurface.current==='primary'?primary.current?.querySelector('.wp-drawing'):chamber.current;
    if(surface)observer.observe(surface);
    return()=>{document.removeEventListener('visibilitychange',pauseHidden);observer.disconnect();};
  },[playing]);
  function revealFocusedControl(){
    if(revealFrame.current!==undefined)window.cancelAnimationFrame(revealFrame.current);
    revealFrame.current=window.requestAnimationFrame(()=>{
      revealFrame.current=undefined;
      if(pointerDown.current)return;
      const active=document.activeElement;
      if(!(active instanceof HTMLElement)||!controls.current?.contains(active))return;
      const group=active.closest('.tf-gain-control,.tf-query,.tf-residual-control'),lens=controls.current.parentElement?.querySelector('.tf-control-lens');
      if(!group||!lens)return;
      const target=group.getBoundingClientRect(),mechanism=lens.getBoundingClientRect(),top=mechanism.bottom+12,bottom=window.innerHeight-12;
      // Native focus can consider a control visible even when a sticky sibling
      // covers it. Reveal the whole label/control once, never on a value tick.
      const delta=target.top<top?target.top-top:target.bottom>bottom?target.bottom-bottom:0;
      if(delta)window.scrollBy({top:delta,behavior:'instant'});
    });
  }
  useEffect(()=>{
    const finishPointer=()=>{if(pointerDown.current){pointerDown.current=false;revealFocusedControl();}};
    window.addEventListener('pointerup',finishPointer);window.addEventListener('pointercancel',finishPointer);
    return()=>{window.removeEventListener('pointerup',finishPointer);window.removeEventListener('pointercancel',finishPointer);if(revealFrame.current!==undefined)window.cancelAnimationFrame(revealFrame.current);};
  },[]);
  function setWordStep(next:number,complete=false){setPlaying(false);setStage(next);setProgress(complete?1:0);elapsed.current=(next+(complete?1:0))*WORD_PATH_STAGE_MS;}
  function selectStation(next:number){setWordStep(next);cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function play(surface:'primary'|'exact'){
    if(reduced){setWordStep(stage===5?0:stage+1);if(surface==='exact')cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});return;}
    if(playing){setPlaying(false);return;}
    playSurface.current=surface;
    if(stage===5&&(progress===0||progress===1)){setStage(0);setProgress(0);elapsed.current=0;}else elapsed.current=(stage+progress)*WORD_PATH_STAGE_MS;
    setPlaying(true);
    if(surface==='exact')cockpit.current?.scrollIntoView({block:'start',behavior:'instant'});
  }
  function intervene(which:Control){setPlaying(false);setControl(which);}
  return <div className="tf-workbench" data-stage={stage} data-playing={playing}>
    <div ref={primary}><TransformerWordPath path={wordPath} stage={stage} progress={progress} playing={playing} reduced={reduced} query={query} gain={gain} mlp={mlp} residual={residual} source={source} onPlay={()=>play('primary')} onStep={next=>setWordStep(next)} onQuery={next=>{intervene('query');setQuery(next);setWordStep(1);}} onAttention={()=>{intervene('attention');setGain(gain===0?1:0);setWordStep(5,true);}} onMlp={()=>{intervene('mlp');setMlp(mlp===0?1:0);setWordStep(5,true);}} onResidual={()=>{intervene('residual');setResidual(!residual);setWordStep(5,true);}} onSource={next=>{setPlaying(false);setSource(next);}}/></div>
    <details className="tf-exact" onToggle={event=>{if(!event.currentTarget.open&&playSurface.current==='exact')setPlaying(false);}}><summary><span><small>Optional depth</small>Open the exact instrument</span><span className="tf-exact-summary-note">Six stations · all numbers · adjustable writes</span><b aria-hidden="true">+</b></summary><div className="tf-exact-content">
    <div className="tf-shell">
      <div className="tf-instrument-bar"><span><i aria-hidden="true"/> RESIDUAL STREAM / OPEN BLOCK</span><span>2 coordinates · invented weights</span></div>
      <nav className="tf-station-rail" aria-label="Transformer stations"><div className="tf-rail-line" aria-hidden="true"/>{STATIONS.map((s,i)=><button key={s.label} aria-current={stage===i?'step':undefined} onClick={()=>selectStation(i)}><span className="tf-station-node"><b>{String(i+1).padStart(2,'0')}</b></span><span>{s.label}</span></button>)}</nav>
      <div className="tf-cockpit" ref={cockpit} tabIndex={-1}>
        <div className="tf-computation">
          <label className="tf-phone-station" htmlFor={`${id}-station`}>Follow the calculation<select id={`${id}-station`} value={stage} onChange={e=>selectStation(Number(e.target.value))}>{STATIONS.map((s,i)=><option key={s.label} value={i}>{String(i+1).padStart(2,'0')} · {s.label}</option>)}</select></label>
          <div className="tf-transport"><span><span className="tf-transport-prefix">Station </span><b>{String(stage+1).padStart(2,'0')}</b> / 06</span><p className="tf-mobile-preview" aria-label="Final preview through all six stations; no token sampled"><small>Final preview</small><span>{WORDS[winner]}</span><output data-preview-probability={t.probs[winner]}>{probability(t.probs[winner])}</output></p><div><button className="tf-back" disabled={stage===0} aria-label="Previous station" onClick={()=>selectStation(stage-1)}>←</button><button className="tf-step" onClick={()=>selectStation(stage===5?0:stage+1)}>{stage===5?'Restart ↺':'Step →'}</button><button className="tf-play" aria-label={reduced?'Advance trace':playing?'Pause trace':'Play trace'} onClick={()=>play('exact')}>{reduced?'Step →':playing?'Ⅱ Pause':'▷ Play'}</button></div></div>
          <div className="tf-current" aria-live="polite" aria-atomic="true"><h3>{current.title}</h3><p>{current.detail}</p></div>
          <div className={`tf-chamber tf-chamber-${stage}`} ref={chamber} role="group" aria-label={`${stage+1}. ${current.label}`}>
            <div className="tf-chamber-heading"><span>{stage===5?'Final readout':stage===3?'Transform → write':'Follow the numbers'}</span><span>x / y</span></div>
            <div className="tf-chamber-interior"><Chamber stage={stage} t={t} gain={gain} mlpGain={mlp} residual={residual} baseContext={baseContext} a={a} source={source} onSelect={next=>{setPlaying(false);setSource(next);}} onInteract={()=>setPlaying(false)}/></div>
            {stage<5?<div className={`tf-bypass ${stage<3&&!residual?'tf-bypass-removed':''}`} data-values={JSON.stringify(stage<3?original:t.mixed)}><svg viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true"><path d="M8 5V24Q8 38 22 38H458Q472 38 472 24V5"/><path d="m466 11 6-6 6 6"/></svg><span><i aria-hidden="true"/>{stage<3?(residual?'Original bypass':'Original bypass removed'):'Incoming stream bypasses MLP'} <strong>{vector(stage<3?original:t.mixed)}</strong></span></div>:<p className="tf-readout-route">Final stream <span>→</span> four scores <span>→</span> softmax</p>}
            <div className="tf-scale"><span>Vector gauges · shared scale</span><span>−4 <i/> 0 <i/> +4</span></div>
          </div>
          <p className="tf-rounding">Values rounded to 3 decimals; calculations use full precision. Logits and probabilities use different units from vectors.</p>
        </div>
        <aside className="tf-output-dock" aria-label="Live final calculation and controls">
          <div className="tf-live-output">
            <div className="tf-output-heading"><div><span>{stage===5?'Station 06 / softmax':'Final-calculation preview'}</span><h4>Next-token distribution</h4></div><span className="tf-live-badge"><i/> LIVE</span></div>
            <div className="tf-distribution" role="group" aria-label="Final next-token probabilities">{WORDS.map((word,i)=><div key={word} className={winner===i?'tf-winning-token':''} data-token={word} data-probability={t.probs[i]}><span>{word}</span><div className="tf-probability-track"><i style={{width:`${t.probs[i]*100}%`}}/></div><output>{probability(t.probs[i])}</output></div>)}</div>
            <p className="tf-preview-note">{stage===5?'Softmax uses all four scores shown in the chamber.':'Preview runs all six stations with your current settings.'} No token has been sampled.</p>
          </div>
          <div className="tf-control-lab">
          <TransformerLens control={control} t={t} a={a} gain={gain} mlp={mlp} residual={residual} query={query}/>
          <div className="tf-controls" ref={controls} onFocusCapture={revealFocusedControl} onPointerDownCapture={()=>{pointerDown.current=true;}}>
            <fieldset className="tf-query"><legend>What should attention seek?</legend><div>{['object','color'].map(direction=><button key={direction} aria-pressed={query===direction} onClick={()=>{intervene('query');setQuery(direction);}}>{direction==='object'?'Object direction':'Color direction'}</button>)}</div></fieldset>
            <div className="tf-gain-control tf-attention-control"><label htmlFor={`${id}-attention`}>Attention contribution <output>{gain.toFixed(2)}×</output></label><input id={`${id}-attention`} aria-label="Attention contribution" type="range" min="0" max="2" step="0.05" value={gain} style={{'--tf-gain':`${gain/2*100}%`} as CSSProperties} onFocus={()=>setControl('attention')} onChange={e=>{intervene('attention');setGain(Number(e.target.value));}}/><div className="tf-control-endpoints"><span>0 · no write</span><span>2 · double</span></div></div>
            <div className="tf-gain-control tf-mlp-control"><label htmlFor={`${id}-mlp`}>MLP contribution <output>{mlp.toFixed(2)}×</output></label><input id={`${id}-mlp`} aria-label="MLP contribution" type="range" min="0" max="2" step="0.05" value={mlp} style={{'--tf-gain':`${mlp/2*100}%`} as CSSProperties} onFocus={()=>setControl('mlp')} onChange={e=>{intervene('mlp');setMlp(Number(e.target.value));}}/><div className="tf-control-endpoints"><span>0 · no write</span><span>2 · double</span></div></div>
            <label className="tf-residual-control"><input type="checkbox" checked={residual} onFocus={()=>setControl('residual')} onChange={e=>{intervene('residual');setResidual(e.target.checked);}}/><span>Keep the original residual path<small>The later mixed + MLP addition stays in place.</small></span></label>
          </div>
          </div>
        </aside>
      </div>
      <div className="tf-boundary"><strong>A hand-assigned, untrained teaching block.</strong><p>Two dimensions; one attention head; one MLP. Normalization, learned positions, multiple heads and training are omitted. The word labels do not demonstrate language understanding.</p></div>
    </div>
    <p className="tf-try"><span>Try an intervention</span>Keep the original path and set attention to zero. The stream still carries <strong>[0.700, −0.300]</strong>. Now remove the original path too. What reaches the MLP?</p>
    <ResidualVectorLab incoming={original} attentionWrite={t.context} mixed={t.mixed} mlpWrite={t.mlp} residual={residual} onOppose={()=>{setPlaying(false);setQuery('color');setGain(.25);setMlp(1);setResidual(true);setControl('residual');}}/>
    <NormalizationLab/>
    <details className="tf-depth"><summary><span><small>Optional depth</small>Inspect attention routes, MLP and output matrices</span><b aria-hidden="true">+</b></summary><div className="tf-depth-content"><p>Every weight below is invented. There is no training in this block. Here x and y are the incoming coordinates at the relevant station.</p><AttentionCircuit q={q} a={a} source={source}/><div><section><h4>01 → 03 · Attention and first addition</h4><p>Query = {vector(q)}. The head mixes assigned values using normalized attention weights, then scales its write.</p><code>attention write = {gain.toFixed(2)} × {vector(baseContext)}<br/>mixed = {vector(original)} + {vector(t.context)}<br/>mixed = {vector(t.mixed)}</code></section><section><h4>04 · MLP</h4><code>h₁ = max(0, x − 0.3y)<br/>h₂ = max(0, y − 0.5x)<br/>hidden = {vector(t.hidden)}<br/>write = {mlp.toFixed(2)} × [0.35h₁ − 0.2h₂,<br/>−0.1h₁ + 0.6h₂]<br/>write = {vector(t.mlp)}</code></section><section><h4>05 → 06 · Final addition and readout</h4><code>final = mixed + MLP write<br/>final = {vector(t.final)}<br/>scores = [x − 0.2y, −0.7x, y,<br/>0.6x + 0.3y]<br/>Pᵢ = exp(scoreᵢ) / Σ exp(scoreⱼ)</code><p>Σ probabilities = {t.probs.reduce((sum,v)=>sum+v,0).toFixed(6)}. Scores are not probabilities. A next-token prediction does not measure truth or intent.</p></section></div></div></details>
    </div></details>
  </div>;
}
