import { useEffect, useId, useRef, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import { TestSortingScene } from './TestSortingScene.tsx';
import { changeTestClue, describeTestClueChange, initialTestClueExperiment, testClueVerdict, testSpecimenName, type TestClue, type TestSpecimen } from './test-clue-model.ts';
import './test-clue-preview.css';

const STAR = 'm0-20 6 13 14 2-11 10 3 15-12-7-12 7 3-15-11-10 14-2Z';
const TRACE_STEPS = ['One example', 'Read each clue', 'Apply each rule', 'Compare answers'] as const;

function Shape({ star }: { star: boolean }) {
  return star ? <path d={STAR}/> : <circle r="17"/>;
}

function clueName(specimen: TestSpecimen, clue: TestClue) {
  return clue === 'shape' ? specimen.star ? 'Star' : 'Circle' : specimen.gold ? 'Gold' : 'Blue';
}

function ClueScene({id,current,changedClue,step,description,vertical=false}:{id:string;current:TestSpecimen;changedClue:TestClue|null;step:number;description:string;vertical?:boolean}) {
  const input=vertical?[150,42]:[52,134];
  const paths=vertical?[
    'M150 72V78M150 78H76M150 78H224',
    'M76 154V157M76 185V204M224 154V157M224 185V204',
    'M76 262V312M224 262V312',
  ]:[
    'M92 134H103Q111 134 111 118V72H132M111 134V196H132',
    'M176 72H198M176 196H198',
    'M302 72H352M302 196H352',
  ];
  return <svg className={vertical?'tcp-scene-tall':'tcp-scene-wide'} viewBox={vertical?'0 0 300 387':'0 0 420 276'} role="img" aria-label={`${testSpecimenName(current)}. ${description}`}>
    <defs><linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#47556f"/><stop offset="1" stopColor="#121620"/></linearGradient></defs>
    <path className="tcp-wire" d={paths.join(' ')}/>
    {paths.map((d,i)=><path key={i} className={`tcp-signal ${['tcp-extract-signal','tcp-apply-signal','tcp-answer-signal'][i]}`} pathLength="1" d={d}/>)}
    <g className="tcp-specimen" transform={`translate(${input.join(' ')})`}>
      <circle r={vertical?29:39} fill={`url(#${id}-glass)`} stroke="#8997af"/>
      <g fill={current.gold?'#ebbc72':'#b5c8eb'} stroke="#eee7c6" strokeWidth=".7"><Shape star={current.star}/></g>
    </g>
    {vertical?<><text x="108" y="40" textAnchor="end" className="tcp-specimen-label">{current.gold?'Gold':'Blue'}</text><text x="108" y="60" textAnchor="end" className="tcp-specimen-label">{current.star?'star':'circle'}</text></>:<><text x="52" y="201" textAnchor="middle" className="tcp-specimen-label">{current.gold?'GOLD':'BLUE'}</text><text x="52" y="221" textAnchor="middle" className="tcp-specimen-label">{current.star?'STAR':'CIRCLE'}</text></>}
    {(['shape','color'] as const).map((rule,lane)=>{
      const feature=vertical?[lane?224:76,131]:[154,lane?196:72];
      const gate=vertical?[feature[0]-52,204]:[198,feature[1]-29];
      const output=vertical?[feature[0],334]:[375,feature[1]];
      const accept=rule==='shape'?current.star:current.gold;
      return <g key={rule} className="tcp-lane" data-changed={changedClue===rule}>
        <text x={feature[0]} y={feature[1]-(vertical?31:37)} textAnchor="middle" className="tcp-clue-label">{rule==='shape'?'SHAPE':'COLOR'}</text>
        <g className="tcp-extracted" data-active={step>=1} transform={`translate(${feature.join(' ')})`}>
          <circle r="23" className="tcp-clue-ring"/>
          {rule==='shape'?<g fill="none" stroke="#d5e2e3" strokeWidth="2" transform="scale(.75)"><Shape star={current.star}/></g>:<circle r="14" fill={current.gold?'#ebbc72':'#b5c8eb'} stroke="#e7dac0" strokeWidth=".7"/>}
        </g>
        <text x={feature[0]} y={feature[1]+44} textAnchor="middle" className="tcp-feature-name">{clueName(current,rule).toLowerCase()}</text>
        <g className="tcp-rule" data-active={step>=2} transform={`translate(${gate.join(' ')})`}>
          <rect width="104" height="58" rx="7" fill={`url(#${id}-glass)`} stroke="currentColor"/>
          <text x="52" y="25" textAnchor="middle" className="tcp-rule-name">{rule==='shape'?'star?':'gold?'}</text>
          <text x="52" y="44" textAnchor="middle" className="tcp-rule-copy">yes ✓ / no ×</text>
        </g>
        <g transform={`translate(${output.join(' ')})`} className="tcp-verdict" data-accept={accept} data-active={step>=3}>
          <circle r="22"/><text textAnchor="middle" y="7">{step>=3?accept?'✓':'×':'?'}</text>
        </g>
        <text x={output[0]} y={output[1]+44} textAnchor="middle" className="tcp-output-name">{step>=3?accept?'accept':'reject':'answer'}</text>
      </g>;
    })}
    {!vertical&&<text x="251" y="151" textAnchor="middle" className="tcp-authored-label">Hand-written rules</text>}
  </svg>;
}

/** A sorting desk makes two inspectable, authored rules tangible. Neither rule is trained. */
export function TestCluePreview() {
  const id = `clue-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [experiment, setExperiment] = useState(initialTestClueExperiment);
  const [step, setStep] = useState(3);
  const [playing, setPlaying] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [sortRun, setSortRun] = useState({ sequence: 0, moving: false, replay: false });
  const [sortProgress, setSortProgress] = useState(1);
  const [sortPaused, setSortPaused] = useState(false);
  const sortElapsed = useRef(0);
  const motion = useHomeMotion<HTMLDivElement>();
  const traceRef = useRef<HTMLDetailsElement>(null);
  const { current, previous, changedClue } = experiment;
  const agrees = current.star === current.gold;
  const changeDescription = describeTestClueChange(experiment);
  const sortRunning = sortRun.moving && motion.running && !sortPaused;
  const traceDescription = [
    `Start with one ${testSpecimenName(current)}. Both rules receive the same example.`,
    `The shape rule reads only ${current.star ? 'star' : 'circle'}. The color rule reads only ${current.gold ? 'gold' : 'blue'}.`,
    'Each hand-written rule compares its clue: is the shape a star? Is the color gold?',
    `Shape: ${testClueVerdict(current, 'shape')}. Color: ${testClueVerdict(current, 'color')}. ${agrees ? 'The answers agree on this example.' : 'This example separates the rules.'}`,
  ][step];
  useEffect(() => {
    if (!playing || !motion.running || step >= 3) return;
    const timer = window.setTimeout(() => setStep(value => value + 1), 950);
    return () => window.clearTimeout(timer);
  }, [playing, motion.running, step]);
  useEffect(() => { if (step === 3) setPlaying(false); }, [step]);
  useEffect(() => { if (motion.reduced) { setPlaying(false); setStep(3); setSortRun(value => ({ ...value, moving: false })); setSortProgress(1); } }, [motion.reduced]);
  useEffect(() => {
    if (!sortRunning || motion.reduced) return;
    let frame = 0;
    let previousTime: number | null = null;
    const advance = (now: number) => {
      if (previousTime !== null) sortElapsed.current += Math.min(now - previousTime, 80);
      previousTime = now;
      const progress = Math.min(sortElapsed.current / 1150, 1);
      setSortProgress(progress);
      if (progress === 1) setSortRun(value => ({ ...value, moving: false }));
      else frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [sortRunning, sortRun.sequence, motion.reduced]);
  function startSorting(replay: boolean) {
    sortElapsed.current = 0;
    setSortProgress(motion.reduced ? 1 : 0);
    setSortPaused(false);
    setSortRun(value => ({ sequence: value.sequence + 1, moving: !motion.reduced, replay }));
    setPlaying(false);
  }
  function change(clue: TestClue) {
    setExperiment(value => changeTestClue(value, clue));
    setStep(3);
    setPlaying(false);
    startSorting(false);
  }
  function frameTrace() {
    requestAnimationFrame(() => {
      const graph=motion.ref.current?.querySelector<SVGSVGElement>('.tcp-scene-tall');
      const box=graph?.getBoundingClientRect(),trace=traceRef.current?.getBoundingClientRect();
      if(box&&box.width>0&&trace&&(trace.top<16||box.bottom>innerHeight-16)) traceRef.current?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function play() {
    setSortRun(value => ({ ...value, moving: false }));
    setSortProgress(1);
    if (!traceOpen) {
      setTraceOpen(true);
      requestAnimationFrame(() => {
        traceRef.current?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
        traceRef.current?.scrollIntoView({block:'start',behavior:'instant'});
      });
    }
    frameTrace();
    if (step === 3) { setStep(0); setPlaying(true); }
    else setPlaying(value => !value);
  }
  function selectStep(value: number) { setStep(value); setPlaying(false); frameTrace(); }
  return <div ref={motion.ref} className="tcp-preview" data-step={step} data-running={playing && motion.running && step < 3}>
    <div className="tcp-intro"><span>Two sorters. One parcel.</span><strong>Change one clue. Watch its shelf change.</strong></div>
    <div className="tcp-inputs" role="group" aria-label="Change one clue on the parcel"><button type="button" onClick={() => change('shape')}>Change shape <span>{current.star ? 'Star stamp → circle' : 'Circle stamp → star'}</span></button><button type="button" onClick={() => change('color')}>Change color <span>{current.gold ? 'Gold wrapper → blue' : 'Blue wrapper → gold'}</span></button></div>
    <TestSortingScene id={`${id}-parcels`} current={current} previous={previous} changedClue={changedClue} sequence={sortRun.sequence} progress={sortProgress} moving={sortRun.moving} running={sortRunning} replay={sortRun.replay}/>
    <div className="tcp-readout" role="group" aria-label={previous ? 'Before and now: rule results' : 'Current rule results'}>{(['shape', 'color'] as const).map(rule => <div key={rule} data-changed={changedClue === rule}>
      <span>{rule === 'shape' ? 'Shape sorter' : 'Color sorter'}</span>
      <span className="tcp-readout-clue">{previous ? <>{clueName(previous, rule)} <span aria-label="to">→</span> </> : null}{clueName(current, rule)}</span>
      <strong>{previous && <><span className="tcp-previous-verdict">{testClueVerdict(previous, rule)}</span><span className="tcp-verdict-arrow" aria-label="to">→</span></>}<span>{testClueVerdict(current, rule)}</span></strong>
    </div>)}</div>
    <div className="tcp-result" role="status" aria-live="polite" aria-atomic="true"><span>{agrees ? 'Same shelf in both sorters' : 'One parcel. Two different shelves.'}</span><p>{previous && changedClue ? <>Only its {changedClue === 'shape' ? 'stamp' : 'wrapper'} changed. The {changedClue === 'shape' ? 'shape' : 'color'} sorter goes from {testClueVerdict(previous, changedClue)} to {testClueVerdict(current, changedClue)}. The other sorter stays on {testClueVerdict(current, changedClue === 'shape' ? 'color' : 'shape')}.</> : 'Both accept this gold star. But one checks its stamp; the other checks its wrapper. A new parcel can tell their rules apart.'}</p></div>
    <div className="tcp-foot"><p>Two hand-written rules.<br/>No training or model inference.</p><div className="tcp-playback">{!motion.reduced && (sortRun.moving ? <button type="button" onClick={() => setSortPaused(value => !value)}>{sortPaused ? 'Resume sorting' : 'Pause sorting'}</button> : <button type="button" onClick={() => startSorting(true)}>Replay sorting</button>)}{motion.reduced && <span>Motion off</span>}</div></div>
    <details ref={traceRef} className="tcp-trace" open={traceOpen} onToggle={event => { const open = event.currentTarget.open; setTraceOpen(open); if (!open) setPlaying(false); }}>
      <summary>Inspect the two instructions <span aria-hidden="true">+</span></summary>
      <p className="tcp-trace-source">Rule source: the instructions written on these two sorters. We wrote both by hand. This toy shows why a new test can separate two explanations; it does not reveal what any trained AI has learned.</p>
      <div className="tcp-trace-transport">{!motion.reduced&&<button type="button" onClick={play}>{playing?'Pause trace':step===3?'Replay trace':'Play trace'}</button>}<span>Step {step+1} of 4</span>{step < 3 && <button type="button" onClick={() => selectStep(3)}>End trace</button>}</div>
      <div className="tcp-trace-steps" role="group" aria-label="Inspect this test one step at a time">{TRACE_STEPS.map((label, index) => <button type="button" key={label} aria-pressed={step === index} aria-label={`Step ${index + 1}: ${label}`} onClick={() => selectStep(index)}><span aria-hidden="true">{index + 1}</span>{label}</button>)}</div>
      <p className="tcp-trace-description" aria-live="polite" aria-atomic="true">{traceDescription}</p>
      <div className="tcp-mechanism"><ClueScene id={`${id}-wide`} current={current} changedClue={changedClue} step={step} description={traceDescription}/><ClueScene id={`${id}-tall`} current={current} changedClue={changedClue} step={step} description={traceDescription} vertical/></div>
      <p className="tcp-trace-comparison">{changeDescription}</p>
    </details>
  </div>;
}
