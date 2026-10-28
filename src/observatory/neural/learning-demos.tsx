import {useEffect,useMemo,useRef,useState} from 'react';
import {createNetwork,dataset,forward,gradient,metrics,trainStep,type Network,type Point,type Task} from './model.ts';
import {BoundaryPlot,Choices,fmt,Instrument,LossPlot,NetworkDiagram,percent,Range} from './instruments.tsx';
import {TrainingParts} from './TrainingParts.tsx';
import {GeneralizationProbe} from './GeneralizationProbe.tsx';
import {TrainingContinuity} from './TrainingContinuity.tsx';
import {type TrainingBatch} from './training-parts-model.ts';
import {TrainingUpdate} from './TrainingUpdate.tsx';
import {TeachingExample} from './TeachingExample.tsx';
import {replaceTeachingExample,teachingRule} from './teaching-example-model.ts';
import {nearestTrainingExample} from './training-update-model.ts';
import {type TrainingUpdateReceipt} from './training-update-model.ts';
import {GeneralizationComparison} from './GeneralizationComparison.tsx';
import {TrainingStepLens} from './TrainingStepLens.tsx';
import {TrainingJob} from './TrainingJob.tsx';
import {GeneralizationParcels} from './GeneralizationParcels.tsx';
import {GeneralizationParcelRepair} from './GeneralizationParcelRepair.tsx';
import {prepareParcelRepair,type ParcelRepairReceipt} from './generalization-parcel-repair-model.ts';
import {freezeGeneralizationRun,replayGeneralizationSchedule,type GeneralizationRun} from './generalization-comparison-model.ts';

import './training-console.css';
import './training-replay.css';

export {NeuronDemo} from './NeuronDemo.tsx';

export {NetworkDemo} from './NetworkDemo.tsx';

type TrainingState={network:Network;examples?:Point[];evidenceAnchor?:Network;step:number;history:{step:number;train:number;test:number;network:Network}[];task:Task;diverse:boolean;rate:number;selected:number;lastBatch?:TrainingBatch;comparison?:{label:string;train:number;test:number;step:number};generalizationRates?:number[];earlierGeneralization?:GeneralizationRun;parcelRepair?:ParcelRepairReceipt};
const sessions:Partial<Record<'training'|'generalization',TrainingState>>={};
function initial(mode:'training'|'generalization',task:Task=mode==='training'?'xor':'shortcut',width=mode==='training'?6:4,diverse=false,linear=false):TrainingState {
  const network=createNetwork(width,21,linear),train=dataset(task,'train',64,diverse),test=dataset(task,'test',96);
  return {network,task,diverse,rate:mode==='training'?.6:.4,step:0,selected:0,history:[{step:0,train:metrics(network,train).loss,test:metrics(network,test).loss,network}],...(mode==='generalization'?{generalizationRates:[]}: {})};
}
export function TrainingDemo({mode='training'}:{mode?:'training'|'generalization'}){
  const [s,setS]=useState<TrainingState>(()=>sessions[mode]??initial(mode)),[playing,setPlaying]=useState(false),[point,setPoint]=useState<[number,number]>(()=>{const first=(s.examples??dataset(s.task,'train',64,s.diverse))[0];return [first.x,first.y];}),[showTest,setShowTest]=useState(false);
  const [clueGuess,setClueGuess]=useState<'side'|'height'|null>(null),[observed,setObserved]=useState(false),[fullView,setFullView]=useState(false);
  const [traceMounted,setTraceMounted]=useState(false),[teachingOpen,setTeachingOpen]=useState(false),[teachingIndex,setTeachingIndex]=useState(0),[stepLensOpen,setStepLensOpen]=useState(false),[measurementOpen,setMeasurementOpen]=useState(false);
  const [technicalOpen,setTechnicalOpen]=useState(false),[technicalMounted,setTechnicalMounted]=useState(false);
  const teachingRef=useRef<HTMLDivElement>(null);
  const updateCheckpoint=useRef<TrainingState|null>(null);
  const consoleRef=useRef<HTMLDivElement>(null),frontDoorRef=useRef<HTMLDivElement>(null),plotRef=useRef<HTMLDivElement>(null),partsRef=useRef<HTMLDivElement>(null),continuityRef=useRef<HTMLDivElement>(null),observationRef=useRef<HTMLParagraphElement>(null);
  const [visible,setVisible]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const original=useMemo(()=>dataset(s.task,'train',64,s.diverse),[s.task,s.diverse]),train=s.examples??original,test=useMemo(()=>dataset(s.task,'test',96),[s.task]);
  const m=metrics(s.network,train),held=metrics(s.network,test),g=gradient(s.network,train);
  useEffect(()=>{sessions[mode]=s;},[s,mode]);
  function update(count:number){updateCheckpoint.current=null;setS(prev=>{const steps=Math.min(count,1000-prev.step);if(steps<=0)return prev;let network=prev.network;for(let i=0;i<steps;i++)network=trainStep(network,train,prev.rate);const step=prev.step+steps;return {...prev,network,step,...(mode==='generalization'?{generalizationRates:[...(prev.generalizationRates??[]),...Array<number>(steps).fill(prev.rate)]}:{}),lastBatch:{before:prev.network,from:prev.step,to:step},history:[...prev.history,{step,train:metrics(network,train).loss,test:metrics(network,test).loss,network}]};});}
  function applyTracedUpdate(receipt:TrainingUpdateReceipt){setPlaying(false);if(s.network===receipt.before&&s.rate===receipt.rate&&s.step<1000)updateCheckpoint.current=s;setS(prev=>{
    if(prev.network!==receipt.before||prev.rate!==receipt.rate||prev.step>=1000)return prev;
    const step=prev.step+1;
    return {...prev,network:receipt.after,step,lastBatch:{before:prev.network,from:prev.step,to:step},history:[...prev.history,{step,train:metrics(receipt.after,train).loss,test:metrics(receipt.after,test).loss,network:receipt.after}]};
  });}
  function undoTracedUpdate(receipt:TrainingUpdateReceipt){setPlaying(false);const checkpoint=updateCheckpoint.current;updateCheckpoint.current=null;setS(prev=>{
    if(!checkpoint||prev.network!==receipt.after||prev.rate!==receipt.rate||prev.step!==checkpoint.step+1)return prev;
    return checkpoint;
  });}
  useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReducedMotion(query.matches);if(query.matches)setPlaying(false);};query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
  useEffect(()=>{
    const stopWhenHidden=()=>{if(document.hidden)setPlaying(false);};
    const shownTargets=new Map<Element,boolean>();
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)shownTargets.set(entry.target,entry.isIntersecting&&entry.intersectionRatio>=.1);
      const shown=[...shownTargets.values()].some(Boolean);
      setVisible(shown);if(!shown)setPlaying(false);
    },{threshold:.1});
    for(const target of [frontDoorRef.current,plotRef.current,partsRef.current,continuityRef.current,teachingRef.current])if(target)observer.observe(target);
    document.addEventListener('visibilitychange',stopWhenHidden);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',stopWhenHidden);};
  },[technicalMounted,technicalOpen,fullView,teachingOpen]);
  useEffect(()=>{if(!playing||!visible||document.hidden||reducedMotion)return;const timer=setInterval(()=>update(10),75);return()=>clearInterval(timer);},[playing,visible,train,reducedMotion]);
  useEffect(()=>{if(s.step>=1000)setPlaying(false);},[s.step]);
  function reset(task=s.task,width=s.network.w.length,diverse=s.diverse,linear=s.network.linear,keepExamples=false){setPlaying(false);if(mode==='generalization'){setShowTest(false);setObserved(false);setClueGuess(null);}const comparison=s.step?{label:s.task==='shortcut'?(s.diverse?'Diverse examples':'Biased examples'):`${s.task.toUpperCase()}${s.examples?' · edited examples':''} · ${s.network.linear?'straight':'tanh'} · ${s.network.w.length} neurons`,train:m.accuracy,test:held.accuracy,step:s.step}:s.comparison;const earlierGeneralization=mode==='generalization'&&diverse!==s.diverse&&s.step>0?freezeGeneralizationRun({network:s.network,diverse:s.diverse,step:s.step,rates:s.generalizationRates??[]}):s.earlierGeneralization;const next=initial(mode,task,width,diverse,linear);if(keepExamples&&s.examples){next.examples=s.examples;next.history=[{step:0,train:metrics(next.network,s.examples).loss,test:metrics(next.network,test).loss,network:next.network}];}if(!keepExamples||mode==='generalization'){const first=(next.examples??dataset(task,'train',64,diverse))[0];setPoint([first.x,first.y]);setShowTest(false);setTeachingIndex(0);}setS({...next,comparison,earlierGeneralization});}
  function changeTeachingData(examples:Point[]|undefined){
    const next=examples??original;
    if(train.length===next.length&&train.every((p,i)=>p.x===next[i].x&&p.y===next[i].y&&p.label===next[i].label))return;
    setPlaying(false);updateCheckpoint.current=null;
    setS(prev=>({...prev,examples,evidenceAnchor:prev.network,lastBatch:undefined,comparison:undefined,history:[{step:prev.step,train:metrics(prev.network,examples??original).loss,test:metrics(prev.network,test).loss,network:prev.network}]}));
  }
  function selectTeachingExample(index:number){setPlaying(false);setShowTest(false);setTeachingIndex(index);const p=train[index];setPoint([p.x,p.y]);}
  function changeTeachingExample(p:Point){changeTeachingData(replaceTeachingExample(train,teachingIndex,p));setPoint([p.x,p.y]);}
  // Read the current model on the displayed evaluation points; this never updates weights.
  const heightAgreement=mode==='generalization'?test.filter(p=>Number(forward(s.network,p.x,p.y).p>=.5)===Number(p.y>0)).length/test.length:0;
  const observation=held.accuracy>heightAgreement+.1?'Its guesses follow weight more closely here.':heightAgreement>held.accuracy+.1?'Its guesses follow box size more closely here.':'Neither clue alone describes its guesses clearly yet.';
  function inspectUnseen(){setPlaying(false);setShowTest(true);setObserved(true);}
  function changeJobSplit(held:boolean){setPlaying(false);setShowTest(held);if(!held)setTeachingIndex(0);const first=(held?test:train)[0];setPoint([first.x,first.y]);}
  function changeExamples(diverse:boolean){
    reset('shortcut',s.network.w.length,diverse);
    // Keep the chosen native button focused while showing the actual new dots,
    // seeded prediction field and next training action in the same working view.
    requestAnimationFrame(()=>consoleRef.current?.scrollIntoView({block:'start',behavior:'instant'}));
  }
  function matchEarlierGeneralization(){
    const earlier=s.earlierGeneralization;
    if(!earlier||earlier.network.w.length!==s.network.w.length||earlier.network.linear!==s.network.linear)return;
    setPlaying(false);updateCheckpoint.current=null;
    const start=createNetwork(s.network.w.length,21,s.network.linear),network=replayGeneralizationSchedule(earlier,train);
    setS(prev=>({...prev,network,step:earlier.step,rate:earlier.rates.at(-1)??prev.rate,generalizationRates:[...earlier.rates],lastBatch:{before:start,from:0,to:earlier.step},history:[{step:0,train:metrics(start,train).loss,test:metrics(start,test).loss,network:start},{step:earlier.step,train:metrics(network,train).loss,test:metrics(network,test).loss,network}]}));
  }
  function repairParcels(){
    if(mode!=='generalization'||s.diverse||s.step<1)return;
    setPlaying(false);updateCheckpoint.current=null;
    const {receipt,current}=prepareParcelRepair({network:s.network,diverse:s.diverse,step:s.step,rates:s.generalizationRates??[]},point);
    const next=initial('generalization','shortcut',s.network.w.length,true,s.network.linear),start=next.network;
    setS({...next,network:current.network,step:current.step,rate:current.rates.at(-1)??s.rate,generalizationRates:current.rates,earlierGeneralization:receipt.earlier,parcelRepair:receipt,lastBatch:{before:start,from:0,to:current.step},history:[next.history[0],{step:current.step,train:metrics(current.network,dataset('shortcut','train',64,true)).loss,test:metrics(current.network,test).loss,network:current.network}]});
    // Keep the exact original weight/width and its width-mirrored twin through the reset.
    setPoint([...receipt.point]);setShowTest(true);setObserved(true);
  }
  function closeParcelRepair(){
    setS(prev=>({...prev,parcelRepair:undefined}));
    requestAnimationFrame(()=>{const heading=frontDoorRef.current?.querySelector<HTMLHeadingElement>('h3');heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start',behavior:'instant'});});
  }
  const prediction=forward(s.network,...point).p;
  const target=teachingRule(s.task,...point);
  const guess=Number(prediction>=.5),colorName=(label:number)=>label?'Teal · 1':'Orange · 0';
  function toggleTraining(reveal=true){
    if(playing){setPlaying(false);return;}
    if(reveal)consoleRef.current?.scrollIntoView({block:'start',behavior:'instant'});
    if(reducedMotion){update(100);return;}
    setPlaying(true);
  }
  const scores=<div className="nw-scoreboard"><div><span>Training accuracy</span><strong>{percent(m.accuracy)}</strong><small>{fmt(m.loss,3)} loss</small></div><div><span>Held-out accuracy</span><strong>{percent(held.accuracy)}</strong><small>{fmt(held.loss,3)} loss</small></div></div>;
  const curve=<Instrument title="The error is measured after every update batch" tag={`${s.step} / 1,000 UPDATES`}><LossPlot history={s.history}/></Instrument>;
  const rate=<Range label="Learning rate · size of each adjustment" value={s.rate} min={.05} max={1} step={.05} onChange={v=>setS(prev=>({...prev,rate:v}))}/>;
  const status=<p className="nw-status" role="status">{s.step===0?'The network starts with seeded random weights. Press Train to begin.':s.step>=1000?'Run complete. Change the setup or reset for a new experiment.':playing?'Training with actual gradients in this browser. Pause at any time.':reducedMotion?`Paused after ${s.step} updates. With reduced motion, Train computes a fixed batch of 100 updates.`:`Paused after ${s.step} updates. Every plotted point is measured.`}</p>;
  return <div className="nt-training" data-mode={mode} data-task={s.task} data-step={s.step} data-diverse={s.diverse} data-width={s.network.w.length} data-linear={s.network.linear} data-rate={s.rate} data-observed={observed}>
    <div className="nt-live-console" ref={consoleRef}>
      {mode==='training'&&<>
      <div className="nw-run-controls nt-transport">
        <button className="nw-primary" disabled={s.step>=1000} onClick={()=>toggleTraining()}>{playing?'Ⅱ Pause training':'▶ Train the network'}</button>
        <button disabled={playing||s.step>=1000} onClick={()=>update(1)}>One update</button>
        <button disabled={playing||s.step>=1000} onClick={()=>update(100)}>100 updates</button>
        <button onClick={()=>reset(s.task,s.network.w.length,s.diverse,s.network.linear,true)}>Reset weights</button>
      </div>
      </>}
      <div className="nt-job-front" ref={frontDoorRef}>
        {mode==='training'?<TrainingJob network={s.network} task={s.task} data={showTest?test:train} training={train} point={point} onPoint={setPoint} selectedExample={teachingIndex} onExample={selectTeachingExample} showTest={showTest} onSplit={changeJobSplit} step={s.step} playing={playing} batch={s.lastBatch} rate={s.rate} selected={s.selected} onInspect={()=>setPlaying(false)}/>:s.parcelRepair?<GeneralizationParcelRepair receipt={s.parcelRepair} current={{network:s.network,diverse:s.diverse,step:s.step,rates:s.generalizationRates??[]}} held={test} playing={playing} onInspect={()=>setPlaying(false)} onMatch={matchEarlierGeneralization} onClose={closeParcelRepair}/>:<GeneralizationParcels network={s.network} batch={s.lastBatch} train={train} held={test} point={point} onPoint={setPoint} step={s.step} playing={playing} diverse={s.diverse} showTest={showTest} onReveal={inspectUnseen} onTrainingSet={()=>setShowTest(false)} onInspect={()=>setPlaying(false)} onTrainBatch={()=>update(100)} onRepair={repairParcels}/>}
      </div>
      {mode==='training'&&status}
      <details className="nt-job-inspection" open={technicalOpen} onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setTechnicalOpen(open);if(open)setTechnicalMounted(true);setPlaying(false);}}>
        <summary>See the maps and calculations · optional<small>Inspect examples, learned pieces, error curves and exact updates</small></summary>
        {technicalMounted&&<div className="nt-technical-body">
          {mode==='generalization'&&<>
      <div className="nt-example-choice"><Choices label="Which parcels does it learn from?" value={s.diverse?'diverse':'shortcut'} options={[{value:'shortcut',label:'Biased · big boxes are heavy'},{value:'diverse',label:'Diverse · sizes vary freely'}]} onChange={v=>changeExamples(v==='diverse')}/><p>{s.diverse?'Different box sizes carry the same weights.':'Box size and weight agree on these training parcels.'} Changing examples starts again from the same seeded weights.</p></div>
      <div className="nw-run-controls nt-transport">
        <button className="nw-primary" disabled={s.step>=1000} onClick={()=>toggleTraining()}>{playing?'Ⅱ Pause training':'▶ Train the network'}</button>
        <button disabled={playing||s.step>=1000} onClick={()=>update(1)}>One update</button>
        <button disabled={playing||s.step>=1000} onClick={()=>update(100)}>100 updates</button>
        <button onClick={()=>reset(s.task,s.network.w.length,s.diverse,s.network.linear,true)}>Reset weights</button>
      </div>
          {status}
          </>}
          {mode==='generalization'&&<details className="nt-clue-guess"><summary>Which clue will it learn? Make a guess · optional</summary><div role="group" aria-label="Your guess about the learned clue"><button aria-pressed={clueGuess==='side'} onClick={()=>setClueGuess(clueGuess==='side'?null:'side')}>Weight</button><button aria-pressed={clueGuess==='height'} onClick={()=>setClueGuess(clueGuess==='height'?null:'height')}>Box size</button></div><p>{s.diverse?'Box size varies freely; weight still supplies the answers.':'Both clues fit these training parcels.'} Your guess is not scored or saved. In the plots, weight is x and box size is y.</p></details>}
          {mode==='training'&&<div ref={teachingRef}><button className="nt-teaching-toggle" aria-expanded={teachingOpen} aria-controls="nt-teaching-editor" onClick={()=>{setPlaying(false);if(!teachingOpen)selectTeachingExample(nearestTrainingExample(train,point,teachingIndex));setTeachingOpen(!teachingOpen);}}>Change a teaching example <span>{teachingOpen?'Close −':'Try it +'}</span></button>{teachingOpen&&<div id="nt-teaching-editor"><TeachingExample network={s.network} data={train} original={original} task={s.task} index={teachingIndex} onSelect={selectTeachingExample} onChange={changeTeachingExample} onRestore={()=>{changeTeachingData(undefined);const p=original[teachingIndex];setPoint([p.x,p.y]);}} onUpdate={()=>update(1)} step={s.step} rate={s.rate} anchor={s.evidenceAnchor}/></div>}</div>}
          <div className="nt-map-key"><span><i className="nt-example-dot" aria-hidden="true"/><strong>Dots</strong> = given answers</span><span><i className="nt-prediction-field" aria-hidden="true"/><strong>Background</strong> = model output</span></div>
          <p className="nt-technical-legend">{mode==='generalization'?'Teal · 1 = Heavy lane. Orange · 0 = Light lane.':s.task==='xor'?'Teal · 1 = Pair them. Orange · 0 = Keep looking.':'Teal · 1 = Heavy shelf. Orange · 0 = Standard shelf.'} The maps use the original x/y input readings.</p>
          {mode==='training'&&<><div ref={continuityRef}><TrainingContinuity network={s.network} data={train} point={point} onPoint={setPoint} selected={s.selected} onSelect={selected=>setS(prev=>({...prev,selected}))} batch={s.lastBatch} playing={playing} step={s.step} target={target} accuracy={m.accuracy} checkpoints={s.history} onReplay={()=>setPlaying(false)} onTrainBatch={()=>update(100)}/></div><button type="button" className="nt-full-view-toggle" aria-expanded={fullView} aria-controls="nt-training-overview" onClick={()=>{setPlaying(false);setFullView(!fullView);}}>{fullView?'Hide':'Open'} larger map &amp; all {s.network.w.length} pieces <span aria-hidden="true">{fullView?'−':'+'}</span></button></>}
          <div className="nw-training-grid" id={mode==='training'?'nt-training-overview':undefined} data-expanded={mode==='generalization'||fullView}>
            <Instrument title={showTest?'Unseen examples · never used to update weights':'Training examples · used to update weights'} tag={`${showTest?96:64} DISTINCT POINTS`}>
              <div className="nt-plot" ref={plotRef}><BoundaryPlot network={s.network} data={showTest?test:train} cursor={point} onCursor={setPoint} labelX={s.task==='shortcut'?'Weight reading · x':'Input x'} labelY={s.task==='shortcut'?'Box-size reading · y':'Input y'}/></div>
              <div className="nt-probe" aria-live={playing?'off':'polite'} aria-atomic="true" data-x={point[0]} data-y={point[1]} data-probability={prediction} data-target={target??'boundary'}>
                <div className="nt-probe-head"><span>At the crosshair</span><span>x {fmt(point[0],2)} · y {fmt(point[1],2)}</span></div>
                <div className="nt-probe-answers"><span>Rule says <strong data-class={target}>{target===null?'On the dividing line':colorName(target)}</strong></span><span>Model predicts <strong data-class={guess}>{colorName(guess)}</strong></span><b data-correct={target===guess}>{target===null?'Boundary':target===guess?'Match':'Mismatch'}</b></div>
                {mode==='generalization'&&s.step>0&&!observed?<div className="nt-clue-test"><button className="nw-primary" onClick={inspectUnseen}>Try examples where the clues disagree <span aria-hidden="true">→</span></button></div>:mode==='generalization'&&s.step>0&&showTest&&observed?<p className="nt-clue-observation" ref={observationRef} tabIndex={-1}>Unseen dots: <strong>{percent(held.accuracy)}</strong> match weight; <strong>{percent(heightAgreement)}</strong> match box size. {observation} These describe this run, not an intention.</p>:<p>Model’s teal score: <strong>{percent(prediction)}</strong>. Click the map or use arrow keys. Moving the crosshair does not train the model.{s.task==='shortcut'&&<> The rule covers the whole map; accuracy uses only the sampled dots.</>}</p>}
              </div>
              <div className="nw-map-toggle"><button aria-pressed={!showTest} onClick={()=>setShowTest(false)}>Training set</button><button aria-pressed={showTest} onClick={()=>{setShowTest(true);if(mode==='generalization')setObserved(true);}}>Held-out set</button></div>
              <div className="nw-training-live"><span>Training <strong>{percent(m.accuracy)}</strong></span><span>Held-out <strong>{percent(held.accuracy)}</strong></span><span>{s.step} updates</span></div>
            </Instrument>
            <div className="nw-training-right">{mode==='training'?<div ref={partsRef}><TrainingParts network={s.network} point={point} selected={s.selected} onSelect={selected=>setS(prev=>({...prev,selected}))} batch={s.lastBatch} playing={playing} step={s.step} onToggleTraining={()=>toggleTraining(false)} onInspect={()=>setPlaying(false)}/></div>:<GeneralizationProbe playing={playing} network={s.network} point={point} onPoint={setPoint} onInspect={()=>setPlaying(false)} step={s.step}/>} {scores}</div>
          </div>
          <details className={mode==='training'?'nt-training-measurement':'nt-generalization-measurement'} onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setMeasurementOpen(open);if(open&&stepLensOpen)setPlaying(false);}}><summary>Measure the learning · error curve &amp; adjustment size</summary><div>{curve}{rate}<p>The curve records actual error after each batch. Editing teaching examples begins a new curve segment; losses from different example sets are not connected. Lower is better. Accuracy counts which side of 50% each output falls on; loss also responds to its score. Held-out examples never supply an update.</p>{mode==='training'&&<details className="nt-step-lens-disclosure" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setStepLensOpen(open);if(open)setPlaying(false);}}><summary>Try a step before taking it · why can a bigger step be worse?</summary>{measurementOpen&&stepLensOpen&&<TrainingStepLens network={s.network} data={train} rate={s.rate} step={s.step} selected={s.selected}/>}</details>}</div></details>
          {mode==='generalization'&&s.earlierGeneralization&&s.earlierGeneralization.diverse!==s.diverse?<GeneralizationComparison earlier={s.earlierGeneralization} current={{network:s.network,diverse:s.diverse,step:s.step,rates:s.generalizationRates??[]}} held={test} point={point} onPoint={setPoint} onInspect={()=>setPlaying(false)} onMatch={matchEarlierGeneralization} playing={playing}/>:s.comparison&&<div className="nw-comparison"><span>Previous run · {s.comparison.label} · {s.comparison.step} updates</span><strong>{percent(s.comparison.train)} training</strong><strong>{percent(s.comparison.test)} held-out</strong><span>Kept for comparison; the current run starts fresh.</span></div>}
          <details className="nw-live-inspection"><summary>Open the network you are training · inspect weights and activations</summary><NetworkDiagram network={s.network} cursor={point} selected={s.selected} onSelect={v=>setS(prev=>({...prev,selected:v}))}/><div className="nw-gradient-readout"><p>Selected h{s.selected+1}: weights <strong>[{s.network.w[s.selected].map(v=>fmt(v,3)).join(', ')}]</strong>, bias <strong>{fmt(s.network.b[s.selected],3)}</strong>.</p><p>Current gradient for its x weight: <strong>{fmt(g.w[s.selected][0],5)}</strong>. Next update subtracts learning rate × this gradient. The held-out set contributes <strong>zero</strong> gradient.</p></div></details>
          {mode==='training'&&<details className="nw-advanced-bridge nt-current-update" onToggle={event=>{if(event.target!==event.currentTarget)return;if(event.currentTarget.open){setTraceMounted(true);setPlaying(false);}}}><summary>Follow one update: trace this network’s actual learning</summary>{traceMounted&&<TrainingUpdate network={s.network} data={train} rate={s.rate} step={s.step} selected={s.selected} point={point} onApply={applyTracedUpdate} onUndo={undoTracedUpdate}/>}</details>}
        </div>}
      </details>
    </div>
    <details className="nt-setup"><summary>Change the setup · {mode==='training'?'job, size and bend':'network size'}</summary><div className="nw-training-toolbar">
      {mode==='training'&&<Choices label="Choose the pattern to learn" value={s.task} options={[{value:'xor',label:'Match socks · XOR'},{value:'line',label:'Parcel weight · straight boundary'}]} onChange={v=>reset(v)}/>}
      <Choices label="Hidden layer size" value={s.network.w.length} options={[2,4,6].map(v=>({value:v,label:`${v}`}))} onChange={v=>reset(s.task,v)}/>
      {mode==='training'&&<Choices label="Hidden bend" value={s.network.linear?'linear':'tanh'} options={[{value:'tanh',label:'On'},{value:'linear',label:'Off'}]} onChange={v=>reset(s.task,s.network.w.length,s.diverse,v==='linear')}/>}
    </div><p>Changing a setting restores the original examples and starts a fresh network with the same starting seed. {mode==='training'?'This task starts with sock pairing, six hidden neurons, and curved activations.':'This task starts with four hidden neurons. Compare biased and diverse parcels to test what the network learns.'}</p></details>
    <p className="nw-tip">{mode==='training'?'Try it: follow the same teaching pair before and after training. In Change the setup, remove the hidden bends and try the sock job again.':'Try it: train with biased parcels, then test new ones. Keep the weight and change the box. Choose “Teach with varied boxes” to test those same two parcels again.'}</p><p className="nw-local">Entirely local · maximum 1,000 updates per run · no AI service · pause or reset at any time. Training pauses when the working experiment leaves view or the tab is hidden. {reducedMotion?'Reduced motion: Train computes 100 updates at once, then stops.':''}</p>
  </div>;
}
