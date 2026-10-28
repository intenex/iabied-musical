import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {type Network} from './model.ts';
import {SockPairIllustration,sockPattern} from './SockPairScene.tsx';
import {networkJobResult,networkHiddenSignalScale,networkRoutePhase,nextNetworkRouteStop} from './network-job-model.ts';
import './network-sock-machine.css';

const fmt=(value:number,digits=3)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
const PHASES=['Read the two supplied patterns.','Both neurons use both readings, each with its own weights.','Each signal travels through its outgoing connection.','Add the connected signals and final offset; apply the final bend.','The output chooses a basket.'];
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function curvePoint(start:number,end:number,t:number){return {x:start+(end-start)*(3*t*t-2*t*t*t),y:90*t-90*t*t+60*t*t*t};}

function SockBasket({pair}:{pair:boolean}){
  return <svg viewBox="0 0 180 80" aria-hidden="true"><path d="M19 24L33 71Q90 85 147 71L161 24" fill={pair?'#92b6a0':'#d2b99a'} stroke="#3d4656" strokeWidth="2"/><ellipse cx="90" cy="24" rx="71" ry="13" fill={pair?'#384661':'#746248'} stroke="#3d4656" strokeWidth="2"/><path d="M29 42Q90 58 151 42M33 57Q90 73 147 57M41 29L49 75M65 35L69 78M115 35L111 78M139 29L131 75" fill="none" stroke={pair?'#445575':'#816b4d'} strokeWidth="2" opacity=".45"/><path d="M23 23Q90 46 157 23" fill="none" stroke="#f7ebcd" strokeWidth="3" opacity=".55"/></svg>;
}

/** Motion traces a fixed forward pass. Pausing retains the exact presentation progress. */
export function NetworkSockMachine({network,corner,disconnected,onDisconnect}:{network:Network;corner:{x:number;y:number;target:number};disconnected:readonly number[];onDisconnect:(index:number)=>void}){
  const root=useRef<HTMLElement>(null),id=useId(),progressRef=useRef(0),visibleRef=useRef(false),frameRef=useRef(0),routeVersion=useRef(0);
  const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const run=networkJobResult(network,corner.x,corner.y,corner.target),count=network.w.length,phase=networkRoutePhase(progress),delivery=clamp((progress-.68)/.32),pair=run.prediction===1;
  const coordinates=count===1?[300]:[165,435],signalScale=networkHiddenSignalScale(network);
  useEffect(()=>{routeVersion.current++;cancelAnimationFrame(frameRef.current);setPlaying(false);progressRef.current=0;setProgress(0);},[network,corner]);
  useEffect(()=>{
    const stop=()=>{cancelAnimationFrame(frameRef.current);setPlaying(false);},hidden=()=>{if(document.hidden)stop();},query=matchMedia('(prefers-reduced-motion: reduce)');
    const preference=()=>{setReduced(query.matches);stop();};
    const observer=new IntersectionObserver(([entry])=>{visibleRef.current=entry.isIntersecting;if(!entry.isIntersecting)stop();},{threshold:.05});
    if(root.current)observer.observe(root.current);
    document.addEventListener('visibilitychange',hidden);query.addEventListener('change',preference);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',hidden);query.removeEventListener('change',preference);};
  },[]);
  useEffect(()=>{
    if(!playing||reduced||document.hidden||!visibleRef.current)return;
    let last=performance.now();const version=routeVersion.current;
    const tick=(now:number)=>{
      if(version!==routeVersion.current)return;
      if(document.hidden||!visibleRef.current){setPlaying(false);return;}
      const next=Math.min(1,progressRef.current+(now-last)/6400);last=now;progressRef.current=next;setProgress(next);
      if(next<1)frameRef.current=requestAnimationFrame(tick);else setPlaying(false);
    };
    frameRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frameRef.current);
  },[playing,reduced]);
  function setRoute(value:number){cancelAnimationFrame(frameRef.current);setPlaying(false);progressRef.current=value;setProgress(value);}
  function watch(){
    if(playing){cancelAnimationFrame(frameRef.current);setPlaying(false);return;}
    if(reduced){setRoute(progress>=1?0:1);return;}
    if(document.hidden||!visibleRef.current)return;
    if(progressRef.current>=1){progressRef.current=0;setProgress(0);}
    setPlaying(true);
  }
  const inProgress=clamp(progress/.2),outProgress=clamp((progress-.43)/.25);
  return <section className="nm-machine" ref={root} aria-labelledby={`${id}-title`} data-phase={phase} data-running={playing} data-reduced-motion={reduced} data-progress={progress} data-probability={run.p} data-prediction={run.prediction} data-signal-scale={signalScale}>
    <div className="nm-machine-heading"><h3 id={`${id}-title`}>The sock sorting station</h3><span><i/>{count===1?'One neuron':'A network of two'}</span></div>
    <div className="nm-worktop">
      <div className="nm-inputs" data-active={phase===0}>
        <SockPairIllustration first={corner.x} second={corner.y}/>
        <div className="nm-pattern-readings"><span>First sock<strong>{sockPattern(corner.x)}</strong><small>{corner.x>0?'+1':'−1'}</small></span><span>Second sock<strong>{sockPattern(corner.y)}</strong><small>{corner.y>0?'+1':'−1'}</small></span></div>
      </div>
      <div className="nm-input-caption">The same two readings reach {count===1?'the neuron':'both neurons'}.</div>
      <svg className="nm-connections nm-input-connections" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">
        {[220,380].flatMap((start,input)=>coordinates.map((end,index)=>{const p=curvePoint(start,end,inProgress);return <g key={`${input}-${index}`}><path d={`M${start} 0C${start} 30 ${end} 30 ${end} 60`} data-active={phase===0||phase===1}/>{phase===0&&progress>0?<circle cx={p.x} cy={p.y} r="4"/>:null}</g>;}))}
      </svg>
      <p className="nm-scale-note">{network.linear?`Hidden bends are off: signals can go beyond −1 and +1. The meter scale runs from −${Number.isInteger(signalScale)?signalScale:fmt(signalScale)} to +${Number.isInteger(signalScale)?signalScale:fmt(signalScale)}, fixed for these weights.`:'The tanh bends keep signals between −1 and +1.'} These are signed signals, not confidence scores.</p>
      <div className="nm-units" data-count={count}>
        {run.h.map((value,index)=>{
          const cut=disconnected.includes(index),positive=value>=0,answer=value>.5?'Yes, strongly':value<-.5?'No, strongly':'A weak signal';
          return <article className="nm-unit" key={index} data-active={phase===1} data-disconnected={cut} data-positive={positive}>
            <div className="nm-unit-number"><span>{index+1}</span><i/><small>A simple neuron</small></div>
            <h4>{count===1?'Do the readings cross my line?':index===0?'Both striped?':'Both dotted?'}</h4>
            <div className="nm-unit-response"><strong>{answer}</strong><span>signal {fmt(value)}</span></div>
            <div className="nm-signal-meter" role="img" aria-label={`Neuron ${index+1} signal ${fmt(value)}. Negative means no; positive means yes. Meter range minus ${fmt(signalScale)} to plus ${fmt(signalScale)}.`}><i style={{'--nm-signal':`${clamp((value/signalScale+1)/2)*100}%`} as CSSProperties}/><span>−{fmt(signalScale,signalScale===1?0:2)} · no</span><span>yes · +{fmt(signalScale,signalScale===1?0:2)}</span></div>
            {count>1?<button type="button" className="nm-plug" onClick={()=>{setRoute(0);onDisconnect(index);}} aria-pressed={cut} aria-label={`${cut?'Reconnect':'Disconnect'} neuron ${index+1}'s outgoing route`}><svg viewBox="0 0 22 22" aria-hidden="true"><path d={cut?'M2 4L8 10M14 16L20 22M5 14L8 11L11 14L8 17M11 6L14 3L17 6L14 9':'M3 3L8 8M14 14L19 19M7 10L10 7L15 12L12 15ZM9 5L12 8M5 9L8 12'} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg><span>{cut?'Reconnect route':'Disconnect route'}</span></button>:<span className="nm-single-note">One signal goes onward</span>}
          </article>;
        })}
      </div>
      <svg className="nm-connections nm-output-connections" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">
        {coordinates.map((start,index)=>{const cut=disconnected.includes(index),p=curvePoint(start,300,outProgress);return <g key={index} data-cut={cut} data-positive={run.contributions[index]>=0}><path d={`M${start} 0C${start} 30 300 30 300 60`} data-active={phase>=2}/>{cut?<g transform={`translate(${start+(300-start)*.5} 30)`}><circle r="10"/><path d="M-4-4L4 4M4-4L-4 4"/></g>:phase===2?<circle cx={p.x} cy={p.y} r="4"/>:null}</g>;})}
      </svg>
      <div className="nm-combiner" data-active={phase===3}><span aria-hidden="true">Σ</span><div><strong>Combine the connected signals</strong><small>× outgoing weights, + final offset, then the final bend</small></div><output>{fmt(run.p*100,1)}<small>%</small></output></div>
      <div className="nm-basket-route" data-pair={pair} data-delivered={progress>=1}>
        <svg viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true"><path d="M300 0C300 46 150 30 150 90" data-chosen={pair}/><path d="M300 0C300 46 450 30 450 90" data-chosen={!pair}/></svg>
        {progress>=.68?<div className="nm-delivery" style={{left:`${50+(pair?-25:25)*(1-Math.cos(delivery*Math.PI))/2}%`,top:`${-7+delivery*60}px`}}><SockPairIllustration first={corner.x} second={corner.y}/></div>:null}
      </div>
      <div className="nm-baskets">{[1,0].map(value=><div key={value} data-chosen={run.prediction===value} data-intended={corner.target===value}><SockBasket pair={value===1}/><strong>{value?'Pair them':'Keep looking'}</strong><span>{run.prediction===value?'Machine’s choice':corner.target===value?'Correct destination':'Other basket'}</span></div>)}</div>
    </div>
    <div className="nm-route-controls"><button type="button" className="nm-play" onClick={watch} aria-pressed={playing}>{reduced?progress>=1?'Reset route':'Show outcome':playing?'Ⅱ Pause':progress>=1?'↻ Replay this pair':progress>0?'▶ Resume':'▶ Send this pair'}</button><button type="button" onClick={()=>setRoute(nextNetworkRouteStop(progress))}>{progress>=1?'Reset':'Next step →'}</button><span aria-live={playing?'off':'polite'}>{phase+1} / 5 · {PHASES[phase]}</span></div>
    <div className="nm-result" data-correct={run.correct} role="status" aria-live={playing?'off':'polite'}><span>Job: <strong>{corner.target?'Pair them':'Keep looking'}</strong></span><b>{run.correct?'✓ Right choice':'× Wrong choice'}</b></div>
    <p className="nm-threshold">A score of 50% or higher sends the socks to “Pair them”. The score is this toy’s output, not measured confidence.</p>
  </section>;
}
