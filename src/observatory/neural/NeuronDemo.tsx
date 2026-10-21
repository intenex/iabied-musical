import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {sigmoid} from './model.ts';
import './neuron.css';

const INITIAL=[.75,.35,1.7,-1.2,-.15];
const PARAMETERS=[
  {label:'Input 1',min:-1,max:1,explain:'An input is an incoming number. Its weight decides how much it contributes.'},
  {label:'Input 2',min:-1,max:1,explain:'The second input has its own weight. Both weighted signals meet at the sum.'},
  {label:'Weight 1',min:-3,max:3,explain:'A weight scales an input. A negative weight reverses its contribution.'},
  {label:'Weight 2',min:-3,max:3,explain:'Change this weight to strengthen, silence or reverse the second signal.'},
  {label:'Bias',min:-2,max:2,explain:'Bias adds a number to the total, even when both inputs are zero.'},
] as const;
const STAGES=[
  {title:'Multiply',text:'Each input is multiplied by its weight. The two signed bars show the contributions.'},
  {title:'Add',text:'Add the two contributions and the bias. Opposite contributions can cancel.'},
  {title:'Bend',text:'The sigmoid curve turns the total into a number between zero and one.'},
  {title:'Output',text:'The output is a signal for the next calculation. It is not automatically a confidence score.'},
];
const f=(v:number,d=2)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');

export function NeuronDemo(){
  const [values,setValues]=useState(INITIAL),[selected,setSelected]=useState(2);
  const [stage,setStage]=useState(3),[playing,setPlaying]=useState(false),[traceOpen,setTraceOpen]=useState(false);
  const id=useId().replace(/:/g,''),bench=useRef<HTMLDivElement>(null);
  const [x1,x2,w1,w2,bias]=values,products=[x1*w1,x2*w2],sum=products[0]+products[1]+bias,output=sigmoid(sum),parameter=PARAMETERS[selected];
  useEffect(()=>{if(!playing)return;const timer=setTimeout(()=>{if(stage<3)setStage(stage+1);else setPlaying(false);},2600);return()=>clearTimeout(timer);},[playing,stage]);
  function change(value:number){setPlaying(false);setValues(old=>old.map((v,i)=>i===selected?value:v));}
  function reveal(){if(window.matchMedia('(max-width:760px)').matches)bench.current?.scrollIntoView({block:'start',behavior:'instant'});}
  function chooseStage(value:number){setPlaying(false);setStage(value);reveal();}
  const miniCurve=Array.from({length:81},(_,i)=>`${i?'L':'M'}${6+i*1.1},${57-sigmoid(-8+i*.2)*48}`).join(' ');
  const curve=Array.from({length:161},(_,i)=>`${i?'L':'M'}${34+i*2},${174-sigmoid(-8+i*.1)*142}`).join(' ');
  return <div className="nn-workbench" data-values={JSON.stringify(values)} data-sum={sum} data-output={output} data-stage={stage} ref={bench}>
    <div className="nn-console">
      <div className="nn-console-label"><span><i/> TWO SIGNALS. ONE CALCULATION.</span><span>LIVE</span></div>
      <div className={`nn-mechanism ${traceOpen?'nn-tracing':''}`} data-highlight={stage} role="group" aria-label="Live neuron: weighted inputs, sum and output">
        <svg className="nn-wires" viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={`${id}-wire`}><stop stopColor="#f5c67b"/><stop offset="1" stopColor="#65e5e0"/></linearGradient></defs><path d="M128 55H205Q250 55 280 105M128 155H205Q250 155 280 105M330 105H493" fill="none" stroke="#020610" strokeWidth="16"/><path d="M128 55H205Q250 55 280 105M128 155H205Q250 155 280 105M330 105H493" fill="none" stroke="#4c789550" strokeWidth="5"/><path d="M128 55H205Q250 55 280 105" fill="none" stroke={products[0]>=0?'#65e5e0':'#f5b285'} strokeWidth={1+Math.abs(products[0])*1.8}/><path d="M128 155H205Q250 155 280 105" fill="none" stroke={products[1]>=0?'#65e5e0':'#f5b285'} strokeWidth={1+Math.abs(products[1])*1.8}/><path d="M330 105H493" fill="none" stroke={`url(#${id}-wire)`} strokeWidth={2+output*4}/></svg>
        <div className="nn-inputs">{products.map((product,i)=><div className={`nn-input nn-input-${i}`} key={i} data-product={product}><span>Input {i+1} × weight</span><b>{f(values[i])} × {f(values[i+2])}</b><div className="nn-signed-track" aria-hidden="true"><i style={{left:`${50+Math.min(0,product)/6*100}%`,width:`${Math.abs(product)/6*100}%`,'--nn-sign':product>=0?'#65e5e0':'#f5b285'} as CSSProperties}/><em/></div><output>{product>=0?'+':''}{f(product,3)}</output></div>)}</div>
        <div className="nn-sum-stage"><div className="nn-soma"><span>Total incl. bias</span><output>{f(sum,3)}</output><small>bias {f(bias)}</small></div><span className="nn-stage-label">Add the signals</span></div>
        <div className="nn-output-stage"><div className="nn-output-lens"><span>Output</span><output>{Math.round(output*100)}<small>%</small></output><svg className="nn-bend-window" viewBox="0 0 100 65" role="img" aria-label={`Sigmoid transforms total ${sum.toFixed(3)} to output ${output.toFixed(4)}. Total axis minus eight to plus eight; output axis zero to one.`}><path d="M6 9V57H94M50 9V57" stroke="#89b8cb40" fill="none"/><path d={miniCurve} stroke="#7ee3d5" strokeWidth="2" fill="none"/><path d={`M${6+(sum+8)*5.5} 57V${57-output*48}H6`} stroke="#e5c68d" strokeWidth="1" strokeDasharray="2 2" fill="none"/><circle cx={6+(sum+8)*5.5} cy={57-output*48} r="3.4" fill="#ffe0a4"/></svg></div><span className="nn-stage-label">The sigmoid bend</span></div>
      </div>
      <div className="nn-control-deck">
        <div className="nn-control-heading"><label htmlFor={`${id}-parameter`}>Adjust<select id={`${id}-parameter`} aria-label="Choose a neuron control" value={selected} onChange={e=>{setPlaying(false);setSelected(Number(e.target.value));}}>{PARAMETERS.map((p,i)=><option key={p.label} value={i}>{p.label}</option>)}</select></label><output htmlFor={`${id}-range`}>{f(values[selected])}</output></div>
        <label className="nn-range-label" htmlFor={`${id}-range`}><span className="ob-sr-only">{parameter.label}</span><input id={`${id}-range`} aria-label={parameter.label} type="range" min={parameter.min} max={parameter.max} step=".05" value={values[selected]} onChange={e=>change(Number(e.target.value))}/></label>
        <div className="nn-range-ends"><span>{parameter.min}</span><span>0</span><span>+{parameter.max}</span></div>
        <p className="nn-control-hint">{parameter.explain}</p>
      </div>
      <div className="nn-caption"><span>Try cancelling the total. <strong>At zero, the output is 50%.</strong><small>Displayed numbers are rounded.</small></span><button onClick={()=>{setPlaying(false);setValues([...INITIAL]);setSelected(2);setStage(3);}}>Reset</button></div>
    </div>
    <details className="nn-trace" onToggle={e=>{setTraceOpen(e.currentTarget.open);if(!e.currentTarget.open)setPlaying(false);}}>
      <summary>Follow the signal, one step at a time <span aria-hidden="true">+</span></summary>
      <div className="nn-trace-content"><div className="nn-stages" role="group" aria-label="Neuron calculation steps">{STAGES.map((s,i)=><button key={s.title} aria-pressed={stage===i} onClick={()=>chooseStage(i)}><small>0{i+1}</small>{s.title}</button>)}</div>
        <div className="nn-trace-transport"><p aria-live="polite"><strong>{STAGES[stage].title}.</strong> {STAGES[stage].text}</p><button onClick={()=>{if(playing)setPlaying(false);else{setStage(0);setPlaying(true);reveal();}}}>{playing?'Pause trace':'Trace signal'}</button></div>
        <div className="nn-arithmetic"><div><p className="nn-detail-kicker">EVERY NUMBER, ACCOUNTED FOR</p><dl><div><dt>Input 1 × weight 1</dt><dd>{f(x1)} × {f(w1)} = <b>{f(products[0],3)}</b></dd></div><div><dt>Input 2 × weight 2</dt><dd>{f(x2)} × {f(w2)} = <b>{f(products[1],3)}</b></dd></div><div><dt>Add both, then bias</dt><dd>{f(products[0],3)} + ({f(products[1],3)}) + ({f(bias)}) = <b>{f(sum,3)}</b></dd></div><div><dt>Apply sigmoid</dt><dd>1 / (1 + e<sup>−({f(sum,3)})</sup>) = <b>{f(output,4)}</b></dd></div></dl></div>
          <figure className="nn-curve"><svg viewBox="0 0 390 215" role="img" aria-label={`Sigmoid curve from total minus eight to plus eight. Your total ${sum.toFixed(3)} gives output ${output.toFixed(4)}.`}><path d="M34 32V174H354M194 32V174" stroke="#7498ab50" fill="none"/><path d="M34 103H354" stroke="#7498ab50" strokeDasharray="3 5"/><path d={curve} stroke="#65e5e0" strokeWidth="3" fill="none"/><path d={`M${34+(sum+8)*20} 174V${174-output*142}H34`} stroke="#f5c67b" strokeDasharray="3 4" fill="none"/><circle cx={34+(sum+8)*20} cy={174-output*142} r="6" fill="#ffe0a4" stroke="#142737" strokeWidth="2"/><text x="22" y="38" textAnchor="end">1</text><text x="22" y="108" textAnchor="end">½</text><text x="22" y="178" textAnchor="end">0</text><text x="34" y="196">−8</text><text x="194" y="196" textAnchor="middle">0</text><text x="354" y="196" textAnchor="end">+8</text></svg><figcaption>The full reachable total: −8 to +8. The curve and point use the actual calculation.</figcaption></figure>
        </div><p className="nn-boundary">Bar scale: −3 to +3 per weighted input. Both curves: total −8 to +8; output 0–1. Displayed numbers are rounded; calculations use full precision. The weights are hand-adjusted here; training in the next lessons will adjust them from examples.</p>
      </div>
    </details>
  </div>;
}
