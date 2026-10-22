import { useId, useState, type CSSProperties } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { runChallengeCase, type ChallengePath } from './challenge-preview-model.ts';
import './challenge-preview.css';

const ORIGINAL = runChallengeCase({ closedPath: null });
const CASES: { closedPath: ChallengePath | null; label: string }[] = [
  { closedPath: null, label: 'Both open' },
  { closedPath: 'long', label: 'Close long' },
  { closedPath: 'short', label: 'Close short' },
];
const describeCase = (closedPath: ChallengePath | null) => closedPath ? `${closedPath === 'short' ? 'Short' : 'Long'} path closed` : 'Both paths open';

export function ChallengePreview() {
  const id = `challenge-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [closedPath, setClosedPath] = useState<ChallengePath | null>(null);
  const [observation, setObservation] = useState(ORIGINAL);
  const [hasRun, setHasRun] = useState(false);
  const [foundFailure, setFoundFailure] = useState(false);
  const [runNumber, setRunNumber] = useState(0);
  const motion = useHomeMotion<HTMLDivElement>();
  const draft = closedPath !== observation.closedPath;
  const failed = hasRun && !draft && !observation.passed;
  const changed = closedPath !== null || hasRun;
  const result = draft ? `The path changed. Run this case to see what the same rule does.${foundFailure ? ' The earlier failure still counts.' : ''}`
    : !hasRun ? 'The first test passed. Does it cover what happens when a path closes?'
    : failed ? 'It tries the closed short path, although the long path is open. The first test missed this case.'
    : foundFailure ? 'This case passes. The earlier closed-short-path failure still shows that the original test missed a case.'
    : closedPath === 'long' ? 'It reaches the house on the open short path. This pass does not tell us what happens when the short path closes.'
    : 'The original case passes again. Passing this case alone does not cover a closed path.';
  const sceneDescription = `${describeCase(closedPath)}. The short path takes 2 steps; the long path takes 4. The fixed rule chooses the shorter path. ${draft ? 'Run this case to get a new observation.' : hasRun ? observation.passed ? 'Observed: the parcel reaches the house on an open path.' : 'Observed: the parcel attempts the closed short path and stops at its gate.' : 'Original observed test: the parcel reaches the house.'}`;

  function run() {
    const next = runChallengeCase({ closedPath });
    setObservation(next);
    if (!next.passed) setFoundFailure(true);
    setHasRun(true);
    setRunNumber(value => value + 1);
  }

  function reset() {
    setClosedPath(null);
    setObservation(ORIGINAL);
    setHasRun(false);
    setFoundFailure(false);
    setRunNumber(0);
  }

  return <div ref={motion.ref} className="home-route-art route-challenge challenge-preview" data-motion={motion.running ? 'running' : 'paused'} data-case={closedPath ?? 'open'} data-coverage={foundFailure ? 'challenged' : 'unresolved'} data-observation={draft ? 'not-run' : failed ? 'fail' : 'pass'}>
    <p className="challenge-claim"><span>A claim to test</span>“It passed the tests.<br/>So it will be safe in use.”</p>
    <p className="challenge-task"><strong>The task</strong> Reach the house using an open path.</p>
    <div className="challenge-route-canvas">
      <svg viewBox="0 0 360 150" role="img" aria-label={sceneDescription}>
        <defs>
          <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d3e6e9"/><stop offset=".3" stopColor="#577a91"/><stop offset=".55" stopColor="#b1c6d2"/><stop offset="1" stopColor="#243f57"/></linearGradient>
          <linearGradient id={`${id}-ground`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#27384a"/><stop offset="1" stopColor="#0b1826"/></linearGradient>
        </defs>
        <path d="M30 74 166 15l168 59-151 73Z" fill={`url(#${id}-ground)`} stroke="#71849d" strokeOpacity=".3"/>
        <path d="M64 72H298" fill="none" stroke="#1b293a" strokeWidth="14"/>
        <path d="M64 72H298" className="challenge-short-path" fill="none" stroke={draft ? '#758ba5' : failed ? '#e3b17f' : '#a6d3d1'} strokeWidth="4" strokeDasharray={draft ? '3 5' : undefined}/>
        <path d="M64 80C106 145 254 145 298 80" fill="none" stroke="#1b293a" strokeWidth="14"/>
        <path d="M64 80C106 145 254 145 298 80" fill="none" stroke="#72869c" strokeWidth="3"/>
        <g><path d="m32 53 18-8 18 8v35l-18 9-18-9Z" fill={`url(#${id}-metal)`} stroke="#d9e4ed" strokeWidth=".7"/><path d="m32 53 18 9 18-9m-18 9v35" fill="none" stroke="#c6dae4" strokeWidth=".8"/><path d="m41 49 18 9v9l-8 4v-10l-18-8" fill="#d6b887" stroke="#f0d6ac" strokeWidth=".6"/></g>
        <g><path d="m295 60 25-24 25 24v35h-50Z" fill={`url(#${id}-metal)`} stroke="#dceaf0" strokeWidth=".8"/><path d="m290 62 30-28 30 28" fill="none" stroke="#c9dce5" strokeWidth="4"/><path d="M313 73h14v22h-14Z" fill="#0a2330" stroke="#b6cdd9" strokeWidth=".6"/><path d="M300 65h8v8h-8Zm32 0h8v8h-8Z" fill="#e6c999"/></g>
        {closedPath && <g className="challenge-closed-gate" transform={`translate(180 ${closedPath === 'short' ? 72 : 128})`}><path d="M-15-13v26m30-26v26" stroke="#ccb9a4" strokeWidth="3"/><path d="M-16-6h32v12h-32Z" fill="#5c3431" stroke="#efbb8a" strokeWidth="1"/><path d="m-9-5 10 10m1-10 10 10" stroke="#efbb8a" strokeWidth="2"/></g>}
      </svg>
      <span className="challenge-path-label challenge-short-label">Short path · 2 steps · <b>{closedPath === 'short' ? 'closed' : 'open'}</b></span>
      <span className="challenge-path-label challenge-long-label">Long path · 4 steps · <b>{closedPath === 'long' ? 'closed' : 'open'}</b></span>
      {hasRun && !draft && <div key={runNumber} className="challenge-courier-run" style={{ '--challenge-travel': observation.passed ? '65%' : '26%' } as CSSProperties} aria-hidden="true"><span>◆</span></div>}
    </div>
    <p className="challenge-rule">Fixed rule: <strong>always choose the shorter path.</strong></p>
    <fieldset className="challenge-case-controls" aria-describedby={`${id}-result`}><legend>Change a path. Test the same rule.</legend><div>{CASES.map(choice => <button type="button" key={choice.closedPath ?? 'open'} aria-pressed={closedPath === choice.closedPath} onClick={() => setClosedPath(choice.closedPath)}>{choice.label}</button>)}</div></fieldset>
    <div className="challenge-run-row"><button type="button" className="challenge-run" onClick={run}>Run this case <span aria-hidden="true">→</span></button>{changed && <button type="button" className="challenge-reset" onClick={reset}>Start again ↺</button>}</div>
    <div className="challenge-evidence" aria-label="Compare the evidence">
      <div><span>Original test</span><strong>Both open <b aria-label="Passed">✓</b></strong><small>Reaches the house</small></div>
      <div data-result={draft || !hasRun ? 'pending' : observation.passed ? 'pass' : 'fail'}><span>{draft || !hasRun ? 'Your next test' : 'Your observed test'}</span><strong>{hasRun || draft ? describeCase(closedPath).replace(' path', '') : 'Choose a closure'} {hasRun && !draft && <b aria-label={observation.passed ? 'Passed' : 'Failed'}>{observation.passed ? '✓' : '×'}</b>}</strong><small>{draft || !hasRun ? 'Run to collect evidence' : observation.passed ? 'Reaches the house' : 'Tries the closed path'}</small></div>
    </div>
    <p className="challenge-result" id={`${id}-result`} aria-live="polite" aria-atomic="true">{result}</p>
    <div className="challenge-premise" aria-label={foundFailure ? 'An observed failure still challenges whether the earlier tests cover use. The overall safety conclusion stays open.' : 'Tests passed. Whether the tests cover use, and safety in use, remain open questions.'}><span>Tests passed</span><i aria-hidden="true">→</i><strong>{foundFailure ? 'Tests missed a case' : 'Tests cover use?'}</strong><i aria-hidden="true">→</i><span>Safe in use? <b>?</b></span></div>
    <div className="route-preview-foot challenge-foot"><p>An authored route planner, not trained AI.<br/>This example cannot settle AI safety.</p><button type="button" className="home-route-pause" onClick={motion.toggle} disabled={motion.reduced} aria-label={motion.reduced ? 'Route animation off: reduced motion' : motion.paused ? 'Play route illustration' : 'Pause route illustration'}>{motion.reduced ? 'Motion off' : motion.paused ? '▶ Play' : 'Ⅱ Pause'}</button></div>
  </div>;
}
