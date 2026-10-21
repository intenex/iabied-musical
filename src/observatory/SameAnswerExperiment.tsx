import { useId, useRef, useState } from 'react';
import './same-answer.css';

type Shape = 'star' | 'circle';
type Rule = 'shape' | 'color' | 'position';
const RULES: { id: Rule; letter: string; label: string; color: string }[] = [
  { id: 'shape', letter: 'A', label: 'Pick the star', color: '#9be1ce' },
  { id: 'color', letter: 'B', label: 'Pick the gold object', color: '#edbd74' },
  { id: 'position', letter: 'C', label: 'Pick the left object', color: '#bba4dc' },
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
  const resultRef = useRef<HTMLDivElement>(null);
  const instrumentRef = useRef<HTMLDivElement>(null);
  const prefix = useId().replace(/:/g, '');
  const starX = places ? 374 : 166;
  const circleX = places ? 166 : 374;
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
    setDraft(false); setTouched(true);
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
    <div className="oh-first-example"><span>First example</span><svg viewBox="0 0 96 40" aria-hidden="true"><Star x={23} y={20} size={.34} color="#edbd74"/><circle cx="73" cy="20" r="11" fill="#91d3c5"/></svg><strong>A · B · C → star</strong></div>
    <div className="oh-experiment-controls"><button className={places ? 'is-changed' : ''} aria-pressed={places} onClick={() => swap('places')}><span aria-hidden="true">⇄</span> Swap the places</button><button className={colors ? 'is-changed' : ''} aria-pressed={colors} onClick={() => swap('colors')}><span className="oh-color-icon" aria-hidden="true"><i/><i/></span> Swap the colors</button></div>
    {draft && <div className="oh-test-actions"><button className="oh-run-test" onClick={run}>Run this test <span aria-hidden="true">→</span></button><details className="oh-predict-first"><summary>Predict first <span>(optional)</span></summary><div className="oh-prediction-deck"><p>What will each program choose?</p><div className="oh-prediction-grid">{RULES.map(rule => <div key={rule.id} role="group" aria-label={`Prediction for program ${rule.letter}`}><strong style={{ color: rule.color }}>Program {rule.letter}</strong>{(['star', 'circle'] as const).map(shape => <button key={shape} aria-label={`Predict program ${rule.letter}: ${shape}`} aria-pressed={predictions[rule.id] === shape} onClick={() => setPredictions(previous => ({ ...previous, [rule.id]: shape }))}><span aria-hidden="true">{shape === 'star' ? '★' : '●'}</span>{shape}</button>)}</div>)}</div></div></details></div>}
    <svg className="oh-shortcut-scene" viewBox="0 0 540 345" role="img" aria-label={`Two objects: a ${colors ? 'teal' : 'gold'} star on the ${places ? 'right' : 'left'}, and a ${colors ? 'gold' : 'teal'} circle on the ${places ? 'left' : 'right'}. ${draft ? 'Choices are hidden until you run the test.' : RULES.map(r => `Program ${r.letter} chooses the ${homeRuleChoice(r.id, places, colors)}.`).join(' ')}`}>
      <defs>
        <radialGradient id={`${prefix}-halo`}><stop stopColor="#839d8c" stopOpacity=".13"/><stop offset="1" stopColor="#839d8c" stopOpacity="0"/></radialGradient>
        <pattern id={`${prefix}-dots`} width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#a8c4ba" opacity=".22"/></pattern>
      </defs>
      <rect width="540" height="345" fill={`url(#${prefix}-dots)`}/>
      <ellipse cx="270" cy="116" rx="240" ry="150" fill={`url(#${prefix}-halo)`}/>
      <g fill="none" stroke="#506057" strokeOpacity=".45"><ellipse cx="270" cy="108" rx="225" ry="78"/><path d="M35 108H505" strokeDasharray="2 8"/></g>
      {[166, 374].map((x, i) => <g key={x}><ellipse cx={x} cy="153" rx="63" ry="10" fill="#020909" opacity=".45"/><circle cx={x} cy="108" r="69" fill="#101d22" stroke="#425450" strokeDasharray="2 7"/><text x={x} y="29" textAnchor="middle" fill="#8da49d" fontSize="9" letterSpacing="2" fontFamily="monospace">{i === 0 ? 'LEFT' : 'RIGHT'}</text></g>)}
      {RULES.map((rule, i) => {
        const choice = homeRuleChoice(rule.id, places, colors);
        const targetX = choice === 'star' ? starX : circleX;
        const nodeX = 100 + i * 170;
        return <g key={rule.id} className="oh-choice-wire" opacity={draft ? 0 : 1}><path d={`M${nodeX} 276 C${nodeX} 205 ${targetX} 219 ${targetX} 190`} stroke={rule.color} strokeWidth="1.6" fill="none" opacity=".8"/><circle cx={targetX} cy="190" r="3.5" fill={rule.color}/></g>;
      })}
      <g className="oh-object"><Star x={starX} y={104} size={1.04} color={colors ? '#91d3c5' : '#edbd74'}/><text className="oh-object-label" x={starX} y="173" textAnchor="middle" fill="#dbe2d5" fontSize="10" fontFamily="monospace">{colors ? 'TEAL STAR' : 'GOLD STAR'}</text></g>
      <g className="oh-object"><circle cx={circleX} cy="104" r="32" fill={colors ? '#edbd74' : '#91d3c5'}/><text className="oh-object-label" x={circleX} y="173" textAnchor="middle" fill="#dbe2d5" fontSize="10" fontFamily="monospace">{colors ? 'GOLD CIRCLE' : 'TEAL CIRCLE'}</text></g>
      {RULES.map((rule, i) => {
        const choice = homeRuleChoice(rule.id, places, colors), x = 100 + i * 170;
        const objectColor = (choice === 'star') !== colors ? '#edbd74' : '#91d3c5';
        return <g key={rule.id}><circle cx={x} cy="280" r="27" fill="#112027" stroke={rule.color} strokeOpacity=".75"/>{draft ? <text x={x} y={287} textAnchor="middle" fill={rule.color} fontSize="24">?</text> : choice === 'star' ? <Star x={x} y={280} size={.31} color={objectColor}/> : <circle cx={x} cy="280" r="11" fill={objectColor}/>}<text className="oh-program-label" x={x} y="327" textAnchor="middle" fill={rule.color} fontSize="10" fontFamily="monospace" letterSpacing="1">PROGRAM {rule.letter}</text></g>;
      })}
    </svg>
    <div className="oh-experiment-result" ref={resultRef} tabIndex={-1} aria-live="polite" aria-atomic="true"><span className="oh-result-mark" aria-hidden="true">{draft ? '?' : disagree ? '≠' : '='}</span><div><p>{notice}</p>{!draft && touched && attempted.length > 0 && <p className="oh-prediction-feedback">{correct} of your {attempted.length} predictions matched. {correct === attempted.length ? 'Now try an example that tests a different explanation.' : 'A surprise is useful: it rules out a guess.'}</p>}</div></div>
    {!draft && touched && <div className="oh-observation-strip" aria-label="Your predictions and observed choices">{RULES.map(rule => <div key={rule.id}><strong style={{ color: rule.color }}>{rule.letter}</strong><span>{predictions[rule.id] ? `Predicted ${predictions[rule.id]}` : 'No prediction'}</span><b>{homeRuleChoice(rule.id, places, colors) === 'star' ? '★ Star' : '● Circle'} <small>observed</small></b></div>)}</div>}
    {tested.length > 1 && <details className="oh-test-log"><summary>Compare your {tested.length} examples <span aria-hidden="true">+</span></summary><table><caption>These answers come from the three hand-written rules.</caption><thead><tr><th>Example</th>{RULES.map(rule => <th key={rule.id}>{rule.letter}</th>)}</tr></thead><tbody>{tested.map(key => <tr key={key}><th scope="row">{key === '00' ? 'Original' : key === '10' ? 'Places swapped' : key === '01' ? 'Colors swapped' : 'Both swapped'}</th>{RULES.map(rule => <td key={rule.id}>{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1') === 'star' ? '★' : '●'}<span className="ob-sr-only">{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1')}</span></td>)}</tr>)}</tbody></table></details>}
    {!draft && touched && <a className="oh-continue" href={nextHref}>Train a real network; test its shortcut <span aria-hidden="true">→</span></a>}
    <p className="oh-toy-caption">Three simple rules, not a trained model.</p>
    <div className="oh-rule-disclosure"><button aria-expanded={showRules} onClick={() => setShowRules(value => !value)}>{showRules ? 'Hide' : 'Reveal'} the three rules <span aria-hidden="true">{showRules ? '−' : '+'}</span></button>{(touched || draft) && <button className="oh-reset" onClick={() => {setPlaces(false); setColors(false); setTouched(false); setShowRules(false); setDraft(false); setPredictions({}); setTested(['00']);}} aria-label="Reset the same-answer experiment">Start again ↺</button>}</div>
    {showRules && <div className="oh-rules"><ul>{RULES.map(rule => <li key={rule.id}><span style={{ color: rule.color }}>{rule.letter}</span><strong>{rule.label}</strong><span>{homeRuleChoice(rule.id, places, colors) === 'star' ? 'Star ✓' : 'Circle'}</span></li>)}</ul><p>Three hand-written rules, all successful on the first example. This illustrates why a good score alone doesn’t tell you which rule a system uses. It isn’t a trained AI or a risk estimate.</p>{!touched && <a href={nextHref}>Train a real tiny network, then test its shortcut →</a>}</div>}
  </div>;
}
