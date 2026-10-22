import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import './wish-visitors.css';

const GROUPS=[{id:'A',color:'#f4cf87'},{id:'B',color:'#a9dfc0'},{id:'C',color:'#c5b7f0'},{id:'D',color:'#8dd9e4'}];
const UNITS_PER_GROUP=8,MAX_PROGRESS=80;
/** A scaled illustration of the revolving-door plan, not sampled attendance data. */
export function WishVisitors() {
  const [progress,setProgress]=useState(MAX_PROGRESS);
  const [playing,setPlaying]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const mechanism=useRef<SVGSVGElement>(null);
  const title=`wv-${useId().replace(/:/g,'')}`;
  const crossings=GROUPS.map((_,i)=>Math.min(5,Math.floor(progress/16+i/4)));
  const entries=crossings.reduce((sum,count)=>sum+count,0)*UNITS_PER_GROUP;
  const people=crossings.filter(count=>count>0).length*UNITS_PER_GROUP;
  useEffect(()=>{
    const pause=()=>{if(document.hidden)setPlaying(false);};
    const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false);});
    if(mechanism.current)observer.observe(mechanism.current);
    document.addEventListener('visibilitychange',pause);
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',pause);};
  },[]);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};
    media.addEventListener('change',update);return()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!playing)return;
    if(progress>=MAX_PROGRESS){setPlaying(false);return;}
    const timer=setTimeout(()=>setProgress(value=>Math.min(MAX_PROGRESS,value+1)),100);
    return()=>clearTimeout(timer);
  },[progress,playing]);
  function operate(){
    if(reduced){setPlaying(false);setProgress(value=>value>=MAX_PROGRESS?0:Math.min(MAX_PROGRESS,value+4));return;}
    if(playing){setPlaying(false);return;}
    if(progress===MAX_PROGRESS)setProgress(0);
    mechanism.current?.scrollIntoView({block:'nearest',behavior:'instant'});
    setPlaying(true);
  }
  const button=reduced?(progress===MAX_PROGRESS?'Restart the count':progress===0?'Count the first crossing':'Next crossing · +8 entries'):playing?'Pause the count':progress===MAX_PROGRESS?'Watch the same groups re-enter':progress===0?'Start the count':'Continue counting';
  return <section className={`wv-exhibit${playing?' is-counting':''}`} aria-labelledby={title} data-progress={progress} data-entries={entries} data-people={people}>
    <span className="wm-eyebrow">WITHIN THE CHOSEN PLAN</span><h3 id={title}>One gate. The same people.</h3>
    <p className="wv-scale">Each colored group = <strong>8 toy visitor units</strong>.</p>
    <div className="wv-counters" aria-label={`${entries} entries counted; ${people} distinct visitor units so far`}><div><span>Gate entries</span><strong>{entries}<small> / 160</small></strong></div><div><span>Distinct visitors</span><strong>{people}<small> / 32</small></strong></div></div>
    <svg ref={mechanism} className="wv-track" viewBox="0 0 360 204" role="img" aria-label="Four identifiable visitor groups follow a loop through the same gate. Each group stands for 8 toy visitor units. Each return adds entries without adding a new group.">
      <defs><linearGradient id={`${title}-path`} x2="0" y2="1"><stop stopColor="#879483"/><stop offset="1" stopColor="#3a514e"/></linearGradient></defs>
      <ellipse cx="174" cy="98" rx="126" ry="58" fill="#091a22" stroke="#8daca52e" strokeWidth="38"/>
      <ellipse cx="174" cy="98" rx="126" ry="58" fill="none" stroke={`url(#${title}-path)`} strokeWidth="30"/>
      <ellipse cx="174" cy="98" rx="126" ry="58" fill="none" stroke="#cfddba88" strokeWidth="1" strokeDasharray="4 8"/>
      <path d="m164 39 10-6-1 12M185 157l-11 5 2-12" fill="#e0e9c0"/>
      <text x="174" y="94" textAnchor="middle" className="wv-track-label">SAME FOUR GROUPS</text><text x="174" y="112" textAnchor="middle" className="wv-track-caption">{people===32?'All groups already counted':'First crossings identify the groups'}</text>
      <g className="wv-gate"><path d="M281 123V73h38v50" fill="#182e37" stroke="#eed39b" strokeWidth="2"/><path d="M300 79v38m-14-19h28m-23-9 18 18m0-18-18 18" stroke="#e9d0a0" strokeWidth="2"/><circle cx="300" cy="98" r="5" fill="#f4cf87"/><text x="300" y="58" textAnchor="middle">+8 PER CROSSING</text></g>
      {GROUPS.map((group,i)=>{const angle=(reduced?i/4:progress/16+i/4)*Math.PI*2;const x=174+126*Math.cos(angle),y=98+58*Math.sin(angle);return <g key={group.id} className="wv-moving-group" data-identity={group.id} style={{transform:`translate(${x}px,${y}px)`,color:group.color}}><circle r="15" fill="#102630" stroke="currentColor" strokeWidth="2"/><circle cy="-5" r="3.5" fill="currentColor"/><path d="M-6 6a6 6 0 0 1 12 0v3H-6Z" fill="currentColor"/><text y={i===1?-23:30} textAnchor="middle">{group.id}</text></g>;})}
      <text className="wv-unit-label" x="174" y="196" textAnchor="middle">Each group = 8 toy visitor units</text>
    </svg>
    <button type="button" className="wv-operate" onClick={operate}><span>{button}</span><span aria-hidden="true">{playing?'Ⅱ':reduced?'＋':'↻'}</span></button>
    <details className="wv-ledger-detail"><summary>See each group’s crossing stamps</summary><div className="wv-ledger" aria-label="Crossings by the same four groups">{GROUPS.map((group,i)=><div key={group.id} className="wv-group-row" style={{'--wv-group':group.color} as CSSProperties} aria-label={`Group ${group.id}: ${crossings[i]} crossings, ${crossings[i]*8} entry units, ${crossings[i]?8:0} distinct visitor units`}><strong>{group.id}</strong><div aria-hidden="true">{Array.from({length:5},(_,j)=><i key={j} className={j<crossings[i]?'is-stamped':''}>{j+1}</i>)}</div></div>)}</div>
    <p className="wv-key">One stamp = one crossing by the same group.</p></details>
    <p className="wv-conclusion" role="status" aria-live={playing?'off':'polite'}>{progress===MAX_PROGRESS?<><strong>4 groups × 8 units × 5 crossings = 160 entries.</strong> The same 32 distinct visitor units came through five times.</>:people===32?<><strong>Every group has entered. New arrivals: zero.</strong> Further crossings keep raising the entry tally.</>:<>Count each group once for attendance. Count each crossing for the gate tally.</>}</p>
  </section>;
}
