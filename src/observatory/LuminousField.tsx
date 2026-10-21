import { useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import './luminous-field.css';

const BUILDINGS = [
  [74, 295, 32, 69], [112, 274, 35, 99], [154, 307, 28, 56], [186, 264, 37, 104],
  [227, 295, 29, 69], [267, 281, 30, 84], [98, 339, 36, 53], [148, 351, 31, 49],
] as const;

/** An authored illustration of the question in the story, not a model of AI safety. */
export function LuminousField({ className = '' }: { className?: string }) {
  const id = `future-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [review, setReview] = useState(true);
  const motion = useHomeMotion<HTMLDivElement>();
  return <div ref={motion.ref} className={`future-scene ${className}`} data-motion={motion.running ? 'running' : 'paused'} data-review={review}>
    <div className="future-scene-top"><span><i aria-hidden="true"/> A future we still get to choose</span><button type="button" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Animation off: reduced motion' : motion.paused ? 'Play future illustration' : 'Pause future illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button></div>
    <svg className="future-world" viewBox="0 0 640 460" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>People, a powerful AI, and the world we want to keep.</title>
      <desc id={`${id}-desc`}>{review ? 'Signals from a glass AI tower reach a human review point before continuing to a city of homes and trees.' : 'Without the review point, amber signals spread directly from the AI tower through the city. The people no longer choose the path.'} This is an illustration of a question, not a working safeguard.</desc>
      <defs>
        <radialGradient id={`${id}-sky`}><stop stopColor="#2a5275" stopOpacity=".52"/><stop offset=".6" stopColor="#152c51" stopOpacity=".24"/><stop offset="1" stopColor="#06101c" stopOpacity="0"/></radialGradient>
        <linearGradient id={`${id}-land`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#254957"/><stop offset=".22" stopColor="#122c39"/><stop offset="1" stopColor="#050d1d"/></linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#eff7f8"/><stop offset=".12" stopColor="#7399aa"/><stop offset=".25" stopColor="#1e394b"/><stop offset=".48" stopColor="#c0d7df"/><stop offset=".55" stopColor="#648698"/><stop offset="1" stopColor="#132238"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#b6e6f9" stopOpacity=".3"/><stop offset=".37" stopColor="#2a5775" stopOpacity=".5"/><stop offset=".4" stopColor="#b8f4ff" stopOpacity=".18"/><stop offset=".43" stopColor="#0d233d" stopOpacity=".8"/><stop offset="1" stopColor="#719dc6" stopOpacity=".3"/></linearGradient>
        <linearGradient id={`${id}-city`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7295a1"/><stop offset=".2" stopColor="#344f61"/><stop offset="1" stopColor="#152436"/></linearGradient>
        <linearGradient id={`${id}-gold`}><stop stopColor="#fff2cc"/><stop offset=".3" stopColor="#b08245"/><stop offset=".5" stopColor="#f1d195"/><stop offset="1" stopColor="#6d4d29"/></linearGradient>
        <radialGradient id={`${id}-light`}><stop stopColor="#9af9ef" stopOpacity=".55"/><stop offset="1" stopColor="#9af9ef" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="347" cy="239" rx="305" ry="224" fill={`url(#${id}-sky)`}/>
      <g fill="#a8d6e9" opacity=".5">{[[95,88],[146,48],[271,86],[340,38],[551,63],[602,153],[56,189]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%3===0?1.5:.8}/>)}</g>
      <path d="M35 366Q315 222 608 350L604 378Q315 532 38 394Z" fill="#020712"/>
      <path d="M35 354Q316 218 608 338L608 361Q316 513 35 377Z" fill={`url(#${id}-metal)`} stroke="#a3d7e9" strokeOpacity=".3"/>
      <path d="M35 354Q316 218 608 338Q338 481 35 354Z" fill={`url(#${id}-land)`} stroke="#b2e0e4" strokeOpacity=".35"/>
      <path d="M62 358Q303 252 576 340M109 378Q322 286 528 364M164 398Q315 324 457 388" fill="none" stroke="#8bb9c7" strokeOpacity=".14"/>
      <g className="future-city">
        {BUILDINGS.map(([x,y,w,h],i)=><g key={x}>
          <path d={`M${x} ${y}v${-h}l${w} -12v${h}Z`} fill={`url(#${id}-city)`} stroke="#aacdd8" strokeWidth=".55"/>
          <path d={`m${x+w} ${y-h-12} 13 9v${h}l-13 3Z`} fill="#152435" stroke="#4b768b" strokeWidth=".5"/>
          <path d={`m${x} ${y-h} ${w} -12 13 9 -${w} 12Z`} fill="#7593a1" stroke="#c3e0e4" strokeWidth=".55"/>
          {Array.from({length:Math.max(2,Math.floor(h/15))},(_,j)=><path key={j} d={`m${x+7} ${y-h+11+j*13} ${w-13} -7`} stroke={i%3===0?'#f6d595':'#a6e4e5'} strokeWidth="2.7" opacity={j%2===0?.75:.3}/>)}
          {i===3&&<path d={`M${x+18} ${y-h-8}v-24`} stroke="#b0d5df" strokeWidth="1"/>}
        </g>)}
        <g fill="#2d776c" stroke="#8ac4a5" strokeWidth=".6">{[[65,325],[240,358],[278,331],[194,389],[318,343]].map(([x,y])=><g key={x}><path d={`M${x} ${y+17}v-17`} stroke="#a8b9a0" strokeWidth="2"/><path d={`M${x-9} ${y+5}Q${x-14} ${y-8} ${x} ${y-21}Q${x+15} ${y-6} ${x+9} ${y+5}Z`}/></g>)}</g>
        <path d="m64 349 67-24 49 25 87-28 37 15" fill="none" stroke="#8aafaa" strokeWidth="5" strokeOpacity=".45"/>
      </g>
      <g className="future-tower">
        <ellipse cx="468" cy="317" rx="93" ry="31" fill="#030c17"/>
        <path d="m386 309 78-39 94 42-77 45Z" fill={`url(#${id}-metal)`} stroke="#b5deef" strokeWidth=".8"/>
        <path d="m386 309 95 44v11l-95-43Zm95 44 77-41v11l-77 41Z" fill="#1e384c" stroke="#658899" strokeWidth=".5"/>
        <path d="M414 277V99l61-31 58 29v180l-59 32Z" fill="#08172b" stroke="#acd5e6" strokeWidth="1.2"/>
        <path d="m414 99 61 31 58-33-58-29Z" fill={`url(#${id}-metal)`} stroke="#c8e6ee" strokeWidth=".8"/>
        <path d="m475 130 58-33v180l-58 32Z" fill={`url(#${id}-glass)`} stroke="#8fbed8" strokeWidth=".65"/>
        <path d="m414 99 61 31v179l-61-32Z" fill={`url(#${id}-glass)`} stroke="#b5d6e5" strokeWidth=".8"/>
        {[0,1,2,3,4,5].map((n)=><g key={n} className="future-server" style={{animationDelay:`${n*-.35}s`}}><path d={`m424 ${129+n*24} 42 21v12l-42-21Z`} fill="#12344b" stroke="#79b8d1" strokeWidth=".5"/><path d={`m431 ${136+n*24} 25 12`} stroke="#a5f4ed" strokeWidth="1.5"/><path d={`m484 ${143+n*24} 39-22v13l-39 22Z`} fill="#102d47" stroke="#84b5cf" strokeWidth=".5"/><path d={`m491 ${145+n*24} 22-12`} stroke="#86bce8" strokeWidth="1.5"/></g>)}
        <path d="M414 99v178l61 32V130m0 179 58-32V97" fill="none" stroke={`url(#${id}-metal)`} strokeWidth="4"/>
        <path d="m430 108 45 22 42-24" fill="none" stroke="#d0f6ff" strokeWidth="1.2"/>
        <ellipse className="future-core-aura" cx="475" cy="72" rx="52" ry="47" fill={`url(#${id}-light)`}/>
        <g className="future-crown"><path d="m443 72 32-17 32 17-32 18Z" fill="#153b50" stroke="#bef9f5" strokeWidth=".8"/><path d="m443 72 32 18 32-18v13l-32 18-32-18Z" fill={`url(#${id}-glass)`} stroke="#9ad1e8" strokeWidth=".8"/><text x="475" y="77" textAnchor="middle" fill="#e1ffff" fontFamily="system-ui" fontWeight="600" fontSize="14">AI</text></g>
      </g>
      <g fill="none" strokeLinecap="round"><path d="M430 321 362 352 324 334" stroke="#183e4c" strokeWidth="9"/><path className="future-signal future-input" d="M430 321 362 352 324 334" stroke="#b1faf0" strokeWidth="2"/><path className="future-reviewed" d="M307 333 264 355 227 342 180 359" stroke="#94f0d7" strokeWidth="2"/><g className="future-unchecked" stroke="#e9b66e" strokeWidth="2"><path className="future-signal" d="M430 321 362 352 264 355 227 342 180 359"/><path className="future-signal" d="m362 352-67-43-65-16-71-30M264 355l-67 39-57-18M295 309l-23-54-57-23"/></g></g>
      <g className="future-review-gate"><path d="m297 327 30-15 20 11-30 16Z" fill={`url(#${id}-gold)`} stroke="#ffe6bb" strokeWidth=".7"/><path d="m297 327 20 12v22l-20-12Zm20 12 30-16v22l-30 16Z" fill="#4e463b" stroke="#a79268" strokeWidth=".7"/><path className="future-gate-bar" d="M302 325v-29l31 15v28" fill="none" stroke="#f3d49d" strokeWidth="4"/><path d="m303 295 30 15" stroke="#fff5dc" strokeWidth="1"/><circle cx="318" cy="344" r="3" fill="#abf5dd"/></g>
      <g className="future-people">
        <path d="m322 389 50-25 67 29-49 28Z" fill={`url(#${id}-metal)`} stroke="#9cbec9" strokeWidth=".7"/><path d="m322 389 68 32v9l-68-32Zm68 32 49-28v9l-49 28Z" fill="#173247" stroke="#7691a2" strokeWidth=".5"/>
        <path d="m355 364 27-14 30 14-28 15Z" fill={`url(#${id}-gold)`} stroke="#f6dfb5" strokeWidth=".8"/><path d="m355 364 29 15v14l-29-15Zm29 15 28-15v14l-28 15Z" fill="#3a4244" stroke="#9e9d80" strokeWidth=".7"/><path d="m363 363 19-9 19 10-18 10Z" fill="#102e36" stroke="#addbd2" strokeWidth=".7"/><path className="future-human-link" d="m380 362-62-18" fill="none" stroke="#f4d69e" strokeWidth="1.5" strokeDasharray="3 5"/>
        <g transform="translate(345 373)"><ellipse cx="0" cy="24" rx="11" ry="4" fill="#020916"/><path d="m-4 4-2 18m10-18 2 18" stroke="#9aaebd" strokeWidth="4"/><path d="M-7-13Q0-18 7-12L5 6H-5Z" fill="#c1d4de" stroke="#eef6f6" strokeWidth=".6"/><path d="m6-9 12 1 8-5" fill="none" stroke="#d1e3e7" strokeWidth="3"/><circle cy="-23" r="5.5" fill="#e4bb94"/><path d="M-5-25q4-8 10-1" fill="#594638"/></g>
        <g transform="translate(407 390)"><ellipse cx="0" cy="20" rx="10" ry="4" fill="#020916"/><path d="m-3 2-2 17m8-17 3 17" stroke="#7d98a7" strokeWidth="4"/><path d="M-7-14Q0-18 6-13L5 4H-5Z" fill="#d1a971" stroke="#f6d3a7" strokeWidth=".6"/><path d="m-6-10-13-6" stroke="#e0b684" strokeWidth="3"/><circle cy="-24" r="5.5" fill="#bd906c"/><path d="M-5-25q2-9 9-3l1 4" fill="#1a202b"/></g>
      </g>
      <g className="future-world-labels" fill="#aac4d9" fontFamily="system-ui" fontSize="10"><text x="117" y="420">OUR WORLD</text><text x="490" y="345">CAPABILITY</text><path d="M145 409v-15m372-56-15-7" stroke="#8caec5" strokeWidth=".6"/><text x="354" y="451" fill="#ead0a4">WHO CHOOSES?</text></g>
    </svg>
    <div className="future-scene-bottom"><button type="button" className="future-compare" aria-pressed={!review} onClick={() => setReview(value => !value)}><span aria-hidden="true">{review ? '↗' : '↶'}</span>{review ? 'Imagine no human review' : 'Restore human review'}</button><p aria-live="polite">{review ? 'Power is growing. Can we keep a real say in what it does?' : 'An unchecked system can change the world before we can say no.'}</p></div>
    <p className="future-illustration-note">An illustration of the question. Human review alone is not a solution.</p>
  </div>;
}
