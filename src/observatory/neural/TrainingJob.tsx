import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {metrics,type Network,type Point,type Task} from './model.ts';
import {SockPairIllustration} from './SockPairScene.tsx';
import {type TrainingBatch} from './training-parts-model.ts';
import {TRAINING_PARCEL_LIMIT,trainingItemMass,trainingJobAction,trainingJobChange,trainingJobExample,trainingJobNextWeight,trainingJobScore,trainingSockPattern} from './training-job-model.ts';
import './training-job.css';

type Props={network:Network;task:Task;data:Point[];training:Point[];point:[number,number];onPoint:(point:[number,number])=>void;selectedExample:number;onExample:(index:number)=>void;showTest:boolean;onSplit:(held:boolean)=>void;step:number;playing:boolean;batch?:TrainingBatch;rate:number;selected:number;onInspect:()=>void};
const number=(value:number,places=3)=>Math.abs(value)>0&&Math.abs(value)<.5*10**-places?value.toExponential(2).replace('-','−'):value.toFixed(places).replace('-','−');
const signed=(value:number,places=5)=>`${value>=0?'+':''}${number(value,places)}`;
const score=trainingJobScore;
const STAGES=['Read the two supplied numbers','Use the current weights to calculate an output','Send it where this model chooses'];

function JobPicture({task,point,compact=false}:{task:Task;point:[number,number];compact?:boolean}) {
  if(task==='xor')return point.some(value=>value===0)?<div className="tj-neutral-inputs" aria-label="A zero reading has no supplied sock pattern">{point.map((value,index)=><div key={index}><svg viewBox="0 0 72 94" aria-hidden="true"><path d="M16 8H46V53L62 64Q76 75 61 84Q51 89 40 82L12 63Z"/><text x="32" y="48" textAnchor="middle">{value===0?'?':value<0?'••':'≋'}</text></svg>{!compact&&<span>{value===0?'No pattern reading':value<0?'Dotted':'Striped'}</span>}</div>)}</div>:<SockPairIllustration first={point[0]} second={point[1]}/>;
  return <svg className="tj-parcel-picture" viewBox="0 0 220 130" aria-hidden="true"><ellipse cx="110" cy="116" rx="97" ry="8"/>{point.map((value,index)=><g key={index} transform={`translate(${index?122:15} 20)`}><path d="M0 19L40 0L80 19V75L40 94L0 75Z"/><path d="M0 19L40 38L80 19M40 38V94M20 9L60 28V48"/><rect x="9" y="49" width="26" height="19" rx="2"/><text x="22" y="62" textAnchor="middle">{index+1}</text></g>)}</svg>;
}

/** A view of the existing classifier and checkpoints; sending an example never trains it. */
export function TrainingJob({network,task,data,training,point,onPoint,selectedExample,onExample,showTest,onSplit,step,playing,batch,rate,selected,onInspect}:Props) {
  const id=useId(),root=useRef<HTMLElement>(null),visible=useRef(true),[stage,setStage]=useState(-1),[running,setRunning]=useState(false),[delivery,setDelivery]=useState(0),progress=useRef(0);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const entry=trainingJobExample(network,task,data,point,showTest?undefined:selectedExample);
  const change=useMemo(()=>batch?trainingJobChange(batch.before,network,training,point,entry.answer):null,[batch,network,training,point[0],point[1],entry.answer]);
  const nextWeight=useMemo(()=>trainingJobNextWeight(network,training,rate,selected),[network,training,rate,selected]);
  const accuracy=useMemo(()=>({teaching:metrics(network,training).accuracy,shown:metrics(network,data).accuracy}),[network,training,data]);
  const action=(label:number)=>trainingJobAction(task,label),positive=action(1),mass=trainingItemMass(point[0])+trainingItemMass(point[1]);
  useEffect(()=>{setRunning(false);setStage(-1);setDelivery(0);progress.current=0;},[network,task,point[0],point[1],data,entry.index,entry.answer]);
  useEffect(()=>{if(playing)setRunning(false);},[playing]);
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)'),stop=()=>setRunning(false),change=()=>{setReduced(query.matches);stop();},hidden=()=>{if(document.hidden)stop();};
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;if(!entry.isIntersecting)stop();});if(root.current)observer.observe(root.current);
    query.addEventListener('change',change);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();query.removeEventListener('change',change);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!running||reduced)return;
    if(stage<2){const timer=setTimeout(()=>setStage(value=>value+1),950);return()=>clearTimeout(timer);}
    let frame=0;const started=performance.now()-progress.current*1400;
    const tick=(now:number)=>{const value=Math.min(1,(now-started)/1400);progress.current=value;setDelivery(value);if(value<1)frame=requestAnimationFrame(tick);else setRunning(false);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[running,reduced,stage]);
  function watch(){onInspect();if(running){setRunning(false);return;}if(reduced){setStage(2);progress.current=1;setDelivery(1);return;}if(document.hidden||!visible.current)return;if(stage<0||stage===2&&progress.current>=1){setStage(0);progress.current=0;setDelivery(0);}setRunning(true);}
  function choose(delta:number){onInspect();if(!data.length)return;const index=entry.index<0?0:(entry.index+delta+data.length)%data.length,dot=data[index];if(showTest)onPoint([dot.x,dot.y]);else onExample(index);}
  const eased=(1-Math.cos(Math.PI*delivery))/2,arrived=stage===2&&delivery>=1;
  // Follow the same stem and cubic drawn below. A paused progress value gives
  // exactly the same item position, including after a viewport resize.
  const routeT=Math.max(0,(eased-.2)/.8),remaining=1-routeT,destination=entry.choice?100:300;
  const routeX=200+(destination-200)*(3*remaining*routeT**2+routeT**3);
  const routeY=eased<.2?18*eased/.2:remaining**3*18+3*remaining**2*routeT*35+3*remaining*routeT**2*26+routeT**3*70;
  return <section className="tj-job" ref={root} aria-labelledby={`${id}-title`} data-task={task} data-example={entry.index} data-split={showTest?'held-out':'training'} data-network={JSON.stringify(network)} data-x={point[0]} data-y={point[1]} data-probability={entry.prediction.p} data-choice={entry.choice} data-answer={entry.answer??'boundary'} data-rule={entry.rule??'boundary'} data-conflict={entry.conflict} data-stage={stage} data-running={running} data-delivery={delivery}>
    <header className="tj-heading"><div><span>{showTest?'Test without teaching':'Examples teach the same machine'}</span><h3 id={`${id}-title`}>{task==='xor'?'Let examples teach it to pair socks.':'Teach it which parcels need the heavy shelf.'}</h3></div><output>{step}<small>updates</small></output></header>
    <div className="tj-split" role="group" aria-label="Choose examples for the job"><button type="button" aria-pressed={!showTest} onClick={()=>{onInspect();onSplit(false);}}>64 teaching examples</button><button type="button" aria-pressed={showTest} onClick={()=>{onInspect();onSplit(true);}}>96 held-out examples</button></div>
    <div className="tj-example-nav"><button type="button" aria-label="Previous job example" onClick={()=>choose(-1)}>←</button><span>{entry.index<0?'Custom test input':`${showTest?'Held-out':'Teaching'} example ${entry.index+1} / ${data.length}`}</span><button type="button" aria-label="Next job example" onClick={()=>choose(1)}>Next example →</button></div>
    <div className="tj-scene" data-stage={stage}>
      <div className="tj-source"><JobPicture task={task} point={point}/><div className="tj-readings">{point.map((value,index)=><span key={index}>{task==='xor'?`${index?'Second':'First'} sock`:`Item ${index+1}`}<strong>{task==='xor'?(trainingSockPattern(value)==='neutral'?'No pattern':trainingSockPattern(value)==='dotted'?'Dotted':'Striped'):`${number(trainingItemMass(value))} kg`}</strong><small>{task==='xor'?`reading ${signed(value,3)}`:`supplied ${index?'y':'x'} = ${signed(value,3)}`}</small></span>)}</div></div>
      <div className="tj-link" aria-hidden="true" data-active={stage===0}>↓</div>
      <div className="tj-machine" data-active={stage===1}><span aria-hidden="true">{network.w.map((_,index)=><i key={index}/>)}</span><div><strong>Same machine. Same adjustable numbers.</strong><small>{network.w.length} calculations · {network.w.length*4+1} weights and offsets</small></div><output>{score(entry.prediction.p)}<small>score for “{positive}”</small></output></div>
      <div className="tj-routing"><svg viewBox="0 0 400 78" preserveAspectRatio="none" aria-hidden="true"><path d="M200 0V18C200 35 100 26 100 70M200 18C200 35 300 26 300 70"/><path d={entry.choice?'M200 0V18C200 35 100 26 100 70':'M200 0V18C200 35 300 26 300 70'} data-active={stage===2}/></svg>{stage===2&&<div className="tj-traveller" aria-hidden="true" data-arrived={arrived} data-path-x={routeX} data-path-y={routeY} style={{left:`${routeX/4}%`,top:`${routeY/78*100}%`}}><JobPicture task={task} point={point} compact/></div>}</div>
      <div className="tj-destinations">{[1,0].map(label=><div key={label} data-answer={entry.answer===label} data-chosen={stage===2&&entry.choice===label} data-arrived={arrived&&entry.choice===label}><span aria-hidden="true" className="tj-tray"/><strong>{action(label)}</strong><small>{entry.answer===label?(entry.dot?'Given answer':'Original job rule'):'Other action'}</small></div>)}</div>
    </div>
    <div className="tj-verdict" aria-live={playing||running?'off':'polite'} aria-atomic="true"><span>{entry.dot?'Given answer':'Original job rule'}<strong>{entry.answer===null?'On the boundary':action(entry.answer)}</strong></span><span>Machine chooses<strong>{action(entry.choice)}</strong></span><b>{entry.answer===null?'Boundary':entry.choice===entry.answer?'✓ Matches':'× Does not match'}</b></div>
    {entry.conflict&&<p className="tj-conflict">This edited answer disagrees with the original job rule: <strong>{entry.rule===null?'boundary':action(entry.rule)}</strong>. Training follows the supplied answer.</p>}
    {entry.dot&&entry.rule===null&&<p className="tj-conflict">This input is on the original job boundary. Its supplied answer remains <strong>{action(entry.dot.label)}</strong>; training follows that answer.</p>}
    {task==='line'&&<p className="tj-weight-rule" data-total-mass={mass}>Total <strong>{number(mass,4)} kg</strong>. Original rule: above {TRAINING_PARCEL_LIMIT.toFixed(2)} kg goes on the heavy shelf. Displayed weights are rounded; the decision uses exact inputs.</p>}
    <div className="tj-route-controls"><button type="button" onClick={watch} aria-pressed={running}>{running?'Ⅱ Pause route':reduced?'Show machine’s route':stage>=0&&!arrived?'Resume route':'Send this example →'}</button><p aria-live={running?'off':'polite'}>{stage<0?'Trying an example reads the weights. It does not teach them.':`${stage+1} / 3 · ${STAGES[stage]}`}</p></div>
    <div className="tj-measured" aria-live={playing?'off':'polite'}><span>Teaching choices <strong>{Math.round(accuracy.teaching*training.length)} / {training.length} match</strong></span>{showTest&&<span>Held-out choices <strong>{Math.round(accuracy.shown*data.length)} / {data.length} match</strong></span>}</div>
    {change&&batch?<div className="tj-change" data-before={change.before} data-after={change.after} data-changed={change.changed} data-outcome={change.outcome}><div><strong>What training changed</strong><span>{batch.from} → {batch.to} updates · {change.changed} numbers changed</span></div><p>Same input, before and after this batch: <b>{score(change.before)} → {score(change.after)}</b> for “{positive}”. {change.outcome==='closer'?'Closer to its answer.':change.outcome==='further'?'Further from its answer.':change.outcome==='same'?'Its error is unchanged.':'This input is on the job boundary.'}</p><p>Average error on all 64 teaching examples: <b>{number(change.beforeLoss,4)} → {number(change.afterLoss,4)}</b>. Training follows the average; one example can get worse.</p></div>:<p className="tj-invitation">Try <strong>One update</strong> above. All 64 teaching examples contribute to one change of the weights. Selecting or sending an example changes zero weights.</p>}
    <details className="tj-number-detail" onToggle={event=>{if(event.currentTarget.open)onInspect();}}><summary>See one weight’s next adjustment · optional</summary><div><p>Calculation {nextWeight.piece+1}’s first input weight is <strong>{number(nextWeight.old,6)}</strong>. Its gradient uses all 64 teaching examples.</p><code>{number(nextWeight.old,6)} − {number(rate,2)} × ({signed(nextWeight.slope,6)}) = {number(nextWeight.next,6)}</code><p>This previews one ordinary update. The training controls apply that rule to every weight and offset together; this preview applies nothing.</p></div></details>
    <p className="tj-limit">{task==='xor'?'The machine receives supplied numbers, not sock images: negative means dotted, positive striped, zero has no pattern. The training set has 64 varied reading pairs, separate from the previous four-corner exercise.':'The supplied x/y readings become item weights by adding 1 kg to each. This preserves the original x + y > 0.05 task exactly.'} {showTest?'The examples shown here never supply a gradient.':'Each update uses all teaching examples, not only the one shown.'} Output scores are not measured confidence.</p>
  </section>;
}
