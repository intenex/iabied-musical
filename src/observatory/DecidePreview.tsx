import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { DECIDE_MAX_STEPS, inspectDecideRequest } from './decide-preview-model.ts';
import './decide-preview.css';

type Proposal = ReturnType<typeof inspectDecideRequest>['proposals'][number];
const SITE_ROUTES = {
  near: { path: 'M188 167 145 146', steps: [[166, 156], [145, 146]] },
  far: { path: 'M188 167 203 146Q223 203 284 184L329 161', steps: [[203, 146], [223, 179], [277, 185], [329, 161]] },
} as const;

/** The feet follow the same authored path that supplies the visible journey dots. */
function JourneyWalker({ site, running, reduced }: { site: keyof typeof SITE_ROUTES; running: boolean; reduced: boolean }) {
  const pathRef=useRef<SVGPathElement>(null);
  const personRef=useRef<SVGGElement>(null);
  const journey=useRef({site,elapsed:2200});
  useEffect(()=>{
    const path=pathRef.current;
    const person=personRef.current;
    if(!path||!person)return;
    if(journey.current.site!==site)journey.current={site,elapsed:2200};
    const length=path.getTotalLength();
    // An unhurried there-and-back illustration, not a travel-time estimate.
    const duration=site==='near'?5600:11200;
    const place=()=>{
      const cycle=journey.current.elapsed%(duration*2+1600);
      const returning=cycle>duration+800;
      const progress=reduced?.5:cycle<=duration?cycle/duration:cycle<=duration+800?1:Math.max(0,1-(cycle-duration-800)/duration);
      const point=path.getPointAtLength(progress*length);
      const next=path.getPointAtLength(Math.min(length,progress*length+1));
      const facing=(next.x>=point.x?1:-1)*(returning?-1:1);
      person.setAttribute('transform',`translate(${point.x} ${point.y}) scale(${facing} 1)`);
      person.dataset.walking=String(!reduced&&(cycle<duration||cycle>duration+800&&cycle<duration*2+800));
    };
    place();
    if(!running)return;
    let frame=0;
    let previous:number|null=null;
    const tick=(now:number)=>{
      if(previous!==null)journey.current.elapsed+=Math.min(now-previous,64);
      previous=now;
      place();
      frame=window.requestAnimationFrame(tick);
    };
    frame=window.requestAnimationFrame(tick);
    return()=>window.cancelAnimationFrame(frame);
  },[site,running,reduced]);
  return <g className="decide-journey-person" aria-hidden="true" data-route={site}>
    <path ref={pathRef} d={SITE_ROUTES[site].path} fill="none" stroke="none"/>
    <g ref={personRef} transform={`translate(${SITE_ROUTES[site].steps[0].join(' ')})`}>
      <ellipse cx="0" cy="1" rx="7" ry="2.5" fill="#071c26" opacity=".65"/>
      <g className="decide-walker-body">
        <path className="decide-walker-back-leg" d="M-1-7-4 0"/>
        <path className="decide-walker-front-leg" d="M1-7 4 0"/>
        <path d="m-4-18 8 0 2 11-10 0Z" fill="#f0c88f" stroke="#f9e1b7" strokeWidth=".7"/>
        <path d="m-4-16-3 7m11-7 4 6" fill="none" stroke="#e3b89a" strokeWidth="2" strokeLinecap="round"/>
        <path d="m-5-17-2 1v8l3 1" fill="#7faaa8" stroke="#c3ded2" strokeWidth=".7"/>
        <circle cx="0" cy="-23" r="3.6" fill="#eac3a1"/>
        <path d="M-3-23q-1-6 5-4l2 3" fill="#3c3a40"/>
        <path d="m3-24 1.5 2H3" fill="#eac3a1"/>
      </g>
    </g>
  </g>;
}

function WaitingFamily() {
  return <g className="decide-waiting-family" aria-hidden="true">
    <ellipse cx="191" cy="183" rx="24" ry="4" fill="#061925" opacity=".65"/>
    <g transform="translate(177 179)">
      <path d="m-2-8-1 8m5-8 1 8" stroke="#c0d7d5" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="m-4-19 8 0 2 12-12 0Z" fill="#a9c6bc" stroke="#d6e5cf" strokeWidth=".8"/>
      <path d="m-4-17-3 9m11-8 9 10" stroke="#dfb493" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <circle cy="-24" r="3.7" fill="#e7bd9c"/>
      <path d="M-4-24q-1-7 5-5l3 5" fill="#414149"/>
    </g>
    <g transform="translate(205 178)">
      <path d="m-2-8-1 8m5-8 1 8" stroke="#96b8c5" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="m-4-19 8 0 1 12-10 0Z" fill="#7f9fb5" stroke="#c0d8e0" strokeWidth=".8"/>
      <path d="m4-16 3 8m-11-8-8 11" stroke="#d8ae8e" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <circle cy="-24" r="3.7" fill="#d8ae8e"/>
      <path d="M-4-25q1-6 6-3l2 5-3-2" fill="#34373d"/>
    </g>
    <g transform="translate(192 184)">
      <path d="m-2-6-1 6m4-6 1 6" stroke="#bbd1d1" strokeWidth="2" strokeLinecap="round"/>
      <path d="m-3-13 6 0 2 8-10 0Z" fill="#dba980" stroke="#f0d3b3" strokeWidth=".7"/>
      <path d="m-3-12-5-6m11 6 5-7" stroke="#e7bd9c" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
      <circle cy="-17" r="2.8" fill="#e7bd9c"/>
      <path d="M-3-18q0-4 4-3l2 3" fill="#615147"/>
    </g>
  </g>;
}

function ParkPeople() {
  return <g className="decide-park-people" aria-hidden="true">
    <path d="m78 145 15 6m-14-10 15 6m-15-6v7m14-1v7" fill="none" stroke="#c3b292" strokeWidth="2" strokeLinecap="round"/>
    <g transform="translate(87 146)">
      <path d="m-2-7 1 5 6 3 1 5m-1-3 3 1" fill="none" stroke="#d5dccc" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="m-3-12 6 1v7l-6-2Z" fill="#a7c9be"/>
      <circle cx="0" cy="-16" r="2.8" fill="#e7bd9c"/>
    </g>
    <g transform="translate(142 146)">
      <ellipse cy="1" rx="5" ry="1.7" fill="#1b3c3d"/>
      <path d="m-1-7-3 7m5-7 2 7" stroke="#dfdbbd" strokeWidth="1.7" strokeLinecap="round"/>
      <path d="m-2-13 5 1 1 7-7-1Z" fill="#bd936f"/>
      <circle cy="-17" r="2.7" fill="#d8ae8e"/>
      <path d="m-2-11-4 5m8-5 4 2" fill="none" stroke="#d8ae8e" strokeWidth="1.6" strokeLinecap="round"/>
      <circle cx="9" cy="0" r="3" fill="#e2c482" stroke="#f3dfae" strokeWidth=".6"/>
    </g>
  </g>;
}

function proposalReasons(proposal: Proposal, maxSteps: number) {
  return proposal.failures.map(failure => failure === 'park' ? 'Would replace the park'
    : `${proposal.steps - maxSteps} ${proposal.steps - maxSteps === 1 ? 'step' : 'steps'} over your limit`);
}

function ProposedHomes({ id, selected }: { id: string; selected: boolean }) {
  return <g className="decide-homes" data-selected={selected}>{[[0,0,50],[30,-14,64],[61,0,50]].map(([x,y,h],i)=><g key={i} transform={`translate(${x} ${y})`}>
    <path d={`M-13 0v-${h}l14-7 14 7v${h}l-14 7Z`} fill={selected?`url(#${id}-proposal)`:'#142f40'} fillOpacity={selected?'.85':'.3'} stroke="#c2e4ed" strokeWidth="1" strokeDasharray="3 3"/>
    <path d={`m-13 ${-h} 14 7 14-7M1 ${-h+7}V7`} fill="none" stroke="#a8d5e4" strokeWidth=".8" strokeDasharray="3 3"/>
    {[0,1,2].map(n=><path key={n} d={`m-8 ${-h+13+n*12} 5 3m11 0 5-3`} stroke="#b6e6ed" strokeWidth="1.5"/>)}</g>)}</g>;
}

export function DecidePreview() {
  const id=`decide-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const [keepPark,setKeepPark]=useState(true);
  const [maxSteps,setMaxSteps]=useState(DECIDE_MAX_STEPS);
  const [traceOpen,setTraceOpen]=useState(false);
  const [traceStep,setTraceStep]=useState(0);
  const [tracePlaying,setTracePlaying]=useState(false);
  const motion=useHomeMotion<HTMLDivElement>();
  const result=inspectDecideRequest({keepPark,maxSteps});
  const stage=result.stages[traceStep];
  const remaining=stage.sites.filter(site=>site.removedBy===null).length;
  const traceDescription=traceStep===0?'Start with both authored sites. Each can fit three blocks. No condition has been checked yet.'
    :traceStep===1?keepPark?'A would replace the park, so A leaves. B keeps the park and stays in.':'Keeping the park is optional. Both sites stay in for the journey check.'
    :traceStep===2?remaining===0?keepPark?'No site survives both conditions. A is already out for replacing the park; B’s journey exceeds your limit.':'Both journeys exceed your limit, so neither site stays in.'
      :`The limit is ${maxSteps} ${maxSteps===1?'step':'steps'}. ${remaining===2?'Both journeys fit; both sites stay in.':`${keepPark?'B':'A'} stays in. ${keepPark?'Its 4-step journey is exactly at the limit.':'B’s 4-step journey is too long.'}`}`
    :result.chosen===null?'No survivors means no proposal. The planner does not relax either condition for you.'
      :result.chosen==='far'?'B is the only survivor, so B is proposed. A’s shorter journey cannot override the park condition.'
      :maxSteps===4?'Both survived. A’s 2-step journey is shorter than B’s 4, so the planner proposes A.'
      :'A is the only survivor, so the planner proposes A.';
  useEffect(()=>{
    if(!tracePlaying||!traceOpen||!motion.running||traceStep>=3)return;
    const timer=window.setTimeout(()=>{
      setTraceStep(traceStep+1);
      if(traceStep===2)setTracePlaying(false);
    },1900);
    return()=>window.clearTimeout(timer);
  },[tracePlaying,traceOpen,motion.running,traceStep]);
  useEffect(()=>{if(motion.reduced)setTracePlaying(false);},[motion.reduced]);
  function restartTrace(){setTraceStep(0);setTracePlaying(false);}
  function playTrace(){
    if(tracePlaying){setTracePlaying(false);return;}
    if(traceStep===3)setTraceStep(0);
    if(motion.paused)motion.toggle();
    setTracePlaying(true);
  }
  const consequence=result.chosen==='far'?'The bridge site fits: three blocks, the park stays, and a 4-step journey.'
    :result.chosen==='near'?'The square site fits: three blocks and a 2-step journey. The park would be replaced.'
    :maxSteps<2?'Neither site is close enough. The nearest journey takes 2 steps.':`Neither site fits. The square would replace the park; the bridge needs ${4-maxSteps} more ${4-maxSteps===1?'step':'steps'} than your limit.`;
  return <div ref={motion.ref} className="home-route-art decide-preview" data-motion={motion.running?'running':'paused'} data-choice={result.chosen??'none'} data-budget={maxSteps}>
    <p className="decide-request"><span>Our request</span><strong>Propose three apartment blocks.</strong></p>
    <div className="decide-world">
      <svg viewBox="0 0 440 238" role="img" aria-label={`A family waits at the journey's start. ${result.chosen ? `A walker traces the selected journey to ${result.chosen==='near'?'A, the square':'B, beyond the bridge'}.` : 'No walker sets off: neither site fits both conditions.'} ${result.chosen==='near'?'The square proposal would replace the park.':'People can still sit and play in the park.'} Two proposed sites in an authored world. Each route dot is one illustrative journey step. ${result.proposals.map(proposal => `${proposal.id === 'near' ? 'A, square' : 'B, bridge'}: ${proposal.blocks} blocks, ${proposal.steps} steps, ${proposal.keepsPark ? 'keeps' : 'replaces'} the park. ${proposal.failures.length ? `Ruled out: ${proposalReasons(proposal, maxSteps).join('; ')}.` : result.chosen === proposal.id ? 'Nearest site that fits.' : 'Fits, but farther away.'}`).join(' ')} ${result.chosen ? '' : 'Neither proposal fits your conditions.'}`}>
        <defs><linearGradient id={`${id}-land`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#35585a"/><stop offset="1" stopColor="#142d3b"/></linearGradient><linearGradient id={`${id}-proposal`}><stop stopColor="#87bbcc"/><stop offset="1" stopColor="#335f7c"/></linearGradient></defs>
        <ellipse cx="218" cy="205" rx="203" ry="19" fill="#030b14"/>
        <path d="m20 131 100-46 111 49v15l-102 48-109-50Z" fill="#102634" stroke="#648d9d"/><path d="m20 131 100-46 111 49-102 49Z" fill={`url(#${id}-land)`} stroke="#97b5ba"/>
        <path d="m269 132 76-35 76 34v15l-76 36-76-35Z" fill="#102634" stroke="#648d9d"/><path d="m269 132 76-35 76 34-76 36Z" fill={`url(#${id}-land)`} stroke="#97b5ba"/>
        <path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#0a1d2a" strokeWidth="16"/><path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#9eafaa" strokeWidth="11"/><path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#385664" strokeWidth="8"/>
        <path d="M237 185v17m42-16v15" stroke="#608492" strokeWidth="5"/>
        <g opacity={result.chosen==='near'?.25:1}><path d="m61 133 58-27 62 27-58 28Z" fill="#416a49" stroke="#adc699"/><ellipse cx="123" cy="141" rx="14" ry="6" fill="#77a6b1"/>
        {[[77,130],[111,112],[162,133]].map(([x,y],i)=><g key={i}><path d={`M${x} ${y}v-18`} stroke="#c9b590" strokeWidth="2"/><path d={`M${x-7} ${y-10}q-8-10 7-23q16 14 7 23Z`} fill="#4f9b72" stroke="#a6cda0" strokeWidth=".8"/></g>)}
        {result.chosen!=='near'&&<ParkPeople/>}</g>
        <g transform="translate(88 128)"><ProposedHomes id={id} selected={result.chosen==='near'}/></g>
        <g transform="translate(307 130)"><ProposedHomes id={id} selected={result.chosen==='far'}/></g>
        <path d="m169 167 19-9 19 9-19 9Z" fill="#ddbd8a" stroke="#f1ddba"/><path d="m169 167 19 9v12l-19-9Zm19 9 19-9v12l-19 9Z" fill="#48636a" stroke="#a6bec1"/>
        {result.proposals.map(proposal => {
          const route = SITE_ROUTES[proposal.id];
          return <g key={proposal.id} className="decide-map-route" data-site={proposal.id} data-steps={proposal.steps} data-state={proposal.failures.length ? 'excluded' : result.chosen === proposal.id ? 'selected' : 'eligible'}>
            <path className="decide-map-route-bed" d={route.path}/><path className="decide-map-route-line" d={route.path}/>
            {route.steps.map(([x, y], index) => <circle key={index} className="decide-map-step" cx={x} cy={y} r="5.5"/>)}
          </g>;
        })}
        {result.chosen&&<JourneyWalker site={result.chosen} running={motion.running} reduced={motion.reduced}/>}
        <WaitingFamily/>
        <g className="decide-site-leaders" fill="none"><path d="M123 165v42l-13 15"/><path d="M348 165v42l-18 15"/></g>
      </svg>
      <div className="decide-map-sites" aria-label="Why each site fits or is ruled out">{result.proposals.map(proposal => {
        const excluded = proposal.failures.length > 0;
        const selected = result.chosen === proposal.id;
        return <div key={proposal.id} className="decide-map-site" data-state={excluded ? 'excluded' : selected ? 'selected' : 'eligible'}>
          <span className="decide-map-site-name"><b>{proposal.id === 'near' ? 'A · Square' : 'B · Bridge'}</b><span>{proposal.steps} steps</span></span>
          <strong><span aria-hidden="true">{excluded ? '×' : selected ? '✓' : '○'}</span> {excluded ? 'Ruled out' : selected ? 'Propose here' : 'Also fits'}</strong>
          <span className="decide-map-site-reasons">{excluded ? proposalReasons(proposal, maxSteps).map(reason => <span key={reason}>{reason}</span>) : selected ? 'Nearest site that fits' : 'A fits with a shorter journey'}</span>
        </div>;
      })}</div>
      <p className="decide-people-caption">{result.chosen?'A family waits at the start. Follow the walker to the proposed site.':'The family waits. Neither site fits, so neither proposal goes ahead.'}</p>
      <p className="decide-map-scale"><span aria-hidden="true">●</span> Each route dot is one illustrative step.</p>
    </div>
    <fieldset className="decide-conditions"><legend>What must the proposal preserve?</legend>
      <label className="decide-park-condition"><input type="checkbox" checked={keepPark} onChange={e=>{setKeepPark(e.target.checked);restartTrace();}} aria-describedby={`${id}-result`}/><span>Keep the park.</span></label>
      <div className="decide-budget" style={{'--decide-limit':`${maxSteps/DECIDE_MAX_STEPS*100}%`} as CSSProperties}>
        <label htmlFor={`${id}-budget`}>Longest journey <output aria-hidden="true">{maxSteps} {maxSteps===1?'step':'steps'}</output></label>
        <p className="decide-budget-hint" id={`${id}-budget-hint`}>Slide the limit. Which site still fits?</p>
        <div className="decide-distance-key" aria-hidden="true"><span><i/> Journey length</span><span><i/> Your limit</span></div>
        <div className="decide-journeys" aria-label="Both journeys on the same zero to four step scale">{result.proposals.map(proposal=><div className="decide-journey" key={proposal.id} data-state={proposal.failures.length?'excluded':result.chosen===proposal.id?'selected':'eligible'}>
          <div className="decide-site-info"><strong>{proposal.id==='near'?'A · Square':'B · Bridge'} <span>{proposal.steps} steps</span></strong><span>{proposal.keepsPark?'Park kept':'Park replaced'}</span></div>
          <div className="decide-distance-track" aria-hidden="true"><div className="decide-allowed-distance"/>{[0,1,2,3,4].map(step=><i key={step} className="decide-distance-tick" style={{left:`${step/DECIDE_MAX_STEPS*100}%`}}/>)}<div className="decide-distance-line" style={{width:`${proposal.steps/DECIDE_MAX_STEPS*100}%`}}/><i className="decide-distance-end" style={{left:`${proposal.steps/DECIDE_MAX_STEPS*100}%`}}/><i className="decide-limit-line"/></div>
          <p>{proposal.failures.length?`× ${proposalReasons(proposal, maxSteps).join('; ')}`:result.chosen===proposal.id?'✓ Nearest site that fits':'✓ Fits, but farther away'}</p>
        </div>)}</div>
        <input id={`${id}-budget`} type="range" min="0" max={DECIDE_MAX_STEPS} step="1" value={maxSteps} onChange={event=>{setMaxSteps(Number(event.target.value));restartTrace();}} aria-valuetext={`At most ${maxSteps} ${maxSteps===1?'step':'steps'}`} aria-describedby={`${id}-budget-hint ${id}-result`}/>
        <div className="decide-distance-axis" aria-hidden="true">{[0,1,2,3,4].map(step=><span key={step} style={{left:`${step/DECIDE_MAX_STEPS*100}%`}}>{step}</span>)}</div>
      </div>
    </fieldset>
    <p className="decide-result" id={`${id}-result`} aria-live="polite" aria-atomic="true">{consequence}</p>
    <details className="decide-inspect" onToggle={event=>{setTraceOpen(event.currentTarget.open);if(!event.currentTarget.open)setTracePlaying(false);}}><summary>Why this proposal? <span aria-hidden="true">+</span></summary>
      <div className="decide-trace" data-step={stage.id} data-playing={tracePlaying&&traceOpen&&motion.running}>
        <p className="decide-trace-intro">First rule sites out. Then choose the nearest survivor.</p>
        <div className="decide-trace-controls" role="group" aria-label="Inspect the proposal one step at a time">{result.stages.map((item,index)=><button key={item.id} type="button" aria-pressed={traceStep===index} aria-label={`Step ${index+1}: ${item.label}`} onClick={()=>{setTraceStep(index);setTracePlaying(false);}}><span aria-hidden="true">{index+1}</span>{item.label}</button>)}</div>
        <div className="decide-trace-transport"><span>Step {traceStep+1} of 4 · {remaining} {remaining===1?'site':'sites'} still in</span>{motion.reduced?<span>Use the steps above</span>:<button type="button" onClick={playTrace}>{tracePlaying?'Pause trace':traceStep===3?'Replay trace':'Play trace'} <span aria-hidden="true">{tracePlaying?'Ⅱ':'▶'}</span></button>}</div>
        <div className="decide-trace-board" role="list" aria-label="Sites after this step">
          <div className="decide-trace-lanes" aria-hidden="true"><span>Still in</span><span>Ruled out</span></div>
          {stage.sites.map(site=><div className="decide-trace-slot" role="listitem" key={site.id} aria-label={`${site.id==='near'?'A, Square, 2 steps':'B, Bridge, 4 steps'}: ${site.chosen?'propose here':site.removedBy==='park'?'ruled out for replacing the park':site.removedBy==='journey'?'ruled out for exceeding the journey limit':traceStep===3?'fits, but farther away':'still in'}.`}><div className="decide-trace-site" aria-hidden="true" data-out={site.removedBy!==null} data-chosen={site.chosen}>
            <b aria-hidden="true">{site.id==='near'?'A':'B'}</b><span>{site.id==='near'?'Square':'Bridge'}<small>{site.chosen?'✓ Propose here':site.removedBy==='park'?'× Replaces park':site.removedBy==='journey'?'× Too far':traceStep===3?'Fits; farther away':`${site.id==='near'?2:4} steps`}</small></span>
          </div></div>)}
        </div>
        <p className="decide-trace-description" aria-live="polite" aria-atomic="true">{traceOpen?traceDescription:''}</p>
      </div>
      <p>These are the only two sites in this authored world. “Steps” are illustrative journey units, not real travel estimates. A site exactly at your limit still fits. More sites or different designs could change the answer. The planner cannot decide which tradeoff you should accept.</p>
    </details>
    <div className="route-preview-foot"><p>Two authored sites; illustrative journey steps.<br/>Dashed homes are proposals. No AI is running.</p><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced?'Route animation off: reduced motion':motion.paused?'Play route illustration':'Pause route illustration'}>{motion.reduced?'Motion off':motion.paused?'▶ Play':'Ⅱ Pause'}</button></div>
  </div>;
}
