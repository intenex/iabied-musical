import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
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

function ObjectToken({ shape, gold, small = false }: { shape: Shape; gold: boolean; small?: boolean }) {
  return <svg className={`oh-object-token${small ? ' is-small' : ''}`} viewBox="0 0 100 100" aria-hidden="true" data-material={gold ? 'gold' : 'teal'}>
    <g className="oh-token-shadow" transform="translate(0 4)">{shape === 'star' ? <path d="m50 9 12 26 28 4-21 21 5 29-24-14-25 14 5-29L9 39l29-4Z"/> : <circle cx="50" cy="50" r="34"/>}</g>
    {shape === 'star' ? <><path className="oh-token-face" d="m50 7 12 26 28 4-21 21 5 29-24-14-25 14 5-29L9 37l29-4Z"/><path className="oh-token-bevel" d="m50 7 1 45-42-15 29-4Z"/><path className="oh-token-shine" d="m50 7 12 26 28 4-39 15Z"/><path className="oh-token-edge" d="m16 39 25-4 9-20"/></> : <><circle className="oh-token-face" cx="50" cy="48" r="34"/><path className="oh-token-bevel" d="M50 14a34 34 0 0 1 0 68c19-16 23-44 0-68Z"/><path className="oh-token-shine" d="M24 31c11-17 32-14 42-5-17-3-31 4-38 17Z"/><path className="oh-token-edge" d="M22 43a29 29 0 0 1 14-19"/></>}
  </svg>;
}

/** Every illuminated route follows the actual selected object; no simulated model trace. */
function ChoiceCircuit({ places, colors, draft, runSequence, showRules }: {
  places: boolean; colors: boolean; draft: boolean; runSequence: number; showRules: boolean;
}) {
  const motion = useHomeMotion<HTMLElement>();
  const starX = places ? 450 : 150;
  const circleX = places ? 150 : 450;
  const inputLabel = `A ${colors ? 'blue' : 'gold'} star on the ${places ? 'right' : 'left'} and a ${colors ? 'gold' : 'blue'} circle on the ${places ? 'left' : 'right'}.`;
  return <figure ref={motion.ref} className="oh-choice-circuit" data-draft={draft} data-motion={motion.running} data-run={runSequence} data-rules={showRules} aria-label="Two inputs connected to three programs">
    <figcaption><span>{draft ? 'Your changed example' : runSequence ? 'Your tested example' : 'The same input for all three'}</span><strong>{draft ? 'Answers hidden until you run' : 'Follow each lit route to its choice'}</strong></figcaption>
    <div className="oh-input-deck" role="img" aria-label={inputLabel}>
      <span className="oh-input-position is-left">LEFT</span><span className="oh-input-position is-right">RIGHT</span>
      <div className="oh-input-object" data-shape="star" style={{ left: places ? '75%' : '25%' }}><ObjectToken shape="star" gold={!colors}/><span>{colors ? 'Blue' : 'Gold'} star</span></div>
      <div className="oh-input-object" data-shape="circle" style={{ left: places ? '25%' : '75%' }}><ObjectToken shape="circle" gold={colors}/><span>{colors ? 'Gold' : 'Blue'} circle</span></div>
      <div className="oh-input-platform" aria-hidden="true"/>
    </div>
    <svg className="oh-signal-map" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
      {RULES.map((rule, i) => {
        const outputX = 100 + i * 200;
        const choice = homeRuleChoice(rule.id, places, colors);
        const selectedX = choice === 'star' ? starX : circleX;
        const route = (x: number) => `M${x} 0V12C${x} 51 ${outputX} 46 ${outputX} 85V100`;
        return <g key={`${rule.id}-${runSequence}`} style={{ '--machine-color': rule.color, '--route-delay': `${i * 90}ms` } as CSSProperties} data-choice={draft ? 'hidden' : choice}>
          {[150, 450].map(x => <path key={x} className="oh-route-possible" d={route(x)} vectorEffect="non-scaling-stroke"/>)}
          {!draft && <><path className="oh-route-lit" d={route(selectedX)} vectorEffect="non-scaling-stroke"/>{runSequence > 0 && <path className="oh-route-pulse" d={route(selectedX)} pathLength="100" vectorEffect="non-scaling-stroke"/>}<circle cx={selectedX} cy="3" r="3" fill={rule.color}/><circle cx={outputX} cy="96" r="3.5" fill={rule.color}/></>}
        </g>;
      })}
    </svg>
    <div className="oh-machine-bank">{RULES.map(rule => {
      const choice = homeRuleChoice(rule.id, places, colors);
      const gold = (choice === 'star') !== colors;
      return <div key={rule.id} className="oh-choice-machine" data-choice={draft ? 'hidden' : choice} style={{ '--machine-color': rule.color } as CSSProperties}>
        <div className="oh-machine-name"><span aria-hidden="true"/><strong>Program {rule.letter}</strong><i aria-hidden="true"/></div>
        <div className="oh-machine-output" key={`${runSequence}-${draft}`} aria-label={draft ? `Program ${rule.letter}: waiting for your test` : `Program ${rule.letter} chooses the ${gold ? 'gold' : 'blue'} ${choice}`}>
          {draft ? <span className="oh-machine-unknown">?</span> : <><ObjectToken shape={choice} gold={gold} small/><strong>{choice}</strong></>}
        </div>
        <div className="oh-machine-clue">{showRules ? <><span>Follows</span><strong>{rule.short === 'Gold' ? 'gold' : rule.short === 'Left' ? 'the left side' : 'the star'}</strong></> : <span>Rule hidden</span>}</div>
      </div>;
    })}</div>
    <div className="oh-circuit-key"><span><i aria-hidden="true"/> {draft ? 'No choice shown yet' : 'A lit wire shows each program’s pick'}</span><span>{showRules ? 'How each rule decided' : 'A drawing of each choice'}</span></div>
  </figure>;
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
  const conclusion = cumulative.identified === 3 ? 'Your tests now separate all three rules, among these options.'
    : `Next, try changing only the ${cumulative.next === 'places' ? 'places' : 'colors'} from the original example.`;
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
      // Keep the input, signal routes and changed outputs in view together.
      instrumentRef.current?.querySelector('.oh-choice-circuit')?.scrollIntoView({ block: window.matchMedia('(max-width:720px)').matches ? 'start' : 'nearest', behavior: 'instant' });
    });
  }
  function reset() {
    setPlaces(false); setColors(false); setTouched(false); setShowRules(false); setDraft(false);
    setPredictions({}); setTested(['00']); setLastNewTest(null); setRunSequence(0);
    setTransferOpen(false);
    requestAnimationFrame(() => instrumentRef.current?.querySelector<HTMLButtonElement>('.oh-experiment-controls > button')?.focus());
  }
  const notice = draft ? 'The objects changed. Will all three still pick the star? Predict first, or run the test.'
    : !touched ? 'Change the places or colors above. The objects will move; the programs’ rules stay fixed.'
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
    <div className="oh-instrument-top"><span><i aria-hidden="true" /> The rule detector</span><span>Two minutes</span></div>
    <div className="oh-experiment-challenge"><strong>Can you make them disagree?</strong><p>We gave three programs different rules. On the first example, all picked the star. Change one thing to expose a difference.</p><span>A made-up example: three tiny programs we wrote by hand, no AI.</span></div>
    <div className="oh-experiment-controls"><button className={places ? 'is-changed' : ''} aria-pressed={places} onClick={() => swap('places')}><svg className="oh-control-icon" viewBox="0 0 30 26" aria-hidden="true"><path d="M4 8h22m-6-5 6 5-6 5M26 19H4m6-5-6 5 6 5" fill="none" stroke="currentColor" strokeWidth="1.4"/></svg> Swap the places</button><button className={colors ? 'is-changed' : ''} aria-pressed={colors} onClick={() => swap('colors')}><svg className="oh-control-icon oh-color-swap" viewBox="0 0 30 26" aria-hidden="true"><path d="m4 7 6-4 6 4v8l-6 4-6-4Z" fill="#f5c67b" fillOpacity=".2" stroke="#f5c67b"/><path d="m14 11 6-4 6 4v8l-6 4-6-4Z" fill="#b4ceff" fillOpacity=".24" stroke="#e2ecff"/><path d="m10 3 6 12M20 7l-6 12" stroke="#fff" strokeOpacity=".5" strokeWidth=".7"/></svg> Swap the colors</button></div>
    {draft && <div className="oh-test-actions"><button className="oh-run-test" onClick={run}>Run this test <span aria-hidden="true">→</span></button><details className="oh-predict-first"><summary>Predict first <span>(optional)</span></summary><div className="oh-prediction-deck"><p>What will each program choose?</p><div className="oh-prediction-grid">{RULES.map(rule => <div key={rule.id} role="group" aria-label={`Prediction for program ${rule.letter}`}><strong style={{ color: rule.color }}>Program {rule.letter}</strong>{(['star', 'circle'] as const).map(shape => <button key={shape} aria-label={`Predict program ${rule.letter}: ${shape}`} aria-pressed={predictions[rule.id] === shape} onClick={() => setPredictions(previous => ({ ...previous, [rule.id]: shape }))}><span aria-hidden="true">{shape === 'star' ? '★' : '●'}</span>{shape}</button>)}</div>)}</div></div></details></div>}
    <ChoiceCircuit places={places} colors={colors} draft={draft} runSequence={runSequence} showRules={showRules}/>
    {!draft && touched && <button className="oh-trace-choices" aria-expanded={showRules} onClick={() => setShowRules(value => !value)}><span>{showRules ? 'Hide the rule trace' : changed ? 'What made each program choose?' : 'What rule did each program follow?'}</span><strong>{showRules ? '−' : 'Trace the choices →'}</strong></button>}
    <div className="oh-experiment-result" ref={resultRef} tabIndex={-1} aria-live="polite" aria-atomic="true"><span className="oh-result-mark" aria-hidden="true">{draft ? '?' : disagree ? '≠' : '='}</span><div><strong className="oh-result-headline">{draft ? 'Your test is ready.' : disagree ? `${3 - disagree} chose the star. ${disagree} chose the circle.` : '3 of 3 chose the star.'}</strong><p>{notice}</p>{!draft && touched && attempted.length > 0 && <p className="oh-prediction-feedback">{correct} of your {attempted.length} predictions matched. {correct === attempted.length ? 'Now try an example that tests a different explanation.' : 'A surprise is useful: it rules out a guess.'}</p>}</div></div>
    {touched && <EvidenceBoard tested={tested} draft={draft} lastNewTest={lastNewTest} places={places} colors={colors} predictions={predictions} summaryRef={evidenceSummaryRef}/>}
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
    <p className="oh-toy-caption">The same answer doesn’t mean the same rule. A new example can show the difference.</p>
    <div className="oh-rule-disclosure"><button aria-expanded={showRules} onClick={() => setShowRules(value => !value)}>{showRules ? 'Hide' : 'Reveal'} the three rules <span aria-hidden="true">{showRules ? '−' : '+'}</span></button>{(touched || draft) && <button className="oh-reset" onClick={reset} aria-label="Reset the same-answer experiment">Start again ↺</button>}</div>
    {showRules && <div className="oh-rules"><ul>{RULES.map(rule => <li key={rule.id}><span style={{ color: rule.color }}>{rule.letter}</span><strong>{rule.label}</strong>{!draft && <span>{homeRuleChoice(rule.id, places, colors) === 'star' ? 'Star ✓' : 'Circle'}</span>}</li>)}</ul><p>Three hand-written rules, all successful on the first example. This illustrates why a good score alone doesn’t tell you which rule a system uses. It isn’t a trained AI or a risk estimate.</p>{!touched && <a href={nextHref}>Train a real tiny network, then test its shortcut →</a>}</div>}
  </div>;
}
