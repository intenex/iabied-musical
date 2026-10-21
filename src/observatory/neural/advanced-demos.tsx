import {useEffect,useRef,useState,type CSSProperties} from 'react';
import './causal-demo.css';
import {attention,causalRun,KEYS,TOKENS,VALUES,superpose,type Intervention} from './model.ts';
import {Choices,fmt,Instrument,percent,Range} from './instruments.tsx';

export function AttentionDemo(){
  const [query,setQuery]=useState([3,1]),[row,setRow]=useState(5),[temperature,setTemperature]=useState(.7),[causal,setCausal]=useState(true),[route,setRoute]=useState(-1);
  const a=attention(query,row,temperature,causal),rows=TOKENS.map((_,i)=>attention(i===row?query:KEYS[i].map(v=>v*3),i,temperature,causal));
  return <div><Instrument title="Route information between tokens" tag="ONE INVENTED ATTENTION HEAD" caption="Select the token receiving information. Wider routes carry larger normalized weights. Token coordinates are assigned by hand so the calculation is transparent; this head has not learned English.">
    <div className="nw-token-strip">{TOKENS.map((t,i)=><button key={i} aria-pressed={row===i} onClick={()=>{setRow(i);setRoute(-1);}}><small>{i+1}</small>{t}</button>)}</div>
    <svg className="nw-routing" viewBox="0 0 620 175" role="img" aria-label={`${TOKENS[row]} receives ${a.weights.map((w,i)=>`${percent(w)} from ${TOKENS[i]}`).join(', ')}.`}>
      {a.weights.map((w,j)=>w>0&&<g key={j} opacity={route<0||route===j?1:.15}><path d={`M${50+j*102} 20 Q${(50+j*102+50+row*102)/2} ${40+Math.abs(row-j)*20} ${50+row*102} 135`} fill="none" stroke={j===1?'#c6b1ef':'#8ed8cb'} strokeWidth={1+w*16}/><circle cx={50+j*102} cy="20" r="5" fill="#e3b56c"/><text x={50+j*102} y="10" textAnchor="middle">{percent(w)}</text></g>)}<circle cx={50+row*102} cy="135" r="12" fill="#8ed8cb"/><text x={50+row*102} y="169" textAnchor="middle">receives</text>
    </svg>
    <div className="nw-attention-layout"><div><p className="nw-control-label">Attention matrix · click any cell to inspect</p><div className="nw-attention-matrix" role="group" aria-label="Normalized attention matrix"><span/> {TOKENS.map((t,i)=><span key={i}>{t}</span>)}{rows.map((r,i)=><div className="nw-matrix-row" key={i}><span>{TOKENS[i]}</span>{r.weights.map((w,j)=><button key={j} title={`${TOKENS[i]} ← ${TOKENS[j]}: ${percent(w)}`} aria-label={`${TOKENS[i]} receives ${percent(w)} from ${TOKENS[j]}${causal&&j>i?', future token masked':''}`} className={i===row&&j===route?'is-selected':''} style={{background:causal&&j>i?'#111b22':`rgba(142,216,203,${.08+w*.85})`,color:w>.5?'#092023':'#e8efeb'}} onClick={()=>{setRow(i);setQuery(i===row?query:KEYS[i].map(v=>v*3));setRoute(j);}}>{causal&&j>i?'—':fmt(w,2)}</button>)}</div>)}</div></div><div className="nw-attention-inspect"><h3>{route<0?'Inspect a route':`${TOKENS[route]} → ${TOKENS[row]}`}</h3>{route<0?<p>Every row adds to 1. A large weight says how much of a value vector is mixed in; it does not, by itself, explain an answer.</p>:<><p>Query <strong>[{query.map(v=>fmt(v)).join(', ')}]</strong><br/>Key <strong>[{KEYS[route].join(', ')}]</strong></p><p>Scaled dot product: <strong>{fmt(a.scores[route],3)}</strong><br/>Normalized weight: <strong>{percent(a.weights[route])}</strong><br/>Value: <strong>[{VALUES[route].join(', ')}]</strong></p></>}<div className="nw-vector-readout"><span>Mixed value</span>{a.output.map((v,i)=><div key={i}><span>{i?'Color':'Object'}</span><meter min="-1" max="1" value={v}/><output>{fmt(v,3)}</output></div>)}</div><p className="nw-equation">Σ weights = {fmt(a.weights.reduce((x,y)=>x+y,0),6)}</p></div></div>
    </Instrument><div className="nw-network-controls"><Choices label="What should the query seek?" value={query[0]===4&&query[1]===0?'object':query[0]===0&&query[1]===4?'color':query.every(v=>v===0)?'flat':'manual'} options={[{value:'object',label:'Object direction'},{value:'color',label:'Color direction'},{value:'flat',label:'Equal scores'}]} onChange={v=>setQuery(v==='object'?[4,0]:v==='color'?[0,4]:[0,0])}/><Range label="Query · object coordinate" value={query[0]} min={-4} max={4} onChange={v=>setQuery([v,query[1]])}/><Range label="Query · color coordinate" value={query[1]} min={-4} max={4} onChange={v=>setQuery([query[0],v])}/><Range label="Temperature · higher spreads the mixture" value={temperature} min={.1} max={2} step={.1} onChange={setTemperature}/><label className="nw-checkbox"><input type="checkbox" checked={causal} onChange={e=>setCausal(e.target.checked)}/>Causal mask · block future tokens</label></div><p className="nw-tip">Try it: select “key,” then toggle the causal mask. Can “key” receive information from the later word “door”? Raise temperature and watch the mixture spread.</p></div>;
}
export {TransformerDemo} from './TransformerDemo.tsx';
const FEATURE_NAMES=['red','round','striped','metal','warm','small'];
const FEATURE_COLORS=['#e3a36e','#8ed8cb','#c7b4f1','#e8cc7f','#9ebde9','#e6a3c4'];
export function SuperpositionDemo(){
  const [count,setCount]=useState(5),[activations,setActivations]=useState([1,0,0,0,0,0]);
  const s=superpose(activations.slice(0,count));const err=s.decoded.reduce((a,v,i)=>a+(v-activations[i])**2,0)/count;
  return <div className="nw-demo"><Instrument title={`${count} features sharing only 2 dimensions`} tag="SYNTHETIC GEOMETRY" caption="Each named feature has an assigned direction. Add their arrows to encode them, then project back onto each direction to try to recover them. Neurons are coordinates; features can be directions across coordinates.">
    <div className="nw-svg-scroll nw-feature-scroll" tabIndex={0} role="region" aria-label="Feature vector plot, scroll horizontally on small screens"><svg viewBox="0 0 440 420" role="img" aria-label={`Feature encoding [${s.encoded.map(v=>fmt(v)).join(', ')}]. Reconstruction mean squared error ${fmt(err,3)}.`}><path d="M45 210H395M220 35V385" stroke="#5c7077"/>{[1,2].map(v=><circle key={v} cx="220" cy="210" r={v*72} stroke="#2b414a" fill="none"/>)}
      {s.vectors.map((v,i)=><g key={i}><line x1="220" y1="210" x2={220+v[0]*140} y2={210-v[1]*140} stroke={FEATURE_COLORS[i]} strokeWidth="1.5" strokeDasharray="4 4" opacity=".55"/><text x={220+v[0]*173} y={216-v[1]*173} textAnchor="middle" fill={FEATURE_COLORS[i]}>{FEATURE_NAMES[i]}</text><line x1="220" y1="210" x2={220+v[0]*activations[i]*72} y2={210-v[1]*activations[i]*72} stroke={FEATURE_COLORS[i]} strokeWidth="7"/></g>)}<line x1="220" y1="210" x2={220+s.encoded[0]*72} y2={210-s.encoded[1]*72} stroke="#fff" strokeWidth="3"/><circle cx={220+s.encoded[0]*72} cy={210-s.encoded[1]*72} r="7" fill="#fff"/><text x="220" y="407" textAnchor="middle">Neuron 1 → · Neuron 2 ↑</text></svg></div><p className="nw-scroll-hint">Scroll sideways for the full vector plot.</p>
    <div className="nw-encoding"><span>Shared vector <strong>[{s.encoded.map(v=>fmt(v)).join(', ')}]</strong></span><span>Reconstruction error <strong>{fmt(err,3)}</strong></span></div>
    </Instrument><div className="nw-control-panel"><Choices label="Features to pack" value={count} options={[2,3,5,6].map(v=>({value:v,label:`${v}`}))} onChange={v=>{setCount(v);setActivations([1,0,0,0,0,0]);}}/><p className="nw-control-label">Turn features on together</p>{FEATURE_NAMES.slice(0,count).map((name,i)=><Range key={name} label={name} value={activations[i]} min={0} max={1} step={.1} onChange={v=>setActivations(a=>a.map((x,j)=>j===i?v:x))}/>)}<button className="nw-button" onClick={()=>setActivations(Array.from({length:6},(_,i)=>Number(i<Math.min(count,3))))}>Activate {Math.min(count,3)} at once</button><div className="nw-reconstruction"><p>Original <span/> Reconstructed</p>{s.decoded.map((v,i)=><div key={i}><span style={{color:FEATURE_COLORS[i]}}>{FEATURE_NAMES[i]}</span><div><i className="nw-original" style={{width:`${activations[i]/3*100}%`}}/><i style={{width:`${Math.min(3,v)/3*100}%`,background:FEATURE_COLORS[i]}}/></div><output>{fmt(v)}</output></div>)}</div></div><p className="nw-tip nw-full">Try it: with 5 features, activate only “red.” Why do inactive neighbors partly reappear? Activate several at once and inspect interference. These hand-assigned directions illustrate a compression problem; they are not a trained sparse autoencoder or a measurement of a real model.</p></div>;
}
type CopyFlight={channel:0|1;from:[number,number];to:[number,number];track:number;id:number};
const signed=(value:number)=>`${value>0?'+':''}${fmt(value)}`;
export function CausalDemo(){
  const [mode,setMode]=useState<Intervention>('clean'),[strength,setStrength]=useState(1),[hypothesis,setHypothesis]=useState('');
  const [flight,setFlight]=useState<CopyFlight|null>(null),[paused,setPaused]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const working=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null),source=useRef<(HTMLSpanElement|null)[]>([]),target=useRef<(HTMLSpanElement|null)[]>([]),copyId=useRef(0);
  const r=causalRun(mode,strength),clean=causalRun('clean'),corrupt=causalRun('corrupt');
  const changed=mode==='corrupt'||mode.startsWith('patch'),input=changed?'B':'A';
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)'),sync=()=>setReduced(media.matches);
    media.addEventListener('change',sync);
    const stopHidden=()=>{if(document.hidden)setPaused(true);};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPaused(true);},{threshold:0});
    if(stage.current)observer.observe(stage.current);
    const stopResize=()=>{setFlight(null);setPaused(false);};
    document.addEventListener('visibilitychange',stopHidden);window.addEventListener('resize',stopResize);
    return()=>{media.removeEventListener('change',sync);observer.disconnect();document.removeEventListener('visibilitychange',stopHidden);window.removeEventListener('resize',stopResize);};
  },[]);
  function completeCopy(channel:0|1){setMode(channel===0?'patch-cause':'patch-control');setFlight(null);setPaused(false);}
  useEffect(()=>{if(reduced&&flight)completeCopy(flight.channel);},[reduced,flight]);
  function frame(){working.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function choose(next:Intervention){setFlight(null);setPaused(false);setStrength(1);setMode(next);if(next==='corrupt')frame();}
  function copy(channel:0|1){
    // Each comparison edits a fresh changed run. Copies never accumulate.
    setMode('corrupt');setStrength(1);setPaused(false);frame();
    if(reduced){completeCopy(channel);return;}
    const bounds=stage.current?.getBoundingClientRect(),a=source.current[channel]?.getBoundingClientRect(),b=target.current[channel]?.getBoundingClientRect();
    if(!bounds||!a||!b){completeCopy(channel);return;}
    setFlight({channel,from:[a.x+a.width/2-bounds.x,a.y+a.height/2-bounds.y],to:[b.x+b.width/2-bounds.x,b.y+b.height/2-bounds.y],track:48,id:++copyId.current});
  }
  const note=flight?`${paused?'Copy paused.':'Copy in progress.'} The original ${flight.channel===0?'identity':'display'} number travels into the changed run. Input B stays B.`:
    mode==='clean'?'Both runs use A. First change the recipient input to B.':
    mode==='corrupt'?'A → B changes both internal numbers. They move together, but that observation does not tell us which one drives the score.':
    mode.startsWith('patch')&&strength===0?'No value copied. Input B, both internal numbers and the location score stay as in the unedited B run.':
    mode==='patch-cause'?`Identity is ${signed(r.state[0])}; display stays −0.80 and input stays B. ${strength===1?'The original location score returns.':`A blend of A and B gives a location score of ${percent(r.p)}.`}`:
    mode==='patch-control'?`Display is ${signed(r.state[1])}; identity stays −1.00 and input stays B. The location score stays at ${percent(corrupt.p)}.`:
    mode==='ablate-cause'?'With original input A, identity is replaced by 0. The location score falls to 50%.':
    'With original input A, display is replaced by 0. The location score stays at 92%.';
  function run(original:boolean){
    const values=original?clean.state:r.state,p=original?clean.p:r.p;
    return <div className={`cd-run ${original?'cd-original':'cd-recipient'}`} aria-label={original?'Original source run':'Current recipient run'}>
      <div className="cd-run-head"><span>{original?'Original · source of the copy':'Your run · change one part'}</span><b>Input {original?'A':input}{!original&&changed&&<small> · kept during a copy</small>}</b></div>
      <div className="cd-circuit">
        <svg className="cd-wires" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true"><path d="M60 90L285 40L530 90M60 90L285 140"/><path d="M325 140H415" className="cd-ended-wire"/><path d="M415 132V148" className="cd-ended-wire"/></svg>
        <div className="cd-input" aria-label={`Input ${original?'A':input}`}><span>{original?'A':input}</span><small>input</small></div>
        <div className="cd-channels">{values.map((value,i)=>{
          const channel=i as 0|1,selected=!original&&mode===`patch-${i===0?'cause':'control'}`,copied=selected&&strength>0;
          const content=<><span className="cd-channel-name">{i===0?'Identity':'Display'}</span><span className="cd-number" ref={element=>{(original?source:target).current[i]=element;}}>{signed(value)}</span>{original?<small>{changed?'Copy ↓':'Original value'}</small>:<small>{selected?(strength===0?'B value · no copy':strength===1?'copied from A':'blend of A and B'):mode.startsWith('ablate')&&value===0?'replaced by 0':i===0?'score wire ×2.5':'no score wire'}</small>}</>;
          return original?<button className="cd-channel cd-source" key={i} aria-label={i===0?'Copy identity':'Copy display · control'} aria-description={`Original ${i===0?'identity':'display'} value ${signed(value)}. Copy only this number into a fresh input B run.`} disabled={!changed||!!flight} onClick={()=>copy(channel)}>{content}</button>:<div key={i} className={`cd-channel ${copied?'is-copied':''}`} data-channel={i===0?'identity':'display'}>{content}</div>;
        })}</div>
        <div className="cd-score"><span>Location A</span><output aria-label={original?'Original location A score':'Current location A score'}>{percent(p)}</output><small>output score</small></div>
      </div>
    </div>;
  }
  return <section className="cd-lab" aria-label="Copy one internal number" data-mode={mode} data-input={input} data-state={JSON.stringify(r.state)} data-probability={r.p} data-flight={flight?(paused?'paused':'running'):'idle'}>
    <div className="cd-intro"><span className="nw-eyebrow">Assigned circuit · no training</span><h3>Two indicators. One output wire.</h3><p>Both numbers follow the input. Copy one into the B run; watch which copy restores the original location score.</p></div>
    <div className="cd-controls" ref={working}><button className="nw-primary" onClick={()=>choose('corrupt')} aria-pressed={changed}>Change input to B</button><button onClick={()=>choose('clean')}>Reset to A</button></div>
    <div className="cd-stage" ref={stage}>
      {run(true)}
      <div className="cd-copy-caption"><span aria-hidden="true">↓</span><p>{flight?`${paused?'Paused':'Copying'} ${flight.channel===0?'identity +1.00':'display +0.80'}`:changed?'Choose an original number to copy. Each choice starts a fresh B run.':'The original values stay here for comparison.'}</p>{flight&&<button onClick={()=>setPaused(p=>!p)}>{paused?'Resume copy':'Pause copy'}</button>}</div>
      {run(false)}
      {flight&&<><svg className="cd-copy-route" aria-hidden="true"><path d={`M${flight.from[0]} ${flight.from[1]} H${flight.track} V${flight.to[1]} H${flight.to[0]}`}/></svg><span key={flight.id} className="cd-flying-number" aria-hidden="true" style={{left:flight.from[0],top:flight.from[1],'--cd-dx':`${flight.to[0]-flight.from[0]}px`,'--cd-dy':`${flight.to[1]-flight.from[1]}px`,'--cd-track-dx':`${flight.track-flight.from[0]}px`,animationPlayState:paused?'paused':'running'} as CSSProperties} onAnimationEnd={()=>completeCopy(flight.channel)}>{signed(clean.state[flight.channel])}</span></>}
    </div>
    <p className="cd-observation" role="status" aria-live="polite">{note}</p>
    <p className="cd-reading-key">A copy replaces one internal number. It leaves the input, the other number and the wiring alone. Identity and display both track A/B; only the wired indicator changes this circuit’s output score.</p>
    <details className="cd-details"><summary>Inspect the numbers, try a smaller copy, or remove a channel</summary><div>
      <p>Technical names: <strong>activation patching</strong> copies an internal value from a reference run; <strong>ablation</strong> removes or replaces a value. Changing A to B supplies the comparison input; its different output is not an error.</p>
      <div className="cd-measurements">{[{label:'Original A',value:clean.p},{label:'Unedited B',value:corrupt.p},{label:'Your run',value:r.p}].map(x=><div key={x.label}><span>{x.label}</span><div><i style={{width:`${x.value*100}%`}}/></div><output>{percent(x.value)}</output></div>)}</div>
      <p>The fixed equation is <strong>score = sigmoid(2.5 × identity)</strong>. Display has output weight 0. These calculated scores are probabilities assigned by the toy, not confidence in an explanation.</p>
      {mode.startsWith('patch')&&!flight&&<Range label="Amount of the original value copied" value={strength} min={0} max={1} step={.05} onChange={setStrength} hint="0 leaves the B run alone. 1 fully replaces the selected value with A’s value."/>}
      <Choices label="A different check · original input A" value={mode} options={[{value:'ablate-cause',label:'Remove identity'},{value:'ablate-control',label:'Remove display'}]} onChange={choose}/>
      <p>Setting identity to zero gives 50%, rather than the B run’s 8%. Removal and replacement ask different questions.</p>
      <p><strong>{percent(r.recovery)}</strong> normalized recovery = (your score − B score) ÷ (A score − B score). This is a chosen comparison of output scores, not a universal causality measure.</p>
      <label className="nw-hypothesis">Your prediction before another test<textarea value={hypothesis} maxLength={500} rows={3} onChange={e=>setHypothesis(e.target.value)} placeholder="If this indicator carries the effect, then…"/></label><p className="nw-local">This scratch prediction clears on reload. Copies are local, finite and reversible; motion pauses offscreen or in a hidden tab. Reduced motion applies a copy immediately.</p>
    </div></details>
    <div className="nw-evidence-boundary"><strong>What this establishes</strong><p>We assigned this whole circuit, so we know its wiring. The identity copy restores the original score; the display copy is a control that does not. In a trained model, features may mix, paths may substitute for one another, and a copied state may differ from states ordinary inputs produce. One recovered output does not establish a complete explanation or a safe system.</p><a href="#/research/interp-illusions">Examine the interpretability debate →</a></div>
  </section>;
}
