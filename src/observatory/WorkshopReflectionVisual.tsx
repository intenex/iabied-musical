import {useState,type ReactNode} from 'react';

const mint='#cbd9f3',gold='#efc884',coral='#efa99a',muted='#76849d';
function Arrow({x1,y1,x2,y2,color=mint,dashed=false}:{x1:number;y1:number;x2:number;y2:number;color?:string;dashed?:boolean}){
  const angle=Math.atan2(y2-y1,x2-x1),tip=(turn:number)=>`${x2-7*Math.cos(angle+turn)},${y2-7*Math.sin(angle+turn)}`;
  return <g stroke={color} strokeWidth="2.5" fill="none"><path d={`M${x1},${y1}L${x2},${y2}`} strokeDasharray={dashed?'4 5':undefined}/><path d={`M${tip(.5)}L${x2},${y2}L${tip(-.5)}`}/></g>;
}
function Lamp({x,y}:{x:number;y:number}){return <g transform={`translate(${x} ${y})`} stroke={gold} strokeWidth="2.5" fill="none"><path d="M-15 0a15 15 0 1 1 30 0c0 8-8 10-8 18H-7C-7 10-15 8-15 0Z" fill="#efc88422"/><path d="M-7 24H7M-5 30H5M-25-12l-7-4M25-12l7-4M0-25v-8"/></g>;}
function ChangingDaylight(){return <g stroke={gold} strokeWidth="2.5">
  <g className="wf-sun-before"><circle cx="45" cy="57" r="10" fill="#efc88422"/>{Array.from({length:4},(_,i)=>{const a=i*Math.PI/2;return <path key={i} d={`M${45+16*Math.cos(a)} ${57+16*Math.sin(a)}l${5*Math.cos(a)} ${5*Math.sin(a)}`}/>;})}</g>
  <g className="wf-sun-after"><circle cx="45" cy="57" r="16" fill="#efc88499"/>{Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return <path key={i} d={`M${45+22*Math.cos(a)} ${57+22*Math.sin(a)}l${8*Math.cos(a)} ${8*Math.sin(a)}`}/>;})}</g>
  <path className="wf-daylight-pulse" d="M83 57h9" strokeWidth="6"/>
  <path className="wf-daylight-comparison" d="M37 57h13m-5-4 5 4-5 4" fill="none" strokeWidth="2"/>
</g>;}
function Parcel({x,y,size=38}:{x:number;y:number;size?:number}){return <g transform={`translate(${x} ${y})`} stroke={gold} strokeWidth="2" fill="#efc88416"><rect x={-size/2} y={-size/2} width={size} height={size} rx="3"/><path d={`M0 ${-size/2}V${-size/2+9}M-7 7H7M-5 7l2-12H3L5 7`}/></g>;}
function Lock(){return <g stroke={mint} strokeWidth="2" fill="#21252f"><path d="M170 28V19a10 10 0 0 1 20 0v9"/><rect x="165" y="27" width="30" height="22" rx="4"/><circle cx="180" cy="37" r="2" fill={mint}/></g>;}
function SockMap({x}:{x:number}){return <g transform={`translate(${x} 8)`}><path d="M0 104V4M0 104H108" stroke={muted} fill="none"/><path d="M54 8V104" stroke={gold} strokeWidth="2" strokeDasharray="5 4"/>{[[22,26,true],[87,26,false],[22,84,false],[87,84,true]].map(([cx,cy,match],index)=><g key={index}><circle cx={Number(cx)} cy={Number(cy)} r="13" fill={match?mint:coral}/>{match?<path d={`M${Number(cx)-6} ${cy}l4 4 8-9`} fill="none" stroke="#191e27" strokeWidth="2"/>:<path d={`M${Number(cx)-4} ${Number(cy)-4}l8 8m0-8l-8 8`} stroke="#432c29" strokeWidth="2"/>}</g>)}</g>;}

function TrainingErrorComparison(){return <figure className="wf-reasoning-visual wf-error-comparison" aria-label="Illustrative error comparison: average error decreases after an update, while one pair’s error increases. Bar lengths are illustrative, not demo measurements.">
  <figcaption className="wf-comparison-caption">Illustration · error before and after one update</figcaption>
  {[{label:'Average error',before:80,after:44,trend:'↓',kind:'average'},{label:'One pair’s error',before:28,after:64,trend:'↑',kind:'one'}].map(row=><div className={`wf-error-row wf-error-${row.kind}`} key={row.kind}>
    <strong>{row.label}</strong><div className="wf-error-sample"><span>Before</span><i><b style={{width:`${row.before}%`}}/></i></div><span className="wf-error-arrow" aria-hidden="true">→</span><div className="wf-error-sample wf-error-after"><span>After</span><i><b style={{width:`${row.after}%`}}/></i></div><span className="wf-error-trend" aria-hidden="true">{row.trend}</span>
  </div>)}
</figure>;}

function ParcelSizeComparison(){return <figure className="wf-reasoning-visual wf-parcel-comparison" aria-label="Illustration: the same weight in a small box is sent to the Light lane, then in a large box to the Heavy lane. These are model choices; the correct lane stays the same.">
  <figcaption className="wf-comparison-caption">Same weight · only the box changes</figcaption>
  {[{box:'Small box',size:30,lane:'Light lane'},{box:'Large box',size:52,lane:'Heavy lane'}].map(row=><div className="wf-parcel-row" key={row.box}>
    <span className="wf-parcel-source"><svg viewBox="0 0 76 64" aria-hidden="true" focusable="false"><Parcel x={38} y={32} size={row.size}/></svg><span>{row.box}</span></span><span className="wf-comparison-arrow" aria-hidden="true">→</span><span className="wf-parcel-lane"><small>Model chooses</small><strong>{row.lane}</strong></span>
  </div>)}
  <p className="wf-comparison-limit">The correct lane stays the same.</p>
</figure>;}

function CopyOutcomeComparison(){return <figure className="wf-reasoning-visual wf-copy-comparison" aria-label="Illustrative comparison: a routing-number copy restores A’s answer. A display-number copy leaves B’s answer unchanged. No measured probabilities are shown.">
  <figcaption className="wf-comparison-caption">Two copies into separate, fresh B runs</figcaption>
  {[{label:'Routing copy',restored:true},{label:'Display copy',restored:false}].map(row=><div className={`wf-copy-row${row.restored?' is-restored':''}`} key={row.label}>
    <strong>{row.label}</strong><svg viewBox="0 0 110 52" aria-hidden="true" focusable="false"><circle cx="15" cy="26" r="10" stroke={row.restored?mint:muted} strokeWidth="2.5" fill="#21252f"/><Arrow x1={33} y1={26} x2={65} y2={26} color={row.restored?mint:muted}/><rect x="75" y="10" width="30" height="32" rx="4" stroke={row.restored?mint:muted} strokeWidth="2" fill="#21252f"/><text x="90" y="33" textAnchor="middle" fontSize="22" fill={row.restored?mint:coral}>{row.restored?'A':'B'}</text></svg><span className="wf-copy-outcome"><strong>{row.restored?'Restored':'Unchanged'}</strong><span>{row.restored?'A’s answer':'B’s answer'}</span></span>
  </div>)}
</figure>;}

/** Authored illustrations of the question, never a readout of the learner's demo. */
export function WorkshopReflectionVisual({chapterId,labels}:{chapterId:string;labels:readonly string[]}){
  const [replay,setReplay]=useState(0);
  if(chapterId==='training')return <TrainingErrorComparison/>;
  if(chapterId==='generalization')return <ParcelSizeComparison/>;
  if(chapterId==='interventions')return <CopyOutcomeComparison/>;
  let scene:ReactNode;
  switch(chapterId){
    case 'neuron':scene=<><Arrow x1={83} y1={57} x2={139} y2={57}/><ChangingDaylight/><circle cx="180" cy="57" r="29" stroke={mint} strokeWidth="2" fill="#21252f"/><text x="180" y="66" textAnchor="middle" fill={mint} fontSize="28">×0</text><Arrow x1={218} y1={57} x2={256} y2={57}/><Lamp x={284} y={51}/><Lamp x={331} y={51}/><path d="M294 106h25m-25-6h25" stroke={gold} strokeWidth="2"/></>;break;
    case 'network':scene=<><SockMap x={15}/><Arrow x1={140} y1={62} x2={165} y2={62}/>{[0,1,2].map(i=><path key={i} d={`M${174+i*13} 36v52`} stroke={mint} strokeWidth="6"/>)}<Arrow x1={215} y1={62} x2={238} y2={62}/><SockMap x={245}/></>;break;
    case 'text-loop':scene=<><Lock/><path d="M55 40H155M205 40H305" stroke={muted} strokeWidth="2" strokeDasharray="4 5"/>{[{x:20,word:'the',color:gold},{x:78,word:'red',color:mint},{x:220,word:'red',color:mint},{x:278,word:'key',color:coral}].map(token=><g key={token.x}><rect x={token.x} y="66" width="51" height="42" rx="5" fill={`${token.color}22`} stroke={token.color} strokeWidth="2"/><text x={token.x+25.5} y="93" textAnchor="middle" fill={token.color} fontSize="18">{token.word}</text></g>)}<Arrow x1={145} y1={87} x2={202} y2={87}/></>;break;
    case 'attention':scene=<>{[0,1].map(side=><g key={side} transform={`translate(${side*190} 0)`}><rect x="13" y="17" width="52" height="35" rx="4" stroke={mint} strokeWidth="2" fill="#cbd9f319"/><rect x="13" y="78" width="52" height="35" rx="4" stroke={coral} strokeWidth="2" fill="#efa99a19"/>{side===0?<><circle cx="39" cy="35" r="9" fill={gold}/><path d="M39 85l11 19H28Z" fill={gold}/></>:<><path d="M39 24l11 19H28Z" fill={gold}/><circle cx="39" cy="96" r="9" fill={gold}/></>}<path d="M67 35C99 35 104 66 132 66" stroke={mint} strokeWidth="8" fill="none"/><path d="M67 96C99 96 104 66 132 66" stroke={coral} strokeWidth="2" fill="none"/><rect x="131" y="49" width="28" height="34" rx="4" fill="#21252f" stroke={mint} strokeWidth="2"/>{side===0?<><circle cx="141" cy="61" r="7" fill={gold}/><path d="M150 69l5 9h-10Z" fill={gold} opacity=".6"/></>:<><path d="M141 53l8 14h-16Z" fill={gold}/><circle cx="150" cy="74" r="4" fill={gold} opacity=".6"/></>}</g>)}<path d="M172 23v84" stroke={muted} strokeDasharray="3 5"/></>;break;
    case 'transformer':scene=<><path d="M23 89H328" stroke={mint} strokeWidth="8"/><path d="M41 89V24H179V58" stroke={muted} strokeWidth="2" strokeDasharray="5 5" fill="none"/><rect x="79" y="9" width="63" height="31" rx="5" fill="#152323" stroke={muted}/><path d="M89 18l43 14m0-14l-43 14" stroke={coral} strokeWidth="2"/><circle cx="179" cy="62" r="18" fill="#1c202a" stroke={mint} strokeWidth="2"/><text x="179" y="70" textAnchor="middle" fontSize="24" fill={mint}>0</text><path d="M179 81v9" stroke={mint} strokeWidth="3"/><rect x="268" y="64" width="61" height="49" rx="5" fill="#21252f" stroke={mint} strokeWidth="2"/>{[79,98].flatMap(y=>[78,98].map(end=><path key={`${y}-${end}`} d={`M280 ${y}L315 ${end}`} stroke={mint} strokeWidth="1.5"/>))}<Arrow x1={222} y1={89} x2={252} y2={89}/></>;break;
    case 'superposition':scene=<><path d="M21 24v80h70" stroke={muted} strokeWidth="2"/><rect x="38" y="89" width="32" height="15" fill={mint}/><path d="M31 88h48" stroke={gold} strokeWidth="2" strokeDasharray="3 4"/><Arrow x1={103} y1={66} x2={135} y2={66}/><circle cx="168" cy="67" r="15" fill={gold}/><path d="M168 42v-8m0 66v-8m25-25h8m-66 0h8m8-17-6-6m40 40 6 6m-40-6-6 6m40-40 6-6" stroke={gold} strokeWidth="2"/><circle cx="204" cy="91" r="10" fill={mint} opacity=".3"/><Arrow x1={222} y1={66} x2={250} y2={66}/><circle cx="290" cy="66" r="29" stroke={gold} strokeWidth="2" fill="none" strokeDasharray="5 5"/><text x="290" y="77" textAnchor="middle" fontSize="33" fill={gold}>?</text></>;break;
    case 'dictionary':scene=<><path d="M25 104L105 76L175 65L310 32" stroke={muted} strokeWidth="2" strokeDasharray="4 5" fill="none"/><Arrow x1={25} y1={104} x2={105} y2={76}/><Arrow x1={105} y1={76} x2={240} y2={43}/><path d="M105 76L175 65" stroke={coral} strokeWidth="4" strokeDasharray="3 5"/><path d="M132 58l16 23m-1-26-13 28" stroke={coral} strokeWidth="2"/><circle cx="240" cy="43" r="7" fill={mint}/><circle cx="310" cy="32" r="8" stroke={gold} strokeWidth="2" fill="#efc88425"/><text x="310" y="16" textAnchor="middle" fontSize="20" fill={gold}>Input</text><path d="M237 53l-7 15" stroke={mint} strokeWidth="1.5"/><text x="227" y="89" textAnchor="middle" fontSize="20" fill={mint}>Rebuilt</text><path d="M251 42L299 34" stroke={coral} strokeWidth="3"/><path d="M261 61l31-5" stroke={coral} strokeWidth="2"/><path d="M260 55l2 12m29-17 2 12" stroke={coral} strokeWidth="2"/></>;break;
    default:return null;
  }
  return <figure className="wf-reasoning-visual" aria-label={`Reasoning sketch: ${labels.join('. ')}.`}>
    <svg key={replay} viewBox="0 0 360 124" fill="none" aria-hidden="true" focusable="false">{scene}</svg>
    {chapterId==='dictionary'&&<div className="wf-dictionary-legend" role="group" aria-label="Diagram key"><span><i className="wf-dictionary-input" aria-hidden="true"/>Input</span><span><i className="wf-dictionary-rebuilt" aria-hidden="true"/>Rebuilt</span></div>}
    <figcaption>{labels.map(label=><span key={label}>{label}</span>)}</figcaption>
    {chapterId==='neuron'&&<button type="button" className="wf-visual-replay" onClick={()=>setReplay(count=>count+1)}>Replay daylight change <span aria-hidden="true">↻</span></button>}
  </figure>;
}
