import { useEffect, useId, useReducer, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { LIBRARY_CHECKPOINT, LIBRARY_DOOR, LIBRARY_NEIGHBORS, LIBRARY_VISIT_MS, libraryHasKey, libraryObservedVisit, libraryVisitOutcome, libraryVisitPoint, libraryVisitReducer, newLibraryVisit, type LibraryVisitor, type LibraryVisitObservation } from './future-access-model.ts';
import './future-access-preview.css';

function VisitEvidence({ visitor, observation }: { visitor: LibraryVisitor; observation: LibraryVisitObservation | undefined }) {
  const coat = LIBRARY_NEIGHBORS.find(neighbor => neighbor.id === visitor)!.coat;
  return <svg viewBox="0 0 132 68" aria-hidden="true" className="future-visit-evidence-art">
    <ellipse cx="20" cy="58" rx="14" ry="4" fill="#0a0e17"/>
    <circle cx="20" cy="20" r="6" fill="#dfb99a"/>
    <path d="M12 43V32q8-7 16 0v11Z" fill={coat} stroke="#c3ccc3" strokeWidth=".8"/>
    <path d="m15 43-2 13m12-13 2 13m-15-23-5 12m21-12 5 12" fill="none" stroke={coat} strokeWidth="3" strokeLinecap="round"/>
    <path d="M43 39h14m-4-4 5 4-5 4" fill="none" stroke="#a1a7b3" strokeWidth="1.5"/>
    <path d="M66 56V12h27v44" fill="#181c26" stroke="#adc1ba" strokeWidth="1.3"/>
    {observation?.outcome === 'borrowed' ? <><path d="m66 12 11 6v35l-11 3Z" fill="#717a8c" stroke="#dec9a2"/><path d="M79 15h11v39H79" fill="#e8c68b" fillOpacity=".25"/><g transform="translate(107 37)"><path d="m-10-6 10 3 10-3v16L0 13-10 10Z" fill="#ead0a1" stroke="#c3a779"/><path d="M0-3v16m-7-16 4 1m6 0 4-1" stroke="#927b58"/></g><circle cx="42" cy="19" r="4" fill="none" stroke="#efd69e" strokeWidth="1.8"/><path d="m45 22 6 6m-3-3 2-2" stroke="#efd69e" strokeWidth="1.8"/></>
      : observation ? <><path d="M70 16h19v38H70Z" fill="#4a5556" stroke="#b7bda9"/><g transform="translate(105 36)"><rect x="-7" width="14" height="12" rx="2" fill="#d7ad94"/><path d="M-5 0v-5a5 5 0 0 1 10 0v5" fill="none" stroke="#e0baa0" strokeWidth="2"/></g><path d="m38 15 9 9m0-9-9 9" stroke="#d5aa96" strokeWidth="1.7"/></>
      : <><path d="M70 16h19v38H70Z" fill="#1f242e" stroke="#8b94a5" strokeDasharray="3 3"/><text x="108" y="45" textAnchor="middle" fill="#a6babd" fontSize="23">?</text></>}
  </svg>;
}

/** An authored access choice, not a prediction about AI or public policy. */
export function FutureAccessPreview() {
  const id = `future-access-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [visit, dispatch] = useReducer(libraryVisitReducer, undefined, newLibraryVisit);
  const [changed, setChanged] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const { shared, visitor, phase, elapsed } = visit;
  const walking = phase === 'walking', finished = phase === 'finished';
  const outcome = libraryVisitOutcome(visitor, shared);
  const householdVisit = libraryObservedVisit(visit, false), neighborhoodVisit = libraryObservedVisit(visit, true);
  const hasComparison = !!(householdVisit || neighborhoodVisit);
  const progress = elapsed / LIBRARY_VISIT_MS;
  const selectedPoint = libraryVisitPoint(visitor, shared, progress);
  const result = finished ? outcome === 'borrowed' ? `Neighbor ${visitor} borrowed a book. Their key let them reach the door.` : `Neighbor ${visitor} reached the step, but cannot borrow without a key. Change who has a key, then try this visitor again.`
    : walking ? motion.running ? `Neighbor ${visitor} is on the way to the library.` : `Neighbor ${visitor}’s visit is paused.`
    : `Neighbor ${visitor} is ready. Try a visit to see what access means.`;
  function choose(value: boolean) { if (value !== shared) { dispatch({ type: 'access', shared: value }); setChanged(true); } }
  function chooseVisitor(value: LibraryVisitor) { dispatch({ type: 'visitor', visitor: value }); }
  useEffect(() => {
    if (!walking) return;
    if (motion.reduced) { dispatch({ type: 'finish' }); return; }
    if (!motion.running) return;
    let frame = 0, previous: number | null = null;
    const tick = (now: number) => {
      // Every resume starts a new clock. Time spent in another tab or question is not a visit.
      if (previous !== null) dispatch({ type: 'tick', milliseconds: now - previous, running: true });
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [walking, motion.reduced, motion.running]);
  return <div className="home-route-art future-access" ref={motion.ref} data-access={shared ? 'neighborhood' : 'household'} data-motion={motion.running ? 'running' : 'paused'} data-visit={phase} data-visitor={visitor} data-outcome={finished ? outcome : 'unobserved'} data-progress={progress.toFixed(3)}>
    <p className="future-access-heading">The same books. <strong>Who has a key?</strong></p>
    <div className="future-access-world">
    <svg viewBox="0 0 420 310" role="img" aria-label={`The same small library and six numbered neighbors. ${shared ? 'All six neighbors have a key.' : 'Only neighbor 1 has a key.'} ${finished ? result : walking ? `Neighbor ${visitor} is approaching the library; the visit is not finished.` : `Neighbor ${visitor} is selected; no visit has been tried.`}`}>
      <defs>
        <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e4cda8"/><stop offset=".36" stopColor="#aeb4c1"/><stop offset="1" stopColor="#3f485c"/></linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6a7588"/><stop offset=".48" stopColor="#21252f"/><stop offset="1" stopColor="#171c25"/></linearGradient>
        <linearGradient id={`${id}-window`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e8c58c" stopOpacity=".29"/><stop offset="1" stopColor="#b2bfc0" stopOpacity=".06"/></linearGradient>
        <radialGradient id={`${id}-light`}><stop stopColor="#e8bb7e" stopOpacity=".18"/><stop offset="1" stopColor="#e8bb7e" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="210" cy="150" rx="205" ry="137" fill={`url(#${id}-light)`}/>
      <circle cx="331" cy="37" r="17" fill="#e9cba1" opacity=".68"/><path d="M43 122q57-42 111-10t116-1 115 14" fill="none" stroke="#727c90" strokeOpacity=".24"/>
      <path d="m20 188 178-71 201 72-181 82Z" fill="#151a24" stroke="#8d98ab44"/>
      <path d="m20 188 198 76 181-75v9l-181 78-198-79Z" fill="#10141d" stroke="#91a4a629"/>
      <ellipse cx="207" cy="191" rx="98" ry="15" fill="#090d16" opacity=".8"/>
      <g className="future-access-library" data-door={finished && outcome === 'borrowed' ? 'open' : 'closed'}>
        <path d="M101 105 211 60l111 45v81l-111 46-110-46Z" fill={`url(#${id}-wall)`} stroke="#b4c9cb" strokeWidth=".8"/>
        <path d="m211 60 111 45v81l-111 46Z" fill="#1a1f28"/>
        <path d="m90 103 121-53 123 52-123 53Z" fill={`url(#${id}-roof)`} stroke="#d8dfd4" strokeWidth=".8"/>
        <path d="m90 103 121 52 123-53v8l-123 54-121-53Z" fill="#435069" stroke="#b8bfcb" strokeWidth=".6"/>
        <path d="m111 121 62 26v45l-62-26Z" fill="#161b24" stroke="#c2c8af" strokeWidth=".8"/>
        <g transform="matrix(1,.42,0,1,115,125)">
          {[0,1,2].map(row => <g key={row} transform={`translate(0 ${row * 13})`}>
            {[0,1,2,3,4,5,6].map(book => <rect key={book} x={book * 7.5} y={book % 2 ? 1 : 3} width="5" height={book % 2 ? 10 : 8} rx=".5" fill={['#c8a580','#a6aebc','#ba947e','#bcb78b'][book % 4]}/>)}
            <path d="M-1 12h57" stroke="#d5c29e" strokeWidth="1.2"/>
          </g>)}
        </g>
        <path d="m111 121 62 26v45l-62-26Z" fill={`url(#${id}-window)`} stroke="#dbd2b2" strokeWidth=".7"/>
        <path d="m124 128v42m25-32v42" stroke="#acbcb2" strokeWidth="1"/>
        <path d="m237 145 65-28v44l-65 28Z" fill={`url(#${id}-window)`} stroke="#b0c2bc" strokeWidth=".7"/>
        <path d="m258 136v44m22-53v44m-42-9 63-27" stroke="#8e98ac" strokeWidth="1"/>
        <path className="future-library-doorway" d="m184 159 27 12v54l-27-12Z" fill="#dcc18c" fillOpacity=".17" stroke="#e5d2a6" strokeWidth=".8"/>
        <g className="future-library-door-leaf"><path d="m184 159 27 12v54l-27-12Z" fill="#535d70" stroke="#dfcca4" strokeWidth=".8"/><path d="m190 167 15 6v40l-15-6Z" fill="#cba778" fillOpacity=".35"/><circle cx="202" cy="193" r="1.8" fill="#ffe5a8"/></g>
        <path d="m176 213 35 15 15-6 13 6-28 13-48-21Z" fill="#7b8596" stroke="#b4c5b7" strokeWidth=".6"/>
        <path d="m163 220 48 21 28-13v5l-28 13-48-21Z" fill="#3d485b"/>
      </g>
      <g fill="none" strokeLinecap="round">
        {LIBRARY_NEIGHBORS.map(({id: neighbor,x,y}) => <path key={neighbor} d={`M${LIBRARY_DOOR.x} ${LIBRARY_DOOR.y}L${LIBRARY_CHECKPOINT.x} ${LIBRARY_CHECKPOINT.y}Q${x} 232 ${x} ${y}`} stroke="#8793a9" strokeOpacity=".2" strokeWidth="2"/>)}
        <g key={String(shared)} className={changed ? 'future-access-reveal' : undefined}>
          {LIBRARY_NEIGHBORS.map(({id: neighbor,x,y}) => libraryHasKey(neighbor, shared) && <path key={neighbor} className="future-access-lit-path" d={`M${LIBRARY_DOOR.x} ${LIBRARY_DOOR.y}L${LIBRARY_CHECKPOINT.x} ${LIBRARY_CHECKPOINT.y}Q${x} 232 ${x} ${y}`} pathLength="1" stroke="#edd19b" strokeWidth="2"/>)}
        </g>
        {LIBRARY_NEIGHBORS.filter(person => person.id === visitor).map(({id: neighbor,x,y}) => <g key={neighbor} className="future-selected-approach"><path d={`M${x} ${y}Q${x} 232 ${LIBRARY_CHECKPOINT.x} ${LIBRARY_CHECKPOINT.y}`} stroke="#d5e5e3" strokeWidth="2.5" strokeDasharray="3 5"/>{phase !== 'ready' && <ellipse cx={x} cy={y + 8} rx="12" ry="4" stroke="#e2c48a" strokeWidth="1" strokeDasharray="2 3"/>}</g>)}
      </g>
      {LIBRARY_NEIGHBORS.map(({id: neighbor,x,y,coat}, i) => {
        const selected = visitor === neighbor;
        const position = selected ? selectedPoint : { x, y };
        const stride = selected && walking && progress < .78 ? Math.sin(progress * Math.PI * 12) * 3 : 0;
        return <g key={neighbor} transform={`translate(${position.x} ${position.y})`} data-neighbor={neighbor} data-has-key={libraryHasKey(neighbor, shared)} data-selected={selected}>
        <ellipse cy="8" rx={selected ? 15 : 12} ry="4" fill={selected ? '#cbae7566' : '#051015'} stroke={selected ? '#e2c48a' : 'none'} strokeWidth=".8"/>
        <path d={`m-4 0 ${-2 + stride} 8m${10 - stride} -8 ${2 - stride} 8`} stroke="#bbc1b9" strokeWidth="2.3" strokeLinecap="round"/>
        <path d="M-6 1v-11q6-5 12 0V1Z" fill={coat} stroke="#d3d2be" strokeWidth=".6"/>
        <path d="m-6-9-5 8m17-8 5 8" stroke={coat} strokeWidth="2.8" strokeLinecap="round"/>
        <circle cy="-19" r="5" fill={i % 2 ? '#c89f83' : '#e1bea0'}/>
        <path d="M-5-20q0-7 6-5 5 1 4 7" fill={i % 3 ? '#394255' : '#715b4b'}/>
        <g className="future-access-key" data-visible={libraryHasKey(neighbor, shared)} aria-hidden="true"><circle cx="17" cy="-21" r="9" fill="#161b25" stroke="#e9ce98" strokeWidth=".7"/><circle cx="15" cy="-23" r="2.2" fill="none" stroke="#ffe2a3" strokeWidth="1.5"/><path d="m16.5-21.5 4 4m-2-2 1.5-1.5" stroke="#ffe2a3" strokeWidth="1.5"/></g>
        {selected && finished && outcome === 'borrowed' && <g className="future-access-borrowed-book"><path d="m-10-10 10 3 10-3v12L0 5-10 2Z" fill="#f0d5a3" stroke="#b18e64" strokeWidth=".8"/><path d="M0-7V5m-7-11 4 1m6 0 4-1m-14 5 4 1m6 0 4-1" stroke="#8c755a" strokeWidth=".7"/></g>}
      </g>})}
      {finished && outcome === 'locked' && <g className="future-access-locked" transform="translate(233 234) scale(1.35)" aria-hidden="true"><circle r="11" fill="#2a1d1d" stroke="#e5b49c"/><rect x="-4" y="-1" width="8" height="7" rx="1" fill="#e8c3a1"/><path d="M-3-1v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#e8c3a1" strokeWidth="1.5"/></g>}
      <g fill="#6d9984" stroke="#bdc9a1" strokeWidth=".6"><path d="M47 160q-15-19 0-41 17 22 0 41Z"/><path d="M364 163q-17-22 0-48 19 26 0 48Z"/></g>
      <path d="M47 151v23m317-22v25" stroke="#baa68b" strokeWidth="2"/>
    </svg>
    <div className="future-access-neighbors" role="group" aria-label="Choose a neighbor in the scene">{LIBRARY_NEIGHBORS.map(({id: neighbor,x,y}, index) => {
      // Six non-overlapping 44px targets fit the 288px phone scene. At 420px they
      // line up with the authored home positions. They never follow the walker.
      const phoneX = [22, 66, 110, 178, 222, 266][index];
      const spread = (x - phoneX) / (420 - 288);
      return <button key={neighbor} type="button" className="future-neighbor-target" data-neighbor={neighbor} data-away={visitor === neighbor && phase !== 'ready'} aria-pressed={visitor === neighbor} aria-label={`Choose neighbor ${neighbor}. ${libraryHasKey(neighbor, shared) ? 'Has a key.' : 'No key.'}`} aria-describedby={`${id}-visitor-hint`} onClick={() => chooseVisitor(neighbor)} style={{ left: `calc(${spread * 100}% + ${phoneX - spread * 288}px)`, top: `${(y + 12) / 310 * 100}%` }}><span aria-hidden="true">{neighbor}</span></button>;
    })}</div>
    {phase !== 'ready' && <div className="future-access-numbers" aria-hidden="true"><span data-selected="true" style={{ left: `${selectedPoint.x / 420 * 100}%`, top: `${(selectedPoint.y + 21) / 310 * 100}%` }}>{visitor}</span></div>}
    </div>
    <p className="future-neighbor-hint" id={`${id}-visitor-hint`}>Choose a numbered neighbor. Then try a visit.</p>
    <fieldset className="future-access-choice"><legend>Who can use the library?</legend><div>
      <label><input type="radio" name={`${id}-choice`} checked={!shared} onChange={() => choose(false)}/><span>One household</span></label>
      <label><input type="radio" name={`${id}-choice`} checked={shared} onChange={() => choose(true)}/><span>The neighborhood</span></label>
    </div></fieldset>
    <p className="future-access-receipt" aria-live="polite" aria-atomic="true">{shared ? <><strong>Six neighbors have a key.</strong> Everyone shown can use the books.</> : <><strong>One neighbor has a key.</strong> The other five cannot use the books.</>}</p>
    <div className="future-visit-controls"><label htmlFor={`${id}-visitor`}>Choose a visitor<select id={`${id}-visitor`} value={visitor} onChange={event => chooseVisitor(Number(event.target.value) as LibraryVisitor)}>{LIBRARY_NEIGHBORS.map(person => <option key={person.id} value={person.id}>Neighbor {person.id}{person.id === 1 ? ' · first key holder' : ''}</option>)}</select></label><button type="button" onClick={() => { if (walking) motion.toggle(); else { if (motion.paused) motion.toggle(); dispatch({ type: 'begin' }); } }} aria-describedby={`${id}-visit-result`}>{walking ? motion.paused ? 'Resume walk' : 'Pause walk' : finished ? 'Try this visitor again' : 'Try to borrow a book'}<span aria-hidden="true">{walking ? motion.paused ? '▷' : 'Ⅱ' : '→'}</span></button></div>
    <div className="future-visit-readout"><p id={`${id}-visit-result`} role="status" aria-live="polite" aria-atomic="true">{result}{motion.reduced && finished ? ' Motion is off; the result is shown immediately.' : ''}</p>
      {hasComparison && <div className="future-visit-comparison" role="group" aria-label={`Observed visits for neighbor ${visitor}`}>
        <p className="future-visit-comparison-title"><span>Neighbor <b>{visitor}</b></span> Same books. Different keys.</p>
        <div className="future-visit-comparison-pair">{([false, true] as const).map(access => {
          const observation = access ? neighborhoodVisit : householdVisit;
          return <div key={String(access)} className="future-visit-comparison-case" data-selected={shared === access} data-result={observation?.outcome ?? 'unobserved'}>
            <span>{access ? 'The neighborhood' : 'One household'}</span><VisitEvidence visitor={visitor} observation={observation}/>
            <strong>{observation ? observation.outcome === 'borrowed' ? 'Borrowed a book' : 'Locked out' : 'Not tried'}</strong>
            <small>{observation ? 'Observed visit' : walking && shared === access ? 'Visit in progress' : 'No visit recorded'}</small>
          </div>;
        })}</div>
        <p className="future-visit-comparison-cause">{householdVisit && neighborhoodVisit ? visitor === 1 ? 'Neighbor 1 had a key in both visits. Both visits reached the books.' : 'The same neighbor could borrow after receiving a key.' : 'Change who has a key, then try the same neighbor again.'}</p>
      </div>}
    </div>
    <details className="future-access-about"><summary>About this little scene <span aria-hidden="true">+</span></summary><p>This is an invented example of access, not a forecast. Every visitor approaches the same library; a key permits the final step to its door. Change the keys or visitor and try again. Real libraries also need people, funding, and opening hours.</p></details>
  </div>;
}
