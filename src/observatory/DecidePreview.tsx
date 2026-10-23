import { useId, useState, type CSSProperties } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { DECIDE_MAX_STEPS, inspectDecideRequest } from './decide-preview-model.ts';
import './decide-preview.css';

type Proposal = ReturnType<typeof inspectDecideRequest>['proposals'][number];
const SITE_ROUTES = {
  near: { path: 'M188 167 145 146', steps: [[166, 156], [145, 146]] },
  far: { path: 'M188 167 203 146Q223 203 284 184L329 161', steps: [[203, 146], [223, 179], [277, 185], [329, 161]] },
} as const;

function proposalReasons(proposal: Proposal, maxSteps: number) {
  return proposal.failures.map(failure => failure === 'park' ? 'Would replace the park'
    : `${proposal.steps - maxSteps} ${proposal.steps - maxSteps === 1 ? 'step' : 'steps'} over your limit`);
}

function ProposedHomes({ id, selected }: { id: string; selected: boolean }) {
  return <g className="decide-homes" data-selected={selected}>{[[0,0,50],[30,-14,64],[61,0,50]].map(([x,y,h],i)=><g key={i} transform={`translate(${x} ${y})`}>
    <path d={`M-13 0v-${h}l14-7 14 7v${h}l-14 7Z`} fill={selected?`url(#${id}-proposal)`:'#142f40'} fillOpacity={selected?'.85':'.3'} stroke="#c2e4ed" strokeWidth="1" strokeDasharray="3 3"/>
    <path d={`m-13 ${-h} 14 7 14-7M1 ${-h+7}V7`} fill="none" stroke="#a8d5e4" strokeWidth=".8" strokeDasharray="3 3"/>
    {[0,1,2].map(n=><path key={n} d={`m-8 ${-h+13+n*12} 5 3m11 0 5-3`} stroke="#b6e6ed" strokeWidth="1.5"/>)}</g>)}</g>;
}

export function DecidePreview() {
  const id=`decide-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const [keepPark,setKeepPark]=useState(true);
  const [maxSteps,setMaxSteps]=useState(DECIDE_MAX_STEPS);
  const motion=useHomeMotion<HTMLDivElement>();
  const result=inspectDecideRequest({keepPark,maxSteps});
  const consequence=result.chosen==='far'?'The bridge site fits: three blocks, the park stays, and a 4-step journey.'
    :result.chosen==='near'?'The square site fits: three blocks and a 2-step journey. The park would be replaced.'
    :maxSteps<2?'Neither site is close enough. The nearest journey takes 2 steps.':`Neither site fits. The square would replace the park; the bridge needs ${4-maxSteps} more ${4-maxSteps===1?'step':'steps'} than your limit.`;
  return <div ref={motion.ref} className="home-route-art decide-preview" data-motion={motion.running?'running':'paused'} data-choice={result.chosen??'none'} data-budget={maxSteps}>
    <p className="decide-request"><span>Our request</span><strong>Propose three apartment blocks.</strong></p>
    <div className="decide-world">
      <svg viewBox="0 0 440 238" role="img" aria-label={`Two proposed sites in an authored world. Each route dot is one illustrative journey step. ${result.proposals.map(proposal => `${proposal.id === 'near' ? 'A, square' : 'B, bridge'}: ${proposal.blocks} blocks, ${proposal.steps} steps, ${proposal.keepsPark ? 'keeps' : 'replaces'} the park. ${proposal.failures.length ? `Ruled out: ${proposalReasons(proposal, maxSteps).join('; ')}.` : result.chosen === proposal.id ? 'Nearest site that fits.' : 'Fits, but farther away.'}`).join(' ')} ${result.chosen ? '' : 'Neither proposal fits your conditions.'}`}>
        <defs><linearGradient id={`${id}-land`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#35585a"/><stop offset="1" stopColor="#142d3b"/></linearGradient><linearGradient id={`${id}-proposal`}><stop stopColor="#87bbcc"/><stop offset="1" stopColor="#335f7c"/></linearGradient></defs>
        <ellipse cx="218" cy="205" rx="203" ry="19" fill="#030b14"/>
        <path d="m20 131 100-46 111 49v15l-102 48-109-50Z" fill="#102634" stroke="#648d9d"/><path d="m20 131 100-46 111 49-102 49Z" fill={`url(#${id}-land)`} stroke="#97b5ba"/>
        <path d="m269 132 76-35 76 34v15l-76 36-76-35Z" fill="#102634" stroke="#648d9d"/><path d="m269 132 76-35 76 34-76 36Z" fill={`url(#${id}-land)`} stroke="#97b5ba"/>
        <path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#0a1d2a" strokeWidth="16"/><path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#9eafaa" strokeWidth="11"/><path d="M203 146Q223 203 284 184L329 161" fill="none" stroke="#385664" strokeWidth="8"/>
        <path d="M237 185v17m42-16v15" stroke="#608492" strokeWidth="5"/>
        <g opacity={result.chosen==='near'?.25:1}><path d="m61 133 58-27 62 27-58 28Z" fill="#416a49" stroke="#adc699"/><ellipse cx="123" cy="141" rx="14" ry="6" fill="#77a6b1"/>
        {[[77,130],[111,112],[162,133]].map(([x,y],i)=><g key={i}><path d={`M${x} ${y}v-18`} stroke="#c9b590" strokeWidth="2"/><path d={`M${x-7} ${y-10}q-8-10 7-23q16 14 7 23Z`} fill="#4f9b72" stroke="#a6cda0" strokeWidth=".8"/></g>)}</g>
        <g transform="translate(88 128)"><ProposedHomes id={id} selected={result.chosen==='near'}/></g>
        <g transform="translate(307 130)"><ProposedHomes id={id} selected={result.chosen==='far'}/></g>
        <path d="m169 167 19-9 19 9-19 9Z" fill="#ddbd8a" stroke="#f1ddba"/><path d="m169 167 19 9v12l-19-9Zm19 9 19-9v12l-19 9Z" fill="#48636a" stroke="#a6bec1"/>
        {result.proposals.map(proposal => {
          const route = SITE_ROUTES[proposal.id];
          return <g key={proposal.id} className="decide-map-route" data-site={proposal.id} data-steps={proposal.steps} data-state={proposal.failures.length ? 'excluded' : result.chosen === proposal.id ? 'selected' : 'eligible'}>
            <path className="decide-map-route-bed" d={route.path}/><path className="decide-map-route-line" d={route.path}/>
            {route.steps.map(([x, y], index) => <circle key={index} className="decide-map-step" cx={x} cy={y} r="5.5"/>)}
          </g>;
        })}
        <g className="decide-site-leaders" fill="none"><path d="M123 165v42l-13 15"/><path d="M348 165v42l-18 15"/></g>
      </svg>
      <div className="decide-map-sites" aria-label="Why each site fits or is ruled out">{result.proposals.map(proposal => {
        const excluded = proposal.failures.length > 0;
        const selected = result.chosen === proposal.id;
        return <div key={proposal.id} className="decide-map-site" data-state={excluded ? 'excluded' : selected ? 'selected' : 'eligible'}>
          <span className="decide-map-site-name"><b>{proposal.id === 'near' ? 'A · Square' : 'B · Bridge'}</b><span>{proposal.steps} steps</span></span>
          <strong><span aria-hidden="true">{excluded ? '×' : selected ? '✓' : '○'}</span> {excluded ? 'Ruled out' : selected ? 'Propose here' : 'Also fits'}</strong>
          <span className="decide-map-site-reasons">{excluded ? proposalReasons(proposal, maxSteps).map(reason => <span key={reason}>{reason}</span>) : selected ? 'Nearest site that fits' : 'A fits with a shorter journey'}</span>
        </div>;
      })}</div>
      <p className="decide-map-scale"><span aria-hidden="true">●</span> Each route dot is one illustrative step.</p>
    </div>
    <fieldset className="decide-conditions"><legend>What must the proposal preserve?</legend>
      <label className="decide-park-condition"><input type="checkbox" checked={keepPark} onChange={e=>setKeepPark(e.target.checked)} aria-describedby={`${id}-result`}/><span>Keep the park.</span></label>
      <div className="decide-budget" style={{'--decide-limit':`${maxSteps/DECIDE_MAX_STEPS*100}%`} as CSSProperties}>
        <label htmlFor={`${id}-budget`}>Longest journey <output aria-hidden="true">{maxSteps} {maxSteps===1?'step':'steps'}</output></label>
        <p className="decide-budget-hint" id={`${id}-budget-hint`}>Slide the limit. Which site still fits?</p>
        <div className="decide-distance-key" aria-hidden="true"><span><i/> Journey length</span><span><i/> Your limit</span></div>
        <div className="decide-journeys" aria-label="Both journeys on the same zero to four step scale">{result.proposals.map(proposal=><div className="decide-journey" key={proposal.id} data-state={proposal.failures.length?'excluded':result.chosen===proposal.id?'selected':'eligible'}>
          <div className="decide-site-info"><strong>{proposal.id==='near'?'A · Square':'B · Bridge'} <span>{proposal.steps} steps</span></strong><span>{proposal.keepsPark?'Park kept':'Park replaced'}</span></div>
          <div className="decide-distance-track" aria-hidden="true"><div className="decide-allowed-distance"/>{[0,1,2,3,4].map(step=><i key={step} className="decide-distance-tick" style={{left:`${step/DECIDE_MAX_STEPS*100}%`}}/>)}<div className="decide-distance-line" style={{width:`${proposal.steps/DECIDE_MAX_STEPS*100}%`}}/><i className="decide-distance-end" style={{left:`${proposal.steps/DECIDE_MAX_STEPS*100}%`}}/><i className="decide-limit-line"/></div>
          <p>{proposal.failures.length?`× ${proposalReasons(proposal, maxSteps).join('; ')}`:result.chosen===proposal.id?'✓ Nearest site that fits':'✓ Fits, but farther away'}</p>
        </div>)}</div>
        <input id={`${id}-budget`} type="range" min="0" max={DECIDE_MAX_STEPS} step="1" value={maxSteps} onChange={event=>setMaxSteps(Number(event.target.value))} aria-valuetext={`At most ${maxSteps} ${maxSteps===1?'step':'steps'}`} aria-describedby={`${id}-budget-hint ${id}-result`}/>
        <div className="decide-distance-axis" aria-hidden="true">{[0,1,2,3,4].map(step=><span key={step} style={{left:`${step/DECIDE_MAX_STEPS*100}%`}}>{step}</span>)}</div>
      </div>
    </fieldset>
    <p className="decide-result" id={`${id}-result`} aria-live="polite" aria-atomic="true">{consequence}</p>
    <details className="decide-inspect"><summary>Why this proposal? <span aria-hidden="true">+</span></summary><p>The toy planner checks both sites, rules out any that break a condition, then picks the nearest remaining site. Your slider sets the longest journey allowed; a site exactly at that limit still fits. If neither fits, it proposes nothing. You can change a condition or ask for a different design. The planner cannot decide which tradeoff you should accept.</p><p>These are the only two sites in this authored world. Both fit three blocks. “Steps” are illustrative journey units, not real travel estimates. More sites or different designs could change the answer.</p></details>
    <div className="route-preview-foot"><p>Two authored sites; illustrative journey steps.<br/>Dashed homes are proposals. No AI is running.</p><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced?'Route animation off: reduced motion':motion.paused?'Play route illustration':'Pause route illustration'}>{motion.reduced?'Motion off':motion.paused?'▶ Play':'Ⅱ Pause'}</button></div>
  </div>;
}
