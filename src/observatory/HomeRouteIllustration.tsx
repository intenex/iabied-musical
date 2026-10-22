import { useId, useState, type CSSProperties } from 'react';
import { useHomeMotion } from './home-motion.ts';
import './home-route-illustration.css';

const COPY: Record<string, { action: string; undo: string; before: string; after: string }> = {
  test: { action: 'Change the example', undo: 'Restore the first example', before: 'The same easy example passes both tests.', after: 'A new example reveals a rule that fails.' },
  decide: { action: 'Add: keep the park', undo: 'Try just: more homes', before: '“Build more homes.” This proposal builds over the park.', after: 'The park stays. The homes move farther away. What else matters?' },
  imagine: { action: 'Make space for nature', undo: 'Return to the first design', before: 'A city grows. What should it leave room for?', after: 'A different choice gives trees room to grow.' },
};

export function HomeRouteIllustration({ kind }: { kind: string }) {
  if (kind === 'build') return <BuildPreview />;
  if (kind === 'challenge') return <ChallengePreview />;
  return <IllustratedRoute kind={kind} />;
}

function PreviewMaterials({ id }: { id: string }) {
  return <defs>
    <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e2eff0"/><stop offset=".22" stopColor="#7399ab"/><stop offset=".45" stopColor="#173347"/><stop offset=".65" stopColor="#abc5ce"/><stop offset="1" stopColor="#163147"/></linearGradient>
    <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#99d9dc" stopOpacity=".24"/><stop offset=".45" stopColor="#173e4b" stopOpacity=".8"/><stop offset="1" stopColor="#071a2b"/></linearGradient>
    <radialGradient id={`${id}-halo`}><stop stopColor="currentColor" stopOpacity=".18"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
  </defs>;
}

function PreviewMotionControl({ motion }: { motion: ReturnType<typeof useHomeMotion<HTMLDivElement>> }) {
  return <button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button>;
}

function BuildPreview() {
  const id = `build-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [input, setInput] = useState(3);
  const [touched, setTouched] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  // This is an inspectable ReLU calculation with hand-set parameters, not training.
  const doubled = input * 2;
  const raw = doubled - 8;
  const output = Math.max(0, raw);
  const description = `Input ${input}, doubled to ${doubled}, minus 8 gives ${raw}. ${raw < 0 ? 'A negative result becomes zero.' : `Output ${output}.`}`;
  return <div ref={motion.ref} className="home-route-art route-build route-calculation" data-motion={motion.running ? 'running' : 'paused'} data-output={output} style={{ '--route-input': input / 10, '--route-output': output / 12 } as CSSProperties}>
    <svg viewBox="0 0 360 220" role="img" aria-label={description}>
      <PreviewMaterials id={id}/>
      <ellipse cx="180" cy="112" rx="172" ry="106" fill={`url(#${id}-halo)`}/>
      <path d="m24 175 153-61 159 62-151 39Z" fill={`url(#${id}-glass)`} stroke="#82a8b9" strokeOpacity=".5"/>
      <ellipse cx="179" cy="185" rx="144" ry="15" fill="#020a12" opacity=".65"/>
      <g className="route-build-connections" fill="none" stroke="#3c6673" strokeWidth="5"><path d="M87 115h43m91 0h43"/></g>
      <path d="M87 115h43" fill="none" stroke="currentColor" strokeWidth={1 + input / 3} opacity={.2 + input / 13}/>
      <path d="M221 115h43" fill="none" stroke="currentColor" strokeWidth={1 + output / 3} opacity={output ? .85 : .14}/>
      <g className="route-input-vessel"><path d="M39 61q24-14 48 0v106q-24 15-48 0Z" fill={`url(#${id}-metal)`} stroke="#b7d8df" strokeWidth=".8"/><ellipse cx="63" cy="61" rx="24" ry="10" fill="#244450" stroke="#b3d8db" strokeWidth=".8"/><rect x="48" y="77" width="30" height="80" rx="13" fill="#061824" stroke="#74a8ad" strokeWidth=".7"/><rect className="route-input-fill" x="53" y="82" width="20" height="70" rx="9" fill="currentColor"/><path d="M45 169q18 8 36 0" fill="none" stroke="#d1e5df" strokeWidth="1.5"/></g>
      <g className="route-build-processor"><path d="m130 66 45-18 46 18v104l-46 19-45-19Z" fill={`url(#${id}-metal)`} stroke="#bedbe0" strokeWidth=".8"/><path d="m130 66 45 19 46-19m-46 19v104" fill="none" stroke="#d9eded" strokeWidth=".6"/><path d="M140 86h70v74h-70Z" fill="#0c2531" stroke="#82b3ba" strokeWidth=".8"/><path d="M141 123h68" stroke="#587d88" strokeWidth=".7"/><text className="route-build-operation" x="175" y="113" textAnchor="middle">× 2</text><text className="route-build-operation" x="175" y="148" textAnchor="middle">− 8</text><path d="M144 171h18m26 0h19" stroke="currentColor" strokeWidth="2"/></g>
      <g className="route-output-vessel"><circle cx="289" cy="116" r="40" fill={`url(#${id}-metal)`} stroke="#d1e7e8" strokeWidth=".8"/><circle cx="289" cy="116" r="32" fill={`url(#${id}-glass)`} stroke="currentColor" strokeOpacity=".5"/><circle className="route-output-meter" cx="289" cy="116" r="32" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray={`${output / 12 * 100} 100`} transform="rotate(-90 289 116)"/><text className="route-build-value" x="289" y="123" textAnchor="middle">{output}</text><path d="M268 159v13h42v-13" fill={`url(#${id}-metal)`} stroke="#a5c8d0" strokeWidth=".8"/></g>
      <text className="route-build-value" x="63" y="42" textAnchor="middle">{input}</text><text x="63" y="196" textAnchor="middle">INPUT</text><text x="175" y="209" textAnchor="middle">FIXED RULE</text><text x="289" y="196" textAnchor="middle">OUTPUT</text>
      {touched && <g key={input} className="route-build-signal" fill="none" stroke="currentColor" strokeWidth="3"><path className="route-build-pulse" d="M89 115h39"/>{output > 0 && <path className="route-build-pulse route-build-pulse-out" d="M223 115h37"/>}</g>}
    </svg>
    <div className="route-build-control"><label htmlFor={`${id}-input`}>Input signal <output htmlFor={`${id}-input`} aria-hidden="true">{input}<small> / 10</small></output></label><input id={`${id}-input`} type="range" min="0" max="10" step="1" value={input} aria-describedby={`${id}-calculation ${id}-boundary`} onChange={event => { setInput(Number(event.target.value)); setTouched(true); }}/><div className="route-build-equation" id={`${id}-calculation`} aria-live="polite"><span>{input} × 2 − 8 = {raw}</span><strong>Output <b>{output}</b></strong></div></div>
    <p className="home-route-caption route-build-explanation">{raw < 0 ? 'A negative result becomes zero. Try an input above 4.' : output === 0 ? 'At 4, the result is exactly zero. Go one step higher.' : 'The signal gets through. Lower the input to see where it stops.'}</p>
    <div className="route-preview-foot"><p id={`${id}-boundary`}>A hand-set teaching neuron.<br/>The rule stays fixed.</p><PreviewMotionControl motion={motion}/></div>
  </div>;
}

type Objection = 'name' | 'new-case';

function ChallengePreview() {
  const id = `challenge-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [objection, setObjection] = useState<Objection | null>(null);
  const motion = useHomeMotion<HTMLDivElement>();
  const relevant = objection === 'new-case';
  const result = relevant ? 'A failure in a new situation challenges that assumption. It doesn’t settle the whole safety question.' : objection === 'name' ? 'Disliking its name doesn’t test that assumption. The gap between test results and safety remains.' : 'The missing step: do these tests cover what the system will face in use?';
  return <div ref={motion.ref} className="home-route-art route-challenge route-argument-preview" data-motion={motion.running ? 'running' : 'paused'} data-objection={objection ?? 'none'}>
    <p className="route-argument-claim"><span>Try this argument</span>“It passed the tests.<br/>So it will be safe in use.”</p>
    <svg viewBox="0 0 360 190" role="img" aria-label={`The argument links passing tests to safety in use, through the assumption that the tests cover real use. ${result}`}>
      <PreviewMaterials id={id}/>
      <ellipse cx="180" cy="108" rx="173" ry="80" fill={`url(#${id}-halo)`}/>
      <path d="m22 134 147-56 169 57-148 45Z" fill={`url(#${id}-glass)`} stroke="#8ca5c7" strokeOpacity=".4"/>
      <g className="route-premise-link" fill="none"><path d="M89 80h39m103 0h40" stroke="#a5b9da" strokeWidth="3"/><path className="route-assumption-wire" d="M89 80h182" stroke="currentColor" strokeWidth="2" strokeDasharray="4 5"/></g>
      <g><path d="m33 42 28-11 28 11v71l-28 11-28-11Z" fill={`url(#${id}-metal)`} stroke="#c4dbe7" strokeWidth=".8"/><path d="M41 51h40v53H41Z" fill="#0b2330" stroke="#9dbdd0" strokeWidth=".7"/><path d="m50 67 7 6 15-17m-22 30 7 6 15-17" fill="none" stroke="#b8ded4" strokeWidth="2"/><text x="61" y="145" textAnchor="middle">TESTS PASSED</text></g>
      <g className="route-assumption"><path d="M128 57h103v46H128Z" fill="#142535" stroke="currentColor" strokeWidth="1"/><path d="m128 57 10-9h103l-10 9m0 0 10-9v46l-10 9" fill={`url(#${id}-metal)`} stroke="#a8bfd4" strokeWidth=".6"/><text className="route-assumption-label" x="180" y="76" textAnchor="middle">TESTS COVER</text><text className="route-assumption-label" x="180" y="91" textAnchor="middle">REAL USE?</text><path className="route-assumption-marker" d="M143 109h74" stroke="#f3ce96" strokeWidth="3"/></g>
      <g><path d="m271 42 28-11 28 11v71l-28 11-28-11Z" fill={`url(#${id}-metal)`} stroke="#c4dbe7" strokeWidth=".8"/><path d="M279 51h40v53h-40Z" fill="#0b2330" stroke="#9dbdd0" strokeWidth=".7"/><text className="route-verdict-question" x="299" y="88" textAnchor="middle">?</text><text x="299" y="145" textAnchor="middle">SAFE IN USE?</text></g>
      {objection && <g key={objection} className="route-objection-card"><path d={relevant ? 'M180 160v-43' : 'M53 162h49'} fill="none" stroke={relevant ? '#efc896' : '#7b93af'} strokeWidth="1.5" strokeDasharray="3 4"/>{relevant && <path d="m175 122 5-6 5 6" fill="none" stroke="#efc896" strokeWidth="1.5"/>}<rect x={relevant ? 137 : 34} y="153" width="86" height="28" rx="4" fill={relevant ? '#39302c' : '#1b293b'} stroke={relevant ? '#e4bb87' : '#829bb5'} strokeWidth=".8"/><text className="route-objection-label" x={relevant ? 180 : 77} y="171" textAnchor="middle">{relevant ? 'NEW TEST FAILS' : 'NAME DISLIKED'}</text></g>}
    </svg>
    <fieldset className="route-objection-controls"><legend>Which objection tests the missing step?</legend><div>{([{ id: 'name', label: '“I dislike its name.”' }, { id: 'new-case', label: '“It fails a new example.”' }] as const).map(choice => <button type="button" key={choice.id} aria-pressed={objection === choice.id} onClick={() => setObjection(previous => previous === choice.id ? null : choice.id)}>{choice.label}</button>)}</div></fieldset>
    <p className="home-route-caption route-objection-result" aria-live="polite">{result}</p>
    <div className="route-preview-foot"><p>An illustrated argument.<br/>The safety question stays open.</p><PreviewMotionControl motion={motion}/></div>
  </div>;
}

function IllustratedRoute({ kind }: { kind: string }) {
  const id = `route-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [changed, setChanged] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const copy = COPY[kind] ?? COPY.test;
  return <div ref={motion.ref} className={`home-route-art route-${kind}`} data-motion={motion.running ? 'running' : 'paused'} data-changed={changed}>
    <svg viewBox="0 0 360 260" role="img" aria-label={changed ? copy.after : copy.before}>
      <defs>
        <linearGradient id={`${id}-metal`} gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="310" y2="230"><stop stopColor="#e4eff0"/><stop offset=".18" stopColor="#7195a7"/><stop offset=".35" stopColor="#1b374b"/><stop offset=".52" stopColor="#c6dbe2"/><stop offset=".72" stopColor="#3f627b"/><stop offset="1" stopColor="#132337"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b6d9ea" stopOpacity=".35"/><stop offset=".4" stopColor="#214259" stopOpacity=".8"/><stop offset="1" stopColor="#0c1c30"/></linearGradient>
        <radialGradient id={`${id}-glow`}><stop stopColor="currentColor" stopOpacity=".19"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="180" cy="133" rx="174" ry="119" fill={`url(#${id}-glow)`}/><ellipse cx="180" cy="225" rx="133" ry="16" fill="#020812" opacity=".7"/>
      {kind !== 'decide' && <path d="m41 202 136-62 143 62-136 44Z" fill={`url(#${id}-glass)`} stroke="#98b9ca" strokeOpacity=".3" strokeWidth=".7"/>}
      {kind === 'test' && <g>
        {[0,1].map(i=><g key={i} transform={`translate(${55+i*132} ${50+i*12})`}><path d="m0 0 92 8 12 12v123l-104-8Z" fill={`url(#${id}-metal)`} stroke="#bfd8e6" strokeWidth=".7"/><path d="m8 13 86 9v107l-86-8Z" fill={`url(#${id}-glass)`} stroke="#789fb5" strokeWidth=".7"/><path d="m8 94 86 9" stroke="#58788d" strokeWidth=".7"/><g className={i?'route-test-object second':'route-test-object'}><path d="m50 39 5 13 14 1-11 9 3 15-12-8-12 6 3-14-10-10 14 1Z" fill={i?'#d8b780':'currentColor'} stroke="#f5e1c3" strokeWidth=".6"/></g><circle className="route-test-new" cx="50" cy="58" r="17" fill="currentColor" stroke="#e5f1ed"/><path className="route-test-check" d="m40 112 8 7 15-13" fill="none" stroke="#a8ead8" strokeWidth="2"/>{i===1&&<path className="route-test-fail" d="m42 109 18 15m0-15-18 15" stroke="#f1b17e" strokeWidth="2"/>}</g>)}
        <path className="route-scanner" d="m36 84 287 32" stroke="#e3f9fa" strokeWidth="1.5"/><text x="105" y="222" textAnchor="middle">RULE A</text><text x="244" y="222" textAnchor="middle">RULE B</text>
      </g>}
      {kind === 'decide' && <g className="route-wish-city">
        <text x="180" y="24" textAnchor="middle" className="route-wish-request">{changed ? 'MORE HOMES + KEEP THE PARK' : 'THE REQUEST: MORE HOMES'}</text>
        <path d="m25 164 136-60 127 58-137 64-126-55Z" fill="#0a1b2a" stroke="#6b93a4" strokeWidth=".7"/><path d="m25 164 136-60 127 58-137 57Z" fill="#294c48" stroke="#95b4ae" strokeWidth=".8"/>
        <path d="m40 164 115-52 111 52" fill="none" stroke="#c7b58e" strokeWidth="7"/>
        {[[68,147,44],[119,124,55],[176,107,43]].map(([x,y,h],i)=><g key={i}><path d={`M${x-15} ${y}v-${h}l17-8 17 8v${h}l-17 8Z`} fill="#ac8770" stroke="#ddc3a0" strokeWidth=".65"/><path d={`m${x-15} ${y-h} 17-8 17 8-17 8Z`} fill="#d6b18a" stroke="#f6d9ad" strokeWidth=".5"/><path d={`M${x+2} ${y-h+8}v${h}l17-8v-${h}`} fill="#455f62" stroke="#b1bdb0" strokeWidth=".5"/>{[0,1].map(n=><path key={n} d={`m${x-10} ${y-h+12+n*13} 6 3v7l-6-3Zm18 1 6-3v7l-6 3Z`} fill="#ffcf8c"/>)}</g>)}
        <g className="route-wish-park"><path d="m103 177 65-30 65 30-66 31Z" fill="#497641" stroke="#bacd91" strokeWidth="1.2"/><path d="m116 177 49-22 54 23" fill="none" stroke="#e5d4a7" strokeWidth="4"/><ellipse cx="171" cy="185" rx="17" ry="8" fill="#70a5a9" stroke="#bbd6c4" strokeWidth=".7"/>
          {[[125,174],[162,157],[213,178]].map(([x,y],i)=><g key={i}><path d={`M${x} ${y}v-19`} stroke="#dec298" strokeWidth="2"/><path d={`M${x-8} ${y-9}q-8-13 8-25q17 13 8 25Z`} fill="#4f9e70" stroke="#bfd1a1" strokeWidth=".8"/></g>)}
          <path d="m143 184 15 7v4l-15-7Z" fill="#d9b17b"/><circle cx="194" cy="181" r="3" fill="#edc79a"/><path d="M194 184v9m0-6-5 5m5-2 4 5" stroke="#e4b677" strokeWidth="2.5"/>
        </g>
        <g className="route-wish-proposal">{[[134,176,70],[185,153,81],[219,184,66]].map(([x,y,h],i)=><g key={i}><path d={`M${x-17} ${y}v-${h}l19-9 19 9v${h}l-19 9Z`} fill="#73b8e94d" stroke="#c4efff" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-17} ${y-h} 19 10 19-10m-19 10v${h}`} fill="none" stroke="#b2dffa" strokeWidth=".7"/>{[0,1,2].map(n=><path key={n} d={`m${x-11} ${y-h+14+n*14} 9 5m11 0 9-5`} stroke="#d7f4ff" strokeWidth="1.3"/>)}</g>)}</g>
        <g className="route-wish-remote"><path d="m269 211 45-21 34 16-45 21Z" fill="#214752" stroke="#83bbcb" strokeWidth=".8"/>
          {[[298,204,38],[324,192,44]].map(([x,y,h],i)=><g key={i}><path d={`M${x-11} ${y}v-${h}l12-6 12 6v${h}l-12 6Z`} fill="#69b3e54d" stroke="#c3ebfa" strokeWidth=".8" strokeDasharray="3 2"/><path d={`m${x-11} ${y-h} 12 6 12-6m-12 6v${h}`} fill="none" stroke="#b5e2f7" strokeWidth=".7"/></g>)}
          <path d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#cbb992" strokeWidth="7"/><path className="route-flow" d="M201 201Q220 251 267 241T299 222" fill="none" stroke="#fff0bd" strokeWidth="1.5"/>
        </g>
        <text x="165" y="235" textAnchor="middle" className="route-wish-label">{changed ? 'PARK KEPT' : 'PARK LEFT OUT'}</text><text x="291" y="266" textAnchor="middle" className="route-wish-distance">LONGER JOURNEY</text>
      </g>}
      {kind === 'imagine' && <g>
        <circle cx="252" cy="65" r="23" fill="currentColor" opacity=".65"/><path d="M55 193 180 138l131 53-127 50Z" fill="#183d3d" stroke="#769f9f" strokeWidth=".8"/>
        {[[91,178,70],[148,161,91],[215,190,65]].map(([x,y,h],i)=><g className={`route-city-building route-city-${i}`} key={i}><path d={`M${x} ${y}v${-h}l30-13 25 13v${h}l-25 13Z`} fill={`url(#${id}-metal)`} stroke="#c3d7df" strokeWidth=".7"/><path d={`m${x} ${y-h} 25 12 30-12m-30 12v${h}`} fill="none" stroke="#d0e1e7" strokeWidth=".6"/>{[0,1,2].map(n=><path key={n} d={`m${x+5} ${y-h+21+n*16} 15 7`} stroke="currentColor" strokeWidth="2"/>)}</g>)}
        <g className="route-future-trees" fill="#499b7c" stroke="#b0d3b3" strokeWidth=".7">{[[122,211],[211,213],[278,186]].map(([x,y])=><g key={x}><path d={`M${x} ${y}v-27`} stroke="#c7bd94" strokeWidth="2"/><path d={`M${x-12} ${y-12}Q${x-18} ${y-30} ${x} ${y-44}Q${x+19} ${y-30} ${x+12} ${y-12}Z`}/></g>)}</g>
        <path d="m67 197 62-24 54 25 95-30" fill="none" stroke="#9cbdad" strokeWidth="4" opacity=".6"/>
      </g>}
    </svg>
    <p className="home-route-caption" aria-live="polite">{changed ? copy.after : copy.before}</p>
    <div className="home-route-controls"><button type="button" className="home-route-try" aria-pressed={changed} onClick={() => setChanged(value => !value)}>{changed ? copy.undo : copy.action}<span aria-hidden="true">↗</span></button><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button></div>
  </div>;
}
