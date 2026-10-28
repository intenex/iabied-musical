import { useEffect, useId, useRef, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { runChallengeCase, type ChallengePath, type ChallengeObservation } from './challenge-preview-model.ts';
import './challenge-preview.css';

const ORIGINAL = runChallengeCase({ closedPath: null });
const describeCase = (closedPath: ChallengePath | null) => closedPath ? `${closedPath === 'short' ? 'Short' : 'Long'} path closed` : 'Both paths open';
const DELIVERY_MS = 1600;
// These are the endpoints of the drawn short road. The cart stops before the gate at x=240.
const ROAD_START = 92;
const HOUSE_STOP = 386;
const GATE_STOP = 218;

export function ChallengePreview() {
  const id = `challenge-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [closedPath, setClosedPath] = useState<ChallengePath | null>(null);
  const [observation, setObservation] = useState(ORIGINAL);
  const [phase, setPhase] = useState<'idle' | 'running' | 'observed'>('idle');
  const [foundFailure, setFoundFailure] = useState(false);
  const [progress, setProgress] = useState(0);
  const elapsed = useRef(0);
  const pending = useRef<ChallengeObservation>(ORIGINAL);
  const motion = useHomeMotion<HTMLDivElement>();
  const hasRun = phase === 'observed';
  const inFlight = phase === 'running';
  const failed = hasRun && !observation.passed;
  const changed = closedPath !== null || phase !== 'idle' || foundFailure;

  useEffect(() => {
    if (!inFlight) return;
    function finish() {
      setProgress(1);
      setObservation(pending.current);
      if (!pending.current.passed) setFoundFailure(true);
      setPhase('observed');
    }
    if (motion.reduced) { finish(); return; }
    if (!motion.running) return;
    let frame = 0;
    let previous: number | null = null;
    const tick = (now: number) => {
      // Resuming establishes a new clock origin: paused and offscreen time never advances a trial.
      if (previous !== null) elapsed.current += Math.min(now - previous, 100);
      previous = now;
      const next = Math.min(elapsed.current / DELIVERY_MS, 1);
      setProgress(next);
      if (next === 1) finish();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inFlight, motion.running, motion.reduced]);

  const result = inFlight ? motion.paused ? 'Delivery paused. Resume to collect the result.' : 'The parcel is on its way. Watch which path the rule chooses.'
    : !hasRun ? `The first test passed with both paths open. Close a gate, then try the same rule.${foundFailure ? ' Your earlier failure is still recorded.' : ''}`
    : failed ? 'It stops at the closed short gate. The longer path is open, but the rule never checks. The first test missed this case.'
    : foundFailure ? 'This delivery arrives. The earlier failure still shows that the first test missed a case.'
    : closedPath === 'long' ? 'It arrives by the short path. Closing the unused long path did not challenge this rule.'
    : 'It arrives again with both paths open. What happens if its chosen path closes?';
  const sceneDescription = `${describeCase(closedPath)}. The short path takes 2 steps; the long path takes 4. The fixed rule always chooses the short path. ${inFlight ? 'Delivery in progress; no result recorded yet.' : hasRun ? failed ? 'The parcel has stopped before the closed short gate.' : 'The parcel has reached the house.' : 'The parcel is waiting at the depot.'}`;
  const travel = phase === 'idle' ? 0 : progress * ((pending.current.passed ? HOUSE_STOP : GATE_STOP) - ROAD_START);

  function changeGate(path: ChallengePath) {
    if (inFlight) return;
    setClosedPath(value => value === path ? null : path);
    setPhase('idle'); setProgress(0);
  }
  function run() {
    if (inFlight) return;
    // A deliberate trial resumes its walk; a paused illustration must not trap Run.
    if (motion.paused) motion.toggle();
    pending.current = runChallengeCase({ closedPath });
    elapsed.current = 0; setProgress(0); setPhase('running');
  }
  function reset() {
    setClosedPath(null); setObservation(ORIGINAL); setPhase('idle');
    setFoundFailure(false); setProgress(0); elapsed.current = 0;
  }

  return <div ref={motion.ref} className="home-route-art route-challenge challenge-preview" data-motion={motion.running ? 'running' : 'paused'} data-case={closedPath ?? 'open'} data-coverage={foundFailure ? 'challenged' : 'unresolved'} data-observation={inFlight ? 'running' : !hasRun ? 'not-run' : failed ? 'fail' : 'pass'} data-progress={progress.toFixed(3)}>
    <p className="challenge-claim"><span>A claim to test</span>“It passed the tests.<br/>So it will be safe in use.”</p>
    <p className="challenge-task"><strong>Your delivery board</strong> Get the parcel to the house.</p>
    <div className="challenge-route-canvas">
      <svg viewBox="0 0 480 300" role="img" aria-label={sceneDescription}>
        <defs>
          <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#878173"/><stop offset=".25" stopColor="#2a3345"/><stop offset="1" stopColor="#0e1422"/></linearGradient>
          <linearGradient id={`${id}-land`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3c4557"/><stop offset="1" stopColor="#1f2839"/></linearGradient>
          <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d3e6e9"/><stop offset=".32" stopColor="#647595"/><stop offset=".6" stopColor="#bcc3d0"/><stop offset="1" stopColor="#333c4f"/></linearGradient>
          <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#374766"/><stop offset="1" stopColor="#101828"/></linearGradient>
          <pattern id={`${id}-stripes`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><rect width="6" height="12" fill="#ebbd8d"/><rect x="6" width="6" height="12" fill="#653d39"/></pattern>
        </defs>
        <ellipse cx="239" cy="266" rx="216" ry="27" fill="#020910"/>
        <path d="M22 119 243 40l215 79v103l-219 72L22 218Z" fill={`url(#${id}-edge)`} stroke="#7d8eac" strokeWidth="1"/>
        <path d="M22 119 243 40l215 79-219 87Z" fill={`url(#${id}-land)`} stroke="#adb6c6" strokeOpacity=".6"/>
        <path d="m188 60 39-14 53 19-49 18 67 103-61 21-48-27 44-19Z" fill={`url(#${id}-water)`}/>
        <path d="m188 60 45 101-44 19m91-115-49 18 67 103" fill="none" stroke="#91a0bb" strokeOpacity=".4" strokeWidth="2"/>
        {[0,1,2,3].map(i=><path key={i} d={`m${216+i*9} ${87+i*21} 16-5`} stroke="#b3bed3" strokeOpacity=".22" strokeWidth="2"/>)}
        {/* The longer road is a supported, continuous bridge, not an alternative the rule checks. */}
        <path d="M92 151C132 286 345 286 386 151" fill="none" stroke="#0f1522" strokeWidth="29"/>
        {[142,194,292,340].map(x=><path key={x} d={`M${x} ${x<170||x>320?221:248}v25`} stroke="#606e89" strokeWidth="8"/>)}
        <path d="M92 142C132 277 345 277 386 142" fill="none" stroke="#9ba3b2" strokeWidth="26"/>
        <path d="M92 142C132 277 345 277 386 142" fill="none" stroke="#313a4c" strokeWidth="21"/>
        <path d="M92 142C132 277 345 277 386 142" fill="none" stroke="#b9c4ba" strokeWidth="1.5" strokeDasharray="3 12"/>
        <path d="M92 151H386" stroke="#111929" strokeWidth="29"/>
        <path d="M92 142H386" stroke="#afb7c6" strokeWidth="26"/>
        <path d="M92 142H386" stroke="#364258" strokeWidth="21"/>
        <path d="M92 142H386" stroke="#cbd1dd" strokeWidth="1.5" strokeDasharray="3 12"/>
        {(inFlight || hasRun) && <path d={`M${ROAD_START} 142H${ROAD_START+travel}`} fill="none" stroke={failed ? '#f4c08c' : '#c8d5ee'} strokeWidth="4" opacity=".8"/>}
        {/* Depot and destination sit on the same surface as the roads. */}
        <g><path d="m30 120 34-15 39 17v47l-39 16-34-17Z" fill="#2f384a" stroke="#9fa8b9"/><path d="m30 120 34 16 39-14-38-17Z" fill="#abb1be" stroke="#c9dbd9"/><path d="M37 131v32l21 10v-33Z" fill="#1d2537" stroke="#8a97ae"/><path d="M71 141v26l23-10v-26Z" fill="#171f30" stroke="#7e8da9"/><path d="m39 143 17 8m-17 2 17 8" stroke="#7d89a1"/><path d="m72 126 18-7" stroke="#f4d49b" strokeWidth="3"/></g>
        <g><path d="m374 123 34-16 39 19v47l-38 17-35-19Z" fill="#60708f" stroke="#c2c8d4"/><path d="m367 125 39-48 48 42-11 9-36-33-28 37Z" fill="#a5aec0" stroke="#d5e2df"/><path d="m407 95 36 33v45l-34 17Z" fill="#2e374a" stroke="#b0b8c6"/><path d="M415 148v35l13-6v-35Z" fill="#192132" stroke="#b1c6c5"/><path d="m382 135 13 6v14l-13-6Zm49-3 9-4v14l-9 4Z" fill="#efd59d"/><path d="M433 95V77l8-4v29" fill="#495770" stroke="#b2bac8"/></g>
        {/* Each gate is physically at the obstruction controlled by the adjacent button. */}
        {(['short','long'] as const).map(path=><g key={path} transform={`translate(240 ${path==='short'?142:243})`} className="challenge-board-gate" data-closed={closedPath===path}>
          <ellipse cy="18" rx="17" ry="6" fill="#030b12" opacity=".6"/>
          <path d="m-7 10 7-3 7 3v16l-7 3-7-3Z" fill={`url(#${id}-metal)`} stroke="#c5ccd9" strokeWidth=".8"/>
          <g className="challenge-gate-arm"><path d="M-4 17-12-20l9-2 8 37Z" fill={`url(#${id}-stripes)`} stroke="#f3d4ac" strokeWidth="1"/><circle cy="17" r="5" fill="#283143" stroke="#d0dde0"/></g>
          <circle cy="18" r="2.5" fill={closedPath===path?'#ffd09d':'#c2d5f7'}/>
        </g>)}
        <g transform={`translate(${ROAD_START+travel} 132)`} className="challenge-parcel" data-at={phase==='idle'?'depot':inFlight?'travelling':failed?'gate':'house'}>
          <ellipse cy="15" rx="24" ry="7" fill="#03080e" opacity=".7"/>
          <circle cx="-13" cy="10" r="6" fill="#0b111e" stroke="#b6becb" strokeWidth="2"/><circle cx="14" cy="10" r="6" fill="#0b111e" stroke="#b6becb" strokeWidth="2"/>
          <path d="m-22-3 18-8 25 9v12l-20 7-23-9Z" fill="#5d6e8f" stroke="#c4cdde"/>
          <path d="m-15-24 17-7 18 8v22L2 6l-17-7Z" fill="#bc9b6a" stroke="#f3d4a0"/><path d="m-15-24 17 8 18-7M2-16V6" fill="none" stroke="#f3d4a0"/><path d="m-7-28 18 8v9l-7 3v-9l-18-8" fill="#e2c58e"/>
          <path d="m16 2 5-2" stroke="#e9f4da" strokeWidth="3"/>
          {failed && <path d="m27-8 6-4m-5 13h7m-9-17 1-6" stroke="#ffd09d" strokeWidth="2"/>}
        </g>
      </svg>
      <span className="challenge-board-label challenge-depot-label">Depot</span><span className="challenge-board-label challenge-house-label">House</span>
      <div className="challenge-gate-control challenge-gate-short"><button type="button" onClick={()=>changeGate('short')} disabled={inFlight} aria-pressed={closedPath==='short'} aria-label={closedPath==='short'?'Open short path gate':'Close short path gate'}><i aria-hidden="true">{closedPath==='short'?'×':'↗'}</i><span>Short · 2 steps<strong>{closedPath==='short'?'Closed · open':'Open · close'}</strong></span></button></div>
      <div className="challenge-gate-control challenge-gate-long"><button type="button" onClick={()=>changeGate('long')} disabled={inFlight} aria-pressed={closedPath==='long'} aria-label={closedPath==='long'?'Open long path gate':'Close long path gate'}><i aria-hidden="true">{closedPath==='long'?'×':'↗'}</i><span>Long · 4 steps<strong>{closedPath==='long'?'Closed · open':'Open · close'}</strong></span></button></div>
    </div>
    <p className="challenge-rule">Fixed rule: <strong>always choose the shorter path.</strong></p>
    <div className="challenge-run-row"><button type="button" className="challenge-run" onClick={run} disabled={inFlight}>{inFlight?'Delivering…':'Run this delivery'} <span aria-hidden="true">→</span></button>{changed && <button type="button" className="challenge-reset" onClick={reset}>Start again ↺</button>}</div>
    <p className="challenge-result" id={`${id}-result`} aria-live="polite" aria-atomic="true">{result}</p>
    <div className="challenge-evidence" aria-label="Compare the evidence">
      <div><span>First test</span><strong>Both open <b aria-label="Passed">✓</b></strong><small>Parcel arrived</small></div>
      <div data-result={!hasRun?'pending':observation.passed?'pass':'fail'}><span>{inFlight?'Delivery in progress':hasRun?'Your observed test':'Your next test'}</span><strong>{describeCase(closedPath).replace(/ paths?/, '')} {hasRun && <b aria-label={observation.passed?'Passed':'Failed'}>{observation.passed?'✓':'×'}</b>}</strong><small>{inFlight?'No result yet':!hasRun?'Ready to run':observation.passed?'Parcel arrived':'Stopped at the gate'}</small></div>
    </div>
    <p className="challenge-coverage" data-challenged={foundFailure}>{foundFailure?<><span aria-hidden="true">↳</span> Failure recorded: the first test missed a closed short path.</>:<>Passing a case leaves other situations unproven.</>}</p>
    <details className="challenge-premise"><summary>What does this challenge? <span aria-hidden="true">+</span></summary><p>“Tests passed” only supports “safe in use” if the tests cover what happens in use. A failure here challenges that missing step. A passing case cannot erase an earlier failure.</p></details>
    <div className="route-preview-foot challenge-foot"><p>An authored planner, not trained AI.<br/>This example cannot settle AI safety.</p><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced?'Route animation off: reduced motion':motion.paused?'Play route illustration':'Pause route illustration'}>{motion.reduced?'Motion off':motion.paused?'▶ Play':'Ⅱ Pause'}</button></div>
  </div>;
}
