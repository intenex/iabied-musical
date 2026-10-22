import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {sigmoid} from './model.ts';
import {NeuronRoomResult} from './NeuronRoomResult.tsx';
import './neuron.css';

const INITIAL=[1,.35,3,-3,-1];
const PARAMETERS=[
  {index:2,label:'Presence weight',explain:'How much does someone being here raise the lamp command? Zero ignores this reading; a negative value reverses its effect.'},
  {index:3,label:'Daylight weight',explain:'A negative value makes more daylight lower the lamp command. At zero, the lamp ignores daylight.'},
  {index:4,label:'Bias',explain:'The starting tendency adds to the total, even when both readings are zero. This number is called a bias.'},
] as const;
const STAGES=[
  {title:'Count each reading',text:'Multiply each reading by its weight. Presence pushes up; daylight pushes down with our starting weights. The bars show their actual contributions.'},
  {title:'Add them',text:'Add both contributions and the starting tendency, or bias. Contributions with opposite signs can cancel.'},
  {title:'Bend the total',text:'The sigmoid curve turns the total into a number between zero and one. Bigger totals give bigger outputs.'},
  {title:'Set the lamp',text:'Send that output to the lamp as a brightness command: zero means no light, one means full light. This is a setting, not a confidence score.'},
];
const f=(v:number,d=2)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');

export function NeuronDemo(){
  const [values,setValues]=useState(INITIAL),[selected,setSelected]=useState(3);
  const [stage,setStage]=useState(0),[playing,setPlaying]=useState(false),[traceOpen,setTraceOpen]=useState(false),[mathOpen,setMathOpen]=useState(false),[reduced,setReduced]=useState(false);
  const id=useId().replace(/:/g,''),mechanism=useRef<HTMLDivElement>(null),working=useRef<HTMLDivElement>(null);
  const [presence,daylight,w1,w2,bias]=values,products=[presence*w1,daylight*w2],sum=products[0]+products[1]+bias,output=sigmoid(sum),parameter=PARAMETERS.find(p=>p.index===selected)!;
  const percent=Math.round(output*100),dayPercent=Math.round(daylight*100);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduced(preference.matches);if(preference.matches)setPlaying(false);};
    const pause=()=>{if(document.hidden)setPlaying(false);};
    update();preference.addEventListener('change',update);document.addEventListener('visibilitychange',pause);
    return()=>{preference.removeEventListener('change',update);document.removeEventListener('visibilitychange',pause);};
  },[]);
  useEffect(()=>{
    if(!mathOpen||!traceOpen||!mechanism.current)return;
    const observer=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false);},{threshold:.1});
    observer.observe(mechanism.current);return()=>observer.disconnect();
  },[mathOpen,traceOpen]);
  useEffect(()=>{if(mathOpen&&traceOpen)reveal();},[mathOpen,traceOpen]);
  useEffect(()=>{if(!playing||reduced)return;const timer=setTimeout(()=>{if(stage<3)setStage(stage+1);else setPlaying(false);},2600);return()=>clearTimeout(timer);},[playing,stage,reduced]);
  function change(index:number,value:number){setPlaying(false);setValues(old=>old.map((v,i)=>i===index?value:v));}
  function reveal(){working.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function chooseStage(value:number){setPlaying(false);setStage(value);reveal();}
  function reset(){setPlaying(false);setValues([...INITIAL]);setSelected(3);setStage(0);}
  const miniCurve=Array.from({length:81},(_,i)=>`${i?'L':'M'}${6+i*1.1},${57-sigmoid(-8+i*.2)*48}`).join(' ');
  const curve=Array.from({length:161},(_,i)=>`${i?'L':'M'}${34+i*2},${174-sigmoid(-8+i*.1)*142}`).join(' ');
  return <div className="nn-workbench" data-values={JSON.stringify(values)} data-sum={sum} data-output={output} data-stage={stage} data-playing={playing}>
    <section className="nn-world" aria-label="A room light controlled by two sensor readings" style={{'--nn-daylight':daylight,'--nn-lamp':output} as CSSProperties}>
      <div className="nn-room">
        <svg viewBox="0 0 640 260" role="img" aria-label={`Daylight ${dayPercent} percent. ${presence?'Someone is here':'The room is empty'}. Lamp brightness command ${percent} percent.`}>
          <defs>
            <linearGradient id={`${id}-wall`} x2="1" y2="1"><stop stopColor="#192739"/><stop offset="1" stopColor="#0a1523"/></linearGradient>
            <linearGradient id={`${id}-day`} x2="0" y2="1"><stop stopColor="#b7eaff"/><stop offset="1" stopColor="#f6da9d"/></linearGradient>
            <radialGradient id={`${id}-glow`}><stop stopColor="#ffe0a0" stopOpacity=".7"/><stop offset="1" stopColor="#ffe0a0" stopOpacity="0"/></radialGradient>
          </defs>
          <path d="M0 0H640V216H0Z" fill={`url(#${id}-wall)`}/><path d="M0 216H640V260H0Z" fill="#0a111b"/>
          <path d="M0 0H640V216H0Z" fill="#b2d6eb" opacity={daylight*.22}/>
          <path d="M64 53H197V174H64Z" fill="#071120" stroke="#597b91" strokeWidth="7"/>
          <path d="M69 58H192V169H69Z" fill={`url(#${id}-day)`} opacity={.08+daylight*.92}/>
          <circle cx="165" cy="85" r="15" fill="#fff0bf" opacity={daylight}/>
          <path d="M130 56V171M66 115H194" stroke="#53758a" strokeWidth="5"/>
          <path d="M197 174L327 216H64V174" fill="#d3e6ed" opacity={daylight*.16}/>
          <ellipse className="nn-room-glow" cx="464" cy="148" rx="165" ry="117" fill={`url(#${id}-glow)`} opacity={output}/>
          <path d="M459 0V66" stroke="#7b95a7" strokeWidth="4"/>
          <path d="M424 67H494L516 106H402Z" fill="#c2bfa5" stroke="#e1ddc3" strokeWidth="2"/>
          <path d="M408 105H510L555 217H365Z" fill="#ffe2a3" opacity={output*.22}/>
          <ellipse cx="459" cy="106" rx="52" ry="8" fill="#ffe3a3" opacity={.12+output*.88}/>
          <path d="M400 211H535V220H400Z" fill="#6e7069"/><path d="M413 220V252M523 220V252" stroke="#555e66" strokeWidth="5"/>
          <g className="nn-room-person" opacity={presence?1:0}>
            <ellipse cx="304" cy="228" rx="34" ry="7" fill="#000" opacity=".35"/>
            <circle cx="302" cy="128" r="17" fill="#a8c8d5"/>
            <path d="M289 151Q302 144 315 151L325 190H280Z" fill="#659fba"/><path d="M289 188L284 224M315 188L320 224" stroke="#92b5c5" strokeWidth="9" strokeLinecap="round"/>
          </g>
          <path d="M273 228H331" stroke="#415367" strokeWidth="2" strokeDasharray="3 5" opacity={presence?0:1}/>
        </svg>
        <span className="nn-room-tag">HAND-SET LIGHTING RULE</span>
        <div className="nn-lamp-command"><span>Lamp brightness</span><output aria-label="Lamp brightness command">{percent}<small>%</small></output><small>set by this rule</small></div>
        <span className="nn-room-state">{presence?'Someone is here':'Room is empty'}</span>
      </div>
      <div className="nn-world-controls">
        <label className="nn-daylight" htmlFor={`${id}-daylight`}><span>Daylight <output>{dayPercent}%</output></span><input id={`${id}-daylight`} aria-label="Daylight" type="range" min="0" max="1" step=".05" value={daylight} onChange={e=>change(1,Number(e.target.value))}/><span className="nn-world-ends"><span>Dark · 0</span><span>Bright · 1</span></span></label>
        <div className="nn-presence"><span>Presence sensor</span><button aria-label="Someone here" aria-pressed={presence===1} onClick={()=>change(0,presence?0:1)}><i aria-hidden="true"/>{presence?'Someone here':'Empty room'}</button><small>{presence?'1 · detected':'0 · nothing detected'}</small></div>
      </div>
      <p className="nn-world-caption">These are readings. The rule decides how much each counts.</p>
    </section>
    <details className="nn-math" onToggle={e=>{setMathOpen(e.currentTarget.open);if(!e.currentTarget.open)setPlaying(false);}}>
      <summary>Open the calculation <span>readings → lamp</span><b aria-hidden="true">+</b></summary>
      <div className="nn-math-content">
        <p className="nn-rule-note">We chose these weights by hand. They have not learned from examples. Change a weight to change the rule; change a reading above to use the same rule in a different room.</p>
        <div className="nn-console">
          <div className="nn-console-label"><span><i/> TWO READINGS. ONE CALCULATION.</span><span>LIVE</span></div>
          <div className="nn-trace-working" data-active={traceOpen} ref={working}>
            <details className="nn-trace" onToggle={e=>{setTraceOpen(e.currentTarget.open);if(!e.currentTarget.open)setPlaying(false);}}>
          <summary>Follow the signal, one step at a time <span aria-hidden="true">+</span></summary>
          <div className="nn-trace-content"><div className="nn-stages" role="group" aria-label="Neuron calculation steps">{STAGES.map((s,i)=><button key={s.title} aria-pressed={stage===i} onClick={()=>chooseStage(i)}><small>0{i+1}</small>{s.title}</button>)}</div>
            <div className="nn-trace-transport"><p aria-live="polite"><strong>{STAGES[stage].title}.</strong> {STAGES[stage].text}</p><div className="nn-trace-buttons"><button aria-disabled={stage===0} onClick={()=>{if(stage>0)chooseStage(stage-1);}}>Back</button><button onClick={()=>chooseStage(stage===3?0:stage+1)}>{stage===3?'Start again':'Next step'}</button><button disabled={reduced} onClick={()=>{if(playing)setPlaying(false);else{setStage(0);setPlaying(true);reveal();}}}>{playing?'Pause trace':'Play trace'}</button></div></div>
            {reduced&&<p className="nn-motion-note">Automatic tracing is paused for reduced motion. Use Next step at your own pace.</p>}
          </div>
            </details>
          <div className={`nn-mechanism ${traceOpen?'nn-tracing':''}`} data-highlight={stage} role="group" aria-label="Live neuron: weighted readings, total and lamp command" ref={mechanism}>
            <svg className="nn-wires" viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={`${id}-wire`}><stop stopColor="#f5c67b"/><stop offset="1" stopColor="#65e5e0"/></linearGradient></defs><path d="M128 55H205Q250 55 280 105M128 155H205Q250 155 280 105M330 105H493" fill="none" stroke="#020610" strokeWidth="16"/><path d="M128 55H205Q250 55 280 105M128 155H205Q250 155 280 105M330 105H493" fill="none" stroke="#4c789550" strokeWidth="5"/><path d="M128 55H205Q250 55 280 105" fill="none" stroke={products[0]>=0?'#65e5e0':'#f5b285'} strokeWidth={1+Math.abs(products[0])*1.8}/><path d="M128 155H205Q250 155 280 105" fill="none" stroke={products[1]>=0?'#65e5e0':'#f5b285'} strokeWidth={1+Math.abs(products[1])*1.8}/><path d="M330 105H493" fill="none" stroke={`url(#${id}-wire)`} strokeWidth={2+output*4}/></svg>
            <div className="nn-inputs">{products.map((product,i)=><div className={`nn-input nn-input-${i}`} key={i} data-product={product}><span>{i===0?'Presence':'Daylight'} × weight</span><b>{f(values[i])} × {f(values[i+2])}</b><div className="nn-signed-track" aria-hidden="true"><i style={{left:`${50+Math.min(0,product)/6*100}%`,width:`${Math.abs(product)/6*100}%`,'--nn-sign':product>=0?'#65e5e0':'#f5b285'} as CSSProperties}/><em/></div><output>{product>=0?'+':''}{f(product,3)}</output></div>)}</div>
            <div className="nn-sum-stage"><div className="nn-soma"><span>Total incl. bias</span><output>{f(sum,3)}</output><small>bias {f(bias)}</small></div><span className="nn-stage-label">Add the readings</span></div>
            <div className="nn-output-stage"><div className="nn-output-lens"><span>Lamp command</span><output>{percent}<small>%</small></output><svg className="nn-bend-window" viewBox="0 0 100 65" role="img" aria-label={`Sigmoid transforms total ${sum.toFixed(3)} to output ${output.toFixed(4)}. Total axis minus eight to plus eight; output axis zero to one.`}><path d="M6 9V57H94M50 9V57" stroke="#89b8cb40" fill="none"/><path d={miniCurve} stroke="#7ee3d5" strokeWidth="2" fill="none"/><path d={`M${6+(sum+8)*5.5} 57V${57-output*48}H6`} stroke="#e5c68d" strokeWidth="1" strokeDasharray="2 2" fill="none"/><circle cx={6+(sum+8)*5.5} cy={57-output*48} r="3.4" fill="#ffe0a4"/></svg></div><span className="nn-stage-label">The sigmoid bend</span></div>
          </div>
          {traceOpen&&<NeuronRoomResult daylight={daylight} presence={presence} output={output} active={stage===3}/>}
          </div>
          <div className="nn-control-deck">
            <div className="nn-control-heading"><label htmlFor={`${id}-parameter`}>Adjust<select id={`${id}-parameter`} aria-label="Choose a neuron control" value={selected} onChange={e=>{setPlaying(false);setSelected(Number(e.target.value));}}>{PARAMETERS.map(p=><option key={p.index} value={p.index}>{p.label}</option>)}</select></label><output htmlFor={`${id}-range`}>{f(values[selected])}</output></div>
            <label className="nn-range-label" htmlFor={`${id}-range`}><span className="ob-sr-only">{parameter.label}</span><input id={`${id}-range`} aria-label={parameter.label} type="range" min={selected===4?-2:-3} max={selected===4?2:3} step=".05" value={values[selected]} onChange={e=>change(selected,Number(e.target.value))}/></label>
            <div className="nn-range-ends"><span>{selected===4?-2:-3}</span><span>0</span><span>+{selected===4?2:3}</span></div>
            <p className="nn-control-hint">{parameter.explain}</p>
          </div>
          <div className="nn-caption"><span>A zero total gives a 50% brightness command.<small>Displayed numbers are rounded.</small></span><button onClick={reset}>Reset</button></div>
        </div>
        <details className="nn-exact">
          <summary>Every number, accounted for <span aria-hidden="true">+</span></summary>
          <div className="nn-exact-content">
            <div className="nn-arithmetic"><div><p className="nn-detail-kicker">EVERY NUMBER, ACCOUNTED FOR</p><dl><div><dt>Presence reading × presence weight</dt><dd>{f(presence)} × {f(w1)} = <b>{f(products[0],3)}</b></dd></div><div><dt>Daylight reading × daylight weight</dt><dd>{f(daylight)} × {f(w2)} = <b>{f(products[1],3)}</b></dd></div><div><dt>Add both, then bias</dt><dd>{f(products[0],3)} + ({f(products[1],3)}) + ({f(bias)}) = <b>{f(sum,3)}</b></dd></div><div><dt>Apply sigmoid</dt><dd>1 / (1 + e<sup>−({f(sum,3)})</sup>) = <b>{f(output,4)}</b></dd></div></dl></div>
              <figure className="nn-curve"><svg viewBox="0 0 390 215" role="img" aria-label={`Sigmoid curve from total minus eight to plus eight. Your total ${sum.toFixed(3)} gives output ${output.toFixed(4)}.`}><path d="M34 32V174H354M194 32V174" stroke="#7498ab50" fill="none"/><path d="M34 103H354" stroke="#7498ab50" strokeDasharray="3 5"/><path d={curve} stroke="#65e5e0" strokeWidth="3" fill="none"/><path d={`M${34+(sum+8)*20} 174V${174-output*142}H34`} stroke="#f5c67b" strokeDasharray="3 4" fill="none"/><circle cx={34+(sum+8)*20} cy={174-output*142} r="6" fill="#ffe0a4" stroke="#142737" strokeWidth="2"/><text x="22" y="38" textAnchor="end">1</text><text x="22" y="108" textAnchor="end">½</text><text x="22" y="178" textAnchor="end">0</text><text x="34" y="196">−8</text><text x="194" y="196" textAnchor="middle">0</text><text x="354" y="196" textAnchor="end">+8</text></svg><figcaption>Total −8 to +8; output 0 to 1. The point uses the actual calculation.</figcaption></figure>
            </div><p className="nn-boundary">Each weighted reading ranges from −3 to +3; bias ranges from −2 to +2. Calculations use full precision. Sigmoid is one possible bend; modern networks use others too. This illustration explains a small calculation, not how biological brains work. It is not a trained or optimized lighting controller.</p>
          </div>
        </details>
      </div>
    </details>
  </div>;
}
