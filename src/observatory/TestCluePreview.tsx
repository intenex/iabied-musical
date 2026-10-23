import { useEffect, useId, useState } from 'react';
import { useHomeMotion } from './home-motion.ts';
import './test-clue-preview.css';

/** Two inspectable, authored rules. Neither rule is trained. */
export function TestCluePreview() {
  const id = `clue-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [star, setStar] = useState(true);
  const [gold, setGold] = useState(true);
  const [step, setStep] = useState(3);
  const [playing, setPlaying] = useState(false);
  const motion = useHomeMotion<HTMLDivElement>();
  const agrees = star === gold;
  const descriptions = [
    `Send the ${gold ? 'gold' : 'teal'} ${star ? 'star' : 'circle'} through both rules.`,
    `The shape rule sees a ${star ? 'star: accept' : 'circle: reject'}. It ignores color.`,
    `The color rule sees ${gold ? 'gold: accept' : 'teal: reject'}. It ignores shape.`,
    agrees ? 'Both answers match. This example cannot separate the rules.' : 'The answers disagree. Now this example separates the rules.',
  ];
  useEffect(() => {
    if (!playing || !motion.running || step >= 3) return;
    const timer = window.setTimeout(() => setStep(value => value + 1), 950);
    return () => window.clearTimeout(timer);
  }, [playing, motion.running, step]);
  useEffect(() => { if (step === 3) setPlaying(false); }, [step]);
  useEffect(() => { if (motion.reduced) { setPlaying(false); setStep(3); } }, [motion.reduced]);
  function change(clue: 'shape' | 'color') {
    if (clue === 'shape') setStar(value => !value); else setGold(value => !value);
    setStep(motion.reduced ? 3 : 0);
    setPlaying(!motion.reduced);
  }
  function play() {
    if (step === 3) { setStep(0); setPlaying(true); }
    else setPlaying(value => !value);
  }
  const shown = (lane: number) => step >= lane + 1;
  return <div ref={motion.ref} className="tcp-preview" data-step={step} data-running={playing && motion.running && step < 3}>
    <div className="tcp-intro"><span>One example. Two possible rules.</span><strong>Try changing just one clue.</strong></div>
    <svg viewBox="0 0 400 220" role="img" aria-label={`${gold ? 'Gold' : 'Teal'} ${star ? 'star' : 'circle'}. Shape rule: ${shown(0) ? star ? 'accept' : 'reject' : 'not traced yet'}. Color rule: ${shown(1) ? gold ? 'accept' : 'reject' : 'not traced yet'}.`}>
      <defs><linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#375a69"/><stop offset="1" stopColor="#102332"/></linearGradient></defs>
      <path className="tcp-wire" d="M78 110H112Q126 110 126 68V53H158M78 110H112Q126 110 126 152V167H158M286 53H332M286 167H332"/>
      <path className="tcp-signal tcp-shape-signal" d="M78 110H112Q126 110 126 68V53H158M286 53H332"/>
      <path className="tcp-signal tcp-color-signal" d="M78 110H112Q126 110 126 152V167H158M286 167H332"/>
      <circle cx="57" cy="110" r="37" fill={`url(#${id}-glass)`} stroke="#7c9ca8"/>
      {star ? <path d="m57 86 7 16 17 2-13 12 4 18-15-9-15 9 4-18-13-12 17-2Z" fill={gold ? '#ebbc72' : '#8ed8cb'} stroke="#eee7c6" strokeWidth=".7"/> : <circle cx="57" cy="110" r="21" fill={gold ? '#ebbc72' : '#8ed8cb'} stroke="#eee7c6" strokeWidth=".7"/>}
      <text x="57" y="168" textAnchor="middle">{gold ? 'GOLD' : 'TEAL'}</text><text x="57" y="184" textAnchor="middle">{star ? 'STAR' : 'CIRCLE'}</text>
      {[0, 1].map(lane => <g key={lane} className="tcp-rule" data-active={shown(lane)} transform={`translate(158 ${lane ? 134 : 20})`}>
        <rect width="128" height="66" rx="9" fill={`url(#${id}-glass)`} stroke="currentColor"/>
        <text x="64" y="27" textAnchor="middle" className="tcp-rule-name">{lane ? 'COLOR RULE' : 'SHAPE RULE'}</text>
        <text x="64" y="47" textAnchor="middle" className="tcp-rule-copy">{lane ? 'gold → accept' : 'star → accept'}</text>
      </g>)}
      {[star, gold].map((accept, lane) => <g key={lane} transform={`translate(352 ${lane ? 167 : 53})`} className="tcp-verdict" data-visible={shown(lane)} data-accept={accept}>
        <circle r="20"/><text textAnchor="middle" y="6">{shown(lane) ? accept ? '✓' : '×' : '?'}</text>
      </g>)}
    </svg>
    <div className="tcp-readout" aria-hidden="true"><span>Shape rule <strong>{shown(0) ? star ? 'Accept' : 'Reject' : '…'}</strong></span><span>Color rule <strong>{shown(1) ? gold ? 'Accept' : 'Reject' : '…'}</strong></span></div>
    <div className="tcp-inputs" role="group" aria-label="Change one clue in the test example"><button type="button" onClick={() => change('shape')}>Change shape <span>{star ? 'Star → circle' : 'Circle → star'}</span></button><button type="button" onClick={() => change('color')}>Change color <span>{gold ? 'Gold → teal' : 'Teal → gold'}</span></button></div>
    <div className="tcp-result" role="status" aria-live="polite"><span>{step === 3 ? agrees ? 'Same answer' : 'Different answers' : `Following the rules · ${step + 1} / 4`}</span><p>{descriptions[step]}</p></div>
    <div className="tcp-foot"><p>Two hand-written rules.<br/>No training or model inference.</p><div className="tcp-playback">{!motion.reduced && <button type="button" onClick={play}>{step === 3 ? 'Replay test ↺' : playing ? 'Pause trace' : 'Play trace'}</button>}{step < 3 && <button type="button" onClick={() => { setPlaying(false); setStep(3); }}>Show result</button>}{motion.reduced && <span>Motion off</span>}</div></div>
  </div>;
}
