import { useId, useState } from 'react';
import { useLearningProgress } from './learning-store.ts';
import './workshop-invitation.css';

export function WorkshopInvitation() {
  const [signal, setSignal] = useState(45);
  const { summary } = useLearningProgress();
  const prefix = useId().replace(/:/g, '');
  const activation = 1 / (1 + Math.exp(-(signal / 10 - 5)));
  return <section className="wi-invite" aria-labelledby="wi-title">
    <div className="wi-copy"><p className="ob-kicker">A new way into the machine · 10 hands-on chapters</p><h2 id="wi-title">From your first neuron<br/>to the edge of<br/><em>what we understand.</em></h2><p>Make a signal. Teach a network. Break a shortcut. Find a feature. Then test whether your explanation survives an intervention.</p><div className="wi-route"><span>01 · Build</span><i/><span>02 · Train</span><i/><span>03 · Investigate</span></div><a className="ob-button ob-button-primary" href="#/learn">Enter the Neural Workshop ↗</a><p className="ob-small ob-muted">Start with no background. Open the mathematics whenever you want.</p></div>
    <div className="wi-instrument"><div className="ob-instrument-label"><span>ONE SIGNAL. A VISIBLE CONSEQUENCE.</span><span>TRY IT ↓</span></div><svg viewBox="0 0 460 250" role="img" aria-label={`A toy neuron receives input ${signal} and outputs ${(activation * 100).toFixed(0)} percent activation. This is a sigmoid calculation, not an AI prediction.`}>
      <defs><linearGradient id={`${prefix}-signal`}><stop stopColor="#e9bc79"/><stop offset="1" stopColor="#92e3d2"/></linearGradient><radialGradient id={`${prefix}-neuron`}><stop stopColor="#8ad8c5" stopOpacity={activation * .5}/><stop offset="1" stopColor="#8ad8c5" stopOpacity="0"/></radialGradient></defs>
      <g stroke="#365453" fill="none"><circle cx="230" cy="125" r="100" strokeDasharray="2 7"/><path d="M25 125H435M230 15V235" strokeDasharray="2 8"/></g><circle cx="230" cy="125" r="110" fill={`url(#${prefix}-neuron)`}/>
      <path d="M65 125H185" stroke={`url(#${prefix}-signal)`} strokeWidth={1 + signal / 12}/><path d="M275 125H395" stroke="#92e3d2" strokeWidth={1 + activation * 9}/>
      {[0, 1, 2, 3].map(i => <g key={i}><circle cx={87 + i * 27} cy="125" r={2 + signal / 40} fill="#f3ce94"/><circle cx={298 + i * 27} cy="125" r={2 + activation * 4} fill="#bafbe4" opacity={.15 + activation * .85}/></g>)}
      <circle cx="65" cy="125" r="28" fill="#252c29" stroke="#e9bc79"/><circle cx="230" cy="125" r="45" fill="#10272d" stroke="#9cd5c5"/><circle cx="395" cy="125" r="28" fill="#112d2d" stroke="#92e3d2"/>
      <text x="65" y="132" textAnchor="middle" fill="#f1d49e" fontSize="20" fontFamily="monospace">{signal}</text><path d="M205 141C225 141 223 110 251 110" fill="none" stroke="#bbefdc" strokeWidth="2"/><text x="395" y="131" textAnchor="middle" fill="#bafbe4" fontSize="16" fontFamily="monospace">{activation.toFixed(2)}</text>
      <g fill="#abc6c1" fontSize="10" textAnchor="middle" fontFamily="monospace"><text x="65" y="180">INPUT</text><text x="230" y="197">A SMOOTH SWITCH</text><text x="395" y="180">OUTPUT</text></g>
    </svg><label className="wi-slider"><span>Send a stronger signal <b>{signal}</b></span><input type="range" aria-label="Preview neuron input" min="0" max="100" value={signal} onChange={e => setSignal(Number(e.target.value))}/></label><p>The output changes continuously. In the workshop, you’ll control the weights and teach a whole network.</p></div>
    <a className="wi-progress" href="#/progress"><span><i aria-hidden="true">✧</i><strong>{summary.solved ? `${summary.solved} challenges solved · ${summary.xp} practice XP` : 'Your learning constellation starts here'}</strong></span><span>Explore challenges &amp; your progress ↗</span></a>
  </section>;
}
