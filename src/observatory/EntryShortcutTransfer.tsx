import { useEffect, useRef, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { LearningCheckpoint } from './LearningCheckpoint.tsx';
import { LEARNING_DRILLS } from './learning-model.ts';
import { ENTRY_ORIGINAL, entryTransferAnswer, entryTransferScenes, entryTransferScore, type EntryScene } from './entry-transfer-model.ts';
import './entry-shortcut-transfer.css';

function AnimalScene({ scene, variant = 0, trace = 0 }: { scene: EntryScene; variant?: number; trace?: number }) {
  const snow = scene.ground === 'snow';
  return <svg className="oet-scene" viewBox="0 0 180 104" aria-hidden="true">
    <rect className="oet-ground-fill" width="180" height="104" rx="7" fill={snow ? '#b7c1d4' : '#6a9c83'}/>
    <path className="oet-ground-fill" d="M0 61 36 24 65 53 105 15 144 52 180 30V104H0Z" fill={snow ? '#dbe7e7' : '#a0b68a'}/>
    <path className="oet-ground-fill" d="M0 78Q45 60 85 78T180 74V104H0Z" fill={snow ? '#eff4ec' : '#477d60'}/>
    {snow ? <g fill="#f3f8f5"><circle cx="23" cy="17" r="2"/><circle cx="145" cy="22" r="2"/><circle cx="60" cy="12" r="1.5"/></g> : <g stroke="#b4cf91" fill="none"><path d="m18 96 2-10 4 9m125 3 2-12 4 10m15-2 3-8"/></g>}
    <g transform={`translate(${variant % 2 ? 5 : 0} 0)`}>
      <ellipse cx="90" cy="93" rx="38" ry="4" fill="#1c212b38"/>
      {scene.animal === 'wolf' ? <>
        <path d="m65 55-3-35 22 17 18-1 20-16-3 36-6 28-22 11-21-13Z" fill="#525b70"/>
        <path d="m67 31 10 11-9 6m48-17-10 11 9 6" fill="#acb2be"/>
        <path d="m69 59 21 11 23-11-8 26-15 9-15-9Z" fill="#ccd6d5"/>
        <path d="m73 56 11 4m13 0 12-4" stroke="#f4db9a" strokeWidth="3"/>
        <path d="m84 74 6-2 7 2-7 7Z" fill="#1a1f28"/>
      </> : <>
        <path d="M66 40Q90 25 114 40L115 75Q109 95 90 95T65 75Z" fill="#d6a775"/>
        <path d="M69 38Q48 34 50 65T68 73M111 38Q132 34 130 65T112 73" fill="#865e44"/>
        <ellipse cx="90" cy="79" rx="17" ry="14" fill="#edcf9e"/>
        <circle cx="76" cy="58" r="3" fill="#1e232c"/><circle cx="104" cy="58" r="3" fill="#1e232c"/>
        <path d="m84 74 6-2 7 2-7 7Z" fill="#1e232c"/><path d="M90 82v6m0 0q-7 4-10-2m10 2q7 4 10-2" fill="none" stroke="#865e44" strokeWidth="1.5"/>
      </>}
    </g>
    {trace >= 2 && <g className="oet-route oet-route-animal" fill="none" stroke="#c1d7ff" strokeWidth="2"><path d="M90 22c-23 0-38 14-38 38s15 37 38 37 38-13 38-37-15-38-38-38Z"/><path d="M90 97v7"/></g>}
    {trace >= 3 && <g className="oet-route oet-route-background" fill="none" stroke="#ffe09f" strokeWidth="2"><path d="M8 9h36v36H8Z"/><path d="M26 45v54h119v5"/></g>}
  </svg>;
}
function ScenePair({ scenes, preview = false }: { scenes: readonly EntryScene[]; preview?: boolean }) {
  return <span className={`oet-pair${preview ? ' oet-preview' : ''}`}>{scenes.map((scene, i) => <span className="oet-photo" key={i}><AnimalScene scene={scene} variant={i}/><span className="oet-photo-caption">{scene.animal} · {scene.ground}</span></span>)}</span>;
}
function TestResult({ choice }: { choice: string }) {
  const scenes = entryTransferScenes(choice);
  const initialReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [step, setStep] = useState(() => initialReduced() ? 4 : 0);
  const [playing, setPlaying] = useState(() => !initialReduced());
  const motion = useHomeMotion<HTMLDivElement>();
  const primaryControl = useRef<HTMLButtonElement>(null);
  const separating = scenes.some(scene => entryTransferAnswer(scene, 'animal') !== entryTransferAnswer(scene, 'background'));
  useEffect(() => {
    if (motion.reduced) { setStep(4); setPlaying(false); }
  }, [motion.reduced]);
  useEffect(() => {
    if (!playing || !motion.running || step >= 4) return;
    const timer = window.setTimeout(() => setStep(value => value + 1), 1050);
    return () => window.clearTimeout(timer);
  }, [playing, motion.running, step]);
  const description = step === 0 ? 'Start with the familiar examples.' : step === 1 ? choice === 'a' ? 'Keep the animals. Exchange the backgrounds.' : choice === 'b' ? 'Add two wolves in the familiar snowy setting.' : 'Rename the set. Keep the original examples.' : step === 2 ? 'The animal rule follows the animal.' : step === 3 ? 'The background rule follows snow or grass.' : separating ? 'The rules now disagree.' : 'Both rules still pass.';
  function replay() { setStep(0); setPlaying(!motion.reduced); }
  function advance() { setPlaying(false); setStep(value => Math.min(4, value + 1)); if (step >= 3) requestAnimationFrame(() => primaryControl.current?.focus()); }
  function finish() { setPlaying(false); setStep(4); requestAnimationFrame(() => primaryControl.current?.focus()); }
  return <div ref={motion.ref} className="oet-result" data-test={choice} data-step={step} data-playing={playing && motion.running && step < 4} data-manual={!playing}>
    <div className="oet-sequence-heading"><span>Follow the test</span><span>{step + 1} / 5</span></div>
    <p className="oet-result-caption" role="status">{description}</p>
    <div className="oet-sequence-controls">
      <button ref={primaryControl} type="button" onClick={step === 4 ? replay : motion.reduced ? advance : () => setPlaying(value => !value)}>{step === 4 ? 'Replay the test ↺' : motion.reduced ? 'Next step →' : `${playing ? 'Pause' : 'Play'} sequence`}</button>
      {step < 4 && !motion.reduced && <button type="button" onClick={advance}>Next step →</button>}
      {step < 4 && <button type="button" onClick={finish}>Show result</button>}
    </div>
    <div className="oet-result-grid">{scenes.map((scene, index) => {
      const shown = step === 0 ? ENTRY_ORIGINAL[index] : scene;
      return <div className="oet-result-scene" key={index}><AnimalScene scene={shown} variant={index} trace={step}/><p className="oet-truth">Actual: <strong>{shown.animal}</strong> · {shown.ground}</p>{choice === 'c' && <p className="oet-set-name">{step === 0 ? 'test-set' : 'test-set-v2'}</p>}{(['animal', 'background'] as const).map(clue => {
        const output = entryTransferAnswer(scene, clue), visible = step >= (clue === 'animal' ? 2 : 3);
        return <p className="oet-output" data-clue={clue} data-active={visible} data-correct={output === scene.animal} key={clue}><span>{clue === 'animal' ? 'Animal rule' : 'Background rule'}</span><strong aria-hidden={!visible}>{visible ? <>{output}<span aria-hidden="true">{output === scene.animal ? ' ✓' : ' ×'}</span><span className="ob-sr-only">{output === scene.animal ? 'Correct' : 'Incorrect'}</span></> : '?'}</strong></p>;
      })}</div>;
    })}</div>
    <div className="oet-score">{(['animal', 'background'] as const).map(clue => <p key={clue}><span>{clue === 'animal' ? 'Animal rule' : 'Background rule'}</span><strong>{step === 4 ? entryTransferScore(scenes, clue) : '?'} / {scenes.length}</strong><small>correct</small></p>)}</div>
    <p className="oet-verdict">{step < 4 ? 'Trace both clues, then compare the scores.' : separating ? 'Now the rules disagree. The old score hid that difference.' : 'Both rules still pass. This test leaves the shortcut hidden.'}</p>
  </div>;
}
export function EntryShortcutTransfer({ practiceOnly, routeBase }: { practiceOnly: boolean; routeBase: string }) {
  const challenge = LEARNING_DRILLS.find(item => item.id === 'drill-signal')!;
  return <div className="oet-transfer">
    <div className="oet-original"><div className="oet-original-heading"><span>Before: familiar examples</span><strong>Both rules: 2 / 2</strong></div><ScenePair scenes={ENTRY_ORIGINAL}/><p>One rule follows the animal. Another says <strong>snow → wolf, grass → dog.</strong></p></div>
    <LearningCheckpoint {...challenge} title="Build a test that exposes the shortcut." practiceOnly={practiceOnly} routeBase={routeBase}
      choiceVisual={(id, state) => <span className="oet-choice-visual" data-revealed={state.revealed}><ScenePair scenes={entryTransferScenes(id)} preview/>{id === 'c' && <span className="oet-filename">test-set-v2</span>}</span>}
      answerVisual={id => <TestResult choice={id}/>}/>
    <p className="oet-limit">Schematic animals and two hand-written rules, not photo recognition or a trained classifier.</p>
  </div>;
}
