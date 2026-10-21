import {useEffect, useId, useRef, useState} from 'react';
import type {ResearchStudy} from './research/types.ts';
import './incident-replay.css';

export const INCIDENT_LABELS = {
  'real-world-incident': 'Real incident',
  'authorized-demonstration': 'Authorized security test',
  'controlled-evaluation': 'Controlled evaluation',
};

type SymbolKind = 'messages' | 'network' | 'code' | 'server' | 'key' | 'shield' | 'package' | 'person' | 'database' | 'article' | 'mail' | 'shop';
const OBJECTS: Record<string, SymbolKind[]> = {
  'hugging-face-agent-intrusion': ['messages', 'network', 'code', 'server'],
  'openai-research-cluster': ['package', 'key', 'server', 'shield'],
  'claude-evaluation-incursions': ['messages', 'package', 'shield'],
  'ai-orchestrated-espionage': ['person', 'code', 'shield'],
  'replit-production-deletion': ['messages', 'database', 'messages'],
  'rathbun-reputational-attack': ['code', 'article', 'person'],
  'github-mcp-injection': ['messages', 'key', 'article'],
  'echoleak-copilot': ['mail', 'code', 'network'],
  'project-vend': ['shop', 'database', 'shield'],
};
function IncidentSymbol({kind}: {kind: SymbolKind}) {
  return <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    {kind==='messages'&&<><path d="M-17-14H12V5H-5L-15 14V5H-17Z"/><path d="M-10-7H5M-10-1H0M17-7h6v21H8l-7 7v-7H-2"/></>}
    {kind==='network'&&<><circle r="19"/><ellipse rx="9" ry="19"/><path d="M-18-6H18M-18 6H18"/></>}
    {kind==='code'&&<><rect x="-23" y="-17" width="46" height="34" rx="4"/><path d="m-8-7-8 7 8 7m16-14 8 7-8 7M3-10-3 10"/></>}
    {kind==='server'&&<>{[-13,0,13].map(y=><g key={y}><rect x="-22" y={y-5} width="44" height="10" rx="2"/><path d={`M-16 ${y}h1m6 0h1m15 0h8`}/></g>)}</>}
    {kind==='key'&&<><circle cx="-8" cy="-7" r="11"/><path d="m0 1 17 17m-5-5 6-6m-12 0 6-6"/></>}
    {kind==='shield'&&<><path d="M0-21 18-12V4Q17 16 0 25Q-17 16-18 4v-16Z"/><path d="m-9 2 6 7L10-8"/></>}
    {kind==='package'&&<><path d="m0-21 21 11V13L0 24-21 13v-23ZM-21-10 0 2l21-12M0 2v22M-10-16 11-4v10"/></>}
    {kind==='person'&&<><circle cy="-11" r="9"/><path d="M-19 23v-7Q-19 1 0 1t19 15v7"/></>}
    {kind==='database'&&<><ellipse cy="-13" rx="21" ry="8"/><path d="M-21-13v28c0 11 42 11 42 0v-28M-21 0c0 11 42 11 42 0"/></>}
    {kind==='article'&&<><rect x="-17" y="-23" width="34" height="46" rx="2"/><path d="M-10-14H10M-10-7H10M-10 0H10M-10 7H2M-10 14H7"/></>}
    {kind==='mail'&&<><rect x="-23" y="-15" width="46" height="32" rx="3"/><path d="m-22-13 22 18 22-18M-22 15-7 1m29 14L7 1"/></>}
    {kind==='shop'&&<><path d="M-20-5v26h40V-5M-25-5l6-17h38l6 17ZM-8-22v17M8-22v17M-7 21V5H7v16"/></>}
  </g>;
}

/** A guided reconstruction, never a live exploit or a simulated risk score. */
export function IncidentReplay({study, compact = false}: {study: ResearchStudy; compact?: boolean}) {
  const incident = study.incident!;
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false), [hidden, setHidden] = useState(false), [reduced, setReduced] = useState(true);
  const scene = useRef<HTMLDivElement>(null);
  const uid = `incident-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const moving = playing && visible && !hidden && !reduced;
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReduced(media.matches); setHidden(document.hidden); };
    update(); media.addEventListener('change', update); document.addEventListener('visibilitychange', update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .2), {threshold: .2});
    if (scene.current) observer.observe(scene.current);
    return () => { observer.disconnect(); media.removeEventListener('change', update); document.removeEventListener('visibilitychange', update); };
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      if (step >= incident.sequence.length - 1) setPlaying(false);
      else setStep(value => value + 1);
    }, 6000);
    return () => clearTimeout(timer);
  }, [moving, step, incident.sequence.length]);
  const current = incident.sequence[step];
  function choose(index: number) { setPlaying(false); setStep(index); }
  return <figure className={`ir-replay ${compact ? 'ir-compact' : ''}`} data-moving={moving} data-step={step} aria-labelledby={`${uid}-title`}>
    <div className="ir-topline"><span className="ir-type">{INCIDENT_LABELS[incident.classification]}</span><span>{incident.occurredOn}</span></div>
    <h3 id={`${uid}-title`}>Follow what happened.</h3>
    <p className="ir-context">{incident.environment}</p>
    <div className="ir-scene" ref={scene} aria-hidden="true">
      <svg viewBox="0 0 640 280" fill="none">
        <defs>
          <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8f9fb5"/><stop offset=".35" stopColor="#25354b"/><stop offset=".65" stopColor="#101d2d"/><stop offset="1" stopColor="#63728a"/></linearGradient>
          <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c8edff" stopOpacity=".32"/><stop offset=".5" stopColor="#8cc9ed" stopOpacity=".02"/><stop offset="1" stopColor="#9db3e5" stopOpacity=".22"/></linearGradient>
          <radialGradient id={`${uid}-halo`}><stop stopColor="#7bbacb" stopOpacity=".2"/><stop offset="1" stopColor="#8fc7f2" stopOpacity="0"/></radialGradient>
        </defs>
        <ellipse cx="320" cy="165" rx="310" ry="110" fill={`url(#${uid}-halo)`}/>
        <path d="M20 225 320 65 620 225M80 245 320 115 560 245M170 265 320 185 470 265" stroke="#9ab7d5" strokeOpacity=".09"/>
        {incident.sequence.map((item, i) => {
          const x = 55 + i * (530 / Math.max(1, incident.sequence.length - 1)), y = i % 2 ? 129 : 109;
          const active = i === step, passed = i < step;
          const nextX = 55 + (i+1) * (530 / Math.max(1, incident.sequence.length - 1)), nextY = (i+1)%2 ? 129 : 109;
          return <g key={item.title} opacity={i > step ? .35 : 1}>
            {i < incident.sequence.length - 1 && <g>
              <path d={`M${x+22} ${y+35} L${nextX-24} ${nextY+35}`} stroke={passed?'#8de4dc':'#64768c'} strokeWidth="2" strokeDasharray={passed?undefined:'3 6'}/>
              {active && moving && <path className="ir-packet" d={`M${x+22} ${y+35} L${nextX-24} ${nextY+35}`} stroke="#d7fbff" strokeWidth="4" strokeDasharray="8 160"/>}
            </g>}
            <ellipse cx={x} cy={y+70} rx="34" ry="11" fill="#030711"/>
            <path d={`M${x-25} ${y-21} ${x+15} ${y-31} ${x+31} ${y-16}V${y+51}L${x-9} ${y+62} ${x-25} ${y+47}Z`} fill={`url(#${uid}-metal)`} stroke={active?'#c6edff':'#72849e'}/>
            <path d={`M${x-9} ${y-6} ${x+31} ${y-16}V${y+51}L${x-9} ${y+62}Z`} fill="#0a1424" stroke="#6686a1"/>
            <g transform={`translate(${x+10} ${y+18}) skewY(-14) scale(.64)`} color={active?'#ffe0a5':passed?'#a4e8d3':'#92adc8'}><IncidentSymbol kind={OBJECTS[study.id]?.[i]??'server'}/></g>
            <path d={`M${x-35} ${y-49} ${x+43} ${y-26}V${y+68}L${x-35} ${y+43}Z`} fill={`url(#${uid}-glass)`} stroke={active?'#edc387':'#91bada'} strokeOpacity={active?.8:.25}/>
            <circle cx={x+2} cy={y+94} r="13" fill={active?'#d7effb':'#152436'} stroke="#7b97b3"/>
            <text x={x+2} y={y+99} textAnchor="middle" fill={active?'#132438':'#c6dcec'} fontSize="13" fontFamily="monospace">{i+1}</text>
          </g>;
        })}
      </svg>
      <div className="ir-scene-caption">A visual sequence · not a map of the actual network</div>
    </div>
    <div className="ir-steps" role="group" aria-label="Choose an incident step">{incident.sequence.map((item,i)=><button key={item.title} aria-pressed={step===i} onClick={()=>choose(i)}><span>{String(i+1).padStart(2,'0')}</span>{item.title}</button>)}</div>
    <div className="ir-current" aria-live={playing?'off':'polite'} aria-atomic="true"><span>Step {step+1} of {incident.sequence.length}</span><h4>{current.title}</h4><p>{current.detail}</p></div>
    <div className="ir-controls"><button disabled={step===0} onClick={()=>choose(step-1)}>← Previous</button>{!reduced&&<button aria-pressed={playing} onClick={()=>{if(playing){setPlaying(false);return;}if(step===incident.sequence.length-1)setStep(0);scene.current?.scrollIntoView({block:'start',behavior:'instant'});setPlaying(true);}}>{playing?'Pause replay':step===incident.sequence.length-1?'Replay the sequence':'Play the sequence'}</button>}<button disabled={step===incident.sequence.length-1} onClick={()=>choose(step+1)}>Next →</button></div>
    <figcaption>Reconstructed from the linked reports. The animation explains the order of events; it does not run an attack or measure its speed.</figcaption>
    {!compact&&<details className="ir-facts"><summary>What access did it have? What was affected?</summary><dl><dt>Access at the start</dt><dd>{incident.access}</dd><dt>What set it off</dt><dd>{incident.trigger}</dd><dt>Observed impact</dt><dd>{incident.impact}</dd><dt>How people responded</dt><dd>{incident.response}</dd><dt>What this account is based on</dt><dd>{incident.evidenceBasis}</dd><dt>First disclosed</dt><dd>{incident.disclosedOn}</dd></dl></details>}
  </figure>;
}
