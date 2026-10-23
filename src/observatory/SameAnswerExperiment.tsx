import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { SpecimenInstrument } from './specimen-instrument.tsx';
import { useHomeMotion } from './home-motion.ts';
import { HOME_EXAMPLES, HOME_RULES as RULES, homeEvidenceSummary, homeRuleChoice, homeRuleEvidence, type HomeExample, type HomeRule as Rule, type HomeShape as Shape } from './same-answer-model.ts';
import './same-answer.css';

export { homeRuleChoice } from './same-answer-model.ts';

const shapeMark = (shape: Shape) => shape === 'star' ? '★' : '●';

// Keep this small experiment when a visitor follows a room link and comes back.
// This is page memory only; reloading starts fresh and earns no practice credit.
type ExperimentSession = {
  places: boolean; colors: boolean; touched: boolean; draft: boolean;
  predictions: Partial<Record<Rule, Shape>>; tested: HomeExample[];
  lastNewTest: HomeExample | null; showRules: boolean; runSequence: number;
  transferOpen: boolean; transferPracticed: boolean;
};
let retainedSession: ExperimentSession | undefined;
const ShortcutTransfer = lazy(() => import('./EntryShortcutTransfer.tsx').then(module => ({ default: module.EntryShortcutTransfer })));

function EvidenceBoard({ tested, draft, lastNewTest, places, colors, predictions, summaryRef }: {
  tested: HomeExample[]; draft: boolean; lastNewTest: HomeExample | null; places: boolean; colors: boolean; predictions: Partial<Record<Rule, Shape>>; summaryRef: RefObject<HTMLDivElement | null>;
}) {
  const { identified } = homeEvidenceSummary(tested);
  const motion = useHomeMotion<HTMLElement>();
  return <section ref={motion.ref} className="oh-evidence-board" aria-label="What your examples distinguish" data-identified={identified} data-motion={motion.running ? 'running' : 'paused'}>
    <div className="oh-evidence-heading"><span>{draft ? 'Earlier tests still allow' : 'Your examples still allow'}</span><strong>{tested.length} {tested.length === 1 ? 'example' : 'examples'}</strong></div>
    <div ref={summaryRef} className="oh-rule-options" aria-label="Possible rules for each program">{RULES.map(program => {
      const evidence = homeRuleEvidence(program.id, tested);
      const remaining = evidence.filter(item => !item.contradiction);
      const narrowed = !draft && evidence.some(item => item.contradiction?.example === lastNewTest);
      return <div key={program.id} className={`oh-rule-option-line${narrowed ? ' is-narrowed' : ''}`} data-resolved={remaining.length === 1} style={{ '--evidence-color': program.color } as CSSProperties}>
        <strong><span className="ob-sr-only">Program </span>{program.letter}</strong>
        <span><span className="ob-sr-only">Pick: </span>{remaining.map(item => RULES.find(rule => rule.id === item.rule)!.short).join(' or ')}</span>
        <small>{remaining.length === 1 ? 'only fit' : `${remaining.length} possible`}</small>
      </div>;
    })}</div>
    <p className="oh-rule-options-limit">Among these three rules. Other rules could still fit.</p>
    <details className="oh-rule-comparison"><summary><span>See what ruled each option out <small>Optional</small></span><span aria-hidden="true">+</span></summary><div className="oh-evidence-detail">
    <p>Could it pick the star, the gold object, or the left object?</p>
    <table><caption className="ob-sr-only">Three possible rules: pick the star, pick the gold object, or pick the left object. Compare each program using only examples you have run. A ruled-out option disagrees with an observed answer.</caption><thead><tr><th scope="col">Program</th>{RULES.map(rule => <th scope="col" key={rule.id} aria-label={rule.label}>{rule.short}</th>)}</tr></thead><tbody>{RULES.map(program => {
      const evidence = homeRuleEvidence(program.id, tested);
      const resolved = evidence.filter(item => !item.contradiction).length === 1;
      return <tr key={program.id} data-resolved={resolved} style={{ '--evidence-color': program.color } as CSSProperties}>
        <th scope="row"><strong>{program.letter}</strong>{!draft && <span>{shapeMark(homeRuleChoice(program.id, places, colors))}<span className="ob-sr-only"> observed {homeRuleChoice(program.id, places, colors)}</span></span>}{!draft && predictions[program.id] && <small>Your guess<br/>{shapeMark(predictions[program.id]!)}<span className="ob-sr-only"> {predictions[program.id]}</span></small>}</th>
        {evidence.map(item => <td key={item.rule} data-rule={item.rule} data-status={item.contradiction ? 'excluded' : resolved ? 'only-fit' : 'fits'}><div className={`oh-evidence-token${item.contradiction && !draft && item.contradiction.example === lastNewTest ? ' is-newly-excluded' : ''}`}>
          {item.contradiction ? <><b><span aria-hidden="true">× </span>Ruled out</b><small>{HOME_EXAMPLES[item.contradiction.example].short}</small><span className="oh-evidence-witness"><span className="ob-sr-only">The rule expected {item.contradiction.expected}, but the program chose {item.contradiction.observed}.</span><span aria-hidden="true">{shapeMark(item.contradiction.expected)} ≠ {shapeMark(item.contradiction.observed)}</span></span></> : <><span className="oh-evidence-fit-mark" aria-hidden="true">{resolved ? '✓' : '·'}</span><b>{resolved ? 'Only fit' : 'Still fits'}</b></>}
        </div></td>)}
      </tr>;
    })}</tbody></table>
    <p className="oh-evidence-legend">In each ruled-out cell: expected answer ≠ observed answer.</p>
    <p className="oh-evidence-limit">{identified === 3 ? 'These examples separate these three rules. Other rules could still fit.' : '“Still fits” means possible, not proven. A different example can change that.'}</p>
    </div></details>
  </section>;
}

function Star({ x = 0, y = 0, size = 1, color = 'currentColor' }: { x?: number; y?: number; size?: number; color?: string }) {
  return <path d="M0-38 10-13 37-12 17 6 23 33 0 19-23 33-17 6-37-12-10-13Z" fill={color} transform={`translate(${x} ${y}) scale(${size})`} />;
}

export function SameAnswerExperiment({ nextHref = '#/learn/generalization' }: { nextHref?: string }) {
  const initial = useRef(retainedSession);
  const [places, setPlaces] = useState(initial.current?.places ?? false);
  const [colors, setColors] = useState(initial.current?.colors ?? false);
  const [touched, setTouched] = useState(initial.current?.touched ?? false);
  const [draft, setDraft] = useState(initial.current?.draft ?? false);
  const [predictions, setPredictions] = useState<Partial<Record<Rule, Shape>>>(initial.current?.predictions ?? {});
  const [tested, setTested] = useState<HomeExample[]>(initial.current?.tested ?? ['00']);
  const [lastNewTest, setLastNewTest] = useState<HomeExample | null>(initial.current?.lastNewTest ?? null);
  const [showRules, setShowRules] = useState(initial.current?.showRules ?? false);
  const [runSequence, setRunSequence] = useState(initial.current?.runSequence ?? 0);
  const [transferOpen, setTransferOpen] = useState(initial.current?.transferOpen ?? false);
  const [transferPracticed, setTransferPracticed] = useState(initial.current?.transferPracticed ?? false);
  const resultRef = useRef<HTMLDivElement>(null);
  const evidenceSummaryRef = useRef<HTMLDivElement>(null);
  const instrumentRef = useRef<HTMLDivElement>(null);
  const changed = places || colors;
  const disagree = RULES.filter(rule => homeRuleChoice(rule.id, places, colors) !== 'star').length;
  const attempted = RULES.filter(rule => predictions[rule.id]);
  const correct = attempted.filter(rule => predictions[rule.id] === homeRuleChoice(rule.id, places, colors)).length;
  const cumulative = homeEvidenceSummary(tested);
  useEffect(() => {
    retainedSession = { places, colors, touched, draft, predictions, tested, lastNewTest, showRules, runSequence, transferOpen, transferPracticed };
  }, [places, colors, touched, draft, predictions, tested, lastNewTest, showRules, runSequence, transferOpen, transferPracticed]);
  const conclusion = cumulative.identified === 3 ? 'Together, your examples distinguish all three rules, among these options.'
    : `Your examples still leave more than one explanation. Try a ${cumulative.next === 'places' ? 'places-only' : 'colors-only'} test.`;
  function swap(kind: 'places' | 'colors') {
    if (kind === 'places') setPlaces(value => !value); else setColors(value => !value);
    setDraft(true); setPredictions({}); setShowRules(false);
    if (!touched && !draft && window.matchMedia('(max-width:720px)').matches) {
      requestAnimationFrame(() => instrumentRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    }
  }
  function run() {
    setDraft(false); setTouched(true); setRunSequence(value => value + 1);
    const key = `${Number(places)}${Number(colors)}` as HomeExample;
    setLastNewTest(tested.includes(key) ? null : key);
    setTested(previous => [...new Set([...previous, key])]);
    requestAnimationFrame(() => {
      resultRef.current?.focus({ preventScroll: true });
      evidenceSummaryRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }
  function reset() {
    setPlaces(false); setColors(false); setTouched(false); setShowRules(false); setDraft(false);
    setPredictions({}); setTested(['00']); setLastNewTest(null); setRunSequence(0);
    setTransferOpen(false);
    requestAnimationFrame(() => instrumentRef.current?.querySelector<HTMLButtonElement>('.oh-experiment-controls > button')?.focus());
  }
  const notice = draft ? 'The new example is ready. Make a prediction, or run the test and see. Earlier evidence stays below.'
    : !touched ? 'One example. Three identical answers. Design a test that could tell the programs apart.'
    : `${!changed ? 'All three choose the star again.' : places && colors ? 'A chooses the star; B and C choose the circle.' : places ? 'A and B choose the star; C chooses the circle.' : 'A and C choose the star; B chooses the circle.'} ${conclusion}`;
  return <div className="oh-instrument" ref={instrumentRef} aria-label="The same-answer experiment" onClick={event => {
    if (!touched || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    if (!anchor?.getAttribute('href')?.startsWith('#/') || anchor.target) return;
    // The existing explicit experiment entry reopens the disclosure on Back.
    // Keep any trail/practice context already attached to this home entry.
    const query = location.hash.split('?')[1];
    history.replaceState(history.state, '', `${location.pathname}${location.search}#/home/try${query ? `?${query}` : ''}`);
  }}>
    <div className="oh-instrument-top"><span><i aria-hidden="true" /> Experiment 00</span><span>No background needed</span></div>
    <div className="oh-task"><span>The task</span><strong>Choose the star.</strong><span className="oh-example-state">{draft ? 'Ready to test' : changed ? 'Observed result' : 'The first example'}</span></div>
    <div className="oh-first-example"><span>First example</span><svg viewBox="0 0 96 40" aria-hidden="true"><Star x={23} y={20} size={.34} color="#f5c67b"/><circle cx="73" cy="20" r="11" fill="#65e5e0"/></svg><strong>A · B · C → star</strong></div>
    <div className="oh-experiment-controls"><button className={places ? 'is-changed' : ''} aria-pressed={places} onClick={() => swap('places')}><svg className="oh-control-icon" viewBox="0 0 30 26" aria-hidden="true"><path d="M4 8h22m-6-5 6 5-6 5M26 19H4m6-5-6 5 6 5" fill="none" stroke="currentColor" strokeWidth="1.4"/></svg> Swap the places</button><button className={colors ? 'is-changed' : ''} aria-pressed={colors} onClick={() => swap('colors')}><svg className="oh-control-icon oh-color-swap" viewBox="0 0 30 26" aria-hidden="true"><path d="m4 7 6-4 6 4v8l-6 4-6-4Z" fill="#f5c67b" fillOpacity=".2" stroke="#f5c67b"/><path d="m14 11 6-4 6 4v8l-6 4-6-4Z" fill="#65e5e0" fillOpacity=".24" stroke="#a7fff5"/><path d="m10 3 6 12M20 7l-6 12" stroke="#fff" strokeOpacity=".5" strokeWidth=".7"/></svg> Swap the colors</button></div>
    {draft && <div className="oh-test-actions"><button className="oh-run-test" onClick={run}>Run this test <span aria-hidden="true">→</span></button><details className="oh-predict-first"><summary>Predict first <span>(optional)</span></summary><div className="oh-prediction-deck"><p>What will each program choose?</p><div className="oh-prediction-grid">{RULES.map(rule => <div key={rule.id} role="group" aria-label={`Prediction for program ${rule.letter}`}><strong style={{ color: rule.color }}>Program {rule.letter}</strong>{(['star', 'circle'] as const).map(shape => <button key={shape} aria-label={`Predict program ${rule.letter}: ${shape}`} aria-pressed={predictions[rule.id] === shape} onClick={() => setPredictions(previous => ({ ...previous, [rule.id]: shape }))}><span aria-hidden="true">{shape === 'star' ? '★' : '●'}</span>{shape}</button>)}</div>)}</div></div></details></div>}
    <SpecimenInstrument places={places} colors={colors} draft={draft} runSequence={runSequence}
      collectors={RULES.map(rule => { const choice = homeRuleChoice(rule.id, places, colors); return { letter: rule.letter, color: rule.color, choice, material: (choice === 'star') !== colors ? 'gold' as const : 'teal' as const }; })}
      label={`Two objects: a ${colors ? 'teal' : 'gold'} star on the ${places ? 'right' : 'left'}, and a ${colors ? 'gold' : 'teal'} circle on the ${places ? 'left' : 'right'}. ${draft ? 'Choices are hidden until you run the test.' : RULES.map(r => `Program ${r.letter} chooses the ${homeRuleChoice(r.id, places, colors)}.`).join(' ')}`}/>
    <div className="oh-experiment-result" ref={resultRef} tabIndex={-1} aria-live="polite" aria-atomic="true"><span className="oh-result-mark" aria-hidden="true">{draft ? '?' : disagree ? '≠' : '='}</span><div><p>{notice}</p>{!draft && touched && attempted.length > 0 && <p className="oh-prediction-feedback">{correct} of your {attempted.length} predictions matched. {correct === attempted.length ? 'Now try an example that tests a different explanation.' : 'A surprise is useful: it rules out a guess.'}</p>}</div></div>
    <EvidenceBoard tested={tested} draft={draft} lastNewTest={lastNewTest} places={places} colors={colors} predictions={predictions} summaryRef={evidenceSummaryRef}/>
    {tested.length > 1 && <details className="oh-test-log"><summary>Compare your {tested.length} examples <span aria-hidden="true">+</span></summary><table><caption>These answers come from the three hand-written rules.</caption><thead><tr><th>Example</th>{RULES.map(rule => <th key={rule.id}>{rule.letter}</th>)}</tr></thead><tbody>{tested.map(key => <tr key={key}><th scope="row">{HOME_EXAMPLES[key].label}</th>{RULES.map(rule => <td key={rule.id}>{shapeMark(homeRuleChoice(rule.id, key[0] === '1', key[1] === '1'))}<span className="ob-sr-only">{homeRuleChoice(rule.id, key[0] === '1', key[1] === '1')}</span></td>)}</tr>)}</tbody></table></details>}
    {!draft && cumulative.identified === 3 && <details className="oh-transfer" open={transferOpen} onToggle={event => setTransferOpen(event.currentTarget.open)}>
      <summary><span><small>You separated the three rules</small><strong>Can you spot the shortcut somewhere new?</strong></span><span aria-hidden="true">+</span></summary>
      <div className="oh-transfer-body" onSubmit={event => {
        if (event.target instanceof HTMLFormElement && event.target.querySelector('.ob-checkpoint-options input:checked')) setTransferPracticed(true);
      }}>
        <p>Two rules can pass the same animal examples. Choose a new test, then reveal what each rule does.</p>
        {transferOpen && <Suspense fallback={<p role="status">Opening your next question…</p>}><ShortcutTransfer practiceOnly={transferPracticed} routeBase={nextHref.split('#')[0]}/></Suspense>}
        <p className="oh-transfer-memory">These examples stay while this page is open. Reloading starts them fresh. Practice answers use your existing browser log.</p>
      </div>
    </details>}
    {!draft && touched && <a className="oh-continue" href={nextHref}>Train a real network; test its shortcut <span aria-hidden="true">→</span></a>}
    <p className="oh-toy-caption">Three simple rules, not a trained model.</p>
    <div className="oh-rule-disclosure"><button aria-expanded={showRules} onClick={() => setShowRules(value => !value)}>{showRules ? 'Hide' : 'Reveal'} the three rules <span aria-hidden="true">{showRules ? '−' : '+'}</span></button>{(touched || draft) && <button className="oh-reset" onClick={reset} aria-label="Reset the same-answer experiment">Start again ↺</button>}</div>
    {showRules && <div className="oh-rules"><ul>{RULES.map(rule => <li key={rule.id}><span style={{ color: rule.color }}>{rule.letter}</span><strong>{rule.label}</strong><span>{homeRuleChoice(rule.id, places, colors) === 'star' ? 'Star ✓' : 'Circle'}</span></li>)}</ul><p>Three hand-written rules, all successful on the first example. This illustrates why a good score alone doesn’t tell you which rule a system uses. It isn’t a trained AI or a risk estimate.</p>{!touched && <a href={nextHref}>Train a real tiny network, then test its shortcut →</a>}</div>}
  </div>;
}
