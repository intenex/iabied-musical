import { useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import './home-route-illustration.css';

const COPY: Record<string, { action: string; undo: string; before: string; after: string }> = {
  build: { action: 'Strengthen the input', undo: 'Lower the input', before: 'A signal travels through a tiny network.', after: 'A stronger input lights up the output.' },
  test: { action: 'Change the example', undo: 'Restore the first example', before: 'The same easy example passes both tests.', after: 'A new example reveals a rule that fails.' },
  decide: { action: 'Add: keep the park', undo: 'Try just: more homes', before: '“Build more homes.” This proposal builds over the park.', after: 'The park stays. The homes move farther away. What else matters?' },
  challenge: { action: 'Add a counterargument', undo: 'Remove the counterargument', before: 'One side has made its case.', after: 'A counterargument changes the balance.' },
  imagine: { action: 'Make space for nature', undo: 'Return to the first design', before: 'A city grows. What should it leave room for?', after: 'A different choice gives trees room to grow.' },
};

export function HomeRouteIllustration({ kind }: { kind: string }) {
  const id = `route-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [changed, setChanged] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const copy = COPY[kind] ?? COPY.build;
  return <div ref={motion.ref} className={`home-route-art route-${kind}`} data-motion={motion.running ? 'running' : 'paused'} data-changed={changed}>
    <svg viewBox="0 0 360 260" role="img" aria-label={changed ? copy.after : copy.before}>
      <defs>
        <linearGradient id={`${id}-metal`} gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="310" y2="230"><stop stopColor="#e4eff0"/><stop offset=".18" stopColor="#7195a7"/><stop offset=".35" stopColor="#1b374b"/><stop offset=".52" stopColor="#c6dbe2"/><stop offset=".72" stopColor="#3f627b"/><stop offset="1" stopColor="#132337"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b6d9ea" stopOpacity=".35"/><stop offset=".4" stopColor="#214259" stopOpacity=".8"/><stop offset="1" stopColor="#0c1c30"/></linearGradient>
        <radialGradient id={`${id}-glow`}><stop stopColor="currentColor" stopOpacity=".19"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="180" cy="133" rx="174" ry="119" fill={`url(#${id}-glow)`}/><ellipse cx="180" cy="225" rx="133" ry="16" fill="#020812" opacity=".7"/>
      {kind !== 'decide' && <path d="m41 202 136-62 143 62-136 44Z" fill={`url(#${id}-glass)`} stroke="#98b9ca" strokeOpacity=".3" strokeWidth=".7"/>}
      {kind === 'build' && <g>
        <g fill="none" stroke="#38586c" strokeWidth="2">{[66,130,194].map(y=><path key={y} d={`M76 ${y} 178 96M76 ${y} 178 161`}/>)}<path d="M178 96 280 130M178 161 280 130"/></g>
        <g className="route-flow" fill="none" stroke="currentColor" strokeWidth="2.1"><path d="M76 66 178 96 280 130M76 194 178 161 280 130"/><path className="route-extra-input" d="M76 130 178 96 280 130"/></g>
        {[[76,66],[76,130],[76,194],[178,96],[178,161],[280,130]].map(([x,y],i)=><g key={i} className={`route-node route-node-${i}`}><circle cx={x} cy={y+6} r={i===5?25:20} fill="#071321"/><circle cx={x} cy={y} r={i===5?25:20} fill={`url(#${id}-metal)`} stroke="#d4e8ee" strokeWidth=".6"/><circle cx={x} cy={y} r={i===5?19:14} fill={`url(#${id}-glass)`} stroke="currentColor" strokeWidth=".8"/><circle className="route-node-light" cx={x} cy={y} r={i===5?10:6} fill="currentColor"/></g>)}
        <text x="76" y="237" textAnchor="middle">INPUT</text><text x="280" y="187" textAnchor="middle">OUTPUT</text>
      </g>}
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
      {kind === 'challenge' && <g>
        <path d="m147 216 33-14 34 14-33 14Z" fill={`url(#${id}-metal)`} stroke="#c4dce8" strokeWidth=".7"/><path d="M180 213V74" stroke={`url(#${id}-metal)`} strokeWidth="8"/><circle cx="180" cy="72" r="11" fill={`url(#${id}-metal)`} stroke="#c3dce9"/>
        <g className="route-balance"><path d="M72 83h216" stroke={`url(#${id}-metal)`} strokeWidth="6"/><g stroke="#bfd3e0" strokeWidth="1" fill="none"><path d="m89 83-27 75h54Zm182 0-27 75h54Z"/></g><path d="M58 158h62q-31 38-62 0Zm182 0h62q-31 38-62 0Z" fill={`url(#${id}-glass)`} stroke="currentColor"/><g className="route-argument"><path d="m72 144 18-9 19 9-19 10Z" fill="#b4ccdc" stroke="#d9e8ed"/><path d="m72 139 18-9 19 9-19 10Z" fill={`url(#${id}-metal)`}/></g><g className="route-counterargument"><path d="m254 144 18-9 19 9-19 10Z" fill="currentColor"/><path d="m254 139 18-9 19 9-19 10Z" fill={`url(#${id}-metal)`} stroke="currentColor"/></g></g>
        <text x="91" y="218" textAnchor="middle">THE CASE</text><text x="273" y="218" textAnchor="middle">THE CHALLENGE</text>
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
