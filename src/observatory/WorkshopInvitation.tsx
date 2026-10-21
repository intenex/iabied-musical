import { useId, useState } from 'react';
import { useLearningProgress } from './learning-store.ts';
import './workshop-invitation.css';

const sigmoid = (signal: number) => 1 / (1 + Math.exp(-(signal / 10 - 5)));
const curve = Array.from({length:51},(_,i)=>`${234+i*1.84},${182-sigmoid(i*2)*75}`).join(' ');

export function WorkshopInvitation() {
  const [signal, setSignal] = useState(45);
  const { summary } = useLearningProgress();
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const activation = sigmoid(signal);
  return <section className="wi-invite" aria-labelledby="wi-title">
    <div className="wi-copy"><p className="ob-kicker">Inside the machine · 10 hands-on chapters</p><h2 id="wi-title">From your first neuron<br/>to the edge of<br/><em>what we understand.</em></h2><p>Make a signal. Teach a network. Break a shortcut. Find a feature. Then test whether your explanation survives an intervention.</p><div className="wi-route"><span><b>01</b> Build</span><i/><span><b>02</b> Train</span><i/><span><b>03</b> Investigate</span></div><a className="ob-button ob-button-primary" href="#/learn">Enter the Neural Workshop <span aria-hidden="true">↗</span></a><p className="ob-small ob-muted">Start with no background. Open the mathematics whenever you want.</p></div>
    <div className="wi-instrument"><div className="ob-instrument-label"><span>ONE SIGNAL. A VISIBLE CONSEQUENCE.</span><span>TRY IT ↓</span></div><svg viewBox="0 0 560 330" role="img" aria-label={`A toy neuron receives input ${signal} and outputs ${(activation * 100).toFixed(0)} percent activation. This is a sigmoid calculation, not an AI prediction.`}>
      <defs>
        <linearGradient id={`${prefix}-alloy`} x1=".1" y1="0" x2=".7" y2="1"><stop stopColor="#e6f6ff"/><stop offset=".1" stopColor="#7898ae"/><stop offset=".21" stopColor="#153145"/><stop offset=".47" stopColor="#08141f"/><stop offset=".69" stopColor="#6c92aa"/><stop offset=".75" stopColor="#bdced9"/><stop offset=".81" stopColor="#20394c"/><stop offset="1" stopColor="#091521"/></linearGradient>
        <linearGradient id={`${prefix}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8fe8ed" stopOpacity=".2"/><stop offset=".38" stopColor="#0d313f"/><stop offset=".41" stopColor="#9bdfeb" stopOpacity=".25"/><stop offset=".44" stopColor="#0a202e"/><stop offset="1" stopColor="#020b16"/></linearGradient>
        <linearGradient id={`${prefix}-signal`}><stop stopColor="#ffdf9a"/><stop offset=".45" stopColor="#e8b968"/><stop offset="1" stopColor="#e8b968" stopOpacity=".2"/></linearGradient>
        <linearGradient id={`${prefix}-output`}><stop stopColor="#65e5e0" stopOpacity=".2"/><stop offset="1" stopColor="#b3fff1"/></linearGradient>
        <radialGradient id={`${prefix}-field`}><stop stopColor="#71fff0" stopOpacity={.08+activation*.15}/><stop offset=".62" stopColor="#4babbf" stopOpacity=".03"/><stop offset="1" stopColor="#4babbf" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="280" cy="171" rx="246" ry="149" fill={`url(#${prefix}-field)`}/>
      <g fill="none" stroke="#6e99b8" strokeWidth=".6" strokeOpacity=".18"><path d="M26 85V47l10-10h108M416 37h108l10 10v38M26 239v29l10 10h108M416 278h108l10-10v-29"/><path d="M25 158H535M280 27V291" strokeDasharray="2 6"/><ellipse cx="280" cy="241" rx="223" ry="49"/><ellipse cx="280" cy="241" rx="175" ry="31"/>{[-2,-1,1,2].map(i=><path key={i} d={`M${280+i*25} 210 ${280+i*100} 290`} strokeOpacity=".6"/>)}</g>
      <ellipse cx="280" cy="253" rx="115" ry="24" fill="#010711"/><path d="M199 240v10c0 22 162 22 162 0v-10" fill={`url(#${prefix}-alloy)`} stroke="#719bb1" strokeWidth=".5"/><ellipse cx="280" cy="240" rx="81" ry="17" fill="#081521" stroke="#5a7c94" strokeWidth=".7"/><ellipse cx="280" cy="238" rx="68" ry="12" fill="none" stroke="#7bd3dc" strokeWidth=".6" strokeOpacity=".55"/>
      <path d="M68 169H194M367 169H492" stroke="#020912" strokeWidth="22"/><path d="M68 159H194M367 159H492" stroke={`url(#${prefix}-alloy)`} strokeWidth="13"/><path d="M68 158H194" stroke={`url(#${prefix}-signal)`} strokeWidth={1.2+signal/28}/><path d="M367 158H492" stroke={`url(#${prefix}-output)`} strokeWidth={1.2+activation*4} opacity={.25+activation*.75}/>
      {[134,151,168,392,409,426].map(x=><path key={x} d={`M${x} 151v14`} stroke="#78a6bf" strokeWidth=".5" opacity=".5"/>)}
      <circle cx="280" cy="157" r="97" fill="#04101c" stroke="#152e43" strokeWidth="9"/><circle cx="280" cy="147" r="97" fill="#0b1b2a" stroke={`url(#${prefix}-alloy)`} strokeWidth="7"/>
      <circle cx="280" cy="147" r="87" fill="none" stroke="#b8d6e7" strokeWidth=".6" strokeOpacity=".55"/>
      <circle cx="280" cy="147" r="81" fill={`url(#${prefix}-glass)`} stroke="#5b93aa" strokeWidth="1"/>
      <circle cx="280" cy="147" r="75" fill="#04121d" stroke="#65e5e0" strokeOpacity=".2"/>
      <circle cx="280" cy="147" r="72" fill={`url(#${prefix}-field)`}/>
      <circle cx="280" cy="147" r="91" fill="none" stroke="#82f7ed" strokeWidth="2" pathLength="100" strokeDasharray={`${activation*100} 100`} transform="rotate(137 280 147)" opacity={.35+activation*.5}/>
      <g stroke="#8baec4" strokeWidth="1">{Array.from({length:40},(_,i)=><path key={i} d="M280 62v3" transform={`rotate(${i*9} 280 147)`} opacity={i%5===0?.8:.3}/>)}</g>
      <g fill={`url(#${prefix}-alloy)`} stroke="#96bccf" strokeWidth=".6">{[0,90,180,270].map(angle=><g key={angle} transform={`rotate(${angle} 280 147)`}><path d="m271 38 4-4h10l4 4v23h-18Z"/><path d="M276 41h8v9h-8Z" fill="#112637"/><path d="M279 43h2v5h-2Z" fill="#bcfff7" stroke="none"/></g>)}</g>
      <g fill="none" stroke="#81bbce" strokeWidth=".5" strokeOpacity=".22"><path d="M234 104v79h96M234 145h93M280 105v78M257 105v78M303 105v78"/><path d="M234 121h93M234 164h93"/></g>
      <polyline points={curve} fill="none" stroke="#102f3d" strokeWidth="6"/><polyline points={curve} fill="none" stroke="#a6ffef" strokeWidth="1.8"/>
      <path d={`M${234+signal*.92} 182V${182-activation*75}H234`} fill="none" stroke="#f5c67b" strokeWidth=".6" strokeDasharray="2 3" opacity=".7"/>
      <circle cx={234+signal*.92} cy={182-activation*75} r="5" fill="#07232c" stroke="#fff1ce" strokeWidth="1"/><circle cx={234+signal*.92} cy={182-activation*75} r="2" fill="#fff1ce"/>
      <text x="280" y="211" textAnchor="middle" className="wi-svg-label">SIGMOID</text>
      {[68,492].map((x,i)=><g key={x}>
        <path d={`M${x-31} 133l8-8h46l8 8v51l-8 8h-46l-8-8Z`} transform="translate(0 5)" fill="#010812"/>
        <path d={`M${x-31} 128l8-8h46l8 8v51l-8 8h-46l-8-8Z`} fill={`url(#${prefix}-alloy)`} stroke="#91afc3" strokeWidth=".6"/>
        <path d={`M${x-27} 130l6-6h42l6 6v46l-6 6h-42l-6-6Z`} fill="#071522" stroke={i?'#65e5e0':'#f5c67b'} strokeWidth=".6" strokeOpacity=".7"/>
        <text x={x} y="159" textAnchor="middle" fill={i?'#b1fff2':'#ffe0a0'} fontSize={i?'15':'19'} fontFamily="monospace">{i?activation.toFixed(2):signal}</text>
        <path d={`M${x-18} 170h36`} stroke="#51758c" strokeWidth="2"/><path d={`M${x-18} 170h${(i?activation:signal/100)*36}`} stroke={i?'#65e5e0':'#f5c67b'} strokeWidth="2"/>
      </g>)}
      <g className="wi-svg-label"><text x="68" y="215" textAnchor="middle">INPUT</text><text x="492" y="215" textAnchor="middle">OUTPUT</text></g>
    </svg><div className="wi-readouts" aria-hidden="true"><span>Input <b>{signal}</b></span><span>A smooth switch</span><span>Output <b>{activation.toFixed(2)}</b></span></div><label className="wi-slider"><span>Send a stronger signal <b>{signal}</b></span><input type="range" aria-label="Preview neuron input" min="0" max="100" value={signal} onChange={e => setSignal(Number(e.target.value))}/></label><p>The output changes continuously. In the workshop, you’ll control the weights and teach a whole network.</p></div>
    <a className="wi-progress" href="#/progress"><span><i aria-hidden="true">✧</i><strong>{summary.solved ? `${summary.solved} challenges solved · ${summary.xp} practice XP` : 'Your learning constellation starts here'}</strong></span><span>Explore challenges &amp; your progress ↗</span></a>
  </section>;
}
