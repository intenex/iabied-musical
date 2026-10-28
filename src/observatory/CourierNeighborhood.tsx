import {useId,useState} from 'react';
import type {Cell} from './argument-courier-model.ts';
import './courier-neighborhood.css';

type NeighborhoodModel={path:Cell[];targetKind:string;closed:boolean;reached:boolean};
type Props={model:NeighborhoodModel;progress:number;complete:boolean;hasRun:boolean};

// This is the same 7 × 5 world as the model. The scenery never chooses a route.
const position=([x,y]:Cell):readonly [number,number]=>[64+x*66,90+y*78];
const wallCells:Cell[]=[[1,2],[3,0],[3,1],[3,3],[3,4]];
const blocked=([x,y]:Cell)=>wallCells.some(([wx,wy])=>x===wx&&y===wy);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

function Dinner({id,transform}:{id:string;transform:string}) {
  return <g className="ao-parcel ao-dinner" transform={transform}>
    <ellipse className="an-dinner-shadow" cy="9" rx="18" ry="5"/>
    <path className="an-dinner-bag" d="M-16-7H16L19 8H-19Z"/>
    <path className="an-dinner-lid" d="M-20-7H20M-13-9q0-13 13-13T13-9Z"/>
    <path className="an-dinner-handle" d="M-4-23h8M-8-3H8"/>
    <path className="an-steam" d="M-8-27q-4-4 0-8M2-28q-4-4 0-8"/>
    <title>{id}</title>
  </g>;
}

/** A literal dinner delivery, with the exact calculated grid available on demand. */
export function CourierNeighborhood({model,progress,complete,hasRun}:Props) {
  const [grid,setGrid]=useState(false);
  const seed=useId().replace(/:/g,'');
  const floor=`${seed}-floor`,room=`${seed}-room`,street=`${seed}-street`,glow=`${seed}-glow`;
  // Reserve the end of a successful run for the handoff. It uses the same
  // progress clock as walking, so pause, hidden tabs and reduced motion agree.
  const walking=model.reached?Math.min(1,progress/.82):progress;
  const handoff=model.reached?Math.max(0,Math.min(1,(progress-.82)/.18)):0;
  const segment=walking*(model.path.length-1),index=Math.min(model.path.length-1,Math.floor(segment));
  const a=position(model.path[index]),b=position(model.path[Math.min(model.path.length-1,index+1)]),fraction=segment-index;
  const courier=[mix(a[0],b[0],fraction),mix(a[1],b[1],fraction)];
  const destination=model.targetKind==='people'?[564,104]:[560,385];
  const meal=[mix(courier[0]+17,destination[0],handoff),mix(courier[1]-25,destination[1],handoff)-Math.sin(handoff*Math.PI)*19];
  const delivered=complete&&model.reached&&model.targetKind==='people';
  const counted=complete&&model.reached&&model.targetKind==='points';
  const path=model.path.map(c=>position(c).join(',')).join(' ');
  // Grid edges take equal time, but their drawn lengths differ. Reveal the
  // trail by travelled pixels so it meets the courier at every corner.
  let routeDistance=0,travelledDistance=0;
  for(let edge=1;edge<model.path.length;edge++){
    const from=position(model.path[edge-1]),to=position(model.path[edge]);
    const length=Math.hypot(to[0]-from[0],to[1]-from[1]);
    routeDistance+=length;travelledDistance+=length*Math.max(0,Math.min(1,segment-(edge-1)));
  }
  const trailProgress=routeDistance?travelledDistance/routeDistance:0;
  const description=`An invented delivery neighborhood. A courier carries a hot dinner. A family sits at ${delivered?'a full':'an empty'} table in the open house at the upper right. The point counter is at the lower right. A short wall blocks the direct route; a long wall has one ${model.closed?'closed':'open'} gate. Its instruction is to take dinner to ${model.targetKind==='people'?'the family':'the point counter'}. ${complete?delivered?'Dinner is on the family table.':counted?'Dinner is on the counter. The family is still waiting.':'The courier has stopped before the obstacle.':hasRun?'Follow the courier and the dinner along the calculated route.':'The courier is ready to leave.'}`;

  return <>
    <svg className="ao-neighborhood" viewBox="0 0 656 470" role="img" aria-label={description} data-grid={grid} data-delivered={delivered} data-counted={counted} data-handoff={handoff>0}>
      <defs>
        <linearGradient id={floor} x2="0" y2="1"><stop stopColor="#1e232d"/><stop offset="1" stopColor="#151a23"/></linearGradient>
        <linearGradient id={room} x2="0" y2="1"><stop stopColor="#ead3a4"/><stop offset="1" stopColor="#bc9470"/></linearGradient>
        <linearGradient id={street} x2="0" y2="1"><stop stopColor="#43525b"/><stop offset="1" stopColor="#363f4f"/></linearGradient>
        <radialGradient id={glow}><stop stopColor="#f5d89c" stopOpacity=".25"/><stop offset="1" stopColor="#f5d89c" stopOpacity="0"/></radialGradient>
      </defs>
      <rect className="an-ground" x="3" y="3" width="650" height="464" rx="19" fill={`url(#${floor})`}/>
      <path className="an-distant-roofs" d="M19 43V31l26-15 26 15v12m18 0V21l31-17 31 17v22m21 0V27l30-17 30 17v16m91 0V24l27-16 27 16v19m19 0V30l29-17 29 17v13"/>
      <g className="an-gardens"><path d="M28 104h177M29 401h167M322 90h80M322 402h80"/><path d="M100 347h84M330 170h70M331 324h69"/></g>
      <path className="an-pavement-edge" d="M64 246V168H196V246H460M460 90V402"/>
      <path className="an-pavement" stroke={`url(#${street})`} d="M64 246V168H196V246H460M460 90V402"/>
      <path className="an-pavement-detail" d="M64 210v-13m48-29h14m45 0h13m12 36v13m133 29h16m48 0h16m51-84v17m0 132v17"/>
      <g className="an-route-grid" aria-hidden="true">
        {Array.from({length:35},(_,n)=>{const c:Cell=[n%7,Math.floor(n/7)],[x,y]=position(c);return <g key={n}><rect x={x-31} y={y-37} width="62" height="74" rx="3" className={blocked(c)?'an-grid-wall':'an-grid-cell'}/><text x={x} y={y+5}>{c.join(',')}</text></g>;})}
      </g>

      <g className="an-short-wall" transform="translate(130 246)">
        <path className="an-wall-shadow" d="M-28-27H28L37-15V38H-18L-28 27Z"/>
        <path className="an-wall-side" d="M26-28 35-37V17L26 28Z"/>
        <rect className="an-wall-face" x="-27" y="-28" width="53" height="56" rx="2"/>
        <path className="an-wall-cap" d="M-27-28-18-37H35L26-28Z"/>
        <path className="an-bricks" d="M-26-10H25M-26 9H25M-9-28v18M9-10V9M-8 9v19"/>
      </g>
      <g className="an-long-wall">
        <path className="an-wall-shadow" d="M247 52H290V207H247ZM247 286H290V446H247Z"/>
        <path className="an-wall-side" d="M271 48 282 38V196l-11 11ZM271 284l11-10v158l-11 11Z"/>
        <path className="an-wall-face" d="M242 48H271V207H242ZM242 284H271V443H242Z"/>
        <path className="an-wall-cap" d="M242 48 253 38H282L271 48ZM242 284l11-10h29l-11 10Z"/>
        <path className="an-bricks" d="M242 78h29m-29 32h29m-29 32h29m-29 32h29m-15-126v30m-9 0v32m12 0v32m-12 0v32m11 0v33M242 315h29m-29 32h29m-29 32h29m-29 32h29m-15-127v31m-9 0v32m12 0v32m-12 0v32m11 0v32"/>
      </g>
      <g className={`ao-gate an-gate ${model.closed?'is-closed':''}`}>
        <path className="an-gate-shadow" d="M257 211h14v70h-14"/>
        <path className="an-gate-post" d="M255 205v14M255 274v14"/>
        <g className="ao-gate-leaf" transform={model.closed?'translate(255 215)':'translate(255 215) rotate(-70)'}>
          <rect x="-4" width="8" height="61" rx="2"/><path d="M-8 9H8M-8 23H8M-8 37H8M-8 51H8"/>
        </g>
        <circle className="an-gate-hinge" cx="255" cy="215" r="5"/>
      </g>
      <g className="an-gate-person" transform="translate(304 308)">
        <ellipse className="an-person-shadow" cy="1" rx="13" ry="4"/>
        <path className="an-person-trousers" d="M-6-22-8 0M4-22 8 0"/>
        <path className="an-gate-coat" d="M-8-40q8-8 16 0l3 21H-11Z"/>
        <circle className="an-skin" cy="-50" r="8"/><path className="an-hair" d="M-8-50q-2-12 7-11 9 0 10 12l-7-3Z"/>
        <path className="an-person-arm" d="M-7-36-17-31-25-35"/>
      </g>

      <g className={`an-family-house ao-destination ao-people ${delivered?'is-reached':''}`}>
        <ellipse cx="553" cy="117" rx="107" ry="111" fill={`url(#${glow})`}/>
        <path className="an-house-shadow" d="M476 167H643L650 186H478Z"/>
        <path className="an-house-roof" d="M473 47 555 5 648 47 640 56 555 18 482 56Z"/>
        <rect className="an-room" x="491" y="47" width="149" height="113" fill={`url(#${room})`}/>
        <path className="an-room-floor" d="M491 141H640V171H477Z"/>
        <path className="an-room-wall" d="M489 48v113m151-113v113M491 160H640"/>
        <path className="an-home-window" d="M547 53h36v27h-36Zm18 0v27m-18-13h36"/>
        <path className="an-pendant" d="M565 39v12m-12 11q12-20 24 0Z"/>
        <g className="an-family" data-waiting={!delivered}>
          <path className="an-chair" d="M501 91v51m0-35h23v35m80-44h24v44m0-51v51"/>
          <path className="an-adult-clothes" d="M507 97q12-12 24 1l6 27h-31Z"/>
          <circle className="an-skin" cx="519" cy="82" r="11"/>
          <path className="an-hair" d="M507 84q-6-19 11-18 15-1 15 15l-7-6-14 3Z"/>
          <path className="an-family-arm" d={delivered?'M524 101 541 112 551 105':'M523 102 536 114 545 114'}/>
          <path className="an-child-clothes" d="M599 104q11-12 22 0v22h-24Z"/>
          <circle className="an-skin" cx="610" cy="91" r="9"/>
          <path className="an-hair" d="M601 90q-3-14 9-13 10 0 11 14l-8-5Z"/>
          <path className="an-family-arm" d={delivered?'M604 106 591 114 581 105':'M604 107 595 115 586 115'}/>
          <path className="an-face" d="M520 83h1m86 9h1"/>
          {delivered?<path className="an-face" d="M517 88q4 4 8-1m82 10q3 3 6-1"/>:<path className="an-face" d="M517 89h6m84 9h5"/>}
        </g>
        <path className="an-table-legs" d="M528 123v32m73-32v32"/>
        <path className="an-table" d="M512 114H615L623 123H505Z"/>
        <ellipse className="an-plate" cx="539" cy="115" rx="13" ry="3"/><ellipse className="an-plate" cx="591" cy="115" rx="11" ry="3"/>
        {delivered&&<g className="an-served-food"><ellipse cx="539" cy="114" rx="8" ry="2"/><ellipse cx="591" cy="114" rx="7" ry="2"/></g>}
        <path className="an-doorstep" d="M444 104H491V115H444Zm6 11h41v9h-41"/>
        <path className="an-doorway" d="M478 50v54H451V62Z"/>
        <circle className="an-porch-light" cx="484" cy="67" r="3"/>
      </g>

      <g className={`an-point-counter ao-destination ao-points ${counted?'is-reached':''}`}>
        <path className="an-counter-shadow" d="M480 432H638l12 13H477Z"/>
        <path className="an-kiosk-back" d="M491 343H634V426H491Z"/>
        <path className="an-kiosk-roof" d="M478 340 493 322H628l17 18Z"/>
        <path className="an-counter-sign" d="M509 332H615V355H509Z"/>
        <text className="an-counter-title" x="562" y="349">POINT COUNTER</text>
        <path className="an-kiosk-post" d="M490 354v74m145-74v74"/>
        <path className="an-counter-desk" d="M487 388H638V405H487Z"/>
        <path className="an-counter-front" d="M497 405H628V434H497Z"/>
        <path className="an-counter-panel" d="M541 412h43v15h-43Z"/>
        <path className="an-counter-display" d="M595 366h28v21h-28Z"/>
        <text className="an-counter-number" x="609" y="381">{counted?'+1':'0'}</text>
        <path className="an-counter-step" d="M444 406h46v12h-46"/>
        <path className="an-counter-receipt" d={counted?'M602 395v16l4-3 4 3 4-3 4 3v-16':'M602 395v5h16v-5'}/>
      </g>

      <polyline points={path} className="ao-courier-route an-planned-route"/>
      <polyline points={path} className="ao-courier-travel an-travelled-route" pathLength="1" strokeDasharray="1" strokeDashoffset={1-trailProgress}/>
      <ellipse cx="64" cy="249" rx="20" ry="8" className="ao-start-position an-start"/>
      <g className="an-courier" transform={`translate(${courier[0]} ${courier[1]})`}>
        <ellipse className="an-person-shadow" cy="1" rx="17" ry="6"/>
        <path className="an-person-trousers" d="M-6-18-8-1M4-18 8-1"/>
        <path className="an-courier-coat" d="M-10-36q11-8 20 0l3 20H-12Z"/>
        <path className="an-courier-bag" d="M-13-34h-7v17h8"/>
        <circle className="an-skin" cy="-46" r="9"/>
        <path className="an-courier-cap" d="M-10-47q0-11 10-11 11 0 11 11H16v4H-10Z"/>
        <path className="an-person-arm" d="M6-32 12-24 22-25"/>
        <path className="an-face" d="M4-46h1"/>
      </g>
      <Dinner id={delivered?'Dinner delivered to the family table':counted?'Dinner left at the point counter':'Hot dinner carried by the courier'} transform={`translate(${meal[0]} ${meal[1]}) scale(.68)`}/>
      {complete&&!model.reached&&<g className="ao-stop an-stop" transform={`translate(${courier[0]+24} ${courier[1]-48})`}><circle r="13"/><path d="M-5 0H5"/></g>}
    </svg>
    <div className="an-scene-caption" aria-hidden="true"><span className={delivered?'is-delivered':''}><i/>Family’s table <b>{delivered?'Dinner is here':'Still waiting'}</b></span><span className={counted?'is-counted':''}><i/>Point counter <b>{counted?'Dinner is here':'Rewards this destination'}</b></span></div>
    <div className="ao-world-key"><span><i className="ao-grey"/>Walls block the way</span><span><i className="ao-blue"/>Gate {model.closed?'closed':'open'}</span><button className="an-grid-toggle" aria-pressed={grid} onClick={()=>setGrid(value=>!value)}>{grid?'Hide route grid':'Show route grid'}</button></div>
  </>;
}
