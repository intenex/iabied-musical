import { useEffect, useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { changeTestClue, describeTestClueChange, initialTestClueExperiment, testClueVerdict, testSpecimenName, type TestClue, type TestSpecimen } from './test-clue-model.ts';
import './test-clue-preview.css';

function Specimen({ specimen, x, radius, glass, previous = false }: { specimen: TestSpecimen; x: number; radius: number; glass: string; previous?: boolean }) {
  return <g className="tcp-specimen" data-previous={previous} transform={`translate(${x} 110)`}>
    <circle r={radius} fill={`url(#${glass})`} stroke="#7c9ca8"/>
    <g transform={`scale(${radius / 37})`} fill={specimen.gold ? '#ebbc72' : '#8ed8cb'} stroke="#eee7c6" strokeWidth=".7">
      {specimen.star ? <path d="m0-24 7 16 17 2-13 12 4 18-15-9-15 9 4-18-13-12 17-2Z"/> : <circle r="21"/>}
    </g>
  </g>;
}

/** Two inspectable, authored rules. Neither rule is trained. */
export function TestCluePreview() {
  const id = `clue-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [experiment, setExperiment] = useState(initialTestClueExperiment);
  const [step, setStep] = useState(3);
  const [playing, setPlaying] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const { current, previous, changedClue } = experiment;
  const agrees = current.star === current.gold;
  const changeDescription = describeTestClueChange(experiment);
  const inputX = previous ? 108 : 57;
  const inputEnd = previous ? 135 : 78;
  const branchX = previous ? 154 : 140;
  const wireStart = `M${inputEnd} 110H${branchX - 12}Q${branchX} 110 ${branchX} 68V53H166`;
  const colorWireStart = `M${inputEnd} 110H${branchX - 12}Q${branchX} 110 ${branchX} 152V167H166`;
  useEffect(() => {
    if (!playing || !motion.running || step >= 3) return;
    const timer = window.setTimeout(() => setStep(value => value + 1), 950);
    return () => window.clearTimeout(timer);
  }, [playing, motion.running, step]);
  useEffect(() => { if (step === 3) setPlaying(false); }, [step]);
  useEffect(() => { if (motion.reduced) { setPlaying(false); setStep(3); } }, [motion.reduced]);
  function change(clue: TestClue) {
    setExperiment(value => changeTestClue(value, clue));
    setStep(3);
    setPlaying(false);
  }
  function play() {
    if (step === 3) { setStep(0); setPlaying(true); }
    else setPlaying(value => !value);
  }
  return <div ref={motion.ref} className="tcp-preview" data-step={step} data-running={playing && motion.running && step < 3}>
    <div className="tcp-intro"><span>One example. Two possible rules.</span><strong>Try changing just one clue.</strong></div>
    <svg viewBox="0 0 400 220" role="img" aria-label={`${previous ? `Before: ${testSpecimenName(previous)}. Now: ` : ''}${testSpecimenName(current)}. Shape rule: ${testClueVerdict(current, 'shape')}. Color rule: ${testClueVerdict(current, 'color')}. ${previous ? changeDescription : ''}`}>
      <defs><linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#375a69"/><stop offset="1" stopColor="#102332"/></linearGradient></defs>
      <path className="tcp-wire" d={`${wireStart}${colorWireStart}M286 53H332M286 167H332`}/>
      <path className="tcp-signal tcp-shape-signal" d={`${wireStart}M286 53H332`}/>
      <path className="tcp-signal tcp-color-signal" d={`${colorWireStart}M286 167H332`}/>
      {previous && <>
        <text x="34" y="64" textAnchor="middle" className="tcp-before-label">Before</text>
        <Specimen specimen={previous} x={34} radius={27} glass={`${id}-glass`} previous/>
        <path className="tcp-change-arrow" d="M64 110H78m-5-5 5 5-5 5"/>
        <text x="34" y="160" textAnchor="middle">{previous.gold ? 'GOLD' : 'TEAL'}</text><text x="34" y="180" textAnchor="middle">{previous.star ? 'STAR' : 'CIRCLE'}</text>
        <text x={inputX} y="64" textAnchor="middle" className="tcp-now-label">Now</text>
      </>}
      <Specimen specimen={current} x={inputX} radius={previous ? 27 : 37} glass={`${id}-glass`}/>
      <text x={inputX} y="160" textAnchor="middle">{current.gold ? 'GOLD' : 'TEAL'}</text><text x={inputX} y="180" textAnchor="middle">{current.star ? 'STAR' : 'CIRCLE'}</text>
      {(['shape', 'color'] as const).map((rule, lane) => <g key={rule} className="tcp-rule" data-active={step >= 2 || step === lane} transform={`translate(166 ${lane ? 134 : 20})`}>
        <rect width="120" height="66" rx="9" fill={`url(#${id}-glass)`} stroke="currentColor"/>
        <text x="60" y="27" textAnchor="middle" className="tcp-rule-name">{rule === 'color' ? 'COLOR' : 'SHAPE'}</text>
        <text x="60" y="47" textAnchor="middle" className="tcp-rule-copy">{rule === 'color' ? 'gold → ✓' : 'star → ✓'}</text>
      </g>)}
      {[current.star, current.gold].map((accept, lane) => <g key={lane} transform={`translate(352 ${lane ? 167 : 53})`} className="tcp-verdict" data-accept={accept}>
        <circle r="20"/><text textAnchor="middle" y="6">{accept ? '✓' : '×'}</text>
      </g>)}
    </svg>
    <div className="tcp-readout" role="group" aria-label={previous ? 'Before and now: rule results' : 'Current rule results'}>{(['shape', 'color'] as const).map(rule => <div key={rule} data-changed={changedClue === rule}>
      <span>{rule === 'shape' ? 'Shape rule' : 'Color rule'}</span>
      <strong>{previous && <><span className="tcp-previous-verdict">{testClueVerdict(previous, rule)}</span><span className="tcp-verdict-arrow" aria-label="to">→</span></>}<span>{testClueVerdict(current, rule)}</span></strong>
    </div>)}</div>
    <div className="tcp-inputs" role="group" aria-label="Change one clue in the test example"><button type="button" onClick={() => change('shape')}>Change shape <span>{current.star ? 'Star → circle' : 'Circle → star'}</span></button><button type="button" onClick={() => change('color')}>Change color <span>{current.gold ? 'Gold → teal' : 'Teal → gold'}</span></button></div>
    <div className="tcp-result" role="status" aria-live="polite"><span>{agrees ? 'Same answer · no separation' : 'Different answers · rules separated'}</span><p>{changeDescription}</p></div>
    <div className="tcp-foot"><p>Two hand-written rules.<br/>No training or model inference.</p><div className="tcp-playback">{!motion.reduced && <button type="button" onClick={play}>{step === 3 ? 'Trace this test →' : playing ? 'Pause trace' : 'Play trace'}</button>}{step < 3 && <button type="button" onClick={() => { setPlaying(false); setStep(3); }}>End trace</button>}{motion.reduced && <span>Motion off</span>}</div></div>
  </div>;
}
