import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {inspectTrips,OVERLAPPING_TRIPS,SPREAD_TRIPS,TRIP_CAUSES,tripPair,type CausePair,type TripArrangement,type TripCause} from './failure-overlap-model.ts';
import './failure-overlap.css';

function CauseIcon({cause}:{cause:TripCause}) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{cause==='taxi'?<><path d="M3 17V9h13l4 5v3M5 9l2-4h7l2 4M3 13h17"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M10 3h3"/></>:cause==='platform'?<><path d="M5 3h14v12H5zM12 15v6M8 21h8M8 9h8m-3-3 3 3-3 3"/></>:<><path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v14M6 9l5 6m0-6-5 6"/></>}</svg>;
}
function Train(){return <svg className="fo-train" viewBox="0 0 100 38" aria-hidden="true"><path d="M7 6h76l10 18v6H7zM7 22h85M4 34h92M17 6v16m18-16v16m18-16v16m18-16v16"/><circle cx="23" cy="30" r="4"/><circle cx="76" cy="30" r="4"/><path d="M79 9h3l6 10h-9z"/></svg>;}

export function FailureOverlapLab(){
  const uid=`fo-${useId().replace(/:/g,'')}`;
  const [arrangement,setArrangement]=useState<TripArrangement>({...OVERLAPPING_TRIPS});
  const [prevented,setPrevented]=useState<TripCause[]>([]);
  const [selected,setSelected]=useState<number|null>(null);
  const [visible,setVisible]=useState(false);
  const root=useRef<HTMLElement>(null),instrument=useRef<HTMLDivElement>(null);
  useEffect(()=>{const node=root.current;if(!node)return;const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));observer.observe(node);const hide=()=>setVisible(document.visibilityState==='visible'&&node.getBoundingClientRect().bottom>0&&node.getBoundingClientRect().top<innerHeight);document.addEventListener('visibilitychange',hide);return()=>{observer.disconnect();document.removeEventListener('visibilitychange',hide);};},[]);
  const result=inspectTrips(arrangement,prevented);
  const spread=TRIP_CAUSES.every(c=>arrangement[c.id]===SPREAD_TRIPS[c.id]);
  const overlap=TRIP_CAUSES.every(c=>arrangement[c.id]===OVERLAPPING_TRIPS[c.id]);
  const trip=result.trips.find(item=>item.id===selected);
  const causeNames=(ids:TripCause[])=>ids.map(id=>TRIP_CAUSES.find(c=>c.id===id)!.short.toLowerCase()).join(', ');
  function revealScene(){instrument.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function reset(){revealScene();setArrangement({...OVERLAPPING_TRIPS});setPrevented([]);setSelected(null);}
  function moveCauses(){revealScene();setArrangement({... (spread?OVERLAPPING_TRIPS:SPREAD_TRIPS)});}
  return <section className={`os-scene fo-lab${visible?' fo-visible':''}`} ref={root} aria-labelledby={`${uid}-title`} data-cause-marks={result.causeMarks} data-missed={result.missed}>
    <p className="os-eyebrow">Try it · six fictional trips</p>
    <h3 id={`${uid}-title`}>Three ways to fail. How many trips miss the train?</h3>
    <p className="os-intro">Each stamp is enough to miss a train. Each cause appears on two tickets. Do they affect the same trips—or different ones?</p>
    <p className="fo-why"><strong>Why trains?</strong> The book points to several paths to AI disaster. Move the causes between trips to see why counting paths alone cannot establish near-certainty.</p>
    <p className="fo-boundary">These are invented trips, not equally likely or exhaustive AI futures. Counts are not probabilities. No AI risk is calculated.</p>
    <div className="fo-key" aria-label="Three causes in this invented example">{TRIP_CAUSES.map(cause=><span className={`fo-cause-${cause.id}`} key={cause.id}><CauseIcon cause={cause.id}/>{cause.short}</span>)}</div>
    <div className="fo-instrument" ref={instrument}>
    <div className="os-actions fo-actions"><button className="ob-button" type="button" onClick={moveCauses}>{spread?'Put the causes on the same two trips':'Move the same causes to different trips'} <span aria-hidden="true">↔</span></button></div>
    <div className="fo-board" aria-label="Six fictional trip tickets. Select a trip to inspect its causes.">
      <div className="fo-tickets">{result.trips.map(item=><button type="button" key={item.id} className={`fo-ticket${item.missed?' fo-missed':''}`} data-trip={item.id} data-missed={item.missed} aria-pressed={selected===item.id} aria-controls={`${uid}-inspection`} aria-label={`Trip ${item.id}: ${item.missed?'misses train':'boards train'}. ${item.active.length?causeNames(item.active):'No active cause in this example'}. Inspect trip.`} onClick={()=>setSelected(item.id)}><span className="fo-ticket-no">TRIP {String(item.id).padStart(2,'0')}</span><Train/><strong>{item.missed?'Misses train':'Boards train'}</strong><span className="fo-ticket-notch" aria-hidden="true"/></button>)}</div>
      <div className="fo-stamps" aria-hidden="true">{TRIP_CAUSES.flatMap((cause,causeIndex)=>tripPair(cause.id,arrangement).map((tripId,copy)=>{
        const position=tripId-1;
        return <span key={`${cause.id}-${copy}`} data-stamp={`${cause.id}-${copy}`} data-on-trip={tripId} className={`fo-stamp fo-cause-${cause.id} fo-position-${position}${prevented.includes(cause.id)?' fo-prevented':''}`} style={{'--fo-wide-col':position%3,'--fo-wide-row':Math.floor(position/3),'--fo-phone-col':position%2,'--fo-phone-row':Math.floor(position/2),'--fo-offset':`${(causeIndex-1)*28}px`} as CSSProperties}><CauseIcon cause={cause.id}/></span>;
      }))}</div>
    </div>
    <div className="fo-counts" role="status" aria-live="polite"><span><b>{result.causeMarks}</b> active cause stamps</span><span aria-hidden="true">→</span><span><b>{result.missed}</b> distinct missed trips</span></div>
    </div>
    <button className="os-reset fo-reset" type="button" onClick={reset}>Reset trips</button>
    <p className="fo-observation">{prevented.length?`${result.missed} trips still miss the train after prevention. A trip is rescued only when none of its other causes remain.`:overlap?'Six cause stamps, but only two missed trips: those trips each fail in three ways.':spread?'The same six stamps now cover all six fictional trips. Several routes can jointly cover more cases.':'Count each trip once, even when it has several causes.'}</p>
    <div className="fo-inspection" id={`${uid}-inspection`} aria-live="polite">{trip?<><strong>Trip {trip.id} · {trip.missed?'misses train':'boards train'}</strong><p>{trip.active.length?`Still enough to miss this train: ${causeNames(trip.active)}.`:'No active cause remains on this ticket.'} {trip.assigned.some(id=>prevented.includes(id))?`Prevented here: ${causeNames(trip.assigned.filter(id=>prevented.includes(id)))}.`:''}</p></>:<p>Select any ticket to inspect why it misses or boards.</p>}</div>
    <details className="fo-depth"><summary>Try preventing or moving one cause</summary><fieldset className="fo-prevention"><legend>Prevent a cause everywhere it appears</legend>{TRIP_CAUSES.map(cause=><label key={cause.id}><input type="checkbox" checked={prevented.includes(cause.id)} onChange={event=>{const checked=event.target.checked;revealScene();setPrevented(current=>checked?[...current,cause.id]:current.filter(id=>id!==cause.id));}}/><span>Prevent: {cause.short.toLowerCase()}</span></label>)}</fieldset><fieldset className="fo-placement"><legend>Or put a cause on a different pair of trips</legend>{TRIP_CAUSES.map(cause=><label key={cause.id}><span>{cause.short}</span><select value={arrangement[cause.id]} onChange={event=>{const pair=Number(event.target.value) as CausePair;revealScene();setArrangement(current=>({...current,[cause.id]:pair}));}}>{[0,1,2].map(pair=><option key={pair} value={pair}>Trips {pair*2+1} &amp; {pair*2+2}</option>)}</select></label>)}</fieldset></details>
    <details className="fo-depth fo-bridge"><summary>What does this change about the book’s argument?</summary><p>The spread arrangement shows how several routes can cover every case in a specified list. The overlapping arrangement shows why counting routes alone cannot establish that coverage.</p><p>For AI, ask which routes share disputed premises about motives, access and failed safeguards—and which genuinely remain when one premise changes. This example establishes neither near-certainty nor safety.</p><p>The February 2026 international scientific report describes warning signs and substantial disagreement about future loss of control. It attributes that disagreement to different assumptions about capability, behavior and deployment. <a href="https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf#page=14" target="_blank" rel="noreferrer">Read §2.2.2, printed page 12 ↗</a></p><p>A useful next question: what observation would distinguish the rival assumptions, and what outcome would move your view?</p></details>
  </section>;
}
