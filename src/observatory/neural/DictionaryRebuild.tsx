import {useEffect,useId,useMemo,useRef,useState,type CSSProperties} from 'react';
import {type DictionaryModel,type Vec3} from './dictionary-model.ts';
import {dictionaryRebuildTrace,dictionaryRebuildPosition,dictionaryRoomProject,type DictionaryRoomView,type RoomPoint} from './dictionary-rebuild-model.ts';
import {DictionaryGate} from './DictionaryGate.tsx';
import './dictionary-rebuild.css';

const COLORS=['#b5c8eb','#e3b56c','#c2bdb1','#e8a59a','#99b7f0','#c2d28d'];
const fmt=(n:number,d=2)=>(Math.abs(n)<.5*10**-d?0:n).toFixed(d).replace('-','−');
const vec=(v:number[])=>`[${v.map(n=>fmt(n,3)).join(', ')}]`;
const points=(p:RoomPoint[])=>p.map(v=>v.join(',')).join(' ');
const mix=(a:RoomPoint,b:RoomPoint,t:number):RoomPoint=>a.map((n,k)=>n+(b[k]-n)*t) as RoomPoint;
const phase=(progress:number)=>Math.min(8,Math.floor(progress+1e-9));

/** Every moving mark is a projection of the actual three-number decoder sum. */
export function DictionaryRebuild({model,input,sample,selected,onSelect,onSample,training,updates,onGateToggle}:{model:DictionaryModel;input:Vec3;sample:number;selected:number;onSelect:(index:number)=>void;onSample:(index:number)=>void;training:boolean;updates:number;onGateToggle:(open:boolean)=>void}){
  const id=useId(),root=useRef<HTMLDivElement>(null),progressRef=useRef(0);
  const [progress,setProgress]=useState(0),[playing,setPlaying]=useState(false),[omitted,setOmitted]=useState<number|null>(null),[view,setView]=useState<DictionaryRoomView>('left');
  const [gateOpen,setGateOpen]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [compact,setCompact]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width: 600px)').matches);
  const trace=useMemo(()=>dictionaryRebuildTrace(model,input,omitted),[model,input,omitted]);
  const {forward:f,contributions,path,extent,originalError,error:changedError}=trace;
  function moveTo(next:number){progressRef.current=next;setProgress(next);}
  useEffect(()=>{moveTo(updates>0?8:0);setPlaying(false);setOmitted(null);},[model,input,updates]);
  useEffect(()=>{
    const query=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>{setReduced(query.matches);if(query.matches)setPlaying(false);};
    query.addEventListener('change',change);return()=>query.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    const query=window.matchMedia('(max-width: 600px)'),change=()=>setCompact(query.matches);
    query.addEventListener('change',change);return()=>query.removeEventListener('change',change);
  },[]);
  // The animation clock depends only on its run state. Render frames never restart it.
  useEffect(()=>{
    if(!playing)return;
    let frame=0,last=0;
    const tick=(now:number)=>{
      if(!last)last=now;
      const next=Math.min(8,progressRef.current+Math.min(80,now-last)/900);last=now;
      progressRef.current=next;setProgress(next);
      if(next===8)setPlaying(false);else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing]);
  useEffect(()=>{
    const hidden=()=>{if(document.hidden)setPlaying(false);};
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlaying(false);});
    if(root.current)observer.observe(root.current);document.addEventListener('visibilitychange',hidden);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[]);
  const shownProgress=training?8:progress,step=phase(shownProgress),count=Math.max(0,step-2),finished=step===8;
  const current=dictionaryRebuildPosition(path,shownProgress),full=path[6];
  const project=(v:Vec3)=>dictionaryRoomProject(v,extent,view),target=project(input),position=project(current),start=project(path[0]);
  const floor=(v:Vec3)=>project([v[0],-extent,v[2]]),targetFloor=floor(input),currentFloor=floor(current);
  const s=extent,corners:Vec3[]=[[-s,-s,-s],[s,-s,-s],[s,-s,s],[-s,-s,s]],top=corners.map(v=>[v[0],s,v[2]] as Vec3);
  const active=Math.max(0,Math.min(5,Math.ceil(shownProgress-2)-1)),toolExtent=6*Math.max(1,...f.z);
  const title=training?'The learned moves are changing.':finished?omitted===null?'Six moves added. How close did they get?':`One move is missing. The destination changes.`:step<2?'Give it one dot. Watch it rebuild.':shownProgress===2?'Begin at the learned starting point.':`${playing?'Adding':'Added'} move ${active+1}.`;
  const instruction=training?'Training changes both the directions and their strengths. The gold marker shows the current full reconstruction.':step===0?'The white beacon is the input: one position stored as three numbers. The gold marker will try to rebuild that position.':step===1?'The network chooses a strength for each of six learned moves. Zero means that move stays quiet.':shownProgress===2?'Start at the learned offset. Each move adds its direction × its strength to these same three numbers.':finished?omitted===null?'The gold marker is the actual sum of all six moves. The remaining gap is the reconstruction error.':`Move ${omitted!+1} is left out. Every other strength stays fixed, so this reveals exactly what that move contributed.`:omitted===active?`Move ${active+1} is left out: it adds nothing here.`:f.z[active]===0?`Move ${active+1} has strength zero. The marker stays still, then carries on to the next move.`:`Move ${active+1}: follow the colored trail. Its learned direction is multiplied by strength ${fmt(f.z[active])}.`;
  function watch(){if(reduced){setOmitted(null);moveTo(8);setPlaying(false);return;}if(progressRef.current>=8){moveTo(0);setOmitted(null);}setPlaying(true);}
  function advance(){setPlaying(false);moveTo(progressRef.current>=8?0:Math.min(8,Math.floor(progressRef.current)+1));}
  function choose(j:number){setPlaying(false);onSelect(j);moveTo(j+3);}
  function omit(){setPlaying(false);moveTo(8);setOmitted(value=>value===selected?null:selected);}
  return <section className="dr-rebuild" aria-labelledby={`${id}-title`} data-step={step} data-progress={shownProgress} data-playing={playing} data-view={view} data-extent={extent} data-omitted={omitted??'none'} data-input={JSON.stringify(input)} data-strengths={JSON.stringify(f.z)} data-contributions={JSON.stringify(contributions)} data-bias={JSON.stringify(model.decoderBias)} data-original={JSON.stringify(f.reconstructed)} data-current={JSON.stringify(current)} data-rebuilt={JSON.stringify(full)} data-original-error={originalError} data-rebuilt-error={changedError}>
    <div className="dr-header"><div><p className="dl-kicker">THE RECONSTRUCTION ROOM</p><h2 id={`${id}-title`}>Six learned moves. One dot to rebuild.</h2></div><div className="dr-sample"><span>Dot {sample+1} <small>of 96</small></span><button aria-label="Previous rebuild input" disabled={training} onClick={()=>onSample((sample+95)%96)}>←</button><button aria-label="Next rebuild input" disabled={training} onClick={()=>onSample((sample+1)%96)}>→</button></div></div>
    <p className="dr-premise">{updates===0?"These moves start as guesses. Training changes their directions and strengths.":"Each learned block supplies a direction. Its strength says how far to go."}</p>
    <div ref={root} className="dr-room-stage">
      <div className="dr-scene-heading"><span><i className="dr-white-key"/>input to rebuild</span><span><i className="dr-gold-key"/>rebuilt position</span><button disabled={training} aria-label={`View reconstruction room from the ${view==='left'?'right':'left'}`} onClick={()=>{setPlaying(false);setView(v=>v==='left'?'right':'left');}}>Turn the room <span aria-hidden="true">↶</span></button></div>
      <svg className="dr-room" viewBox={compact?'155 8 410 405':'0 0 720 425'} role="img" aria-labelledby={`${id}-room-title ${id}-room-desc`}>
        <title id={`${id}-room-title`}>The input and its real three-dimensional reconstruction</title><desc id={`${id}-room-desc`}>This room draws all three input coordinates: left/right, up/down and depth. White beacon: input {vec(input)}. Gold marker: current sum {vec(current)}. Starting offset {vec(model.decoderBias)}. {count} of six contributions finished. The drawing is a flat projection, so some different positions can overlap; turn the room and inspect all three numbers below. {omitted!==null?`Move ${omitted+1} is omitted.`:''}</desc>
        <defs><radialGradient id={`${id}-floor-light`}><stop stopColor="#a0afcd" stopOpacity=".17"/><stop offset="1" stopColor="#a0afcd" stopOpacity="0"/></radialGradient><radialGradient id={`${id}-target-light`}><stop stopColor="#fff8dc" stopOpacity=".22"/><stop offset="1" stopColor="#fff8dc" stopOpacity="0"/></radialGradient><marker id={`${id}-arrow`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker></defs>
        <ellipse cx="360" cy="310" rx="275" ry="100" fill={`url(#${id}-floor-light)`}/>
        <polygon points={points([project(corners[0]),project(corners[3]),project(top[3]),project(top[0])])} className="dr-room-wall"/>
        <polygon points={points([project(corners[0]),project(corners[1]),project(top[1]),project(top[0])])} className="dr-room-wall dr-room-wall-back"/>
        <polygon points={points(corners.map(project))} className="dr-room-floor"/>
        {[-.5,0,.5].map(k=><g key={k} className="dr-floor-grid"><line x1={project([k*s,-s,-s])[0]} y1={project([k*s,-s,-s])[1]} x2={project([k*s,-s,s])[0]} y2={project([k*s,-s,s])[1]}/><line x1={project([-s,-s,k*s])[0]} y1={project([-s,-s,k*s])[1]} x2={project([s,-s,k*s])[0]} y2={project([s,-s,k*s])[1]}/></g>)}
        {[0,1,2].map(axis=>{const a:Vec3=[0,0,0],b:Vec3=[0,0,0];a[axis]=-s;b[axis]=s;const from=project(a),to=project(b);return <g key={axis} className="dr-room-axis"><line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}/><text x={to[0]+(axis===1?7:view==='left'&&axis===2?-8:8)} y={to[1]+(axis===1?-7:16)} textAnchor={view==='left'&&axis===2?'end':'start'}>{['left / right','up / down','depth'][axis]}</text></g>;})}
        <line x1={target[0]} y1={target[1]} x2={targetFloor[0]} y2={targetFloor[1]} className="dr-target-stem"/>
        <ellipse cx={targetFloor[0]} cy={targetFloor[1]} rx="17" ry="6" className="dr-target-foot"/>
        {path.slice(0,6).map((v,j)=>{const from=project(v),to=project(path[j+1]),amount=Math.max(0,Math.min(1,shownProgress-2-j)),end=mix(from,to,amount);return <g key={j} className="dr-piece" style={{'--dr-color':COLORS[j]} as CSSProperties} data-visible={amount>0} data-selected={selected===j} data-quiet={f.z[j]===0||omitted===j}><line className="dr-trail-preview" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}/>{amount>0&&<line className="dr-trail-added" x1={from[0]} y1={from[1]} x2={end[0]} y2={end[1]} markerEnd={Math.hypot(to[0]-from[0],to[1]-from[1])>14?`url(#${id}-arrow)`:undefined}/>}</g>;})}
        <path d="M0-5 5 0 0 5-5 0Z" transform={`translate(${start.join(',')})`} className="dr-offset-mark"/><text x={start[0]-10} y={start[1]+18} textAnchor="end" className="dr-start-label">start</text>
        <circle cx={target[0]} cy={target[1]} r="37" fill={`url(#${id}-target-light)`}/><circle cx={target[0]} cy={target[1]} r="15" className="dr-target-halo"/><circle cx={target[0]} cy={target[1]} r="7" className="dr-target"/><path d="M0-24v5M0 19v5M-24 0h5M19 0h5" transform={`translate(${target.join(',')})`} className="dr-beacon-rays"/>
        <line x1={position[0]} y1={position[1]} x2={target[0]} y2={target[1]} className="dr-error" data-finished={finished}/>
        <line x1={position[0]} y1={position[1]} x2={currentFloor[0]} y2={currentFloor[1]} className="dr-current-stem"/><ellipse cx={currentFloor[0]} cy={currentFloor[1]} rx="10" ry="3.5" className="dr-current-foot"/>
        <g className="dr-result" transform={`translate(${position.join(',')})`}><path d="M0-12 10-6 10 6 0 12-10 6-10-6Z"/><circle r="4"/><path d="M-16 0h4M12 0h4M0-16v4M0 12v4"/></g>
        <g className="dr-room-note"><text x="35" y="42">THREE NUMBERS, DRAWN AS A PLACE</text><text x="35" y="62">A view of the calculation.</text></g>
        <text x="685" y="401" textAnchor="end" className="dr-view-label">view from the {view} · room half-width {fmt(extent,2)}</text>
      </svg>
      <p className="dr-room-readout"><span>View from the {view}</span><span>Room half-width {fmt(extent,2)}</span></p>
      <div className="dr-scene-caption"><strong>{title}</strong><span>{finished?`This dot’s error: ${fmt(changedError,4)}`:'White = where to land · gold = the growing sum'}</span></div>
      <div className="dr-transport"><button className="dr-play" onClick={playing?()=>setPlaying(false):watch} disabled={training}>{playing?'Pause rebuild':reduced?'Show full rebuild':progress>0&&progress<8?'Resume rebuild':progress===8?'Watch again':'Watch rebuild'}</button><button onClick={advance} disabled={training}>Step {step===8?'again':'→'}</button><span>{training?'Live full reconstruction':`${step+1} / 9 · ${step<1?'Meet the input':step<2?'Read six strengths':shownProgress===2?'Start at the offset':finished?'Compare positions':`${playing?'Adding':'Added'} move ${active+1}`}`}</span></div>
      <div className="dr-block-grid" role="group" aria-label="Choose a rebuilding block">{f.z.map((strength,j)=>{const origin=dictionaryRoomProject([0,0,0],toolExtent,view),unit=dictionaryRoomProject(model.decoder[j],toolExtent,view),actual=dictionaryRoomProject(contributions[j],toolExtent,view);return <button key={j} aria-label={`Select rebuilding block ${j+1}, strength ${fmt(strength,3)}`} aria-pressed={selected===j} onClick={()=>choose(j)} disabled={training} style={{'--dr-color':COLORS[j]} as CSSProperties} data-current={shownProgress>2&&active===j} data-muted={omitted===j}><span className="dr-tool-name">Move {j+1}</span><svg viewBox="0 0 64 48" aria-hidden="true"><path d="M12 24H52M32 8V40" className="dr-tool-grid"/><circle cx="32" cy="24" r="17" className="dr-tool-ring"/><line x1="32" y1="24" x2={32+unit[0]-origin[0]} y2={24+unit[1]-origin[1]} className="dr-tool-unit"/><line x1="32" y1="24" x2={32+actual[0]-origin[0]} y2={24+actual[1]-origin[1]} className="dr-tool-strength"/><circle cx={32+actual[0]-origin[0]} cy={24+actual[1]-origin[1]} r="2.5" className="dr-tool-tip"/></svg><strong>{omitted===j?'left out':strength===0?'quiet':`× ${fmt(strength)}`}</strong><small>{omitted===j?'strength stays fixed':strength===0?'adds nothing':'direction × strength'}</small></button>;})}</div>
    </div>
    <p className="dr-instruction" role="status" aria-live={playing||training?'off':'polite'}>{instruction}</p>
    <div className="dr-intervention"><div><h3 style={{color:COLORS[selected]}}>What happens without move {selected+1}?</h3><p>{f.z[selected]===0?'This move is already quiet on this input. Leaving it out will change nothing.':'Remove only its contribution. Compare where the same reconstruction lands.'}</p></div><button onClick={omit} disabled={training} aria-pressed={omitted===selected} aria-label={omitted===selected?`Restore block ${selected+1}`:`Leave out block ${selected+1}`}>{omitted===selected?`Restore move ${selected+1}`:`Leave out move ${selected+1}`}</button></div>
    {omitted!==null&&<p className="dr-omission-result" role="status">Full rebuild error <b>{fmt(originalError,4)}</b><span aria-hidden="true">→</span>without move {omitted+1} <b>{fmt(changedError,4)}</b><strong>{changedError>originalError+1e-10?'Farther from the input':changedError<originalError-1e-10?'Closer to the input this time':'No change'}</strong></p>}
    <p className="dr-projection-note">All three coordinates shape this room. The view fits the current calculation, so training can change its scale. Compare the numerical error across training; it always uses the same three-coordinate units. Turn the room to reveal depth.</p>
    <details className="dr-exact" onToggle={event=>{if(event.target===event.currentTarget&&event.currentTarget.open)setPlaying(false);}}><summary>Open the exact numbers<small>Input · starting offset · six contributions · full result</small></summary><div className="dr-exact-content"><div className="dr-result-strip"><div><span>Input · left/right, up/down, depth</span><output>{vec(input)}</output></div><div><span>Starting offset · learned decoder bias</span><output>{vec(model.decoderBias)}</output></div><div><span>{finished?'Rebuilt':'Current sum'} · all three numbers</span><output>{vec(current)}</output></div><div><span>Full rebuild · all three numbers</span><output>{vec(f.reconstructed)}</output></div><div><span>Full rebuild · this dot’s mean squared error</span><output>{fmt(originalError,6)}</output></div></div><div className="dr-exact-table" role="table" aria-label="Every actual learned contribution"><div role="row"><span role="columnheader">Block</span><span role="columnheader">Strength</span><span role="columnheader">Learned direction</span><span role="columnheader">Contribution</span></div>{contributions.map((v,j)=><div key={j} role="row" data-omitted={omitted===j}><strong role="rowheader" style={{color:COLORS[j]}}>{j+1}{omitted===j?' · out':''}</strong><span role="cell">{fmt(f.z[j],4)}</span><code role="cell">{vec(model.decoder[j])}</code><code role="cell">{vec(v)}</code></div>)}</div><p>Rebuilt position = learned offset + the six contributions. Each contribution is its decoder direction multiplied by its encoder strength. Numbers are rounded here; the calculation and motion use full precision. The drawing uses a linear projection and a shared scale that stays fixed when one move is left out.</p><p>Leaving a move out changes only the displayed sum. It does not recalculate strengths or change weights. Error is the mean squared difference across all three coordinates. A useful contribution does not establish that a block is one complete concept.</p></div></details>
    <details className="dg-disclosure" onToggle={event=>{if(event.target!==event.currentTarget)return;const open=event.currentTarget.open;setGateOpen(open);setPlaying(false);onGateToggle(open);}}><summary>How does a block choose its strength?<small>Open the encoder · move one input number · cross the zero gate</small></summary>{gateOpen&&<DictionaryGate model={model} input={input} sample={sample} selected={selected} updates={updates}/>}</details>
  </section>;
}
