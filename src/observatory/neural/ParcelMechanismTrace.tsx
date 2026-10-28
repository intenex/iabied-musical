import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {type Network} from './model.ts';
import {parcelHeavyScoreLabel,parcelLane,parcelWeightLabel} from './generalization-parcels-model.ts';
import {parcelMechanismTrace} from './parcel-mechanism-model.ts';
import './parcel-mechanism-trace.css';

const value=(n:number,places=3)=>Math.abs(n)>0&&Math.abs(n)<.5*10**-places?n.toExponential(2).replace('-','−'):n.toFixed(places).replace('-','−');
const signed=(n:number)=>`${n>=0?'+':''}${value(n)}`;
const cm=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const DURATION=3000;
const STAGES=['Read the two supplied parcels','Follow the selected hidden calculation','Bend each total into a lane score'];
type Props={network:Network;point:[number,number];step:number;playing:boolean;onInspect:()=>void};

/** A read-only, local intervention on this exact sorter, never another training run. */
export function ParcelMechanismTrace({network,point,step,playing,onInspect}:Props){
  const id=useId(),root=useRef<HTMLElement>(null),result=useRef<HTMLParagraphElement>(null),visible=useRef(true),clock=useRef(1);
  const [selected,setSelected]=useState(()=>parcelMechanismTrace(network,point).routes.reduce((largest,route)=>Math.abs(route.deltaContribution)>Math.abs(largest.deltaContribution)?route:largest).unit);
  const [silenced,setSilenced]=useState(false),[running,setRunning]=useState(false),[progress,setProgress]=useState(1);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const trace=useMemo(()=>parcelMechanismTrace(network,point,silenced?selected:-1),[network,point[0],point[1],selected,silenced]);
  const route=trace.routes[selected],stage=Math.min(2,Math.floor(progress*3));
  const limit=Math.max(1,Math.ceil(Math.max(Math.abs(route.naturalBefore),Math.abs(route.naturalAfter))));
  const wireProgress=Math.max(0,Math.min(1,(progress-1/3)*3));
  function focusResult(){requestAnimationFrame(()=>{const target=result.current;if(!target)return;target.focus({preventScroll:true});const bounds=target.getBoundingClientRect();if(bounds.top<12||bounds.bottom>innerHeight-12)target.scrollIntoView({block:'nearest',behavior:'instant'});});}
  function settle(){setRunning(false);clock.current=1;setProgress(1);}
  function select(unit:number){onInspect();settle();setSelected(unit);setSilenced(false);}
  function intervene(){onInspect();settle();setSilenced(old=>!old);}
  function replay(){
    onInspect();if(running){setRunning(false);return;}
    if(reduced){settle();focusResult();return;}
    if(document.hidden||!visible.current)return;
    if(clock.current>=1){clock.current=0;setProgress(0);}
    setRunning(true);
  }
  useEffect(()=>{if(playing)setRunning(false);},[playing]);
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);if(query.matches){setRunning(false);clock.current=1;setProgress(1);}},hidden=()=>{if(document.hidden)setRunning(false);};
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)setRunning(false);},{threshold:.05});
    if(root.current)observer.observe(root.current);query.addEventListener('change',change);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();query.removeEventListener('change',change);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!running||reduced)return;
    let frame=0;const start=performance.now()-clock.current*DURATION;
    const tick=(now:number)=>{const next=Math.min(1,(now-start)/DURATION);clock.current=next;setProgress(next);if(next<1)frame=requestAnimationFrame(tick);else{setRunning(false);focusResult();}};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running,reduced]);
  const replayLabel=running?'Ⅱ Pause the trace':reduced?'Show the complete calculation':progress>0&&progress<1?'Resume the trace':'Follow both calculations →';
  return <section className="pm-trace" ref={root} aria-labelledby={`${id}-title`} data-network={JSON.stringify(trace.network)} data-inputs={JSON.stringify(trace.inputs)} data-step={step} data-selected={selected} data-ablated={trace.ablated} data-running={running} data-progress={progress} data-stage={stage} data-sum-delta={trace.sumDelta} data-logit-delta={trace.deltaLogit}>
    <header className="pm-heading"><span>Inside this trained sorter</span><h4 id={`${id}-title`}>Follow the box change into the answer.</h4><p>These are the same two parcels and the current learned weights, at update {step}. Opening the machine supplies zero training updates.</p></header>
    <div className="pm-transport"><button type="button" onClick={replay} aria-pressed={running}>{replayLabel}</button><p aria-live={running?'off':'polite'}><b>{stage+1} / 3</b> {STAGES[stage]}</p></div>
    <div className="pm-input-step pm-step" data-active={stage===0}><h5><b>01</b> Same weight. Only width changes.</h5><div className="pm-input-pair">{trace.runs.map((run,index)=><div key={index}><span>{index?'B · changed box':'A · original box'}</span><strong>{parcelWeightLabel(run.reading.weightKg,run.reading.rule)}</strong><small>{cm(run.reading.widthCm)} cm wide</small></div>)}</div><p>{trace.runs[0].reading.rule===null?'Both are at the unassigned 5 kg cutoff.':<>Both belong in <strong>{parcelLane(trace.runs[0].reading.rule)}</strong>.</>} {trace.sameInput?'This width is 30 cm, so mirroring it gives the identical input.':''}</p></div>
    <div className="pm-hidden-step pm-step" data-active={stage===1}><h5><b>02</b> Inspect one hidden calculation</h5><p className="pm-invitation">Both supplied numbers enter every calculation. Choose a path to follow.</p><div className="pm-unit-choice" role="group" aria-label="Select a hidden calculation">{trace.routes.map(row=><button type="button" key={row.unit} aria-pressed={row.unit===selected} onClick={()=>select(row.unit)}>h{row.unit+1}</button>)}</div>
      <div className="pm-chamber"><div className="pm-chamber-head"><strong>h{selected+1} activation</strong><span>{silenced?'Temporary replacement by 0':network.linear?'After the straight activation':'After the tanh bend'}</span></div><div className="pm-activation-readings">{[route.before,route.after].map((activation,index)=><div key={index}><span>{index?'B · changed':'A · original'}</span><div className="pm-activation-meter" aria-hidden="true"><i data-sign={activation<0?'negative':'positive'} style={{left:`${activation<0?50+activation/limit*50:50}%`,width:`${Math.abs(activation)/limit*50}%`}}/><span/></div><output>{signed(activation)}</output></div>)}</div><div className="pm-meter-axis" aria-hidden="true"><span>−{limit}</span><span>0</span><span>+{limit}</span></div>
      <div className="pm-outgoing"><span>Each activation × outgoing weight <strong>{signed(route.weight)}</strong></span>{[route.beforeContribution,route.afterContribution].map((contribution,index)=><div key={index} className="pm-outgoing-row" data-sign={contribution<0?'negative':'positive'}><span>{index?'B':'A'}</span><div className="pm-wire" aria-hidden="true"><i style={{left:`${wireProgress*100}%`}}/></div><output>{signed(contribution)}</output></div>)}<small>These signed contributions enter the raw total, before its final bend.</small></div>
      </div>
      <details className="pm-equations"><summary>See h{selected+1}’s actual arithmetic</summary>{trace.runs.map((run,index)=><div key={index}><strong>{index?'B · changed box':'A · original box'}</strong><p>{value(run.input[0])} × ({value(trace.network.w[selected][0])}) + {value(run.input[1])} × ({value(trace.network.w[selected][1])}) + ({value(trace.network.b[selected])}) = <b>{value(run.ordinary.z[selected])}</b></p><p>{trace.network.linear?'Straight':`tanh(${value(run.ordinary.z[selected])})`} → {value(run.ordinary.h[selected])}{silenced?' → replaced by 0':''} → × ({value(route.weight)}) = <b>{signed(run.contributions[selected])}</b></p></div>)}<p>Weight reading x = (kg − 5) / 4; width reading y = (cm − 30) / 20. The model receives these supplied numbers, not images. Arithmetic is rounded here.</p></details>

    </div>
    <div className="pm-output-step pm-step" data-active={stage===2}><h5><b>03</b> Bend each raw total into a lane score</h5><p>Sigmoid maps each total to 0–100%. At 50% or above the sorter chooses Heavy.</p>      <div className="pm-intervention"><button type="button" onClick={intervene} aria-pressed={silenced}>{silenced?`Restore h${selected+1}’s activation`:`Test this path: silence h${selected+1}`}</button><p>{silenced?`Only h${selected+1}’s activation is replaced by 0 in both runs. Every weight and both inputs stay fixed.`:'A temporary test: replace only this hidden activation by 0 in both runs, then compare their answers.'}</p></div><div className="pm-output-pair">{trace.runs.map((run,index)=><article key={index} data-run={index} data-score={run.calculation.p} data-logit={run.calculation.logit} data-decision={run.decision} data-correct={run.reading.rule===null?'boundary':run.decision===run.reading.rule}><span>{index?'B · changed box':'A · original box'}</span><span className="pm-output-total">Raw {signed(run.calculation.logit)} → sigmoid</span><strong>{parcelHeavyScoreLabel(run.calculation.p)}</strong><small>heavy-lane score</small><b>{parcelLane(run.decision)}</b>{silenced&&<p>Unedited: {parcelHeavyScoreLabel(run.ordinary.p)} · {parcelLane(run.ordinaryDecision)}</p>}</article>)}</div><p className="pm-verdict" ref={result} tabIndex={-1} role="status" aria-live={running||playing?'off':'polite'}>{silenced?`Silencing h${selected+1} changed ${trace.changedLanes} of these 2 lane choices. Scores can move even when a lane stays the same.`:trace.runs[0].decision===trace.runs[1].decision?'The lane stayed the same for these boxes. The path contributions still explain their raw-total difference.':'Changing only width changed the lane. These actual internal contributions explain the raw-total difference.'}</p></div>
    <details className="pm-all-paths"><summary><span>How do all {trace.routes.length} paths add up?</span><strong>{signed(trace.sumDelta)} raw-total change</strong></summary>
    <div className="pm-sum-step pm-step"><h5>Every path contributes to the change</h5><p>For each path: <strong>(B activation − A activation) × outgoing weight</strong>.</p><div className="pm-contribution-sum" aria-label="All hidden contributions to the raw-total change">{trace.routes.map(row=><button type="button" key={row.unit} aria-pressed={row.unit===selected} data-silenced={row.silenced} onClick={()=>select(row.unit)}><span>h{row.unit+1}{row.silenced?' · silenced':''}</span><strong>{signed(row.deltaContribution)}</strong></button>)}</div><div className="pm-total"><span>Sum of all {trace.routes.length} changes</span><output>{signed(trace.sumDelta)}</output><small>= the full raw-total change</small></div><div className="pm-raw-pair"><span>A raw total <strong>{signed(trace.runs[0].calculation.logit)}</strong></span><span>B raw total <strong>{signed(trace.runs[1].calculation.logit)}</strong></span></div><p className="pm-bias">The output bias {signed(trace.outputBias)} is included in both totals. It is unchanged, so it cancels in the difference. Displayed numbers are rounded; totals use full precision.</p></div>
    </details>
    <p className="pm-boundary">This tests one path’s effect in this model on these inputs. A hidden calculation need not mean “box size” or “weight”; removing it does not identify a whole mechanism or establish safety. Scores are not measured confidence. Selecting another path restores the unedited runs.</p>
  </section>;
}
