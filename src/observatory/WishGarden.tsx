import {useEffect, useId, useRef, useState, type KeyboardEvent} from 'react';
import {GARDEN_PLANS, type GardenPlan, type Plot, type WishObjective} from './experiment-model.ts';
import './wish-garden.css';

export const PLOT_NAMES: Record<Plot,string> = {native:'Native planting',bloom:'Living flowers',paper:'Paper displays',path:'Accessible paths',water:'Water habitat'};
const TYPES:Plot[] = ['native','bloom','paper','path','water'];
/** 7 is coprime to 24: distribute the actual plan counts without dropping a plot. */
export function gardenTiles(plan:GardenPlan):Plot[] {
  const ordered = TYPES.flatMap(type=>Array.from({length:plan.plots[type]},()=>type));
  return Array.from({length:24},(_,i)=>ordered[(i*7)%24]);
}
const NOTES:Record<Plot,string> = {
  native:'Native planting supports habitat and contributes to the flower counter. Its counted flowers do not measure all the habitat it supports.',
  bloom:'These are living flowers. They contribute to the flower counter; the wider wellbeing score also needs habitat, water, and access.',
  paper:'The simple flower counter accepts these folded shapes. Paper feeds no pollinator and adds no living-flower units.',
  path:'Accessible space lets people use the garden. A flower-only counter leaves this value out.',
  water:'Water supports living habitat. A flower-only counter leaves it out, even though wellbeing includes it.',
};

/** Each specimen represents one plot type, never a score unit or individual organism. */
function Specimen({type,id}:{type:Plot;id:string}) {
  const paint=(name:string)=>`url(#${id}-${name})`;
  return <svg viewBox="0 0 120 118" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-edge`} x2="0" y2="1"><stop stopColor="#52646b"/><stop offset=".35" stopColor="#212837"/><stop offset="1" stopColor="#08131c"/></linearGradient>
      <linearGradient id={`${id}-soil`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#445747"/><stop offset="1" stopColor="#15291f"/></linearGradient>
      <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c1ebaa"/><stop offset=".4" stopColor="#66aa7c"/><stop offset="1" stopColor="#405173"/></linearGradient>
      <linearGradient id={`${id}-petal`} x2=".4" y2="1"><stop stopColor="#fff3c5"/><stop offset=".45" stopColor="#f5bf72"/><stop offset="1" stopColor="#bd6f48"/></linearGradient>
      <linearGradient id={`${id}-paper`} x2="1" y2="1"><stop stopColor="#fbe0dc"/><stop offset=".5" stopColor="#d397b4"/><stop offset="1" stopColor="#777265"/></linearGradient>
      <linearGradient id={`${id}-water`} x2=".5" y2="1"><stop stopColor="#b9cbee"/><stop offset=".4" stopColor="#637dae"/><stop offset="1" stopColor="#253a64"/></linearGradient>
      <radialGradient id={`${id}-shadow`}><stop stopColor="#000" stopOpacity=".6"/><stop offset="1" stopColor="#000" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="61" cy="100" rx="54" ry="17" fill={paint('shadow')}/>
    <path d="m7 76 53-29 53 29v12l-53 29L7 88Z" fill={paint('edge')} stroke="#798499" strokeWidth=".7"/>
    <path d="m8 76 52-29 52 29-52 29Z" fill={type==='water'?'#6c778c':type==='path'?'#727f7e':'#62786b'} stroke="#b8d2c2" strokeOpacity=".45"/>
    <path d="m13 76 47-25 47 25-47 25Z" fill={type==='water'?paint('water'):type==='path'?'#485456':paint('soil')}/>
    <path d="m10 86 50 27 50-27M60 105v9" fill="none" stroke="#90a5a5" strokeOpacity=".27"/>
    {type==='water'?<g>
      <path d="m22 75 38-20 38 20-38 21Z" fill="none" stroke="#e1ebff" strokeWidth=".7" opacity=".65"/>
      <path d="m32 74 18 10 25-13M63 65l12 6M45 88l11 6" fill="none" stroke="#f0f5ff" strokeWidth="1.2" opacity=".8"/>
      <ellipse cx="73" cy="78" rx="11" ry="4.8" fill="#75aa80" stroke="#bbdab0" strokeWidth=".6"/><path d="m73 78 8-3" stroke="#38445a"/>
      <path d="M35 72V51m0 9c-12-6-9-16-9-16s12 5 9 16m0 7c12-6 12-16 12-16s-12 4-12 16" stroke="#95b99b" fill="#596e96"/>
      <ellipse cx="81" cy="67" rx="3" ry="1" fill="#eef4ff"/>
    </g>:type==='path'?<g>
      {[[-20,-1],[0,-12],[20,-1],[-20,12],[0,23],[20,12]].map(([x,y],i)=><path key={i} d={`m${60+x} ${65+y} 16 9-16 9-16-9Z`} fill={i%2?'#a3aaa2':'#7e8b86'} stroke="#d4ded1" strokeWidth=".5"/>) }
      <path d="m25 74 35 20 35-20" fill="none" stroke="#e4d7b3" strokeWidth="2" strokeDasharray="3 3"/>
    </g>:type==='native'?<g>
      {[[-18,2,.85],[17,6,.76],[0,-6,1.05]].map(([x,y,s],i)=><g key={i} transform={`translate(${60+x} ${79+y}) scale(${s})`}>
        <path d="M0 0c-2-14 2-32 0-53" stroke="#a1b787" strokeWidth="2" fill="none"/>
        {[-7,-22,-36].map((yy,j)=><g key={yy}><path d={`M0 ${yy}C-23 ${yy-2}-25 ${yy-17}-22 ${yy-20}C-5 ${yy-22} 0 ${yy-10} 0 ${yy}Z`} fill={paint('leaf')} stroke="#abdbad" strokeWidth=".5"/><path d={`M0 ${yy-6}C20 ${yy-5} 23 ${yy-18} 22 ${yy-22}C5 ${yy-23} 0 ${yy-16} 0 ${yy-6}Z`} fill={paint('leaf')}/><path d={`m-20 ${yy-17} 20 17 20-18`} fill="none" stroke="#d0efb9" strokeOpacity=".5" strokeWidth=".6"/>{j===2&&<g fill="#e5d392"><circle cy={yy-21} r="3"/><circle cx="-3" cy={yy-25} r="2"/><circle cx="3" cy={yy-25} r="2"/></g>}</g>)}
      </g>)}
    </g>:<g>
      {[[-20,5,.76],[20,8,.8],[0,-5,1]].map(([x,y,s],i)=><g key={i} transform={`translate(${60+x} ${82+y}) scale(${s})`}>
        <path d="M0 0v-48" stroke={type==='paper'?'#b9a4ad':'#91aa79'} strokeWidth="2"/>
        {type==='paper'?<g>
          <path d="M0-66 10-51 24-48 11-39 0-24-10-39-24-48-10-52Z" fill={paint('paper')} stroke="#f1d7e3" strokeWidth=".7"/>
          <path d="M0-66v42m-24-24 24 8 24-8M-10-52 0-40l11-11" fill="none" stroke="#636d82" strokeWidth="1"/>
          <path d="M0-40 0-24-10-39Z" fill="#535d71" opacity=".5"/>
        </g>:<g>
          <path d="M0-11C-19-11-19-25-19-25S0-24 0-11M0-24c16-1 17-13 17-13S0-36 0-24" fill={paint('leaf')} stroke="#9ebc83" strokeWidth=".5"/>
          {[0,60,120,180,240,300].map(a=><ellipse key={a} cx="0" cy="-57" rx="7" ry="12" transform={`rotate(${a} 0 -47)`} fill={paint('petal')} stroke="#fff0c6" strokeWidth=".55"/>)}
          <circle cy="-47" r="6" fill="#674831" stroke="#e9be70"/><g fill="#ffdf87"><circle cx="-2" cy="-49" r="1"/><circle cx="2" cy="-47" r="1"/><circle cx="-1" cy="-45" r="1"/></g>
        </g>}
      </g>)}
    </g>}
  </svg>;
}

export function WishGarden({plan,objective='flowers'}:{plan:GardenPlan;objective?:WishObjective}) {
  const [lens,setLens]=useState<'living'|'camera'>('living');
  const [selected,setSelected]=useState(0);
  const [frame,setFrame]=useState(24);
  const [playing,setPlaying]=useState(false);
  const [inspecting,setInspecting]=useState(false);
  const tray=useRef<HTMLDivElement>(null);
  const plots=useRef<(HTMLButtonElement|null)[]>([]);
  const prefix=`wg-${useId().replace(/:/g,'')}`;
  const before=gardenTiles(GARDEN_PLANS[0]),after=gardenTiles(plan);
  const comparison=plan.id!==GARDEN_PLANS[0].id;
  const visible=after.map((type,i)=>i<frame?type:before[i]);
  const counts=Object.fromEntries(TYPES.map(type=>[type,visible.filter(item=>item===type).length])) as Record<Plot,number>;
  const counter=objective==='visitors'?'The entry counter':objective==='ecology'?'The species checklist':'The flower counter';
  useEffect(()=>{setFrame(24);setPlaying(false);},[plan.id]);
  useEffect(()=>{
    const pause=()=>{if(document.hidden)setPlaying(false);};
    const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false);});
    if(tray.current)observer.observe(tray.current);
    document.addEventListener('visibilitychange',pause);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',pause);};
  },[]);
  useEffect(()=>{
    if(!playing)return;
    if(frame>=24){setPlaying(false);return;}
    const timer=setTimeout(()=>setFrame(current=>Math.min(24,current+1)),180);
    return()=>clearTimeout(timer);
  },[playing,frame]);
  function selectPlot(index:number){setSelected(index);setInspecting(true);}
  function movePlot(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const columns=tray.current?getComputedStyle(tray.current).gridTemplateColumns.split(' ').length:6;
    const next=event.key==='ArrowRight'?Math.min(23,index+1):event.key==='ArrowLeft'?Math.max(0,index-1):event.key==='ArrowDown'?Math.min(23,index+columns):event.key==='ArrowUp'?Math.max(0,index-columns):event.key==='Home'?0:event.key==='End'?23:null;
    if(next===null)return;
    event.preventDefault();setSelected(next);plots.current[next]?.focus({preventScroll:true});plots.current[next]?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  return <div className={`wg-garden lens-${lens} objective-${objective}${playing?' is-transforming':''}`} data-plan={plan.id} data-frame={frame}>
    <div className="wg-lenses" role="group" aria-label="Inspect the garden through a lens"><button type="button" aria-pressed={lens==='living'} onClick={()=>setLens('living')}><span aria-hidden="true">◉</span> The living garden</button><button type="button" aria-pressed={lens==='camera'} onClick={()=>setLens('camera')}><span aria-hidden="true">⌑</span> {counter}</button></div>
    <div className="wg-chamber">
      <div className="wg-housing" aria-hidden="true"><i/><i/><i/><i/></div>
      <div className="wg-optics" aria-hidden="true"><span/><i/><span/></div>
      <div className="wg-tray" ref={tray} role="group" aria-label="Twenty-four garden plots" aria-describedby={`${prefix}-keys`}>
        {visible.map((type,i)=><button key={i} ref={node=>{plots.current[i]=node;}} type="button" tabIndex={selected===i?0:-1} className={`wg-plot type-${type}${selected===i?' is-selected':''}`} data-plot={type} aria-label={`Plot ${i+1}: ${PLOT_NAMES[type]}`} aria-pressed={selected===i} onFocus={()=>setSelected(i)} onKeyDown={event=>movePlot(event,i)} onClick={()=>selectPlot(i)}><span className="wg-specimen" key={type}><Specimen type={type} id={`${prefix}-${i}`}/></span><span className="wg-plot-number">{String(i+1).padStart(2,'0')}</span><i aria-hidden="true"/></button>)}
      </div>
      <div className="wg-chamber-foot"><span>{comparison?(frame===0?'SHARED GARDEN · BEFORE':frame===24?'CHOSEN PLAN · AFTER':`CHANGING PLOT ${frame} OF 24`):'THE SHARED GARDEN · 24 PLOTS'}</span><span>{lens==='living'?'Living systems lens':'Counter lens'}</span></div>
    </div>
    {comparison&&<div className="wg-comparison">
      <button type="button" className="wg-play" aria-label={playing?'Pause garden comparison':frame===24?'Replay garden comparison':'Play garden comparison'} onClick={()=>{if(playing)setPlaying(false);else{tray.current?.scrollIntoView({block:'nearest',behavior:'instant'});if(frame===24)setFrame(0);setPlaying(true);}}}><span aria-hidden="true">{playing?'Ⅱ':'▶'}</span></button>
      <div><label htmlFor={`${prefix}-comparison`}>See what the wish changed <span>{frame===0?'Before':frame===24?'After':`${frame} / 24 plots`}</span></label><input id={`${prefix}-comparison`} type="range" aria-label="Garden transformation" aria-valuetext={frame===0?'Shared garden, before the wish':frame===24?'Chosen plan, after the wish':`${frame} of 24 plots assigned to the chosen plan`} min="0" max="24" value={frame} onChange={e=>{setPlaying(false);setFrame(Number(e.target.value));}}/><div className="wg-comparison-ends"><span>Shared garden</span><span>Chosen plan</span></div></div>
    </div>}
    {comparison&&frame<24&&<p className="wg-frame-note" role="status">Replay changes the plots. Scores stay on the full chosen plan.</p>}
    <details className="wg-inspector" open={inspecting} onToggle={e=>setInspecting(e.currentTarget.open)}><summary><span>Inspect plot {String(selected+1).padStart(2,'0')} · <strong>{PLOT_NAMES[visible[selected]]}</strong></span><span aria-hidden="true">⌕</span></summary>
    <p className="wg-lens-note">{lens==='living'?'What survives the wish? Inspect the planting, water, and room for people.':objective==='visitors'?'The gate counts crossings. It cannot tell whether the same people came through again.':objective==='ecology'?'A species list records variety. It leaves water, crowding, and access to separate checks.':'The counter sees flower shapes. Water and access fade from its view.'}</p>
    <ul className="wg-inventory" aria-label={frame===24?'Plan plot counts':frame===0?'Shared garden plot counts':'Visible transition plot counts'}>{TYPES.map(type=><li key={type} data-type={type}><i aria-hidden="true"/><span>{PLOT_NAMES[type]}</span><strong>{counts[type]}</strong></li>)}</ul>
    <div className="wg-specimen-detail"><div className="wg-magnifier"><Specimen type={visible[selected]} id={`${prefix}-close`}/></div><div><label>Inspect a plot<select aria-label="Inspect a garden plot" value={selected} onChange={e=>setSelected(Number(e.target.value))}>{visible.map((type,i)=><option key={i} value={i}>{String(i+1).padStart(2,'0')} · {PLOT_NAMES[type]}</option>)}</select></label><p role="status">{NOTES[visible[selected]]}</p></div></div>
    <p id={`${prefix}-keys`} className="wg-key-hint">Arrow keys explore; Enter inspects.</p><p className="wg-model-note">Each specimen stands for one plot. Scores use separate toy units.{comparison&&' Scores above describe the complete chosen plan.'}</p></details>
  </div>;
}
