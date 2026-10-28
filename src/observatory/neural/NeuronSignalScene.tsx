import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {sigmoid} from './model.ts';
import type {NeuronLightingValues} from './neuron-input-effect-model.ts';
import {neuronScene,neuronSceneChange,neuronSceneStep} from './neuron-scene-model.ts';
import './neuron-signal-scene.css';

const number=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace(/\.0+$/,'').replace('-','−');
const signed=(value:number)=>`${value>=0?'+':''}${number(value)}`;
const percent=(value:number)=>Math.round(value*100);
const DURATION=10400;
// Each quarter reaches the operation being explained, then continues from the same point.
const SIGNAL_PATHS=[
  'M206 158H245Q263 158 263 176V220Q263 239 283 239H358Q377 239 377 220V178Q377 158 397 158H412',
  'M412 158H434',
  'M434 158H459',
  'M459 158H521Q542 158 542 138V125Q542 108 561 108H587',
];
type Trace={signature:string;progress:number;playing:boolean};

/** One visible room, one actual calculation. The moving signal explains an already-live result. */
export function NeuronSignalScene({values,previous,onChange}:{values:NeuronLightingValues;previous?:NeuronLightingValues;onChange:(index:number,value:number)=>void}){
  const id=useId().replace(/:/g,''),signature=values.join(','),now=neuronScene(values),before=previous?neuronScene(previous):undefined;
  const [presence,daylight,presenceWeight,daylightWeight,bias]=values;
  const root=useRef<HTMLElement>(null),routes=useRef<(SVGPathElement|null)[]>([]),progressRef=useRef(0),hasBeenVisible=useRef(false),manualMotion=useRef(false);
  const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible,setVisible]=useState(false),[hidden,setHidden]=useState(()=>typeof document!=='undefined'&&document.hidden);
  const [trace,setTrace]=useState<Trace>(()=>({signature,progress:0,playing:!reduced}));
  const progress=trace.signature===signature?trace.progress:0,step=neuronSceneStep(progress);
  const playing=trace.signature===signature&&trace.playing&&!reduced&&!hidden&&visible;
  progressRef.current=progress;
  useEffect(()=>{
    setTrace(old=>old.signature===signature?old:{signature,progress:0,playing:!manualMotion.current&&!reduced&&!document.hidden});
  },[signature,reduced]);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const stop=()=>setTrace(old=>({...old,playing:false}));
    const motion=()=>{setReduced(preference.matches);if(preference.matches)stop();};
    const visibility=()=>{setHidden(document.hidden);if(document.hidden)stop();};
    const observer=new IntersectionObserver(([entry])=>{
      setVisible(entry.isIntersecting);
      if(entry.isIntersecting)hasBeenVisible.current=true;
      else if(hasBeenVisible.current)stop();
    },{threshold:.15});
    if(root.current)observer.observe(root.current);
    preference.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);
    return()=>{observer.disconnect();preference.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,last=0;const start=performance.now()-progressRef.current*DURATION;
    const tick=(time:number)=>{
      if(time-last>=32){
        const next=Math.min(1,(time-start)/DURATION);last=time;
        setTrace(old=>old.signature!==signature?old:{...old,progress:next,playing:next<1});
        if(next===1)return;
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing,signature]);
  const activeRoute=routes.current[step],segmentProgress=progress>=1?1:progress*4-step;
  const point=activeRoute?.getPointAtLength(activeRoute.getTotalLength()*segmentProgress);
  const curve=Array.from({length:61},(_,index)=>`${index?'L':'M'}${12+index*1.6},${62-sigmoid(-8+index*16/60)*52}`).join(' ');
  const captions=[
    `A weight multiplies a reading. Daylight is ${number(daylight)} × ${number(daylightWeight)} = ${signed(now.push)}. Presence is ${number(presence)} × ${number(presenceWeight)} = ${signed(now.presencePush)}.`,
    `Add the two weighted readings and the bias, a starting offset: ${signed(now.presencePush)} + (${signed(now.push)}) + (${signed(bias)}) = ${number(now.total)}.`,
    `The sigmoid bend turns total ${number(now.total)} into ${number(now.lamp,3)}. Any total becomes an output between 0 and 1.`,
    `Send ${number(now.lamp,3)} to the lamp: ${percent(now.lamp)}% brightness. The signal is a brightness setting, not a confidence score.`,
  ];
  function chooseStep(next:number){manualMotion.current=true;setTrace({signature,progress:next/4,playing:false});}
  function transport(){manualMotion.current=playing;setTrace({signature,progress:progress>=1?0:progress,playing:!playing});}
  return <section className="ns-scene" ref={root} aria-label="One neuron runs this lamp" data-step={step} data-playing={playing} data-progress={progress} data-reading={daylight} data-total={now.total} data-output={now.lamp} style={{'--ns-daylight':daylight,'--ns-lamp':now.lamp} as CSSProperties}>
    <header className="ns-intro"><div><span className="ns-eyebrow">Two readings in, one setting out</span><h3>One neuron runs this lamp.</h3><p>Change the daylight. Follow the numbers that set the light.</p></div><span className="ns-hand-set">We set this one by hand<br/><small>Nothing is trained yet</small></span></header>
    <div className="ns-room">
      <svg viewBox="0 0 800 300" role="img" aria-label={`The room has ${percent(daylight)}% daylight. ${presence?'Someone is here':'The room is empty'}. The lamp is set to ${percent(now.lamp)}% brightness. A signal travels from the sensors through the neuron to the lamp.`}>
        <defs>
          <linearGradient id={`${id}-wall`} x2="0" y2="1"><stop stopColor="#191e28"/><stop offset="1" stopColor="#11151e"/></linearGradient>
          <linearGradient id={`${id}-sky`} x2="0" y2="1"><stop stopColor="#b4c3df"/><stop offset="1" stopColor="#f7d8a0"/></linearGradient>
          <radialGradient id={`${id}-light`}><stop stopColor="#ffe1a1" stopOpacity=".65"/><stop offset="1" stopColor="#ffe1a1" stopOpacity="0"/></radialGradient>
          <linearGradient id={`${id}-table`} x2="0" y2="1"><stop stopColor="#bc9d73"/><stop offset="1" stopColor="#6e6656"/></linearGradient>
        </defs>
        <path d="M0 0H800V253H0Z" fill={`url(#${id}-wall)`}/><path d="M0 253H800V300H0Z" fill="#0c1019"/>
        <path d="M0 0H800V253H0Z" fill="#c9d4ea" opacity={daylight*.16}/>
        <path d="M47 37H206V197H47Z" fill="#0e121b" stroke="#64718a" strokeWidth="7"/>
        <path d="M54 44H199V190H54Z" fill={`url(#${id}-sky)`} opacity={.07+daylight*.93}/>
        <g className="ns-sunlight" opacity={daylight}><circle cx="163" cy="79" r="22" fill="#ffedb6"/><path d="M55 144Q100 117 144 143T199 139V190H55" fill="#68768f" opacity=".6"/><path d="M206 151L424 253H93V197H206Z" fill="#fbe4ae" opacity=".14"/><path d="M206 180L331 253H235L206 200Z" fill="#fbe4ae" opacity=".12"/></g>
        <path d="M126 40V194M51 119H202" fill="none" stroke="#64718a" strokeWidth="5"/><path d="M36 200H218" stroke="#828da1" strokeWidth="7" strokeLinecap="round"/>
        <path d="M30 30V199M220 30V199" stroke="#a8977970" strokeWidth="12" strokeLinecap="round"/>
        <ellipse className="ns-lamp-light" cx="637" cy="174" rx="143" ry="117" fill={`url(#${id}-light)`} opacity={now.lamp}/>
        <path className="ns-lamp-light" d="M593 108H679L721 252H548Z" fill="#ffe2a6" opacity={now.lamp*.19}/>
        <path d="M637 0V68" stroke="#95aaa5" strokeWidth="3"/><path d="M607 68H667L688 108H586Z" fill="#d6c49b" stroke="#e8d8b1" strokeWidth="2"/><path d="M611 72H663L677 100H597Z" fill="#efe0b7" opacity=".25"/><ellipse className="ns-lamp-light" cx="637" cy="108" rx="51" ry="6" fill="#ffe7ab" opacity={.1+now.lamp*.9}/>
        <path d="M535 246H729V255H535Z" fill={`url(#${id}-table)`}/><path d="M550 255V296M711 255V296" stroke="#666a60" strokeWidth="7"/>
        <path d="M580 233H620V244H580Z" fill="#adb5c4"/><path d="M584 228H615V233H584Z" fill="#b6ad88"/><path d="M664 229H690V244H664Z" fill="#b4c9ba"/><path d="M690 232Q705 232 701 239H690" fill="none" stroke="#b4c9ba" strokeWidth="3"/>
        <path d="M751 250V220M751 236Q727 224 733 206Q751 204 751 225M751 229Q772 213 780 221Q779 237 751 239" fill="#5b7098" stroke="#6b9e7d" strokeWidth="2"/><path d="M738 246H765L760 271H743Z" fill="#b88e6e"/>
        <g className="ns-person" opacity={presence?1:0}><ellipse cx="314" cy="269" rx="30" ry="6" fill="#060912" opacity=".5"/><circle cx="314" cy="168" r="17" fill="#d5ba98"/><path d="M298 193Q314 183 329 193L338 232H291Z" fill="#9badcf"/><path d="M302 231L299 265M326 231L330 265" stroke="#9fa7b6" strokeWidth="9" strokeLinecap="round"/><path d="M299 199L285 223M329 199L342 220" stroke="#d5ba98" strokeWidth="7" strokeLinecap="round"/></g>
        <g className="ns-controller" data-active={step===1||step===2}><rect x="389" y="121" width="94" height="74" rx="15" fill="#0d121b" stroke="#9facc6" strokeWidth="2"/><path d="M406 140H466M406 176H466" stroke="#818fa8" opacity=".5"/><circle cx="420" cy="158" r="14" fill="#37455f" stroke="#bdcce9"/><path d="M415 158H425M420 153V163" stroke="#bcebd4" strokeWidth="2"/><path d="M443 167Q449 167 449 158T458 149" fill="none" stroke="#f0cf90" strokeWidth="3"/><circle cx="470" cy="131" r="3" fill="#c4e5b7"/></g>
        <path d="M206 158H245Q263 158 263 176V220Q263 239 283 239H358Q377 239 377 220V178Q377 158 397 158M483 158H521Q542 158 542 138V125Q542 108 561 108H587M339 226H357Q368 226 368 206V190Q368 177 389 177" fill="none" stroke="#090d16" strokeWidth="8" strokeLinecap="round"/>
        {SIGNAL_PATHS.map((path,index)=><path key={path} ref={element=>{routes.current[index]=element;}} d={path} fill="none" stroke="#aabad6" strokeOpacity={step===index?.8:.35} strokeWidth="2"/>)}
        <path d="M339 226H357Q368 226 368 206V190Q368 177 389 177" fill="none" stroke="#aabad6" strokeOpacity=".45" strokeWidth="2"/>
        <circle cx="206" cy="158" r="5" fill="#e3c98b" stroke="#0d121b" strokeWidth="2"/>
        {point&&<g className="ns-signal" opacity={playing?1:.6}><circle cx={point.x} cy={point.y} r="10" fill="#e4d38d" opacity=".2"/><circle cx={point.x} cy={point.y} r="4" fill="#ffe5a3"/></g>}
        <text x="436" y="218" textAnchor="middle" className="ns-svg-label">The neuron</text>
      </svg>
      <div className="ns-sensor-label"><span>Daylight reading</span><output>{percent(daylight)}<small>%</small></output></div>
      <div className="ns-presence-label">{presence?'Someone is here':'Room is empty'}<span>reading {number(presence)}</span></div>
      <div className="ns-lamp-label"><span>Lamp brightness</span><output aria-label="Lamp brightness command">{percent(now.lamp)}<small>%</small></output></div>
    </div>
    <div className="ns-action-row"><button className="ns-sun-action" type="button" onClick={()=>onChange(1,now.nextDaylight)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4"/></svg><span>{now.nextDaylight>.5?'Let in more daylight':'Make it darker outside'}<small>Daylight → {percent(now.nextDaylight)}%</small></span><b aria-hidden="true">→</b></button><p className="ns-consequence" role="status">{before&&<strong>Lamp {percent(before.lamp)}% <span aria-hidden="true">→</span> {percent(now.lamp)}%</strong>}{neuronSceneChange(values,previous)}</p></div>
    <div className="ns-calculation"><div className="ns-calculation-heading"><h4>Inside the neuron</h4><span>Multiply → add → bend → send</span></div>
      <div className="ns-stops" role="group" aria-label="Follow the actual calculation">
        <button type="button" className="ns-stop ns-weight" data-active={step===0} aria-pressed={step===0} onClick={()=>chooseStep(0)}><span className="ns-stop-title"><i>1</i> Weight the readings</span><span className="ns-equation"><span>Daylight</span>{number(daylight)} × {number(daylightWeight)} <b>= {signed(now.push)}</b></span><span className="ns-equation"><span>Presence</span>{number(presence)} × {number(presenceWeight)} <b>= {signed(now.presencePush)}</b></span><small>A weight sets how much a reading counts.</small></button>
        <button type="button" className="ns-stop ns-add" data-active={step===1} aria-pressed={step===1} onClick={()=>chooseStep(1)}><span className="ns-stop-title"><i>2</i> Add them</span><span className="ns-addition">{signed(now.presencePush)} <span>{signed(now.push)}</span> <span>{signed(bias)}</span></span><output aria-label="Neuron total">= {number(now.total)}</output><small>Includes bias {signed(bias)}: a starting offset.</small></button>
        <button type="button" className="ns-stop ns-bend" data-active={step===2} aria-pressed={step===2} onClick={()=>chooseStep(2)}><span className="ns-stop-title"><i>3</i> Bend to 0–1</span><span className="ns-bend-display"><svg viewBox="0 0 120 78" aria-hidden="true"><path d="M12 10V62H108M60 10V62" fill="none" stroke="#8795af55"/><path d={curve} fill="none" stroke="#a6d2b5" strokeWidth="2.5"/><path d={`M${12+(now.total+8)*6} 62V${62-now.lamp*52}H12`} fill="none" stroke="#e9c88c" strokeDasharray="2 2"/><circle cx={12+(now.total+8)*6} cy={62-now.lamp*52} r="4" fill="#ffe0a0"/><text x="9" y="73">−8</text><text x="108" y="73" textAnchor="end">+8</text><text x="4" y="16" textAnchor="end">1</text><text x="4" y="65" textAnchor="end">0</text></svg><output>{number(now.lamp,3)}</output></span><small>The sigmoid curve squeezes any total.</small></button>
        <button type="button" className="ns-stop ns-send" data-active={step===3} aria-pressed={step===3} onClick={()=>chooseStep(3)}><span className="ns-stop-title"><i>4</i> Set the lamp</span><output>{percent(now.lamp)}<small>%</small></output><span className="ns-brightness" aria-hidden="true"><i style={{width:`${now.lamp*100}%`}}/></span><small>0 is off. 1 is full brightness.</small></button>
      </div>
      <div className="ns-follow"><p aria-live="polite"><strong>{step+1} of 4.</strong> {captions[step]}</p><div><button type="button" disabled={reduced} aria-pressed={playing} onClick={transport}>{reduced?'Motion paused':playing?'Pause signal':progress>=1?'Replay signal':'Play signal'}</button><button type="button" onClick={()=>chooseStep(step===3?0:step+1)}>{step===3?'Start again':'Next step'} <span aria-hidden="true">→</span></button></div></div>
      <p className="ns-trace-note">The lamp updates immediately. The moving signal retraces its calculation.{reduced?' Reduced motion is on; choose each step at your own pace.':''}</p>
    </div>
    <details className="ns-room-controls"><summary>Set your own room <span>Daylight and who’s home</span><b aria-hidden="true">+</b></summary><div><label htmlFor={`${id}-daylight`}><span>Daylight <output>{percent(daylight)}%</output></span><input id={`${id}-daylight`} aria-label="Daylight" type="range" min="0" max="1" step=".05" value={daylight} onChange={event=>onChange(1,Number(event.target.value))}/><small>Dark · 0 <span>Bright · 1</span></small></label><div className="ns-presence-control"><span>Presence sensor</span><button type="button" aria-label="Someone here" aria-pressed={presence===1} onClick={()=>onChange(0,presence?0:1)}>{presence?'Someone here · 1':'Empty room · 0'}</button></div></div></details>
    <p className="ns-boundary">This is a real artificial-neuron calculation with weights we chose. The room makes its output visible; the numbers are rounded.</p>
  </section>;
}
