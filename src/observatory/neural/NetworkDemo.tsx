import {useId,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from 'react';
import {createNetwork,forward,sigmoid,type Network} from './model.ts';
import './network-builder.css';
import {NetworkTopology} from './NetworkTopology.tsx';
import {NetworkSignalStory} from './NetworkSignalStory.tsx';
import {cornerNetwork,cornerResults} from './network-shape-model.ts';

const INITIAL_POINT:[number,number]=[.5,-.4];
type Parameter='wx'|'wy'|'bias'|'out'|'x'|'y'|'c';
const format=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const signed=(value:number,places=3)=>`${value>=0?'+':''}${format(value,places)}`;
const bound=(value:number)=>Math.max(-1,Math.min(1,value));
const heat=(p:number)=>{const t=Math.max(0,Math.min(1,p));return `rgb(${Math.round(194-123*t)},${Math.round(114+93*t)},${Math.round(75+119*t)})`;};

/** Sample the actual model, then interpolate its zero-score contour. No learned or decorative field. */
function field(network:Network,neuron=-1){
  const size=32,cells:{x:number;y:number;fill:string}[]=[],segments:string[]=[];
  const value=(x:number,y:number)=>{const f=forward(network,x,y);return neuron<0?f.logit:f.z[neuron];};
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    const f=forward(network,(col+.5)/size*2-1,1-(row+.5)/size*2);
    cells.push({x:col*160/size,y:row*160/size,fill:heat(neuron<0?f.p:(f.h[neuron]+1)/2)});
    const corners=[[col,row],[col+1,row],[col+1,row+1],[col,row+1]];
    const values=corners.map(([x,y])=>value(x/size*2-1,1-y/size*2));
    const hits:number[][]=[];
    for(let edge=0;edge<4;edge++){
      const next=(edge+1)%4,a=values[edge],b=values[next];
      if((a>=0)!==(b>=0)){const t=a/(a-b);hits.push([(corners[edge][0]+t*(corners[next][0]-corners[edge][0]))*160/size,(corners[edge][1]+t*(corners[next][1]-corners[edge][1]))*160/size]);}
    }
    for(let i=0;i+1<hits.length;i+=2)segments.push(`M${hits[i][0].toFixed(2)},${hits[i][1].toFixed(2)}L${hits[i+1][0].toFixed(2)},${hits[i+1][1].toFixed(2)}`);
  }
  return {cells,contour:segments.join(' ')};
}

function Field({network,point,onPoint,neuron=-1,corners=false}:{network:Network;point:[number,number];onPoint:(p:[number,number])=>void;neuron?:number;corners?:boolean}){
  const id=useId(),map=useMemo(()=>field(network,neuron),[network,neuron]);
  function position(event:PointerEvent<SVGSVGElement>){const rect=event.currentTarget.getBoundingClientRect();onPoint([bound((event.clientX-rect.left)/rect.width*2-1),bound(1-(event.clientY-rect.top)/rect.height*2)]);}
  function key(event:KeyboardEvent<SVGSVGElement>){const moves:Record<string,[number,number]>={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]};const move=moves[event.key];if(move){event.preventDefault();onPoint([bound(point[0]+move[0]),bound(point[1]+move[1])]);}}
  return <figure className="nb-field"><figcaption>{neuron<0?'Combined output':`h${neuron+1} response`}</figcaption><div className="nb-field-frame"><svg viewBox="0 0 160 160" role="group" aria-labelledby={`${id}-title ${id}-desc`} tabIndex={0} onKeyDown={key} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);position(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))position(e);}}>
    <title id={`${id}-title`}>{neuron<0?'Combined network output map':`Hidden neuron ${neuron+1} activation map`}</title><desc id={`${id}-desc`}>Input x increases left to right, y bottom to top; both range from −1 to +1. {neuron<0?'Orange is output 0, blue output 1; the white contour is output 0.5.':'Orange is activation −1, blue +1; colors clamp beyond that range with the bend off. The contour is activation zero.'} Drag the crosshair or use arrow keys to change the input.</desc>
    <g shapeRendering="crispEdges">{map.cells.map(cell=><rect key={`${cell.x},${cell.y}`} x={cell.x} y={cell.y} width="5.15" height="5.15" fill={cell.fill}/>)}</g>
    <path d="M0 80H160M80 0V160" stroke="#0a0e17" strokeOpacity=".35" strokeDasharray="2 3"/>
    <path className="nb-boundary" d={map.contour} fill="none" stroke="#f6eed8" strokeWidth="1.4"/>
    {corners&&[[0,0],[160,0],[0,160],[160,160]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="7" fill={i===1||i===2?'#d4e3ff':'#e7b387'} stroke="#161b25" strokeWidth="1"/><text x={x===0?8:152} y={y===0?10:153} textAnchor="middle" fontSize="8" fill="#0b0f18">{i===1||i===2?'1':'0'}</text></g>)}
    <g className="nb-crosshair" transform={`translate(${(point[0]+1)*80},${(1-point[1])*80})`}><circle r="6" fill="#060f1580" stroke="#fff8df" strokeWidth="1.6"/><path d="M-10 0H-3M3 0H10M0-10V-3M0 3V10" stroke="#fff8df" strokeWidth="1.2"/></g>
    <rect x=".6" y=".6" width="158.8" height="158.8" fill="none" stroke="#bdc5d5" strokeOpacity=".5"/>
  </svg><span className="nb-y-axis">y +1 ↑</span></div><div className="nb-field-axis"><span>−1</span><span>x →</span><span>+1</span></div><div className="nb-field-legend"><span>{neuron<0?'0':'−1'}</span><i/><span>{neuron<0?'1':'+1'}</span></div></figure>;
}

function Bend({value,linear=false,output=false}:{value:number;linear?:boolean;output?:boolean}){
  const range=output?Math.max(4,Math.ceil(Math.abs(value))):Math.max(3,Math.ceil(Math.abs(value)));
  const fn=(x:number)=>output?sigmoid(x):linear?x:Math.tanh(x);
  const yRange=output?1:linear?range:1;
  const y=(v:number)=>output?43-v*36:25-v/yRange*18;
  const path=Array.from({length:61},(_,i)=>`${i?'L':'M'}${5+i*1.1},${y(fn(-range+i/30*range))}`).join(' ');
  return <svg className="nb-bend" viewBox="0 0 76 48" role="img" aria-label={`${output?'Sigmoid':linear?'Straight activation':'Tanh'} takes ${value.toFixed(3)} to ${fn(value).toFixed(4)}. Horizontal range minus ${range} to plus ${range}.`}><path d={`M5 ${output?43:25}H71M38 7V43`} stroke="#bac2d148" fill="none"/><path d={path} stroke={output?'#e5c68d':'#b2caf8'} strokeWidth="1.9" fill="none"/><path d={`M${5+(value+range)/range*33} 43V${y(fn(value))}H5`} stroke="#edf4de60" strokeDasharray="1.5 2" fill="none"/><circle cx={5+(value+range)/range*33} cy={y(fn(value))} r="3.1" fill="#ffdfa4" stroke="#11161f" strokeWidth="1"/></svg>;
}

export function NetworkDemo(){
  const builder=useRef<HTMLDetailsElement>(null);
  const [network,setNetwork]=useState(()=>createNetwork(4,21)),[point,setPoint]=useState<[number,number]>(INITIAL_POINT),[selected,setSelected]=useState(0),[parameter,setParameter]=useState<Parameter>('wx'),[assigned,setAssigned]=useState(false),[edited,setEdited]=useState(false);
  const id=useId().replace(/:/g,''),f=forward(network,...point),contributions=f.h.map((h,i)=>h*network.v[i]),own=contributions[selected],others=contributions.reduce((sum,value,i)=>sum+(i===selected?0:value),network.c),hidden=selected+1;
  const contributionLabel=network.v[selected]===0?'Disconnected · weight 0':f.h[selected]===0?'Adds zero · signal 0':own>0?'↑ Raises score':'↓ Lowers score';
  const ownDisplay=own!==0&&Math.abs(own)<.0005?`${own>0?'+':''}${own.toPrecision(2).replace('-','−')}`:signed(own);
  const parameters:{id:Parameter;label:string;value:number;min:number;max:number;hint:string}[]=[
    {id:'wx',label:`h${hidden} · weight from x`,value:network.w[selected][0],min:-4,max:4,hint:'Rotate this neuron’s response. Its outgoing weight decides which way the final output moves.'},
    {id:'wy',label:`h${hidden} · weight from y`,value:network.w[selected][1],min:-4,max:4,hint:'Both incoming weights set the direction this neuron responds to.'},
    {id:'bias',label:`h${hidden} · bias`,value:network.b[selected],min:-6,max:6,hint:'Shift where this hidden neuron bends, without rotating its response.'},
    {id:'out',label:`h${hidden} · weight to output`,value:network.v[selected],min:-4,max:4,hint:'Negative reverses this neuron’s contribution. Zero disconnects it from the output.'},
    {id:'x',label:'Input x',value:point[0],min:-1,max:1,hint:'Move the shared input. The map crosshair and every neuron use this same coordinate.'},
    {id:'y',label:'Input y',value:point[1],min:-1,max:1,hint:'Move the shared input. You can also drag the map or use its arrow keys.'},
    {id:'c',label:'Output bias',value:network.c,min:-4,max:4,hint:'Add directly to the combined score, before its sigmoid bend.'},
  ];
  const control=parameters.find(p=>p.id===parameter)!;
  function change(value:number){
    if(parameter==='x'||parameter==='y'){setPoint(old=>parameter==='x'?[value,old[1]]:[old[0],value]);return;}
    setEdited(true);setNetwork(old=>parameter==='c'?{...old,c:value}:parameter==='bias'?{...old,b:old.b.map((v,i)=>i===selected?value:v)}:parameter==='out'?{...old,v:old.v.map((v,i)=>i===selected?value:v)}:{...old,w:old.w.map((row,i)=>i===selected?row.map((v,k)=>k===(parameter==='wx'?0:1)?value:v):row)});
  }
  function resize(width:number){setNetwork(createNetwork(width,21,network.linear));setSelected(0);setAssigned(false);setEdited(false);}
  function reset(){setNetwork(createNetwork(4,21));setPoint([...INITIAL_POINT]);setSelected(0);setParameter('wx');setAssigned(false);setEdited(false);}
  function loadCorners(){setNetwork(cornerNetwork());setSelected(0);setParameter('bias');setAssigned(true);setEdited(false);}
  function inspectCorners(example:Network,corner:[number,number]){setNetwork(example);setPoint(corner);setSelected(0);setParameter('bias');setAssigned(true);setEdited(false);if(builder.current)builder.current.open=true;requestAnimationFrame(()=>{builder.current?.scrollIntoView({block:'start',behavior:'instant'});builder.current?.querySelector('summary')?.focus();});}
  return <div className="nb-workbench" data-network={JSON.stringify(network)} data-point={JSON.stringify(point)} data-selected={selected} data-output={f.p} data-logit={f.logit} data-assigned={assigned}>
    <NetworkSignalStory network={network} point={point} selected={selected} onPoint={setPoint} onSelect={setSelected} onInspectShape={inspectCorners}/>
    <details className="nb-full-builder" ref={builder}><summary>Open the full network builder<small>{edited?'Current hand-adjusted weights':assigned?'Hand-chosen example loaded here':'Separate starting model · seeded, untrained weights'} · change weights and inspect every route</small></summary>
    <div className="nb-console">
      <div className="nb-console-label"><span><i/>{network.w.length} HIDDEN → 1 OUTPUT</span><span>{edited?'HAND-ADJUSTED':assigned?'HAND-ASSIGNED':'SEEDED · UNTRAINED'}</span></div>
      <div className="nb-main">
        <NetworkTopology network={network} point={point} selected={selected} onSelect={setSelected}/>
        <div className="nb-field-control"><Field network={network} point={point} onPoint={setPoint} corners={assigned}/><div className="nb-tuner"><label htmlFor={`${id}-parameter`}>Change a number<select id={`${id}-parameter`} aria-label="Choose a network control" value={parameter} onChange={e=>setParameter(e.target.value as Parameter)}>{parameters.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label><output htmlFor={`${id}-range`}>{format(control.value)}</output><input id={`${id}-range`} aria-label={control.label} type="range" min={control.min} max={control.max} step=".05" value={control.value} onChange={e=>change(Number(e.target.value))}/><div className="nb-range-ends"><span>{control.min}</span><span>0</span><span>+{control.max}</span></div><p className="nb-control-mini">{parameter==='out'?'Scale, reverse or silence this route.':parameter==='bias'||parameter==='c'?'Move the threshold.':parameter==='x'||parameter==='y'?'Move the crosshair.':'Turn the response; watch the whole field.'}</p></div></div>
      </div>
      <div className="nb-console-foot"><span><i/>White line: output 50%. <strong>Try reversing a weight.</strong><small>Output ≠ measured confidence.</small></span><button onClick={reset}>Reset</button></div>
    </div>
    <div className="nb-build-deck">
      <div className="nb-neuron-picker"><div className="nb-deck-heading"><span>Inspect a hidden neuron</span><small>activation at your input</small></div><div className="nb-neuron-buttons" style={{'--nb-count':network.w.length} as CSSProperties}>{f.h.map((h,i)=><button key={i} aria-label={`Inspect hidden neuron ${i+1}`} aria-pressed={selected===i} onClick={()=>setSelected(i)}><span>h{i+1}</span><b>{format(h,2)}</b><i style={{background:heat((h+1)/2)}}/></button>)}</div></div>
      <div className="nb-build-settings"><div><span>Hidden layer</span><div className="nb-settings-buttons" role="group" aria-label="Build a hidden layer">{[1,2,4,6].map(width=><button key={width} aria-pressed={network.w.length===width} onClick={()=>resize(width)}>{width}</button>)}</div><small>Changing size resets seeded weights.</small></div><div><span>Hidden bend</span><div className="nb-settings-buttons" role="group" aria-label="Bend after each hidden sum"><button aria-pressed={!network.linear} onClick={()=>setNetwork(n=>({...n,linear:false}))}>On · tanh</button><button aria-pressed={network.linear} onClick={()=>setNetwork(n=>({...n,linear:true}))}>Off · straight</button></div><small>The output sigmoid stays on.</small></div></div>
      <div className="nb-corner-example"><div><span className="nb-example-kicker">A BOUNDARY YOU CAN BREAK</span><p>Can the same weights separate four corners with the bends off?</p></div><button onClick={loadCorners}>Load four-corner example <span aria-hidden="true">↗</span></button>{assigned&&<p className="nb-example-note">Hand-set weights, never trained. With the current settings, {cornerResults(network).filter(corner=>Number(corner.p>=.5)===corner.target).length} of four target corners match. {network.linear?'The hidden bends are off.':'The hidden bends are on.'} The regions between the targets show this network’s response; matching the corners does not solve every XOR input.</p>}</div>
    </div>
    <details className="nb-inspection"><summary>Open this network: every route and every number <span aria-hidden="true">+</span></summary><div className="nb-inspection-body">        <div className="nb-selected-route" role="group" aria-label="Live network calculation: selected hidden neuron, signed combination, sigmoid output">
          <svg className="nb-wires" viewBox="0 0 600 230" preserveAspectRatio="none" aria-hidden="true"><path d="M170 109H252M349 109H425" stroke="#040713" strokeWidth="15" fill="none"/><path d="M170 109H252" stroke={network.v[selected]>=0?'#aac4f5':'#eda67b'} strokeWidth={2+Math.min(6,Math.abs(network.v[selected])*1.5)} fill="none"/><path d="M349 109H425" stroke="#c2d5b6" strokeWidth="3" fill="none"/><path d="m237 103 9 6-9 6M410 103l9 6-9 6" stroke="#c3d6d3" fill="none" strokeWidth="2"/></svg>
          <div className="nb-hidden-chamber"><div className="nb-chamber-title">Selected h{hidden}</div><div className="nb-hidden-core"><span className="nb-input-coordinates"><span>x {format(point[0])}</span><span>y {format(point[1])}</span></span><span className="nb-hidden-total">Sum <b>{format(f.z[selected],3)}</b></span><Bend value={f.z[selected]} linear={network.linear}/><output className="nb-hidden-value">{format(f.h[selected],3)}</output><span className="nb-bend-name">{network.linear?'straight':'tanh bend'}</span></div></div>
          <div className="nb-mixer-chamber"><div className="nb-chamber-title">Combine all {network.w.length}</div><div className="nb-mixer-core"><div className="nb-contribution" data-contribution={own}><span>h{hidden} × {format(network.v[selected])}</span><b style={{color:own>=0?'#c0d2f4':'#efbd94'}}>{ownDisplay}</b><small className="nb-contribution-effect">{contributionLabel}</small><i style={{'--nb-fill':`${Math.min(100,Math.abs(own)/4*100)}%`,'--nb-sign':own>=0?'#afc6f0':'#eeb284'} as CSSProperties}/></div><div className="nb-other"><span>rest + bias</span><b>{signed(others)}</b></div><div className="nb-logit"><span>Σ</span><output>{format(f.logit,3)}</output></div></div></div>
          <div className="nb-output-chamber"><div className="nb-chamber-title">Final output</div><div className="nb-output-core"><span className="nb-bend-name">sigmoid bend</span><Bend value={f.logit} output/><output>{Math.round(f.p*100)}<small>%</small></output><span className="nb-output-class">class 1</span></div></div>
        </div>
<Field network={network} point={point} onPoint={setPoint} neuron={selected}/><div className="nb-arithmetic"><p className="nb-detail-kicker">ONE INPUT, ALL THE WAY THROUGH</p><p className="nb-explain-control">{control.hint}</p><dl><div><dt>h{hidden}: multiply, add bias</dt><dd>{format(point[0])} × ({format(network.w[selected][0],3)}) + {format(point[1])} × ({format(network.w[selected][1],3)}) + ({format(network.b[selected],3)}) = <b>{format(f.z[selected],4)}</b></dd></div><div><dt>{network.linear?'Leave the sum straight':'Apply the tanh bend'}</dt><dd>h{hidden} = {network.linear?'':`tanh(${format(f.z[selected],4)}) = `}<b>{format(f.h[selected],4)}</b></dd></div><div><dt>Each hidden signal × its outgoing weight</dt><dd className="nb-all-routes">{f.h.map((h,i)=><span key={i} data-selected={selected===i}>h{i+1}: {format(h,4)} × ({format(network.v[i],4)}) = <b>{signed(contributions[i],4)}</b></span>)}</dd></div><div><dt>Add every route + output bias {format(network.c,4)}</dt><dd>score = <b>{format(f.logit,4)}</b> → sigmoid(score) = <b>{format(f.p,5)}</b></dd></div></dl></div><p className="nb-exact-weights">Exact stored parameters: <code>{JSON.stringify(network)}</code></p><p className="nb-model-note">The output field uses every hidden neuron. The response field isolates h{hidden}; with straight activation, colors clamp outside −1 to +1. Both maps cover x,y ∈ [−1,+1]. Displayed arithmetic is rounded; the model and maps use full precision. Seeded and hand-assigned weights are not trained, and output percentages are not calibrated confidence.</p></div></details>
    </details>
  </div>;
}
