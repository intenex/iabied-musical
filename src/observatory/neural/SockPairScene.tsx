import {useEffect,useId,useRef,useState} from 'react';
import {forward,type Network} from './model.ts';
import './sock-pair-scene.css';

const fmt=(value:number,digits=3)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
const signed=(value:number)=>`${value>=0?'+':''}${fmt(value)}`;
export const SOCK_CASE_NAMES=['Dotted + striped','Both striped','Both dotted','Striped + dotted'] as const;
export const sockPattern=(value:number)=>value<0?'Dotted':'Striped';
const sockPath='M19 12H52V65C52 71 56 75 62 78L71 82C82 87 81 100 72 105C62 111 50 108 41 102L19 87C14 84 12 79 13 73L19 47Z';

/** The drawings illustrate two supplied readings. They are never inputs to image recognition. */
export function SockPairIllustration({first,second}:{first:number;second:number}){
  const id=useId().replace(/:/g,'');
  return <svg className="sp-socks" viewBox="0 0 184 136" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-cloth`} x1="0" x2="1"><stop stopColor="#e6dcc5"/><stop offset=".42" stopColor="#fff5df"/><stop offset="1" stopColor="#d5ccb5"/></linearGradient>
      <pattern id={`${id}-dots`} width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.1" fill="#4f6080"/></pattern>
      <pattern id={`${id}-stripes`} width="12" height="14" patternUnits="userSpaceOnUse"><path d="M0 3H12" stroke="#4f6080" strokeWidth="4"/></pattern>
      <clipPath id={`${id}-sock`}><path d={sockPath}/></clipPath>
    </defs>
    <ellipse cx="92" cy="124" rx="75" ry="7" fill="#0a171b" opacity=".2"/>
    {[first,second].map((value,index)=><g key={index} transform={`translate(${index?95:7} ${index?7:3}) rotate(${index?7:-7} 39 58)`}>
      <path d={sockPath} fill="#0e1522" opacity=".28" transform="translate(2 4)"/>
      <path d={sockPath} fill={`url(#${id}-cloth)`} stroke="#aebcaf" strokeWidth="1.1"/>
      <g clipPath={`url(#${id}-sock)`}><rect x="9" y="26" width="76" height="88" fill={`url(#${id}-${value<0?'dots':'stripes'})`} opacity=".9"/><path d="M12 76C27 69 39 78 42 93M63 80L54 104" stroke="#e4c8a2" strokeWidth="11" opacity=".9"/><path d="M14 77C27 74 34 78 38 87" fill="none" stroke="#827b69" strokeDasharray="1.5 3" opacity=".55"/></g>
      <path d="M19 12H52L51 29H17Z" fill="#c7b98f" stroke="#a99e7d" strokeWidth=".7"/>
      <path d="M22 15L21 26M28 15L27 26M34 15L33 26M40 15L39 26M46 15L45 26" stroke="#f3e4bf" strokeWidth="1.5"/>
      <path d="M20 33L15 70C14 77 15 80 19 83" fill="none" stroke="#fff8e7" strokeWidth="2" opacity=".7"/>
    </g>)}
  </svg>;
}

function Basket({pair}:{pair:boolean}){
  return <svg className="sp-basket" viewBox="0 0 130 67" aria-hidden="true"><path d="M13 17L24 59Q65 67 106 59L117 17" fill={pair?'#445370':'#4c4a43'} stroke={pair?'#a9c4a0':'#c9bd9d'} strokeWidth="1.5"/><ellipse cx="65" cy="17" rx="52" ry="10" fill="#1f2737" stroke={pair?'#bfd6ad':'#d2c8ad'} strokeWidth="2"/><path d="M24 32Q65 43 106 32M27 44Q65 54 103 44M31 20L38 61M49 25L52 63M81 25L78 63M100 21L93 61" fill="none" stroke={pair?'#94b08e':'#b0a386'} strokeWidth="2" opacity=".45"/></svg>;
}

type SockCase={x:number;y:number;target:number};
const ROUTE_STEPS=['Read both sock patterns','Calculate the middle signals','Scale the signals, add them and the offset','Follow the machine’s decision'];

export function SockPairScene({network,corner}:{network:Network;corner:SockCase}){
  const id=useId(),root=useRef<HTMLElement>(null),[step,setStep]=useState(-1),[running,setRunning]=useState(false),[delivery,setDelivery]=useState(0),deliveryProgress=useRef(0);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const run=forward(network,corner.x,corner.y),prediction=Number(run.p>=.5),match=prediction===corner.target;
  const answer=(value:number)=>value?'Pair them':'Keep looking';
  useEffect(()=>{setRunning(false);setStep(-1);deliveryProgress.current=0;setDelivery(0);},[network,corner]);
  useEffect(()=>{
    const stop=()=>setRunning(false),hidden=()=>{if(document.hidden)stop();};
    const query=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);stop();};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop();});
    if(root.current)observer.observe(root.current);
    query.addEventListener('change',change);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();query.removeEventListener('change',change);document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    if(step===3){
      // The position belongs to the route, not a CSS transition. Pausing or hiding the
      // scene retains it; resuming starts the clock from the same measured position.
      let frame=0;const start=performance.now()-deliveryProgress.current*2000;
      const tick=(now:number)=>{const next=Math.min(1,(now-start)/2000);deliveryProgress.current=next;setDelivery(next);if(next<1)frame=requestAnimationFrame(tick);else setRunning(false);};
      frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
    }
    const timer=setTimeout(()=>setStep(value=>value+1),1050);return()=>clearTimeout(timer);
  },[running,step]);
  function watch(){
    if(running){setRunning(false);return;}
    if(reduced){setStep(3);deliveryProgress.current=1;setDelivery(1);return;}
    if(step<0||step>=3&&deliveryProgress.current>=1){setStep(0);deliveryProgress.current=0;setDelivery(0);}
    setRunning(true);
  }
  function nextStep(){const next=(step+1)%4;setStep(next);deliveryProgress.current=next===3?1:0;setDelivery(deliveryProgress.current);}
  const delivered=step===3&&delivery>=1,eased=(1-Math.cos(Math.PI*delivery))/2;
  const routeX=240+(prediction?-120:120)*eased,routeY=261+45*eased;
  return <section className="sp-scene" ref={root} aria-labelledby={`${id}-title`} data-step={step} data-running={running} data-decision={prediction} data-match={match} data-probability={run.p}>
    <div className="sp-scene-title"><h3 id={`${id}-title`}>Follow this pair</h3><span>Two supplied pattern readings</span></div>
    <div className="sp-table">
      <div className="sp-source"><SockPairIllustration first={corner.x} second={corner.y}/><div className="sp-readings"><span>First sock<b>{sockPattern(corner.x)}</b><small>{corner.x>0?'+1':'−1'}</small></span><span>Second sock<b>{sockPattern(corner.y)}</b><small>{corner.y>0?'+1':'−1'}</small></span></div></div>
      <svg className="sp-wires" viewBox="0 0 480 374" preserveAspectRatio="none" aria-hidden="true">
        {network.w.map((_,index)=>{const x=network.w.length===1?240:index?308:172;return <g key={index}><path d={`M160 143C160 166 ${x} 165 ${x} 193M320 143C320 166 ${x} 165 ${x} 193`} data-active={step===1}/><path d={`M${x} 226C${x} 247 240 243 240 261`} data-active={step===2}/></g>;})}
        <path d="M240 261C240 285 120 276 120 310" data-active={step===3&&prediction===1}/><path d="M240 261C240 285 360 276 360 310" data-active={step===3&&prediction===0}/>
        <circle cx="240" cy="261" r="4" fill="#d3c49c"/>
        {step>=2?<g className="sp-route-marker" style={{transform:`translate(${step===3?routeX:240}px,${step===3?routeY:261}px)`}}><circle r="7"/><path d="M-3 0H3M0-3V3"/></g>:null}
      </svg>
      <div className="sp-calculations" data-count={run.h.length} data-active={step===1||step===2}>{run.h.map((value,index)=><div key={index} style={{left:`${network.w.length===1?50:(index?308:172)/480*100}%`}}><span>Calculation {index+1}</span><strong>{signed(step>=2?value*network.v[index]:value)}</strong><small>{step>=2?`After × ${fmt(network.v[index],2)}`:network.linear?'Bend removed':'After the bend'}</small></div>)}</div>
      {step===2?<div className="sp-combined"><span>Add these + offset {signed(network.c)}</span><strong>Raw {signed(run.logit)} → {(run.p*100).toFixed(1)}% output</strong></div>:null}
      {step===3?<div className="sp-travelling-socks" data-delivered={delivered} data-delivery={delivery} style={{left:`${50+(prediction?-25:25)*eased}%`,top:`${224+36*eased}px`,transform:`translateX(-50%) scale(${.78+.22*eased})`}}><SockPairIllustration first={corner.x} second={corner.y}/></div>:null}
      <div className="sp-destinations">{[1,0].map(value=><div key={value} className="sp-destination" data-selected={prediction===value} data-arrived={delivered&&prediction===value} data-intended={corner.target===value}>
        <Basket pair={Boolean(value)}/><strong>{answer(value)}</strong><span>{corner.target===value?'Correct destination':'Other destination'}</span>
      </div>)}</div>
    </div>
    <div className="sp-verdict" role="status" aria-live={running?'off':'polite'} aria-atomic="true"><span>Job: <strong>{answer(corner.target)}</strong></span><span>Machine: <strong>{answer(prediction)}</strong><small>{(run.p*100).toFixed(1)}% output</small></span><b>{match?'✓ Right choice':'× Wrong choice'}</b></div>
    <div className="sp-transport"><button type="button" onClick={watch} aria-pressed={running}>{reduced?'Show the route':running?'Ⅱ Pause':step>=0&&(step<3||delivery<1)?'Resume route':'Watch the route →'}</button><button type="button" disabled={running} onClick={nextStep}>{step===3?'Start again':'Next step →'}</button><p aria-live="polite">{step<0?'Follow the readings through the actual calculation.':`${step+1} / 4 · ${ROUTE_STEPS[step]}`}</p></div>
    <p className="sp-threshold">For this toy, we chose 50% or higher to mean Pair them. This is an output score, not measured confidence.</p>
  </section>;
}
