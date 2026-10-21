import { useRef, useState } from 'react';
import { SpecimenInstrument } from './specimen-instrument.tsx';
import './same-answer.css';

type Shape = 'star' | 'circle';
type Rule = 'shape' | 'color' | 'position';
const RULES: { id: Rule; letter: string; label: string; color: string }[] = [
  { id: 'shape', letter: 'A', label: 'Pick the star', color: '#65e5e0' },
  { id: 'color', letter: 'B', label: 'Pick the gold object', color: '#f5c67b' },
  { id: 'position', letter: 'C', label: 'Pick the left object', color: '#9c8dff' },
];

/** These three programs are deliberately simple, inspectable rules, not a trained model. */
export function homeRuleChoice(rule: Rule, places: boolean, colors: boolean): Shape {
  if (rule === 'shape') return 'star';
  if (rule === 'color') return colors ? 'circle' : 'star';
  return places ? 'circle' : 'star';
}

function Star({ x = 0, y = 0, size = 1, color = 'currentColor' }: { x?: number; y?: number; size?: number; color?: string }) {
  return <path d="M0-38 10-13 37-12 17 6 23 33 0 19-23 33-17 6-37-12-10-13Z" fill={color} transform={`translate(${x} ${y}) scale(${size})`} />;
}

export function SameAnswerExperiment({ nextHref = '#/learn/generalization' }: { nextHref?: string }) {
  const [places, setPlaces] = useState(false);
  const [colors, setColors] = useState(false);
  const [touched, setTouched] = useState(false);
  const [draft, setDraft] = useState(false);
  const [predictions, setPredictions] = useState<Partial<Record<Rule, Shape>>>({});
  const [tested, setTested] = useState<string[]>(['00']);
  const [showRules, setShowRules] = useState(false);
  const [runSequence, setRunSequence] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const instrumentRef = useRef<HTMLDivElement>(null);
  const changed = places || colors;
  const disagree = RULES.filter(rule => homeRuleChoice(rule.id, places, colors) !== 'star').length;
  const attempted = RULES.filter(rule => predictions[rule.id]);
  const correct = attempted.filter(rule => predictions[rule.id] === homeRuleChoice(rule.id, places, colors)).length;
  function swap(kind: 'places' | 'colors') {
    if (kind === 'places') setPlaces(value => !value); else setColors(value => !value);
    setDraft(true); setPredictions({}); setShowRules(false);
    if (!touched && !draft && window.matchMedia('(max-width:720px)').matches) {
      requestAnimationFrame(() => instrumentRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    }
  }
  function run() {
    setDraft(false); setTouched(true); setRunSequence(value => value + 1);
    setTested(previous => [...new Set([...previous, `${Number(places)}${Number(colors)}`])]);
    requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  const notice = draft ? 'The new example is ready. Make a prediction, or run the test and see.'
    : !touched ? 'One example. Three identical answers. Design a test that could tell the programs apart.'
    : !changed ? 'All three choose the star again. The first example still cannot distinguish their rules.'
    : places && colors ? 'A chooses the star; B and C choose the circle. What test could separate B from C?'
    : places ? 'A and B choose the star; C chooses the circle. What test could separate A from B?'
    : 'A and C choose the star; B chooses the circle. What test could separate A from C?';
  return <div className="oh-instrument" ref={instrumentRef} aria-label="The same-answer experiment">
    <div className="oh-instrument-top"><span><i aria-hidden="true" /> Experiment 00</span><span>No background needed</span></div>
    <div className="oh-task"><span>The task</span><strong>Choose the star.</strong><span className="oh-example-state">{draft ? 'Ready to test' : changed ? 'Observed result' : 'The first example'}</span></div>
    <div className="oh-first-example"><span>First example</span><svg viewBox="0 0 96 40" aria-hidden="true"><Star x={23} y={20} size={.34} color="#f5c67b"/><circle cx="73" cy="20" r="11" fill="#65e5e0"/></svg><strong>A · B · C → star</strong></div>
    <div className="oh-experiment-controls"><button className={places ? 'is-changed' : ''} aria-pressed={places} onClick={() => swap('places')}><svg className="oh-control-icon" viewBox="0 0 30 26" aria-hidden="true"><path d="M4 8h22m-6-5 6 5-6 5M26 19H4m6-5-6 5 6 5" fill="none" stroke="currentColor" strokeWidth="1.4"/></svg> Swap the places</button><button className={colors ? 'is-changed' : ''} aria-pressed={colors} onClick={() => swap('colors')}><svg className="oh-control-icon oh-color-swap" viewBox="0 0 30 26" aria-hidden="true"><path d="m4 7 6-4 6 4v8l-6 4-6-4Z" fill="#f5c67b" fillOpacity=".2" stroke="#f5c67b"/><path d="m14 11 6-4 6 4v8l-6 4-6-4Z" fill="#65e5e0" fillOpacity=".24" stroke="#a7fff5"/><path d="m10 3 6 12M20 7l-6 12" stroke="#fff" strokeOpacity=".5" strokeWidth=".7"/></svg> Swap the colors</button></div>
    {draft && <div className="oh-test-actions"><button className="oh-run-test" onClick={run}>Run this test <span aria-hidden="true">→</span></button><details className="oh-predict-first"><summary>Predict first <span>(optional)</span></summary><div className="oh-prediction-deck"><p>What will each program choose?</p><div className="oh-prediction-grid">{RULES.map(rule => <div key={rule.id} role="group" aria-label={`Prediction for program ${rule.letter}`}><strong style={{ color: rule.color }}>Program {rule.letter}</strong>{(['star', 'circle'] as const).map(shape => <button key={shape} aria-label={`Predict program ${rule.letter}: ${shape}`} aria-pressed={predictions[rule.id] === shape} onClick={() => setPredictions(previous => ({ ...previous, [rule.id]: shape }))}><span aria-hidden="true">{shape === 'star' ? '★' : '●'}</span>{shape}</button>)}</div>)}</div></div></details></div>}
    <SpecimenInstrument places={places} colors={colors} draft={draft} runSequence={runSequence}
      collectors={RULES.map(rule => { const choice = homeRuleChoice(rule.id, places, colors); return { letter: rule.letter, color: rule.color, choice, material: (choice === 'star') !== colors ? 'gold' as const : 'teal' as const }; })}
      label={`Two objects: a ${colors ? 'teal' : 'gold'} star on the ${places ? 'right' : 'left'}, and a ${colors ? 'gold' : 'teal'} circle on the ${places ? 'left' : 'right'}. ${draft ? 'Choices are hidden until you run the test.' : RULES.map(r => `Program ${r.letter} chooses the ${homeRuleChoice(r.id, places, colors)}.`).join(' ')}`}/>
    <div className="oh-experiment-result" ref={resultRef} tabIndex={-1} aria-live="polite" aria-atomic="true"><span className="oh-result-mark" aria-hidden="true">{draft ? '?' : disagree ? '≠' : '='}</span><div><p>{notice}</p>{!draft && touched && attempted.length > 0 && <p className="oh-prediction-feedback">{correct} of your {attempted.length} predictions matched. {correct === attempted.length ? 'Now try an example that tests a different explanation.' : 'A surprise is useful: it rules out a guess.'}</p>}</div></div>
    {!draft && touched && <div className="oh-observation-strip" aria-label="Your predictions and observed choices">{RULES.map(rule => <div key={rule.id}><strong style={{ color: rule.color }}>{rule.letter}</strong><span>{predictions[rule.id] ? `Predicted ${predictions[rule.id]}` : 'No prediction'}</span><b>{homeRuleChoice(rule.id, places, colors) === 'star' ? '★ Star' : '● Circle'} <small>observed</small></b></div>)}</div>}
    {tested.length > 1 && <details className="oh-test-log"><summary>Compare your {tested.length} examples <span aria-hidden="true">+</span></summary><table><caption>These answers come from the three hand-written rules.</caption><thead><tr><th>Example</th>{RULES.map(rule => <th key={rule.id}>{rule.letter}</th>)}</tr></thead><tbody>{tested.map(key => <tr key={key}><th scope="row">{key === '00' ? 'Original' : key === '10' ? 'Places swapped' : key === '01' ? 'Colors swapped' : 'Both swapped'}</th>{RULES.map(rule => <td key={rule.id}>{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1') === 'star' ? '★' : '●'}<span className="ob-sr-only">{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1')}</span></td>)}</tr>)}</tbody></table></details>}
    {!draft && touched && <a className="oh-continue" href={nextHref}>Train a real network; test its shortcut <span aria-hidden="true">→</span></a>}
    <p className="oh-toy-caption">Three simple rules, not a trained model.</p>
    <div className="oh-rule-disclosure"><button aria-expanded={showRules} onClick={() => setShowRules(value => !value)}>{showRules ? 'Hide' : 'Reveal'} the three rules <span aria-hidden="true">{showRules ? '−' : '+'}</span></button>{(touched || draft) && <button className="oh-reset" onClick={() => {setPlaces(false); setColors(false); setTouched(false); setShowRules(false); setDraft(false); setPredictions({}); setTested(['00']); setRunSequence(0);}} aria-label="Reset the same-answer experiment">Start again ↺</button>}</div>
    {showRules && <div className="oh-rules"><ul>{RULES.map(rule => <li key={rule.id}><span style={{ color: rule.color }}>{rule.letter}</span><strong>{rule.label}</strong><span>{homeRuleChoice(rule.id, places, colors) === 'star' ? 'Star ✓' : 'Circle'}</span></li>)}</ul><p>Three hand-written rules, all successful on the first example. This illustrates why a good score alone doesn’t tell you which rule a system uses. It isn’t a trained AI or a risk estimate.</p>{!touched && <a href={nextHref}>Train a real tiny network, then test its shortcut →</a>}</div>}
  </div>;
}
