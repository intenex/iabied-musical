import { useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { useLearningProgress } from './learning-store.ts';
import './workshop-invitation.css';

// The original preview rule. This demonstration does not train or save a model.
const sigmoid = (signal: number) => 1 / (1 + Math.exp(-(signal / 10 - 5)));
const curve = Array.from({ length: 101 }, (_, signal) => `${45 + signal * 3.6},${158 - sigmoid(signal) * 126}`).join(' ');

function ReadingLight({ signal, activation, prefix }: { signal: number; activation: number; prefix: string }) {
  return <svg className="wi-room" viewBox="0 0 560 330" role="img" aria-label={`A reading lamp lights an open book. Your brightness request is ${signal} out of 100. The lamp output is ${(activation * 100).toFixed(1)} percent.`}>
    <defs>
      <linearGradient id={`${prefix}-wall`} x2="1" y2="1"><stop stopColor="#142c37"/><stop offset="1" stopColor="#0b1721"/></linearGradient>
      <linearGradient id={`${prefix}-desk`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#415053"/><stop offset=".12" stopColor="#24363c"/><stop offset="1" stopColor="#112129"/></linearGradient>
      <linearGradient id={`${prefix}-brass`} x1="0" x2="1"><stop stopColor="#73634c"/><stop offset=".23" stopColor="#e7d4a5"/><stop offset=".44" stopColor="#ab9773"/><stop offset=".72" stopColor="#544e43"/><stop offset="1" stopColor="#bfa883"/></linearGradient>
      <linearGradient id={`${prefix}-enamel`} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#84aaa2"/><stop offset=".18" stopColor="#527f78"/><stop offset=".63" stopColor="#1d4b4b"/><stop offset="1" stopColor="#123437"/></linearGradient>
      <linearGradient id={`${prefix}-paper`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b8b6a6"/><stop offset=".6" stopColor="#8f9a94"/><stop offset="1" stopColor="#596e6c"/></linearGradient>
      <linearGradient id={`${prefix}-beam`} x1=".6" y1="0" x2=".4" y2="1"><stop stopColor="#ffe2a1" stopOpacity=".38"/><stop offset="1" stopColor="#f4d092" stopOpacity="0"/></linearGradient>
      <radialGradient id={`${prefix}-pool`}><stop stopColor="#ffe8ad" stopOpacity=".83"/><stop offset=".65" stopColor="#e4ba70" stopOpacity=".24"/><stop offset="1" stopColor="#e4ba70" stopOpacity="0"/></radialGradient>
      <radialGradient id={`${prefix}-bulb`}><stop stopColor="#fff9da"/><stop offset=".55" stopColor="#ffe3a1"/><stop offset="1" stopColor="#c4a36d"/></radialGradient>
      <clipPath id={`${prefix}-pages`}><path d="M98 234Q156 211 226 239Q258 210 323 224L310 270Q261 256 223 279Q157 250 91 265Z"/></clipPath>
    </defs>
    <path d="M0 0H560V263H0Z" fill={`url(#${prefix}-wall)`}/>
    <path d="M23 0V247M23 247H540" fill="none" stroke="#648080" strokeOpacity=".2"/>
    <path d="M44 26H188V162H44Z" fill="#07131e" stroke="#728d9255" strokeWidth="5"/>
    <path d="M51 33H181V155H51Z" fill="#142737"/>
    <path d="M52 141L79 125L108 138L139 113L181 137V155H52Z" fill="#243d48"/>
    <path d="M51 158H188L199 167H39Z" fill="#486064"/>
    <path d="M117 30V159M48 99H184" stroke="#2c414a" strokeWidth="5"/>
    <circle cx="153" cy="61" r="13" fill="#d5d9bd"/>
    <path d="M160 49a13 13 0 0 0 0 24 13 13 0 1 1 0-24" fill="#ece8cb"/>
    <path d="M211 74H263M211 82H247" stroke="#93a8a1" strokeOpacity=".22" strokeWidth="2"/>
    <path d="M0 249L560 228V330H0Z" fill={`url(#${prefix}-desk)`}/>
    <path d="M0 279L560 251M0 312L560 278" stroke="#91a6a2" strokeOpacity=".1"/>
    <ellipse cx="257" cy="276" rx="207" ry="33" fill="#030f15" opacity=".5"/>
    <ellipse className="wi-light-change" cx="220" cy="253" rx="192" ry="63" fill={`url(#${prefix}-pool)`} opacity={activation}/>
    <path d="M324 107L70 273Q203 327 350 267L365 122Z" className="wi-light-change" fill={`url(#${prefix}-beam)`} opacity={activation}/>
    <path d="M93 237L224 260L326 228L318 277L223 289L87 272Z" fill="#284b4b" stroke="#668b80" strokeWidth="1.3"/>
    <path d="M91 241L223 274L321 233L315 274L223 284L90 269Z" fill="#c0bca5"/>
    <path d="M98 234Q156 211 226 239Q258 210 323 224L310 270Q261 256 223 279Q157 250 91 265Z" fill={`url(#${prefix}-paper)`} stroke="#ced2ba" strokeOpacity=".5"/>
    <g clipPath={`url(#${prefix}-pages)`}>
      <path className="wi-light-change" d="M85 207H331V291H85Z" fill="#fff0c2" opacity={activation * .86}/>
      <path d="M225 239L223 280" stroke="#657467" strokeWidth="3"/>
      {[0, 1, 2, 3, 4].map(line => <g key={line} fill="none" stroke="#465b58" strokeWidth="1.5" strokeOpacity=".75"><path d={`M113 ${236 + line * 5}Q158 ${227 + line * 5} 207 ${245 + line * 5}`}/><path d={`M242 ${241 + line * 5}Q272 ${228 + line * 5} 305 ${233 + line * 5}`}/></g>)}
    </g>
    <path d="M222 281L235 299L242 292L250 298L242 275" fill="#b17657" stroke="#d19e74" strokeWidth=".8"/>
    <path d="M354 274Q340 291 374 296H472Q493 295 505 307" fill="none" stroke="#08151a" strokeWidth="4"/>
    <ellipse cx="414" cy="270" rx="65" ry="15" fill="#061119"/>
    <path d="M354 254V265C354 285 479 285 479 265V254Z" fill={`url(#${prefix}-enamel)`} stroke="#57817a"/>
    <ellipse cx="416" cy="254" rx="62" ry="15" fill={`url(#${prefix}-enamel)`} stroke="#88ada1" strokeWidth="1.2"/>
    <ellipse cx="416" cy="252" rx="46" ry="9" fill="none" stroke="#9bbca8" strokeOpacity=".25"/>
    <path d="M415 251L435 167L362 78" fill="none" stroke="#06151c" strokeWidth="13" strokeLinecap="round"/>
    <path d="M413 247L433 164L360 76" fill="none" stroke={`url(#${prefix}-brass)`} strokeWidth="7" strokeLinecap="round"/>
    <path d="M408 244L427 166L354 80" fill="none" stroke="#d5c297" strokeWidth="1"/>
    <circle cx="432" cy="164" r="12" fill="#234a49" stroke="#93a38c" strokeWidth="2"/>
    <circle cx="432" cy="164" r="4" fill={`url(#${prefix}-brass)`}/>
    <circle cx="360" cy="77" r="10" fill={`url(#${prefix}-brass)`}/>
    <path d="M347 69Q363 66 369 80L383 112Q351 142 305 116L326 79Q333 68 347 69Z" fill={`url(#${prefix}-enamel)`} stroke="#80a499" strokeWidth="1.2"/>
    <path d="M334 78Q345 70 354 76M327 88L318 105" fill="none" stroke="#aecbbb" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round"/>
    <ellipse cx="344" cy="115" rx="40" ry="12" fill="#1b2928" stroke="#a9b99a" strokeWidth="1.3"/>
    <ellipse className="wi-light-change" cx="344" cy="115" rx="36" ry="9" fill={`url(#${prefix}-bulb)`} opacity={activation}/>
    <path d="M394 249V255Q404 261 414 254V249" fill={`url(#${prefix}-brass)`}/>
    <ellipse cx="404" cy="248" rx="10" ry="6" fill="#c6ba95" stroke="#ead8ad" strokeWidth=".7"/>
    <g className="wi-knob" style={{ transform: `rotate(${-125 + signal * 2.5}deg)` }}><path d="M404 248L404 243" stroke="#344e4a" strokeWidth="2" strokeLinecap="round"/></g>
    <path d="M475 206L479 242Q495 249 511 239L509 204Z" fill="#53696a" stroke="#91a39b"/>
    <ellipse cx="492" cy="205" rx="17" ry="5" fill="#283b3f" stroke="#a6b3a5"/>
    <path d="M510 212Q532 210 527 228Q522 238 512 234" fill="none" stroke="#8fa19a" strokeWidth="4"/>
    <ellipse cx="491" cy="205" rx="13" ry="3" fill="#131e23"/>
    <path d="M71 301H152" stroke="#829b94" strokeOpacity=".2"/>
  </svg>;
}

export function WorkshopInvitation() {
  const [signal, setSignal] = useState(45);
  const { summary } = useLearningProgress();
  const motion = useHomeMotion<HTMLElement>();
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const activation = sigmoid(signal);
  const percentage = (activation * 100).toFixed(1);
  return <section ref={motion.ref} className="wi-invite" data-motion={motion.running ? 'running' : 'paused'} aria-labelledby={`${prefix}-title`}>
    <div className="wi-copy">
      <p className="ob-kicker">The Neural Workshop · Start from zero</p>
      <h2 id={`${prefix}-title`}>You can understand<br/>the machinery.<br/><em>Start with a light.</em></h2>
      <p>Move one number. Watch a lamp respond. Then build a tiny network, teach it with examples, and investigate what it learned.</p>
      <div className="wi-route" aria-label="Workshop path"><span><b>01</b> Build</span><i aria-hidden="true"/><span><b>02</b> Train</span><i aria-hidden="true"/><span><b>03</b> Investigate</span></div>
      <a className="ob-button ob-button-primary" href="#/learn">Enter the Neural Workshop <span aria-hidden="true">↗</span></a>
      <p className="ob-small ob-muted">10 hands-on chapters. No background needed.<br/>The mathematics is there when you want it.</p>
    </div>
    <div className="wi-instrument">
      <div className="wi-scene-heading"><span>A SMALL FIRST EXPERIMENT</span><h3>Make the page brighter.</h3><p>Slide the request up. Watch the lamp light the book.</p></div>
      <ReadingLight signal={signal} activation={activation} prefix={prefix}/>
      <div className="wi-readouts"><div><span>Your request</span><strong>{signal}<small> / 100</small></strong></div><span className="wi-flow-arrow" aria-hidden="true">→</span><div><span>Lamp output</span><strong>{percentage}<small>%</small></strong></div></div>
      <label className="wi-slider" htmlFor={`${prefix}-signal`}><span>Brightness request <b>Try moving this ↔</b></span></label>
      <input className="wi-range" id={`${prefix}-signal`} type="range" min="0" max="100" value={signal} aria-describedby={`${prefix}-rule`} aria-valuetext={`${signal} out of 100. Lamp output ${percentage} percent.`} onChange={event => setSignal(Number(event.target.value))}/>
      <div className="wi-range-ends" aria-hidden="true"><span>Less light</span><span>More light</span></div>
      <p className="wi-rule" id={`${prefix}-rule`}>One hand-chosen rule turns your request into light. Nothing is learning yet.</p>
      <details className="wi-depth"><summary>See the rule <span>Optional mathematics</span></summary><div>
        <p>The rule is a <strong>sigmoid</strong>: a smooth S-shaped curve. Small requests barely light the lamp; requests near the middle change it more; large requests approach full brightness.</p>
        <svg viewBox="0 0 440 200" role="img" aria-label={`Brightness request versus lamp output. The current request ${signal} produces ${percentage} percent output.`}>
          <path d="M45 32V158H405M45 95H405M225 32V158" fill="none" stroke="#91aea746" strokeWidth="1"/>
          <polyline points={curve} fill="none" stroke="#cce3c6" strokeWidth="2.5"/>
          <path d={`M${45 + signal * 3.6} 158V${158 - activation * 126}H45`} fill="none" stroke="#eed39f" strokeDasharray="3 4"/>
          <circle cx={45 + signal * 3.6} cy={158 - activation * 126} r="5" fill="#f3d49a" stroke="#122529" strokeWidth="2"/>
          <g className="wi-curve-labels"><text x="45" y="20">Lamp output (%)</text><text x="12" y="39">100</text><text x="23" y="162">0</text><text x="43" y="178">0</text><text x="215" y="178">50</text><text x="386" y="178">100</text><text x="225" y="197" textAnchor="middle">Brightness request</text></g>
        </svg>
        <p className="wi-formula"><code>output = 1 / (1 + e<sup>−(request / 10 − 5)</sup>)</code><span>At {signal}: {activation.toFixed(4)} × 100 ≈ {percentage}%</span></p>
        <p>This preview uses a fixed rule. The workshop begins with a different lamp exercise: you control how daylight affects its output, then learn how training changes a network’s rules.</p>
      </div></details>
    </div>
    <a className="wi-progress" href="#/progress"><span><i aria-hidden="true">✧</i><strong>{summary.solved ? `${summary.solved} challenges solved · ${summary.xp} practice XP` : 'Your learning constellation starts here'}</strong></span><span>Explore challenges &amp; your progress ↗</span></a>
  </section>;
}
