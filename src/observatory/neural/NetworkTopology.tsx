import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {forward,type Network} from './model.ts';

const fixed=(value:number,digits=3)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
const signed=(value:number)=>`${value>=0?'+':''}${fixed(value)}`;
const compact=(value:number)=>fixed(value,Math.abs(value)>=10?2:3);
const compactSigned=(value:number)=>`${value>=0?'+':''}${compact(value)}`;
const routeColor=(weight:number)=>weight===0?'#718795':weight>0?'#78ddcb':'#edb17e';
const responseColor=(value:number)=>{const t=Math.max(0,Math.min(1,(value+1)/2));return `rgb(${Math.round(194-123*t)},${Math.round(114+93*t)},${Math.round(75+119*t)})`;};
const phases=['Multiply each input by its weights.','Add each hidden bias, then apply the tanh bend.','Multiply every hidden output by its outgoing weight.','Add the contributions and output bias. The final bend (sigmoid) turns the score into a number from 0 to 1.'];

/** A view of this exact forward pass, with presentation-only tracing. No model updates. */
export function NetworkTopology({network,point,selected,onSelect}:{network:Network;point:[number,number];selected:number;onSelect:(index:number)=>void}){
  const root=useRef<HTMLDivElement>(null),[phase,setPhase]=useState(-1),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(false),[visible,setVisible]=useState(false);
  const f=forward(network,...point),count=network.w.length,height=Math.max(144,count*44+12),ys=network.w.map((_,i)=>count===1?height/2:34+i*(height-56)/(count-1)),inputYs=[height*.34,height*.72],outY=height*.52;
  // Each cell samples the center of its square in x,y ∈ [−1,+1], y increasing upward.
  const tiles=useMemo(()=>{
    const result=network.w.map(()=>[] as {x:number;y:number;value:number}[]);
    for(let row=0;row<12;row++)for(let col=0;col<12;col++){
      const values=forward(network,(col+.5)/6-1,1-(row+.5)/6).h;
      values.forEach((value,j)=>result[j].push({x:col,y:row,value}));
    }
    return result;
  },[network]);
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>{setReduced(preference.matches);if(preference.matches)setPlaying(false);};change();preference.addEventListener('change',change);
    const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:0});if(root.current)observer.observe(root.current);
    const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
    return()=>{preference.removeEventListener('change',change);observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[]);
  useEffect(()=>{if(playing)setPlaying(false);if(phase!==-1)setPhase(-1);},[network,point]);
  useEffect(()=>{
    if(!playing||reduced||!visible||document.hidden)return;
    if(phase>=3){setPlaying(false);return;}
    const timer=setTimeout(()=>setPhase(value=>value+1),1400);return()=>clearTimeout(timer);
  },[playing,phase,reduced,visible]);
  function trace(){
    if(reduced){setPlaying(false);setPhase(value=>value>=3?0:value+1);return;}
    if(playing){setPlaying(false);return;}
    if(!visible||document.hidden)return;
    if(phase<0||phase>=3)setPhase(0);setPlaying(true);
  }
  const position=(x:number,y:number)=>({left:`${x/520*100}%`,top:`${y/height*100}%`});
  return <div className="nb-topology" data-phase={phase} data-playing={playing} data-reduced-motion={reduced}>
    <div className="nb-mechanism nb-layer-graph" ref={root} role="group" aria-label={`Connected network: two inputs, ${count} hidden neurons, one output. Select a hidden neuron to follow its routes.`} style={{'--nb-graph-height':`${height}px`} as CSSProperties}>
      <div className="nb-layer-label" style={{left:'8.65%'}}>Inputs</div><div className="nb-layer-label" style={{left:'46.54%'}}>Hidden layer</div><div className="nb-layer-label" style={{left:'88.46%'}}>Output</div>
      <svg className="nb-topology-wires" viewBox={`0 0 520 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {network.w.flatMap((weights,j)=>weights.map((weight,i)=><path key={`${j}-${i}`} data-route={`input-${i}-hidden-${j}`} data-weight={weight} data-zero={weight===0} data-selected={j===selected} data-active={phase===0} d={`M45 ${inputYs[i]}C125 ${inputYs[i]} 158 ${ys[j]} 242 ${ys[j]}`} stroke={routeColor(weight)} strokeWidth={weight===0?1:1+Math.min(4,Math.abs(weight))} strokeDasharray={weight===0?'3 5':undefined}/>))}
        {network.v.map((weight,j)=><path key={j} data-route={`hidden-${j}-output`} data-weight={weight} data-contribution={f.h[j]*weight} data-zero={weight===0} data-selected={j===selected} data-active={phase===2} d={`M242 ${ys[j]}C330 ${ys[j]} 378 ${outY} 460 ${outY}`} stroke={routeColor(weight)} strokeWidth={weight===0?1:1+Math.min(4,Math.abs(weight))} strokeDasharray={weight===0?'3 5':undefined}/>)}
      </svg>
      {point.map((value,i)=><div key={i} className="nb-topology-input" data-active={phase===0} style={position(45,inputYs[i])}><span>{i?'y':'x'}</span><strong>{fixed(value,2)}</strong></div>)}
      {ys.map((y,j)=><button key={j} type="button" className="nb-topology-neuron" style={position(242,y)} aria-label={`Select neuron h${j+1}; activation ${fixed(f.h[j])}; outgoing contribution ${signed(f.h[j]*network.v[j])}`} aria-pressed={selected===j} data-active={phase===1} data-activation={f.h[j]} onClick={()=>onSelect(j)}><svg className="nb-neuron-tile" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">{tiles[j].map(cell=><rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width="1" height="1" fill={responseColor(cell.value)}/>)}<circle cx={(point[0]+1)*6} cy={(1-point[1])*6} r=".8" fill="none" stroke="#fff" strokeWidth=".5"/></svg><span className="nb-neuron-reading"><span>h{j+1}</span><strong>{compact(f.h[j])}</strong></span></button>)}
      {ys.map((y,j)=><span key={j} className="nb-route-contribution" data-selected={j===selected} data-active={phase===2} style={position(356,(y+outY)/2)} aria-label={`h${j+1} times outgoing weight: ${signed(f.h[j]*network.v[j])}`}>{compactSigned(f.h[j]*network.v[j])}</span>)}
      <div className="nb-topology-result" data-active={phase===3} style={position(460,outY)}><span>sum</span><strong className="nb-topology-score">{fixed(f.logit,Math.abs(f.logit)>=100?2:3)}</strong><small>final bend ↓</small><output>{Math.round(f.p*100)}<small>%</small></output><span>bias {fixed(network.c,2)} included</span></div>
    </div>
    <p className="nb-topology-key"><span><i/> positive weight</span><span><i/> negative weight</span><span>Thicker = stronger weight, regardless of sign. Zero = dashed. Labels = hidden output × outgoing weight. Numbers are rounded.</span><span>Tiles show each neuron across x/y: orange −1 to teal +1; colors clamp outside that range.</span></p>
    <div className="nb-topology-transport"><p aria-live="polite">{phase<0?`Both inputs reach all ${count} hidden neurons. Select one to follow its routes.`:`${phase+1}/4 · ${phase===1&&network.linear?'Add each hidden bias. With the bend off, keep the sum unchanged.':phases[phase]}`}</p><button type="button" onClick={trace} aria-pressed={playing}>{reduced?'Step signal':playing?'Pause trace':phase>=0&&phase<3?'Resume trace':'Trace signal'}</button></div>
  </div>;
}
