import {useEffect,useId,useRef,useState,type CSSProperties,type RefObject} from 'react';
import './causal-demo.css';
import {causalRun,sigmoid,type Intervention} from './model.ts';
import {Choices,fmt,percent,Range} from './instruments.tsx';
import {ProbeReadoutLab} from './ProbeReadoutLab.tsx';

export {ManualAttentionDemo as AttentionDemo} from './ManualAttentionDemo.tsx';
export {TransformerDemo} from './TransformerDemo.tsx';
export {SuperpositionDemo} from './SuperpositionDemo.tsx';
type CopyFlight={channel:0|1;from:[number,number];to:[number,number];path:string;id:number};
const signed=(value:number)=>`${value>0?'+':''}${fmt(value)}`;

/** An illustration of an assigned input, never a learned visual recognizer. */
function CausalParcel({letter,small=false}:{letter:'A'|'B';small?:boolean}){
  return <div className={`cd-parcel ${small?'is-small':''}`} data-letter={letter} aria-label={`Parcel addressed to tray ${letter}`}>
    <div className="cd-parcel-top"/><div className="cd-parcel-side"/><div className="cd-parcel-front"><i/><span><small>TO TRAY</small><b>{letter}</b><em>▏▎▏▌▏▎▏</em></span></div>
  </div>;
}

export function CausalDemo(){
  const [mode,setMode]=useState<Intervention>('corrupt'),[strength,setStrength]=useState(1),[hypothesis,setHypothesis]=useState('');
  const [flight,setFlight]=useState<CopyFlight|null>(null),[paused,setPaused]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const stage=useRef<HTMLDivElement>(null),source=useRef<(HTMLSpanElement|null)[]>([]),target=useRef<(HTMLSpanElement|null)[]>([]),copyId=useRef(0),scoreTrace=useRef<HTMLDetailsElement>(null);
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
  function frame(){stage.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function openScore(){if(scoreTrace.current)scoreTrace.current.open=true;requestAnimationFrame(()=>scoreTrace.current?.scrollIntoView({block:'start',behavior:'instant'}));}
  function choose(next:Intervention){setFlight(null);setPaused(false);setStrength(1);setMode(next);}
  function copy(channel:0|1){
    // A single replacement in a fresh B run, never a second edit to a previous patch.
    setMode('corrupt');setStrength(1);setPaused(false);frame();
    if(reduced){completeCopy(channel);return;}
    const bounds=stage.current?.getBoundingClientRect(),a=source.current[channel]?.getBoundingClientRect(),b=target.current[channel]?.getBoundingClientRect();
    if(!bounds||!a||!b){completeCopy(channel);return;}
    const from:[number,number]=[a.x+a.width/2-bounds.x,a.y+a.height/2-bounds.y],to:[number,number]=[b.x+b.width/2-bounds.x,b.y+b.height/2-bounds.y];
    const bend=Math.max(40,Math.abs(to[0]-from[0])*.45),path=`M${from[0]} ${from[1]} C${from[0]+bend} ${from[1]},${to[0]-bend} ${to[1]},${to[0]} ${to[1]}`;
    setFlight({channel,from,to,path,id:++copyId.current});
  }
  const note=flight?`${paused?'Copy paused.':'Copy in progress.'} A’s ${flight.channel===0?'routing':'display'} number is on its way. The parcel stays B; the output stays unchanged until the copy lands.`:
    mode==='clean'?'Parcel A gives 92% probability of tray A. Switch to parcel B to compare, or copy a saved value into a fresh B run.':
    mode==='corrupt'?'Parcel B gives only 8% probability of tray A. Can A’s routing number bring back A’s output, while the parcel stays B?':
    mode.startsWith('patch')&&strength===0?'No value copied. The parcel stays B, both internal numbers stay at their B values, and tray A stays at 8%.':
    mode==='patch-cause'?`The parcel still says B. ${strength===1?'Only the routing number was copied: tray A is back at 92%.':`A blend of A and B in the routing number gives ${percent(r.p)} probability of tray A.`} ${strength===1?'You changed the answer from inside the sorter.':''}`:
    mode==='patch-control'?`Display is ${signed(r.state[1])}; the routing number stays at −1.00. Tray A stays at ${percent(corrupt.p)}. Changing display alone does not drive this output.`:
    mode==='ablate-cause'?'With parcel A, identity is replaced by 0. Tray A falls to 50%, rather than the B run’s 8%.':
    'With parcel A, display is replaced by 0. Tray A stays at 92%.';
  function channelTile(original:boolean,i:0|1){
    const value=(original?clean.state:r.state)[i],selected=!original&&mode===`patch-${i===0?'cause':'control'}`,copied=selected&&strength>0;
    const content=<><span className="cd-channel-name">{i===0?'Routing number':'Display number'}</span><span className="cd-number" ref={element=>{(original?source:target).current[i]=element;}}>{signed(value)}</span><small>{original?(i===0?'Copy routing number →':'Try display instead →'):selected?(strength===0?'B value · no copy':strength===1?'copied from A':'blend of A and B'):mode.startsWith('ablate')&&value===0?'replaced by 0':i===0?'connected to output':'display only'}</small></>;
    return original?<button type="button" className={`cd-channel cd-source ${i===0?'cd-main-copy':''}`} key={i} aria-label={i===0?'Copy routing number':'Copy display number'} aria-description={`Saved ${i===0?'identity':'display'} value ${signed(value)} from parcel A. Copy only this number into a fresh parcel B run.`} disabled={!!flight} onClick={()=>copy(i)}>{content}</button>:<div key={i} className={`cd-channel ${copied?'is-copied':''} ${flight?.channel===i?'is-receiving':''}`} data-channel={i===0?'identity':'display'}>{content}</div>;
  }
  return <section className="cd-lab" aria-label="Copy one internal number" data-mode={mode} data-input={input} data-state={JSON.stringify(r.state)} data-probability={r.p} data-flight={flight?(paused?'paused':'running'):'idle'}>
    <div className="cd-intro"><span className="nw-eyebrow">Assigned sorter · no image recognition</span><h3>Can you change the sorter’s mind?</h3><p>Copy one saved value from parcel A into the sorter handling parcel B.</p></div>
    <div className="cd-stage" ref={stage}>
      <div className="cd-parcel-scene">
        <aside className="cd-original cd-source-desk" aria-label="Original source run">
          <div className="cd-source-heading"><CausalParcel letter="A" small/><div><span>SAVED FROM</span><strong>Parcel A</strong><small>Two internal values</small></div></div>
          <div className="cd-source-values">{channelTile(true,0)}{channelTile(true,1)}</div>
          <div className="cd-source-score"><span>Original tray A probability</span><output aria-label="Original location A score">{percent(clean.p)}</output></div>
        </aside>
        <div className="cd-recipient cd-sorter-station" aria-label="Current recipient run">
          <div className="cd-station-heading"><span>THE PARCEL SORTER</span><b>Input {input}<small>{changed?' · stays B during a copy':' · original input'}</small></b></div>
          <div className="cd-sorter-workings"><svg className="cd-wires" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true"><path d="M56 90H163V45H310M163 90V135H310M310 45H510V90H560"/><path className="cd-ended-wire" d="M310 135H455M455 127V143"/></svg>
            <div className="cd-input"><CausalParcel letter={input}/><span>Parcel {input}</span><small>input held here</small></div>
            <div className="cd-machine"><span className="cd-machine-label">INSIDE THE SORTER</span><div className="cd-channels">{channelTile(false,0)}{channelTile(false,1)}</div><div className="cd-machine-feet" aria-hidden="true"><i/><i/></div></div>
            <div className="cd-score"><span>Probability of tray A</span><output aria-label="Current location A score">{percent(r.p)}</output><div className="cd-probability-track" aria-hidden="true"><i style={{height:`${r.p*100}%`}}/><span>0</span><span>100</span></div><button type="button" onClick={openScore}>Why this score?</button></div>
          </div>
          <div className="cd-output-trays" aria-label={`Output probabilities: tray A ${percent(r.p)}, tray B ${percent(1-r.p)}. No destination is sampled.`}><span>OUTPUT PROBABILITIES</span><div className="cd-tray cd-tray-a"><b>A</b><span>Tray A</span><output>{percent(r.p)}</output><i style={{width:`${r.p*100}%`}}/></div><div className="cd-tray cd-tray-b"><b>B</b><span>Tray B</span><output>{percent(1-r.p)}</output><i style={{width:`${(1-r.p)*100}%`}}/></div><small>Odds only. No parcel is sent.</small></div>
        </div>
      </div>
      <div className="cd-copy-caption"><span className={flight?'is-moving':''} aria-hidden="true">{flight?'↗':'↳'}</span><p>{flight?`${paused?'Paused':'Copying'} ${flight.channel===0?'routing number +1.00':'display number +0.80'} · one value, into a fresh B run`:'Each copy starts a fresh B run. Only the chosen internal value is replaced.'}</p>{flight&&<button onClick={()=>setPaused(p=>!p)}>{paused?'Resume copy':'Pause copy'}</button>}</div>
      {flight&&<><svg className="cd-copy-route" aria-hidden="true"><path d={flight.path}/></svg><span key={flight.id} className="cd-flying-number" aria-hidden="true" style={{offsetPath:`path('${flight.path}')`,animationPlayState:paused?'paused':'running'} as CSSProperties} onAnimationEnd={()=>completeCopy(flight.channel)}><small>{flight.channel===0?'Routing number':'Display number'}</small>{signed(clean.state[flight.channel])}</span></>}
    </div>
    <p className="cd-observation" role="status" aria-live="polite">{note}</p>
    <p className="cd-reading-key">The routing number has a wire to the output. The display number tracks the same parcel but has no output wire. Bringing back A’s answer for parcel B is a causal test, not a correction or a successful delivery.</p>
    <CausalScoreTrace mode={mode} strength={strength} pending={!!flight} detailsRef={scoreTrace}/>
    <ProbeReadoutLab/>
    <details className="cd-details"><summary>Inspect the numbers, try a smaller copy, or remove a channel</summary><div>
      <div className="cd-controls"><button onClick={()=>choose('corrupt')} aria-pressed={changed}>Change input to B</button><button onClick={()=>choose('clean')} aria-pressed={mode==='clean'}>Reset to A</button></div>
      <p>The routing number is called <strong>identity</strong> in this circuit’s equation. Technical names: <strong>activation patching</strong> copies an internal value from a reference run; <strong>ablation</strong> removes or replaces a value. Changing A to B supplies the comparison input; its different output is not an error. The parcel and its address are an illustration: the toy is given A or B directly and does not read an image.</p>
      <div className="cd-measurements">{[{label:'Original A',value:clean.p},{label:'Unedited B',value:corrupt.p},{label:'Your run',value:r.p}].map(x=><div key={x.label}><span>{x.label}</span><div><i style={{width:`${x.value*100}%`}}/></div><output>{percent(x.value)}</output></div>)}</div>
      <p>The fixed equation is <strong>score = sigmoid(2.5 × identity)</strong>. Display has output weight 0. Tray A is the circuit’s location A output. These calculated scores are probabilities assigned by the toy, not confidence in an explanation; tray B has the remaining probability. No destination is sampled.</p>
      {mode.startsWith('patch')&&!flight&&<Range label="Amount of the original value copied" value={strength} min={0} max={1} step={.05} onChange={setStrength} hint="0 leaves the B run alone. 1 fully replaces the selected value with A’s value."/>}
      <Choices label="A different check · original input A" value={mode} options={[{value:'ablate-cause',label:'Remove identity'},{value:'ablate-control',label:'Remove display'}]} onChange={choose}/>
      <p>Setting identity to zero gives 50%, rather than the B run’s 8%. Removal and replacement ask different questions.</p>
      <p><strong>{percent(r.recovery)}</strong> normalized recovery = (your score − B score) ÷ (A score − B score). This is a chosen comparison of output scores, not a universal causality measure.</p>
      <label className="nw-hypothesis">Your prediction before another test<textarea value={hypothesis} maxLength={500} rows={3} onChange={e=>setHypothesis(e.target.value)} placeholder="If this indicator carries the effect, then…"/></label><p className="nw-local">This scratch prediction clears on reload. Copies are local, finite and reversible; motion pauses offscreen or in a hidden tab. Reduced motion applies a copy immediately.</p>
    </div></details>
    <div className="nw-evidence-boundary"><strong>What this establishes</strong><p>We assigned this whole circuit, so we know its wiring. The identity copy restores the original score; the display copy is a control that does not. In a trained model, features may mix, paths may substitute for one another, and a copied state may differ from states ordinary inputs produce. One recovered output does not establish a complete explanation or a safe system.</p><a href="#/research/interp-illusions">Examine the interpretability debate →</a></div>
  </section>;
}

const SCORE_STAGES=['Scale the two numbers','Add to one score','Bend the score with sigmoid'];
const SCORE_CURVE=Array.from({length:121},(_,i)=>`${i?'L':'M'}${48+i*2.2},${160-sigmoid(-3+i*.05)*128}`).join(' ');

/** Reveals the existing assigned circuit; the trace never changes a model value. */
function CausalScoreTrace({mode,strength,pending,detailsRef}:{mode:Intervention;strength:number;pending:boolean;detailsRef:RefObject<HTMLDetailsElement|null>}){
  const id=useId(),instrument=useRef<HTMLDivElement>(null),visible=useRef(false);
  const [open,setOpen]=useState(false),[stage,setStage]=useState(2),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const current=causalRun(mode,strength),original=causalRun('clean'),identity=current.state[0]*2.5,display=current.state[1]*0;
  const rawReady=stage>=1,ready=stage>=2,x=48+(current.logit+3)*44,y=160-current.p*128,originalX=48+(original.logit+3)*44,originalY=160-original.p*128;
  const recipientInput=mode==='corrupt'||mode.startsWith('patch')?'B':'A';
  useEffect(()=>{setPlaying(false);setStage(2);},[mode,strength,pending]);
  useEffect(()=>{
    if(!open)return;
    const media=matchMedia('(prefers-reduced-motion: reduce)'),sync=()=>{setReduced(media.matches);if(media.matches){setPlaying(false);setStage(2);}};
    sync();
    const hidden=()=>{if(document.hidden)setPlaying(false);};
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)setPlaying(false);},{threshold:.05});
    if(instrument.current)observer.observe(instrument.current);
    media.addEventListener('change',sync);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',hidden);};
  },[open]);
  useEffect(()=>{
    if(!playing||!open||reduced||pending)return;
    const timer=window.setTimeout(()=>{if(document.hidden||!visible.current){setPlaying(false);return;}if(stage<2)setStage(value=>value+1);else setPlaying(false);},1600);
    return()=>window.clearTimeout(timer);
  },[playing,open,reduced,pending,stage]);
  function watch(){
    if(playing){setPlaying(false);return;}
    instrument.current?.scrollIntoView({block:'start',behavior:'instant'});
    if(reduced){setStage(2);return;}
    visible.current=true;setStage(0);setPlaying(true);
  }
  const explanation=pending?'The copy has not landed. This is still the unedited B calculation.':
    stage===0?`Identity ${signed(current.state[0])} is scaled by 2.5. Display ${signed(current.state[1])} is scaled by 0, so its contribution is always zero.`:
    stage===1?`${signed(identity)} + ${signed(display)} gives raw score ${signed(current.logit)}. This score has not yet become a percentage.`:
    mode==='patch-control'?`Display changed, but its output weight is 0. The raw score remains ${signed(current.logit)}, so the location A score remains ${percent(current.p)}.`:
    mode==='patch-cause'&&strength===1?`The identity copy brings the raw score back to ${signed(original.logit)}. The same sigmoid therefore gives the original ${percent(original.p)} score, even though input B stays B.`:
    `Sigmoid maps raw score ${signed(current.logit)} to ${percent(current.p)}. A zero score gives 50%; a negative score does not give a negative output.`;
  return <details className="cd-score-trace" ref={detailsRef} onToggle={event=>{setOpen(event.currentTarget.open);if(!event.currentTarget.open)setPlaying(false);}} data-stage={stage} data-playing={playing} data-score={current.logit} data-probability={current.p} data-identity-product={identity} data-display-product={display}>
    <summary>Why this score? <span>Numbers → raw score → sigmoid</span><b aria-hidden="true">+</b></summary>
    {open&&<div className="cd-score-workbench" ref={instrument}>
      <header className="cd-score-heading"><div><span>THE SAME ASSIGNED CIRCUIT · NO TRAINING</span><h4>Follow the copied number to the answer.</h4></div><p>Input {recipientInput} · routing number (identity) {signed(current.state[0])} · display {signed(current.state[1])}</p></header>
      <div className="cd-score-transport"><button type="button" disabled={pending} onClick={()=>{setPlaying(false);setStage(value=>value===2?0:value+1);}}>Step calculation</button><button type="button" disabled={pending} aria-pressed={playing} onClick={watch}>{playing?'Pause calculation':reduced?'Show full calculation':'Watch calculation'}</button><span>{stage+1} / 3 · {SCORE_STAGES[stage]}</span></div>
      <div className="cd-score-body"><div className="cd-score-arithmetic" aria-label="Current recipient output calculation">
        <div className="cd-score-products" data-active={stage===0}><div><span>Identity × output weight</span><strong>{signed(current.state[0])} × 2.5</strong><output>{signed(identity)}</output></div><div><span>Display × output weight</span><strong>{signed(current.state[1])} × 0</strong><output>{signed(display)}</output></div></div>
        <div className="cd-score-sum" data-active={stage===1}><span>Add the two contributions</span><div><strong>{signed(identity)} + ({signed(display)})</strong><span aria-hidden="true">=</span><output aria-label="Recipient raw output score">{rawReady?signed(current.logit):'…'}</output></div><small>Raw score · called a logit</small></div>
        <div className="cd-score-result" data-active={stage===2}><span>Apply sigmoid</span><div><strong>σ({rawReady?signed(current.logit):'…'})</strong><span aria-hidden="true">=</span><output aria-label="Traced location A score">{ready?percent(current.p):'…'}</output></div><small>The same output shown on your run</small></div>
      </div><figure className="cd-score-curve"><figcaption>One fixed bend for both runs</figcaption><svg viewBox="0 0 360 204" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>Raw score becomes location A output through sigmoid</title><desc id={`${id}-desc`}>Horizontal axis: raw score from minus 3 to plus 3. Vertical axis: output from 0 to 1. The original A run is a circle at score {original.logit}, output {original.p.toFixed(4)}. {ready?`The current recipient is a diamond at score ${current.logit}, output ${current.p.toFixed(4)}.`:rawReady?`The current raw score ${current.logit} is marked on the horizontal axis; the next step applies sigmoid.`:'Step through the multiplication and addition to locate the current score.'} Both markers use the same fixed scale.</desc>
        <path className="cd-curve-axis" d="M48 32V160H312M180 32V160"/><path className="cd-curve-midline" d="M48 96H312"/><path className="cd-sigmoid" d={SCORE_CURVE}/>
        <g className="cd-curve-ticks"><text x="37" y="36" textAnchor="end">1</text><text x="37" y="100" textAnchor="end">½</text><text x="37" y="164" textAnchor="end">0</text><text x="48" y="179" textAnchor="middle">−3</text><text x="180" y="179" textAnchor="middle">0</text><text x="312" y="179" textAnchor="middle">+3</text><text x="180" y="200" textAnchor="middle">Raw score →</text><text x="15" y="96" textAnchor="middle" transform="rotate(-90 15 96)">Output →</text></g>
        <path className="cd-curve-original-guide" d={`M${originalX} 160V${originalY}H48`}/><circle className="cd-curve-original" cx={originalX} cy={originalY} r="8"/>
        {rawReady&&<><path className="cd-curve-current-guide" d={ready?`M${x} 160V${y}H48`:`M${x} 154V166`}/><path className="cd-curve-score-mark" d={`M${x-4} 166l4-6 4 6Z`}/></>}
        {ready&&<path className="cd-curve-current" d={`M${x} ${y-5}l5 5-5 5-5-5Z`}/ >}
      </svg><div className="cd-score-curve-key"><span><i/> Original A <b>{percent(original.p)}</b></span><span><i/> Your run <b>{ready?percent(current.p):'…'}</b></span></div><p>Circle = original · diamond = your run.<br/>Overlapping markers mean the same score and output.</p></figure></div>
      <p className="cd-score-explanation" role="status" aria-live={playing?'off':'polite'}>{explanation}</p>
      <details className="cd-score-exact"><summary>Exact formula &amp; what the percentage means</summary><p>raw score = 2.5 × identity + 0 × display = {current.logit.toFixed(6)}.<br/>sigmoid(score) = 1 / (1 + exp(−score)) = {current.p.toFixed(6)}.</p><p>This curve and every number come from the existing assigned circuit. The trace reveals a fixed calculation; it never changes the input, activations or weights. The percentage is the toy’s location A output, not confidence that a causal explanation is correct. Displayed numbers are rounded.</p></details>
      <p className="cd-score-local">{reduced?'Reduced motion: use Step calculation or Show full calculation.':'Finite trace · pauses offscreen or in a hidden tab.'} Changing or copying a value stops this trace and shows the new full calculation.</p>
    </div>}
  </details>;
}
