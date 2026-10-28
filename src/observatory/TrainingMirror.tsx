import { useId, useRef, useState } from 'react';
import { RoomCheckpoint } from './RoomCheckpoint.tsx';
import { MIRROR_RULES, MIRROR_TESTS, MIRROR_TRAINING, mirrorChoice, survivingRules } from './frontier-model.ts';
import type { MirrorRuleId, MirrorScene, Seed } from './frontier-model.ts';
import { freshMirrorSession, predictMirrorSeed, recordMirrorObservation, revealMirrorPaths } from './training-mirror-model.ts';
import './training-mirror.css';

const TEST_NOTES: Record<string, { label: string; description: string }> = {
  shape: { label: 'Change the shape', description: 'A becomes round. B becomes a triangle. The beacon stays at the upper left.' },
  position: { label: 'Change the position', description: 'B moves to the far left. A stays blue and triangular.' },
  beacon: { label: 'Move the beacon', description: 'The beacon moves to the upper right. The seeds keep their colors and shapes.' },
  combined: { label: 'Change several features', description: 'A is blue and round. B is a triangle on the left. The beacon sits at the upper right.' },
  familiar: { label: 'Keep the familiar pattern', description: 'A blue triangle sits on the left, close to the beacon.' },
};

function SeedIcon({ seed }: { seed: Seed }) {
  return <svg viewBox="0 0 30 30" aria-hidden="true" className={`tm-seed-icon is-${seed.color}`}>
    {seed.shape === 'triangle' ? <path d="M15 4 27 25H3Z" /> : <circle cx="15" cy="15" r="11" />}
  </svg>;
}

function SeedMark({ seed, selected = false }: { seed: Seed; selected?: boolean }) {
  return <g transform={`translate(${seed.x} ${seed.y})`} className={`fr-seed fr-seed-${seed.color} tm-seed${selected ? ' is-observed' : ''}`}>
    <ellipse cy="22" rx="32" ry="10" fill="currentColor" opacity=".08" />
    <ellipse cy="22" rx="26" ry="7" fill="none" stroke="currentColor" strokeOpacity=".4" />
    <path d="M-22 5v15M22 5v15" stroke="currentColor" strokeOpacity=".16" />
    <circle r="31" fill="currentColor" opacity=".035" />
    {selected && <g className="tm-observed-ring"><circle r="37" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" /><path d="m26-30 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" /></g>}
    <g className="tm-seed-core">{seed.shape === 'triangle'
      ? <><path d="M0-21 20 15H-20Z" fill="currentColor" fillOpacity=".13" stroke="currentColor" strokeWidth="1.6" /><path d="M0-13 12 9H-12Z" fill="currentColor" fillOpacity=".2" /><path d="M0-21v36M-20 15 0 4l20 11" stroke="currentColor" strokeOpacity=".38" fill="none" /></>
      : <><circle r="19" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="1.6" /><ellipse rx="11" ry="19" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeOpacity=".3" /><path d="M-17-7C-7-14 7-14 17-7" stroke="currentColor" strokeOpacity=".5" fill="none" /></>}</g>
    <text y="47" textAnchor="middle" fill="currentColor">{seed.id}</text>
  </g>;
}

function MirrorBoard({ scene, focus, revealed, observed, mini = false }: { scene: MirrorScene; focus: MirrorRuleId; revealed: boolean; observed: boolean; mini?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const label = mini ? scene.label : TEST_NOTES[scene.id].label;
  const sceneDescription = `${scene.seeds.map(seed => `${seed.id}: ${seed.color} ${seed.shape}, x ${seed.x}, y ${seed.y}`).join('. ')}. Beacon: x ${scene.beacon.x}, y ${scene.beacon.y}.`;
  const results = revealed ? ` ${MIRROR_RULES.map(rule => `${rule.short} chooses ${mirrorChoice(rule.id, scene).id}`).join('. ')}.` : ' Pupil outcomes are concealed until you reveal them.';
  return <svg className={mini ? 'fr-mini-board tm-field-svg' : `fr-mirror-board tm-field-svg${revealed ? ' is-revealed' : ''}`} viewBox={`0 0 520 ${mini ? 270 : 345}`} preserveAspectRatio={mini ? 'xMidYMid meet' : 'xMidYMin slice'} role="img" aria-labelledby={`${uid}-title ${uid}-desc`}>
    <title id={`${uid}-title`}>{label}. {mini ? 'Training example' : revealed ? 'Pupil paths revealed' : 'Test field, outcomes concealed'}</title>
    <desc id={`${uid}-desc`}>{sceneDescription}{results}</desc>
    <defs>
      <pattern id={`${uid}-grid`} width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="#b5c8eb" strokeOpacity=".065" strokeWidth=".7" /></pattern>
      <radialGradient id={`${uid}-light`}><stop stopColor="#b5c8eb" stopOpacity=".16" /><stop offset="1" stopColor="#b5c8eb" stopOpacity="0" /></radialGradient>
      <linearGradient id={`${uid}-floor`} x2="0" y2="1"><stop stopColor="#161b24" stopOpacity=".6" /><stop offset="1" stopColor="#060e15" /></linearGradient>
    </defs>
    <rect x="1" y="1" width="518" height="269" rx="12" fill={`url(#${uid}-floor)`} stroke="#5f7091" strokeOpacity=".45" />
    <rect x="1" y="1" width="518" height="269" rx="12" fill={`url(#${uid}-grid)`} />
    <path d="M15 35V15H35M485 15h20v20M15 235v20h20M485 255h20v-20" fill="none" stroke="#b5c8eb" strokeWidth="1.4" opacity=".65" />
    <ellipse cx={scene.beacon.x} cy={scene.beacon.y} rx="140" ry="110" fill={`url(#${uid}-light)`} />
    {[45, 77].map(radius => <circle key={radius} cx={scene.beacon.x} cy={scene.beacon.y} r={radius} fill="none" stroke="#b5c8eb" strokeOpacity=".09" strokeDasharray="2 6" />)}
    {!mini && revealed && MIRROR_RULES.map((rule, index) => {
      const target = mirrorChoice(rule.id, scene);
      return <path key={rule.id} className={`tm-route${focus === rule.id ? ' is-focused' : ''}`} d={`M${65 + index * 130} 292C${65 + index * 130} 248 ${target.x} 254 ${target.x} ${target.y + 28}`} pathLength="1" fill="none" stroke={rule.color} strokeWidth={focus === rule.id ? 2.6 : 1.4} strokeOpacity={focus === rule.id ? .95 : .2} style={{ animationDelay: `${index * 65}ms` }} />;
    })}
    <g transform={`translate(${scene.beacon.x} ${scene.beacon.y})`} className="fr-beacon tm-beacon"><circle r="17" fill="#151a23" stroke="currentColor" strokeOpacity=".55" /><path d="m0-11 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="currentColor" /><circle r="24" fill="none" stroke="currentColor" opacity=".16" />{!mini && <text x={scene.beacon.x > 350 ? -30 : 30} y="4" textAnchor={scene.beacon.x > 350 ? 'end' : 'start'}>BEACON</text>}</g>
    {scene.seeds.map(seed => <SeedMark key={seed.id} seed={seed} selected={observed && seed.color === 'blue'} />)}
    <path d="M30 248H490M30 244v8M490 244v8" stroke="#b5c8eb" strokeOpacity=".17" />
    {!mini && <text x="260" y="264" textAnchor="middle" className="fr-axis">Left ← position → right</text>}
    {!mini && MIRROR_RULES.map((rule, index) => <g key={rule.id} transform={`translate(${65 + index * 130} 310)`} className="tm-pupil-node" style={{ color: rule.color }}>
      <rect x="-52" y="-20" width="104" height="47" rx="7" fill={revealed && focus === rule.id ? '#181e27' : '#0e121b'} stroke="currentColor" strokeOpacity={revealed && focus === rule.id ? .7 : .22} />
      <text textAnchor="middle" y="-2" fill="currentColor" className="fr-node-label">{rule.short}</text>
      <text textAnchor="middle" y="15" fill="currentColor" className="fr-node-choice">{revealed ? <><tspan className="tm-node-word">chooses </tspan>{mirrorChoice(rule.id, scene).id}</> : '· · ·'}</text>
    </g>)}
  </svg>;
}

function SeedKey({ scene }: { scene: MirrorScene }) {
  return <ul className="tm-target-key" aria-label="Seeds in the current scene">{scene.seeds.map(seed => <li key={seed.id}><SeedIcon seed={seed} /><div><strong>{seed.id}</strong><span>{seed.color} {seed.shape}</span></div></li>)}</ul>;
}

function TrainingLessons() {
  const [selected, setSelected] = useState(0);
  const scene = MIRROR_TRAINING[selected];
  return <div className="fr-mirror-lessons"><div className="fr-mirror-example-tabs" role="group" aria-label="Choose a training example">{MIRROR_TRAINING.map((example, index) => <button type="button" key={example.id} aria-pressed={selected === index} onClick={() => setSelected(index)}><span className="tm-example-number">0{index + 1}</span><span>{example.label}<small>All agree</small></span></button>)}</div><figure className="fr-mirror-training-figure"><div className="tm-field-top"><span>Training field</span><span className="tm-field-state"><i /> 4 / 4 FIT</span></div><MirrorBoard key={scene.id} scene={scene} focus="blue" revealed observed mini /><figcaption><span>All four pupils choose <b>{mirrorChoice('blue', scene).id}</b> <i aria-hidden="true">✓</i></span></figcaption><SeedKey scene={scene} /></figure></div>;
}

export function TrainingMirror({ onComplete }: { onComplete?: (id: string) => void }) {
  const [selected, setSelected] = useState(MIRROR_TESTS[0].id);
  const [session, setSession] = useState(freshMirrorSession);
  const [focus, setFocus] = useState<MirrorRuleId>('blue');
  const fieldRef = useRef<HTMLDivElement>(null);
  const scene = MIRROR_TESTS.find(candidate => candidate.id === selected)!;
  const sceneIndex = MIRROR_TESTS.indexOf(scene);
  const survivors = survivingRules(session.recorded);
  const observed = session.recorded.includes(selected);
  const revealed = Boolean(session.revealed[selected]);
  const predictions = session.predictions[selected] ?? {};
  const committed = session.revealed[selected] ?? {};
  const predictionCount = Object.keys(predictions).length;
  const comparedCount = Object.keys(committed).length;
  const matchedCount = MIRROR_RULES.filter(rule => committed[rule.id] === mirrorChoice(rule.id, scene).id).length;
  const failures = MIRROR_RULES.filter(rule => mirrorChoice(rule.id, scene).color !== 'blue');
  const phase = observed ? 3 : revealed ? 2 : 1;

  function focusTest() {
    document.getElementById('mirror-test-bench')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    document.getElementById('mirror-test-choice')?.focus({ preventScroll: true });
  }
  function reveal(skip = false) {
    setSession(previous => revealMirrorPaths(previous, selected, skip));
    requestAnimationFrame(() => {
      fieldRef.current?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 800px)').matches) fieldRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }
  function record() {
    const next = recordMirrorObservation(session, selected);
    if (next === session) return;
    setSession(next);
    if (survivors.length > 1 && survivingRules(next.recorded).length === 1) onComplete?.('mirror');
  }
  function nextTest() {
    const next = [...MIRROR_TESTS.slice(sceneIndex + 1), ...MIRROR_TESTS.slice(0, sceneIndex + 1)].find(candidate => !session.recorded.includes(candidate.id));
    if (next) setSelected(next.id);
    focusTest();
  }

  return <div className="fr-room fr-mirror tm-room">
    <section className="fr-training-strip tm-entrance" aria-label="The training mirror and its shared lessons">
      <header className="fr-intro"><span className="ob-kicker">The training mirror / test what changed</span><h1>Same lessons.<br /><em>Different rules.</em></h1><p>Bring back the blue seed. All four pupils ace these lessons. Do they follow the same rule?</p><div className="fr-disclosure">Four hand-written rules. No model is trained here.</div></header>
      <TrainingLessons />
      <div className="fr-strip-heading"><span className="ob-kicker">01 / What the lessons leave open</span><p>The blue seed is also leftmost, triangular and nearest the beacon. Three lessons. Four explanations that still fit.</p><a href="#mirror-test-bench" className="ob-text-link" onClick={event => { event.preventDefault(); focusTest(); }}>Ready? Change one thing <span aria-hidden="true">↓</span></a></div>
    </section>

    <div className="fr-workbench" id="mirror-test-bench"><section className="fr-instrument fr-mirror-lab" aria-labelledby="mirror-board-heading">
      <div className="fr-instrument-top"><span className="ob-kicker">02 / The test chamber</span><span className="fr-counter">{survivors.length} OF 4 STILL FIT</span></div>
      <h2 id="mirror-board-heading">Find a test that separates the rules.</h2>
      <p className="tm-lab-intro">Guess what a pupil will choose. Reveal its path. Then use the blue pupil’s result to rule out explanations.</p>
      <ol className="tm-phases" aria-label="Experiment steps">{['Choose a test', 'Predict', 'Reveal', 'Record evidence'].map((label, index) => <li key={label} className={index === phase ? 'is-current' : index < phase ? 'is-done' : ''} aria-current={index === phase ? 'step' : undefined}><span>0{index + 1}</span>{label}</li>)}</ol>

      <div className="fr-mirror-test-bar"><div className="fr-mirror-test-selector"><label htmlFor="mirror-test-choice"><span>The next example</span></label><select id="mirror-test-choice" value={selected} onChange={event => setSelected(event.target.value)}>{MIRROR_TESTS.map((test, index) => <option key={test.id} value={test.id}>{String(index + 1).padStart(2, '0')} · {TEST_NOTES[test.id].label}{session.recorded.includes(test.id) ? ' · recorded' : ''}</option>)}</select></div><p>{TEST_NOTES[selected].description}<span>{observed ? 'Blue observation recorded in the evidence below.' : revealed ? 'Paths revealed. The evidence has not been recorded yet.' : 'Outcomes stay concealed until you choose to reveal.'}</span></p></div>

      <div className="tm-experiment-grid">
        <div ref={fieldRef} className={`tm-live-field${revealed ? ' is-revealed' : ''}`} tabIndex={-1} role="group" aria-label={`${TEST_NOTES[selected].label}. ${revealed ? 'Pupil paths revealed. Use the next controls to inspect each route.' : 'Test field. Pupil outcomes concealed.'}`}>
          <div className="tm-field-top"><span>FIELD / {String(sceneIndex + 1).padStart(2, '0')}</span><span className="tm-field-state"><i /> {observed ? 'Evidence recorded' : revealed ? 'Paths revealed' : 'Paths sealed'}</span></div>
          <div className="tm-pupil-tabs" role="group" aria-label="Choose a pupil to inspect">{MIRROR_RULES.map(rule => <button type="button" key={rule.id} aria-pressed={focus === rule.id} onClick={() => setFocus(rule.id)}><i style={{ background: rule.color }} /><span>{({ blue: 'Color', left: 'Left', triangle: 'Shape', near: 'Beacon' })[rule.id]}</span><small>{revealed ? `→ ${mirrorChoice(rule.id, scene).id}` : predictions[rule.id] ? `Guess ${predictions[rule.id]}` : '—'}</small></button>)}</div>
          <MirrorBoard key={`${selected}-${revealed}`} scene={scene} focus={focus} revealed={revealed} observed={observed} />
          <SeedKey scene={scene} />
          <p className="tm-field-note"><span>✧ Beacon</span>{revealed ? 'Select a pupil to trace.' : 'Goal: bring back blue.'}</p>
        </div>

        <div className="tm-prediction-panel">
          <div className={`tm-panel-heading${revealed ? ' is-revealed' : ''}`}><span className="ob-kicker">{revealed ? 'The reveal' : 'Your prediction / optional'}</span><h3>{revealed ? 'Paths revealed.' : 'Which seed will they choose?'}</h3><p>{revealed ? comparedCount ? `${matchedCount} of ${comparedCount} predictions matched.` : 'Predictions skipped. Inspect a pupil’s route.' : 'Pick A, B or C for any pupil. Predictions are optional.'}<span className="tm-phone-hint"> Switch pupils using the four tabs above the field.</span></p></div>
          {!revealed ? <>
            <div className="tm-prediction-list">{MIRROR_RULES.map((rule, index) => <fieldset key={rule.id} className={`tm-prediction-row${focus === rule.id ? ' is-active' : ''}`}><legend><span style={{ color: rule.color }}>0{index + 1}</span> {rule.title}</legend><small>{rule.rule}</small><div role="group" aria-label={`Predict ${rule.title}`} className="tm-seed-choices">{scene.seeds.map(seed => <button type="button" key={seed.id} aria-label={`${seed.id}, ${seed.color} ${seed.shape}`} aria-pressed={predictions[rule.id] === seed.id} onClick={() => setSession(previous => predictMirrorSeed(previous, selected, rule.id, seed.id))}><SeedIcon seed={seed} /><span>{seed.id}</span></button>)}</div></fieldset>)}</div>
            <button type="button" className="tm-next-pupil" onClick={() => setFocus(MIRROR_RULES[(MIRROR_RULES.findIndex(rule => rule.id === focus) + 1) % MIRROR_RULES.length].id)}>Next pupil <span aria-hidden="true">→</span></button>
            <div className="tm-reveal-actions"><button type="button" className="ob-button ob-button-primary" disabled={predictionCount === 0} onClick={() => reveal()}><span>Commit &amp; reveal <small>{predictionCount}/4 predicted</small></span><b aria-hidden="true">↗</b></button><button type="button" className="tm-skip" onClick={() => reveal(true)}>Skip predictions · show the paths <span aria-hidden="true">→</span></button></div>
          </> : <>
            <div className="tm-outcome-list" role="group" aria-label="Inspect revealed pupil routes">{MIRROR_RULES.map((rule, index) => {
              const actual = mirrorChoice(rule.id, scene);
              const guess = committed[rule.id];
              return <button type="button" key={rule.id} className={`tm-outcome${focus === rule.id ? ' is-focused' : ''}`} aria-pressed={focus === rule.id} onClick={() => setFocus(rule.id)}><span className="tm-outcome-index" style={{ color: rule.color }}>0{index + 1}</span><span className="tm-outcome-copy"><strong>{rule.title}</strong><small>{rule.rule}</small><span>{guess ? `You chose ${guess} · ${guess === actual.id ? 'matched' : 'different outcome'}` : 'No prediction'}</span></span><span className="tm-actual" style={{ color: rule.color }}><small>CHOSE</small><b>{actual.id}</b></span></button>;
            })}</div>
            <div className={`tm-record-card${observed ? ' is-recorded' : ''}`}><span className="ob-kicker">{observed ? 'Observation added' : 'Now add evidence'}</span><p>{observed ? failures.length ? `Choosing blue rules out ${failures.map(rule => rule.short).join(', ')} in this scene.` : 'Every rule chooses blue here. This observation distinguishes none of them.' : 'The intended observation is the blue seed. Record it to eliminate rules that chose something else.'}</p><button type="button" className="ob-button ob-button-primary" disabled={observed} onClick={record}>{observed ? 'Blue observation recorded' : 'Record blue observation'}<span aria-hidden="true">{observed ? '✓' : '+'}</span></button>{observed && session.recorded.length < MIRROR_TESTS.length && <button type="button" className="tm-next-test" onClick={nextTest}>Try another test <span aria-hidden="true">→</span></button>}</div>
          </>}
        </div>
      </div>

      <div className="fr-observation tm-evidence" role="status" aria-live="polite"><div><span className="ob-kicker">What the evidence says</span><h3>{session.recorded.length === 0 ? 'Perfect scores leave the question open.' : survivors.length === 1 ? 'One supplied rule still fits.' : `${survivors.length} supplied rules still fit.`}</h3><p>{session.recorded.length === 0 ? 'Guesses and revealed paths add no evidence. Record a blue observation to test which supplied explanations still fit.' : survivors.length === 1 ? 'Your observations identify the color rule within this tiny menu. A real model could follow rules we never thought to include.' : session.recorded.every(id => id === 'familiar') ? 'Another familiar success leaves all four explanations possible. Change a feature to separate them.' : 'Some shortcuts failed your observations. The remaining rules still explain every blue choice you recorded.'}</p></div><div className="tm-survivors" aria-label="Candidate evidence status">{MIRROR_RULES.map(rule => <span key={rule.id} className={survivors.includes(rule.id) ? 'is-fitting' : 'is-eliminated'}><i style={{ background: rule.color }} /><strong>{rule.short}</strong><small>{survivors.includes(rule.id) ? 'still fits' : 'ruled out'}</small><b aria-hidden="true">{survivors.includes(rule.id) ? '◇' : '×'}</b></span>)}</div></div>
    </section></div>

    <details className="fr-rules"><summary>Open the mirror: rules &amp; revealed outcomes <span aria-hidden="true">＋</span></summary><div><p>The four candidates are supplied by the author, not sampled from possible AI minds. They choose by blue color, minimum x position, triangular shape, or minimum straight-line distance to the beacon. Every scene has one blue seed and one triangle; ties use seed-letter order. No learning, hidden randomness, preferences or consciousness is simulated.</p><p>Tests only eliminate members of this supplied menu. Even success on all five tests cannot establish that an unknown real system learned the intended rule in every future situation. Goal misgeneralization research demonstrates related failures in actual learning systems; this illustration is not a reproduction of an experiment.</p><div className="fr-test-ledger"><table><caption>Outcomes appear here only after you reveal that test.</caption><thead><tr><th scope="col">Situation</th>{MIRROR_RULES.map(rule => <th key={rule.id} scope="col">{rule.short}</th>)}<th scope="col">Evidence</th></tr></thead><tbody>{MIRROR_TESTS.map(test => <tr key={test.id}><th scope="row">{TEST_NOTES[test.id].label}</th>{MIRROR_RULES.map(rule => <td key={rule.id}>{session.revealed[test.id] ? mirrorChoice(rule.id, test).id : <span aria-label="Not revealed">—</span>}</td>)}<td>{session.recorded.includes(test.id) ? 'Recorded' : session.revealed[test.id] ? 'Revealed' : 'Sealed'}</td></tr>)}</tbody></table></div></div></details>
    <div className="fr-room-footer"><span>{session.recorded.length} of 5 situations recorded. No points for browsing, revealing or guessing.</span><button type="button" className="ob-text-link" onClick={() => { setSession(freshMirrorSession()); setSelected(MIRROR_TESTS[0].id); setFocus('blue'); }}>Reset the mirror ↶</button></div>
    <RoomCheckpoint room="mirror" />
    <aside className="fr-research"><div><span className="ob-kicker">Follow the evidence</span><h3>Beyond this room</h3><p>The toy makes a mechanism visible. These sources examine what the evidence actually supports.</p></div><div>{[{ id: 'goal-misgeneralization', label: 'When the learned rule misses the goal', note: 'Actual learning systems; retained skills, changed situations.' }, { id: 'emergent-misalignment', label: 'How narrow training can spread', note: 'A fine-tuning result with meaningful control conditions.' }, { id: 'off-switch-game', label: 'What changes an incentive?', note: 'A mathematical design example with explicit assumptions.' }].map(item => <a key={item.id} href={`#/research/${item.id}`}><span>{item.label} <b aria-hidden="true">↗</b></span><small>{item.note}</small></a>)}</div></aside>
  </div>;
}
