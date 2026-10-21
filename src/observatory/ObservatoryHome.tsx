import { useId, useRef, useState, type CSSProperties } from 'react';
import { WorkshopInvitation } from './WorkshopInvitation.tsx';
import './observatory-home.css';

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

function ShortcutInstrument() {
  const [places, setPlaces] = useState(false);
  const [colors, setColors] = useState(false);
  const [touched, setTouched] = useState(false);
  const [draft, setDraft] = useState(false);
  const [predictions, setPredictions] = useState<Partial<Record<Rule, Shape>>>({});
  const [tested, setTested] = useState<string[]>(['00']);
  const [showRules, setShowRules] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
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
  }
  function run() {
    setDraft(false); setTouched(true);
    setTested(previous => [...new Set([...previous, `${Number(places)}${Number(colors)}`])]);
    requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  const notice = draft ? 'The new example is ready. Predict each choice below, or run the test and see.'
    : !touched ? 'One example. Three identical answers. Design a test that could tell the programs apart.'
    : !changed ? 'All three choose the star again. The first example still cannot distinguish their rules.'
    : places && colors ? 'A chooses the star; B and C choose the circle. What test could separate B from C?'
    : places ? 'A and B choose the star; C chooses the circle. What test could separate A from B?'
    : 'A and C choose the star; B chooses the circle. What test could separate A from C?';
  return <div className="oh-instrument" aria-label="The same-answer experiment">
    <div className="oh-instrument-top"><span><i aria-hidden="true" /> Experiment 00</span><span>No background needed</span></div>
    <div className="oh-task"><span>The task</span><strong>Choose the star.</strong><span className="oh-example-state">{draft ? 'Ready to test' : changed ? 'Observed result' : 'The first example'}</span></div>
    <div className="oh-first-example"><span>First example</span><svg viewBox="0 0 96 40" aria-hidden="true"><Star x={23} y={20} size={.34} color="#edbd74"/><circle cx="73" cy="20" r="11" fill="#91d3c5"/></svg><strong>A · B · C → star</strong></div>
    <div className="oh-experiment-controls"><button className={places ? 'is-changed' : ''} aria-pressed={places} onClick={() => swap('places')}><span aria-hidden="true">⇄</span> Swap the places</button><button className={colors ? 'is-changed' : ''} aria-pressed={colors} onClick={() => swap('colors')}><span className="oh-color-icon" aria-hidden="true"><i/><i/></span> Swap the colors</button></div>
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
    {draft && <div className="oh-prediction-deck"><p>What will each program choose? <span>Your predictions are optional.</span></p><div className="oh-prediction-grid">{RULES.map(rule => <div key={rule.id} role="group" aria-label={`Prediction for program ${rule.letter}`}><strong style={{ color: rule.color }}>Program {rule.letter}</strong>{(['star', 'circle'] as const).map(shape => <button key={shape} aria-label={`Predict program ${rule.letter}: ${shape}`} aria-pressed={predictions[rule.id] === shape} onClick={() => setPredictions(previous => ({ ...previous, [rule.id]: shape }))}><span aria-hidden="true">{shape === 'star' ? '★' : '●'}</span>{shape}</button>)}</div>)}</div><button className="oh-run-test" onClick={run}>Run this test <span aria-hidden="true">→</span></button></div>}
    <div className="oh-experiment-result" ref={resultRef} tabIndex={-1} aria-live="polite" aria-atomic="true"><span className="oh-result-mark" aria-hidden="true">{draft ? '?' : disagree ? '≠' : '='}</span><div><p>{notice}</p>{!draft && touched && attempted.length > 0 && <p className="oh-prediction-feedback">{correct} of your {attempted.length} predictions matched. {correct === attempted.length ? 'Now try an example that tests a different explanation.' : 'A surprise is useful: it rules out a guess.'}</p>}</div></div>
    {!draft && touched && <div className="oh-observation-strip" aria-label="Your predictions and observed choices">{RULES.map(rule => <div key={rule.id}><strong style={{ color: rule.color }}>{rule.letter}</strong><span>{predictions[rule.id] ? `Predicted ${predictions[rule.id]}` : 'No prediction'}</span><b>{homeRuleChoice(rule.id, places, colors) === 'star' ? '★ Star' : '● Circle'} <small>observed</small></b></div>)}</div>}
    {tested.length > 1 && <details className="oh-test-log"><summary>Compare your {tested.length} examples <span aria-hidden="true">+</span></summary><table><caption>These answers come from the three hand-written rules.</caption><thead><tr><th>Example</th>{RULES.map(rule => <th key={rule.id}>{rule.letter}</th>)}</tr></thead><tbody>{tested.map(key => <tr key={key}><th scope="row">{key === '00' ? 'Original' : key === '10' ? 'Places swapped' : key === '01' ? 'Colors swapped' : 'Both swapped'}</th>{RULES.map(rule => <td key={rule.id}>{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1') === 'star' ? '★' : '●'}<span className="ob-sr-only">{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1')}</span></td>)}</tr>)}</tbody></table></details>}
    <p className="oh-toy-caption">Three simple rules, not a trained model.</p>
    <div className="oh-rule-disclosure"><button aria-expanded={showRules} onClick={() => setShowRules(value => !value)}>{showRules ? 'Hide' : 'Reveal'} the three rules <span aria-hidden="true">{showRules ? '−' : '+'}</span></button>{(touched || draft) && <button className="oh-reset" onClick={() => {setPlaces(false); setColors(false); setTouched(false); setShowRules(false); setDraft(false); setPredictions({}); setTested(['00']);}} aria-label="Reset the same-answer experiment">Start again ↺</button>}</div>
    {showRules && <div className="oh-rules"><ul>{RULES.map(rule => <li key={rule.id}><span style={{ color: rule.color }}>{rule.letter}</span><strong>{rule.label}</strong><span>{homeRuleChoice(rule.id, places, colors) === 'star' ? 'Star ✓' : 'Circle'}</span></li>)}</ul><p>Three hand-written rules, all successful on the first example. This illustrates why a good score alone doesn’t tell you which rule a system uses. It isn’t a trained AI or a risk estimate.</p><a href="#/learn/generalization">Train a real tiny network, then test its shortcut →</a></div>}
  </div>;
}

const STOPS = [
  { id: 'build', label: 'Build', x: 10, y: 64, color: '#91d3c5', eyebrow: 'Begin inside the machine', question: 'How does a machine learn?', text: 'Change a weight. Watch a signal change. Then let examples teach an entire tiny network.', main: 'Build your first neuron', href: '#/learn/neuron', related: [{ title: 'Go straight to training', href: '#/learn/training' }, { title: 'Open a transformer', href: '#/learn/transformer' }] },
  { id: 'test', label: 'Test', x: 29, y: 32, color: '#edbd74', eyebrow: 'Look beyond the score', question: 'What did it actually learn?', text: 'Give four rules a revealing new test. Find out why identical scores can hide very different behavior.', main: 'Try the Training Mirror', href: '#/mirror', related: [{ title: 'Train away a shortcut', href: '#/learn/generalization' }, { title: 'Inspect the original research', href: '#/research/goal-misgeneralization' }] },
  { id: 'decide', label: 'Decide', x: 49, y: 60, color: '#a5bddb', eyebrow: 'Take the controls', question: 'What would you ask it to do?', text: 'Give a machine one simple goal. Discover the gap between a number and what you meant.', main: 'Enter the Wish Machine', href: '#/wish', related: [{ title: 'Make a launch decision', href: '#/deployment' }, { title: 'Build a treaty that holds', href: '#/treaty' }] },
  { id: 'challenge', label: 'Challenge', x: 70, y: 25, color: '#bba4dc', eyebrow: 'Keep your right to disagree', question: 'Does the argument follow?', text: 'Trace each premise. Challenge the strongest version of the case. Keep what persuades you; question the rest.', main: 'Unfold the Argument Atlas', href: '#/map', related: [{ title: 'Bring your strongest objection', href: '#/objections' }, { title: 'Put both sides on trial', href: '#/court' }] },
  { id: 'imagine', label: 'Imagine', x: 90, y: 58, color: '#e0a38b', eyebrow: 'Make room for a future', question: 'What is worth preserving?', text: 'Visit a possible tomorrow. Describe what you hope we keep, and what could change your mind.', main: 'Write a letter from tomorrow', href: '#/future', related: [{ title: 'Talk through a question', href: '#/guide' }, { title: 'Keep a private field note', href: '#/notebook' }] },
] as const;
type Stop = typeof STOPS[number];

function RouteGlyph({ id, small = false }: { id: string; small?: boolean }) {
  return <svg viewBox="0 0 80 80" aria-hidden="true" className={small ? 'oh-route-glyph is-small' : 'oh-route-glyph'}>
    {id === 'build' && <g fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M15 25 40 15 65 25M15 25 40 40 65 25M15 55 40 40 65 55M15 55 40 65 65 55M40 15V65"/>{[[15,25],[15,55],[40,15],[40,40],[40,65],[65,25],[65,55]].map(([x,y], i) => <circle key={i} cx={x} cy={y} r={i === 3 ? 6 : 4} fill="#102128"/>)}</g>}
    {id === 'test' && <g fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M15 55H65M40 17V55M21 31 59 23M21 31 13 46H29ZM59 23 51 38H67Z"/><circle cx="40" cy="18" r="4" fill="#102128"/><path d="m34 66 6-5 6 5"/></g>}
    {id === 'decide' && <g fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M40 65V43Q40 31 22 28M40 43Q40 31 58 28M16 24 22 28 21 35M60 21 58 28 51 27"/><circle cx="40" cy="65" r="4" fill="#102128"/><circle cx="17" cy="20" r="12"/><path d="m12 20 4 4 6-8M63 8V32M51 20H75"/></g>}
    {id === 'challenge' && <g fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="30" cy="33" r="20"/><circle cx="50" cy="47" r="20"/><path d="M20 33H40M30 23V43M42 47H58"/></g>}
    {id === 'imagine' && <g fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M9 49H71M18 57H62M28 65H52M22 49A18 18 0 0 1 58 49M40 12V20M15 21 21 27M65 21 59 27"/><circle cx="40" cy="38" r="3" fill="currentColor"/></g>}
  </svg>;
}

function StopDetail({ stop }: { stop: Stop }) {
  return <div className="oh-stop-detail" style={{ '--oh-stop': stop.color } as CSSProperties}>
    <p className="oh-eyebrow">{stop.eyebrow}</p><h3>{stop.question}</h3><p className="oh-stop-description">{stop.text}</p><a className="oh-route-action" href={stop.href}>{stop.main}<span aria-hidden="true">↗</span></a><div className="oh-related">{stop.related.map(link => <a href={link.href} key={link.href}>{link.title}<span aria-hidden="true">→</span></a>)}</div>
  </div>;
}

function LearningLandscape() {
  const [selected, setSelected] = useState(0);
  const stop = STOPS[selected];
  return <section className="oh-landscape-section" aria-labelledby="oh-landscape-title" id="oh-landscape" tabIndex={-1}>
    <div className="oh-section-head"><div><p className="oh-eyebrow">A field guide to the ideas behind the musical</p><h2 id="oh-landscape-title">Follow a question.<br/><em>See where it takes you.</em></h2></div><p>Five ways in. No required conclusion.</p></div>
    <div className="oh-landscape-desktop"><div className="oh-terrain"><div className="oh-terrain-caption"><span>Your curiosity is the compass</span><span>Choose a place to begin ↓</span></div><svg className="oh-terrain-drawing" viewBox="0 0 900 370" aria-hidden="true"><defs><pattern id="oh-terrain-grid" width="25" height="25" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#b0d5bf" opacity=".2"/></pattern></defs><rect width="900" height="370" fill="url(#oh-terrain-grid)"/><g fill="none" stroke="#35524a" strokeWidth=".8">{STOPS.map((s, i) => <g key={s.id}>{[54,78,104].map(r => <ellipse key={r} cx={s.x * 9} cy={s.y * 3.7} rx={r} ry={r * .64} transform={`rotate(${i % 2 ? -25 : 20} ${s.x * 9} ${s.y * 3.7})`} strokeOpacity={r === 104 ? '.25' : '.45'}/>)}</g>)}</g><path d="M10 290 C75 296 140 250 170 209 S221 70 282 126 S359 281 440 222 S533 74 630 92 S708 178 810 215 Q850 233 892 218" fill="none" stroke="#6b8c7e" strokeWidth="1.4" strokeDasharray="3 7"/><g stroke="#6b8c7e" strokeWidth=".8"><path d="M26 26v25m-12-12h25M860 316v25m-12-12h25"/></g><text x="874" y="360" fill="#617e73" textAnchor="end" fontFamily="monospace" fontSize="8" letterSpacing="2">A MAP OF QUESTIONS, NOT A RISK SCALE</text></svg>
      <div className="oh-map-stops" role="group" aria-label="Choose a learning question">{STOPS.map((s, i) => <button key={s.id} className="oh-map-stop" style={{ '--oh-x': `${s.x}%`, '--oh-y': `${s.y}%`, '--oh-stop': s.color } as CSSProperties} onClick={() => setSelected(i)} aria-pressed={selected === i}><span className="oh-stop-orb"><RouteGlyph id={s.id}/></span><span className="oh-stop-label"><b>0{i + 1}</b>{s.label}</span></button>)}</div>
    </div><StopDetail stop={stop}/></div>
    <ol className="oh-mobile-trail" aria-label="Choose a learning question">{STOPS.map((s, i) => <li key={s.id} style={{ '--oh-stop': s.color } as CSSProperties} className={selected === i ? 'is-current' : ''}><button aria-expanded={selected === i} onClick={() => setSelected(i)}><span className="oh-mobile-orb"><RouteGlyph id={s.id} small/></span><span><small>0{i + 1}</small>{s.label}</span><span className="oh-mobile-toggle" aria-hidden="true">{selected === i ? '−' : '+'}</span></button>{selected === i && <StopDetail stop={s}/>}</li>)}</ol>
    <div className="oh-guided-route"><span><i aria-hidden="true">⌁</i> Prefer a little company along the way?</span><a href="#/journey">Take the guided journey <span aria-hidden="true">→</span></a></div>
  </section>;
}

const ALL_ROOMS = [
  ['The Neural Workshop', '#/learn', 'Build & train a tiny network'],
  ['The Wish Machine', '#/wish', 'Specify a goal'],
  ['The Decision Room', '#/deployment', 'Choose the safeguards'],
  ['The Training Mirror', '#/mirror', 'Design a revealing test'],
  ['The Treaty Table', '#/treaty', 'Change the incentives'],
  ['The Argument Atlas', '#/map', 'Inspect every premise'],
  ['The Skeptic’s Desk', '#/objections', 'Bring your strongest doubt'],
  ['The Court of Possible Futures', '#/court', 'Build both sides of the case'],
  ['A Letter from Tomorrow', '#/future', 'Describe a possible future'],
  ['The Evidence Observatory', '#/research', 'Follow original sources'],
  ['The Dialogue Room', '#/guide', 'Talk through a question'],
  ['Your Field Notes', '#/notebook', 'Keep a private thought'],
  ['Your Learning Constellation', '#/progress', 'Revisit your discoveries'],
  ['The Reading Room', '#/sources', 'Book, sources & method'],
] as const;

export function ObservatoryHome() {
  return <div className="oh-home">
    <section className="oh-hero" aria-labelledby="oh-hero-title"><div className="oh-hero-copy"><p className="oh-eyebrow"><span className="oh-small-star" aria-hidden="true">✧</span> The curtain lifts. Your turn.</p><h1 id="oh-hero-title">Same answer.<br/><em>Different<br/>{' '}reasons.</em></h1><p className="oh-hero-lede">Three programs choose the star.<br/>Do they mean the same thing?</p><p className="oh-hero-instruction">Predict. Change the example. Test.<br/>Find the shortcut.</p><div className="oh-hero-cue"><span aria-hidden="true">↗</span><p>One small experiment.<br/><strong>A new way to see the machine.</strong></p></div><a className="oh-explore-link" href="#/journey">Take the guided journey <span aria-hidden="true">→</span></a></div><ShortcutInstrument/></section>
    <div className="oh-inference"><span className="oh-inference-symbol" aria-hidden="true">↳</span><p>A successful answer is a clue.<br/><em>It isn’t the whole explanation.</em></p><a href="#/learn/generalization">Investigate the shortcut <span aria-hidden="true">→</span></a></div>
    <LearningLandscape/>
    <WorkshopInvitation/>
    <section className="oh-evidence"><div className="oh-evidence-art" aria-hidden="true"><svg viewBox="0 0 240 220"><g fill="none" stroke="currentColor"><ellipse cx="120" cy="110" rx="90" ry="38" transform="rotate(-30 120 110)"/><ellipse cx="120" cy="110" rx="90" ry="38" transform="rotate(30 120 110)"/><circle cx="120" cy="110" r="70" strokeDasharray="2 6"/><path d="M120 14V206M24 110H216" opacity=".4"/><circle cx="120" cy="110" r="28"/></g><path d="M105 110h30M120 95v30" stroke="#edbd74"/><circle cx="57" cy="73" r="6" fill="currentColor"/><circle cx="183" cy="147" r="6" fill="#edbd74"/></svg></div><div><p className="oh-eyebrow">Curiosity needs somewhere to look</p><h2>Go beyond<br/><em>the demonstration.</em></h2><p>The rooms use toy models to open questions. The research collection follows those questions into real experiments—with methods, original sources, and the limits left visible.</p><a className="oh-route-action" href="#/research">Enter the Evidence Observatory <span aria-hidden="true">↗</span></a></div><div className="oh-evidence-side"><span>Start with a question</span><a href="#/research/goal-misgeneralization">Can a system learn the wrong goal? →</a><a href="#/research/toy-superposition">Where do concepts live in a network? →</a><a href="#/sources">How this companion uses its sources →</a></div></section>
    <section className="oh-bottom"><details className="oh-directory"><summary>Every room, at a glance <span aria-hidden="true">+</span></summary><div>{ALL_ROOMS.map(([title, href, description]) => <a key={href} href={href}><strong>{title}</strong><span>{description} <b aria-hidden="true">↗</b></span></a>)}</div></details><div className="oh-bargain"><span aria-hidden="true">✧</span><p>Try the idea. Inspect the evidence.<br/><em>Keep your right to disagree.</em></p><a href="#/notebook">Leave yourself a thought →</a></div></section>
  </div>;
}
