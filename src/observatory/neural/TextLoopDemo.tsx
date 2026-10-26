import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { cloneTextModel, createTextTraining, MAX_GENERATED_TOKENS, MAX_TEXT_UPDATES, TEXT_END, TEXT_HELD_OUT_SENTENCES, TEXT_HIDDEN_SIZE, TEXT_LEARNING_RATE, TEXT_TRAINING_EXAMPLES, TEXT_TRAINING_SENTENCES, TEXT_VOCAB, textArgmax, textContext, textEmbeddingContribution, textEncode, textForward, textObservedCounts, trainTextUpdates, type TextModel, type TextTrainingState } from './text-loop-model.ts';
import { ActivationPatchDemo } from './ActivationPatchDemo.tsx';
import { TextTokenPicker } from './TextTokenPicker.tsx';
import { TextContextWindow } from './TextContextWindow.tsx';
import { TextSoftmaxLab } from './TextSoftmaxLab.tsx';
import { TextEmbeddingSharing } from './TextEmbeddingSharing.tsx';
import { nextTextDraw, textTokenPick } from './text-token-picker-model.ts';
import { TextSentenceWorkbench } from './TextSentenceWorkbench.tsx';
import { TokenWorkshop } from './TokenWorkshop.tsx';
import { commitTextWriting, createTextWriting, textTeachingFrame, textWritingFrame } from './text-sentence-workbench-model.ts';
import './text-loop.css';

const prompts = ['the red', 'the blue', 'the bird', 'the key'];
const word = (id: number) => id === 0 ? 'start' : id === TEXT_END ? 'end' : TEXT_VOCAB[id];
const fixed = (value: number, places = 3) => value.toFixed(places);
const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(3)}`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
function newGeneration(training: TextTrainingState, prompt: string) {
  return createTextWriting(training.model, training.updates, prompt);
}

/** A complete local learning / inference loop. It deliberately does not use the provider or learning store. */
export function TextLoopDemo() {
  const uid = useId().replace(/:/g, '');
  const [training, setTraining] = useState(createTextTraining);
  const [playing, setPlaying] = useState(false);
  const [tokenWorkshopOpen, setTokenWorkshopOpen] = useState(false);
  const [tokenWorkshopMounted, setTokenWorkshopMounted] = useState(false);
  const actionRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [initialModel] = useState(() => createTextTraining().model);
  const [windowSnapshot, setWindowSnapshot] = useState<{ model: TextModel; updates: number; revision: number } | null>(null);
  const [patchSnapshot, setPatchSnapshot] = useState<{ model: TextModel; updates: number; revision: number } | null>(null);
  const [sharingSnapshot, setSharingSnapshot] = useState<{ model: TextModel; updates: number; revision: number } | null>(null);
  const [mode, setMode] = useState<'training' | 'generation'>('training');
  const [prompt, setPrompt] = useState(prompts[0]);
  const [generation, setGeneration] = useState(() => newGeneration(training, prompts[0]));
  const [inspectedStep, setInspectedStep] = useState<number | null>(null);
  const [sampling, setSampling] = useState<'likely' | 'sample'>('likely');
  const [drawOverride, setDrawOverride] = useState<number | null>(null);
  const [slot, setSlot] = useState<0 | 1>(1), [unit, setUnit] = useState(0), [candidate, setCandidate] = useState(5);
  const [example, setExample] = useState(2);
  const model = mode === 'training' ? training.model : generation.model;
  const ended = generation.tokens.at(-1) === TEXT_END;
  const teachingFrame = textTeachingFrame(example);
  const lastStep = generation.steps.at(-1);
  const pick = textTokenPick(generation.model, ended ? generation.tokens.slice(0, -1) : generation.tokens, sampling, drawOverride ?? nextTextDraw(generation.seed).draw);
  const sentenceFrame = mode === 'training' ? teachingFrame : textWritingFrame(generation, pick, inspectedStep);
  const context = sentenceFrame.context;
  const trace = textForward(model, context);
  const observed = textObservedCounts(context);
  const best = textArgmax(trace.probabilities);
  const contribution = textEmbeddingContribution(model, context, slot, unit);
  const other = textEmbeddingContribution(model, context, slot === 0 ? 1 : 0, unit);
  const latest = training.history.at(-1)!;
  const canGenerate = !ended && generation.added < MAX_GENERATED_TOKENS;
  const rankedCandidates = TEXT_VOCAB.map((_, id) => id).slice(1).sort((a, b) => trace.probabilities[b] - trace.probabilities[a]);
  const shownCandidates = [...new Set([candidate, ...rankedCandidates])].slice(0, 5);
  const initialProbabilities = textForward(initialModel, context).probabilities;
  const observedCandidates = rankedCandidates.filter(id => observed.counts[id] > 0).sort((a, b) => observed.counts[b] - observed.counts[a]);
  const comparisonIds = [...new Set([...observedCandidates, best, ...rankedCandidates])].slice(0, 2);
  const generationIds = [...new Set([best, ...(lastStep ? [lastStep.token] : []), ...rankedCandidates])].slice(0, 2);
  const datasetGroups = [...new Set(TEXT_TRAINING_SENTENCES)].map(sentence => ({ sentence, index: TEXT_TRAINING_SENTENCES.indexOf(sentence), count: TEXT_TRAINING_SENTENCES.filter(value => value === sentence).length }));

  useEffect(() => {
    const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) setPlaying(false); });
    if (actionRef.current) observer.observe(actionRef.current);
    const pauseWhenHidden = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', pauseWhenHidden); };
  }, []);
  useEffect(() => {
    if (!playing || mode !== 'training') return;
    const timer = setInterval(() => setTraining(previous => trainTextUpdates(previous, 4)), 80);
    return () => clearInterval(timer);
  }, [playing, mode]);
  useEffect(() => { if (training.updates >= MAX_TEXT_UPDATES) setPlaying(false); }, [training.updates]);
  useLayoutEffect(() => {
    if (mode !== 'generation' || canGenerate) return;
    // The optional add button unmounts on completion. Keep focus on the actual receipt.
    statusRef.current?.focus({ preventScroll: true });
    actionRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [mode, canGenerate]);

  function capturePatchSnapshot() {
    setPlaying(false);
    setPatchSnapshot(previous => ({ model: cloneTextModel(model), updates: mode === 'training' ? training.updates : generation.trainedAt, revision: (previous?.revision ?? 0) + 1 }));
  }
  function captureSharingSnapshot() {
    setPlaying(false);
    setSharingSnapshot(previous => ({ model: cloneTextModel(model), updates: mode === 'training' ? training.updates : generation.trainedAt, revision: (previous?.revision ?? 0) + 1 }));
  }
  function choosePrompt(value: string) {
    setPrompt(value); setSlot(1); setDrawOverride(null); setInspectedStep(null);
    if (mode === 'generation') setGeneration(newGeneration({ ...training, model: generation.model, updates: generation.trainedAt }, value));
    const nextContext = textContext(textEncode(value));
    const matching = TEXT_TRAINING_EXAMPLES.findIndex(item => item.context.every((id, index) => id === nextContext[index]));
    if (matching >= 0) setExample(matching);
    const counts = textObservedCounts(nextContext);
    setCandidate(counts.total ? textArgmax(counts.counts) : textArgmax(textForward(model, nextContext).probabilities));
  }
  function generate() {
    if (!canGenerate) return;
    // Commit the actual draw once; historical inspection only reads that receipt.
    setGeneration(previous => commitTextWriting(previous, sampling, drawOverride));
    setDrawOverride(null); setInspectedStep(null); setCandidate(pick.token === TEXT_END ? TEXT_END : textArgmax(textForward(generation.model, textContext([...generation.tokens, pick.token])).probabilities)); setSlot(1);
  }
  function startGeneration() {
    if (mode === 'generation') return;
    setPlaying(false); setInspectedStep(null); setDrawOverride(null); setGeneration(newGeneration(training, prompt)); setMode('generation');
  }
  function reset() {
    setPlaying(false); setTraining(createTextTraining()); setPrompt(prompts[0]); setExample(2); setCandidate(5); setUnit(0); setSlot(1);
  }
  function inspectExample(index: number) {
    if (mode !== 'training') return;
    const item = TEXT_TRAINING_EXAMPLES[index]; setExample(index);
    setPlaying(false); setPrompt(item.context.filter(id => id > 1).map(id => TEXT_VOCAB[id]).join(' ')); setCandidate(item.target); setSlot(1);
  }
  function inspectSentenceToken(position: number) {
    if (mode === 'training') {
      const sentence = TEXT_TRAINING_EXAMPLES[example].sentence;
      inspectExample(TEXT_TRAINING_EXAMPLES.findIndex(item => item.sentence === sentence && item.position === position));
    } else {
      const stepIndex = position - textEncode(generation.prompt).length;
      if (generation.steps[stepIndex]) { setInspectedStep(stepIndex); setCandidate(generation.steps[stepIndex].token); setSlot(1); }
    }
  }
  function chooseTeachingSentence(sentence: number) {
    const targets = TEXT_TRAINING_EXAMPLES.map((item, index) => ({ item, index })).filter(row => row.item.sentence === sentence);
    inspectExample(targets[Math.min(teachingFrame.position, targets.length - 1)].index);
  }

  return <section className="tl-demo" aria-labelledby={`${uid}-title`}>
    <header className="tl-intro"><h3 id={`${uid}-title`}>Examples in. Predictions out.</h3><p>A tiny model, learning here in your browser.</p></header>
    <div className="tl-mode" role="group" aria-label="Choose training or generation"><button aria-pressed={mode === 'training'} onClick={() => setMode('training')}><span>01</span> Learn from examples</button><button aria-pressed={mode === 'generation'} onClick={startGeneration}><span>02</span> Write with what it learned</button></div>
    <div ref={actionRef} className={`tl-action-dock tl-sentence-dock ${mode}`}>
      <div className={`tl-sentence-heading ${mode === 'training' ? 'is-teaching' : ''}`}>{mode === 'training' ? <span className="tl-sentence-invitation">Read two words. Predict the next.</span> : <label htmlFor={`${uid}-prompt`}>Start a sentence<select id={`${uid}-prompt`} value={prompts.includes(generation.prompt) ? generation.prompt : ''} onChange={event => choosePrompt(event.target.value)}>{!prompts.includes(generation.prompt) && <option value="">Selected training context</option>}{prompts.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}<span className="tl-sentence-seal">{mode === 'training' ? `${training.updates} / ${MAX_TEXT_UPDATES} updates` : `Weights frozen · update ${generation.trainedAt}`}</span></div>
      <TextSentenceWorkbench frame={sentenceFrame} promptLength={textEncode(generation.prompt).length} onToken={inspectSentenceToken} onLatest={() => { setInspectedStep(null); setSlot(1); }} onRead={() => setPlaying(false)} selectedSlot={slot} onSlot={setSlot} probability={sentenceFrame.probability ?? trace.probabilities[sentenceFrame.target]} beforeProbability={mode === 'training' ? initialProbabilities[sentenceFrame.target] : undefined} best={best} bestProbability={trace.probabilities[best]}/>
      <div className="tl-sentence-action">{mode === 'training' ? <button className="ob-button ob-button-primary" disabled={playing || training.updates >= MAX_TEXT_UPDATES} onClick={() => setTraining(previous => trainTextUpdates(previous, 80))}>Train 80 updates <span aria-hidden="true">→</span></button> : <button className="ob-button ob-button-primary" disabled={inspectedStep === null && !canGenerate} onClick={inspectedStep !== null ? () => setInspectedStep(null) : generate}>{inspectedStep !== null ? canGenerate ? 'Return to the next word' : 'Return to the sentence’s end' : ended ? 'Sentence ended' : generation.added >= MAX_GENERATED_TOKENS ? 'Token limit reached' : `Add “${word(pick.token)}”`}<span aria-hidden="true">→</span></button>}<p>{mode === 'training' ? <>The answer comes from the teaching text. Every update changes weights using <strong>all 84 answers</strong>.</> : inspectedStep !== null ? 'Reading an old step keeps the continuation at the sentence’s end.' : <>{generation.added} / {MAX_GENERATED_TOKENS} tokens added. Each added word changes the next input; the learned weights stay fixed.</>}</p></div>
      <details className="tl-session-controls"><summary>{mode === 'training' ? 'Choose a sentence or change training controls' : 'Restart this sentence'}</summary>{mode === 'training' && <label htmlFor={`${uid}-teaching`}>Teaching sentence<select id={`${uid}-teaching`} value={TEXT_TRAINING_SENTENCES.indexOf(TEXT_TRAINING_SENTENCES[TEXT_TRAINING_EXAMPLES[example].sentence])} onChange={event => chooseTeachingSentence(Number(event.target.value))}>{datasetGroups.map(group => <option key={group.index} value={group.index}>{group.sentence} · × {group.count}</option>)}</select></label>}<div>{mode === 'training' ? <><button disabled={training.updates >= MAX_TEXT_UPDATES} onClick={() => setPlaying(value => !value)}>{playing ? 'Pause training' : 'Keep training'}</button><button disabled={playing || training.updates >= MAX_TEXT_UPDATES} onClick={() => setTraining(previous => trainTextUpdates(previous, 1))}>One update</button><button onClick={reset}>Reset weights ↺</button><button onClick={startGeneration}>Now write a sentence →</button></> : <button onClick={() => { setGeneration(newGeneration({ ...training, model: generation.model, updates: generation.trainedAt }, generation.prompt)); setInspectedStep(null); setDrawOverride(null); setCandidate(5); }}>Restart with the same weights ↺</button>}</div></details>
      <details className="tl-sentence-probabilities"><summary>{mode === 'training' ? 'Compare the model’s chances with the teaching text' : inspectedStep !== null ? 'Inspect this recorded distribution' : !canGenerate ? 'Inspect the final prediction' : 'Compare the previous and next prediction'}</summary>{mode === 'training' && <p>After “{context.map(word).join(' ')}”: {observedCandidates.map(id => `${word(id)} × ${observed.counts[id]}`).join(' · ') || 'This pair never appears'} ({observed.total} matching targets). Shared learned numbers need not reproduce every count exactly.</p>}<PredictionComparison ids={mode === 'training' ? comparisonIds : generationIds} before={mode === 'training' ? initialProbabilities : inspectedStep !== null ? sentenceFrame.probabilities! : lastStep?.probabilities ?? trace.probabilities} after={trace.probabilities} beforeLabel={mode === 'training' ? 'Before learning' : inspectedStep !== null || !canGenerate ? 'Recorded choice' : lastStep ? 'Previous input' : 'Same input'} afterLabel={mode === 'training' ? 'Now' : inspectedStep !== null ? 'Same frozen model' : !canGenerate ? 'Final prediction' : 'Next prediction'}/></details>
      {mode === 'generation' && canGenerate && <div hidden={inspectedStep !== null}><TextTokenPicker pick={pick} lastAdded={lastStep?.token} onMode={setSampling} onDraw={setDrawOverride} onNewDraw={() => { setGeneration(previous => ({ ...previous, seed: nextTextDraw(previous.seed).seed })); setDrawOverride(null); }} onAdd={generate}/></div>}
    </div>
    <p ref={statusRef} className="tl-status" role="status" tabIndex={-1}>{mode === 'training' ? playing ? 'Training with real gradients. Pause, or scroll away, to stop.' : training.updates === 0 ? 'Random initial weights. Train, then compare the chance of the given answer.' : `Paused after ${training.updates} updates. Choose another word to inspect its two inputs.` : inspectedStep !== null ? `Inspecting recorded word ${inspectedStep + 1}: “${word(sentenceFrame.target)}” used “${context.map(word).join(' ')}”. The sentence’s continuation has not moved.` : lastStep ? `Added “${word(lastStep.token)}” with ${percent(lastStep.probability)} chance. ${ended ? 'The end marker stopped the sentence.' : !canGenerate ? 'The classroom token limit stopped this run.' : 'The two input slots now show the next calculation.'} Weights have not changed.` : 'Choose a word with the frozen model, then add it to the sentence.'}</p>

    <details className="tl-details" onToggle={event => { if (event.target === event.currentTarget) { setTokenWorkshopOpen(event.currentTarget.open); if (event.currentTarget.open) { setTokenWorkshopMounted(true); setPlaying(false); } } }}><summary>Does a token have to be a word? <span>Split text into smaller pieces and exact IDs +</span></summary>{tokenWorkshopMounted && <TokenWorkshop active={tokenWorkshopOpen} />}</details>
    <TextSoftmaxLab logits={trace.logits} context={context} updates={mode === 'training' ? training.updates : generation.trainedAt} selected={candidate} onOpen={() => setPlaying(false)} />
    <details className="tl-details tcw-fold" onToggle={event => { if (event.target === event.currentTarget && event.currentTarget.open) { setPlaying(false); setWindowSnapshot(previous => ({ model: cloneTextModel(model), updates: mode === 'training' ? training.updates : generation.trainedAt, revision: (previous?.revision ?? 0) + 1 })); } }}><summary>Can it still read the beginning? <span>Change an older word; test the two-token window +</span></summary>{windowSnapshot && <TextContextWindow key={windowSnapshot.revision} model={windowSnapshot.model} updates={windowSnapshot.updates}/>}</details>
    <details className="tl-details tl-calculation" onToggle={event => {if (event.target === event.currentTarget && event.currentTarget.open) captureSharingSnapshot();}}><summary>Follow the numbers inside <span>IDs → learned vectors → next-token scores +</span></summary>
    <div className="tl-graphic" aria-label="Connected neural language-model calculation">
      <section className="tl-input-stage" aria-labelledby={`${uid}-context`}><p className="tl-stage-label"><span>01</span> Text becomes IDs</p><h4 id={`${uid}-context`}>Two tokens in view.</h4><p className="tl-stage-hint">Select either token to inspect its learned vector.</p><div className="tl-context-tokens">{context.map((id, index) => <button key={index} aria-pressed={slot === index} onClick={() => setSlot(index as 0 | 1)} aria-label={`Inspect context token ${index + 1}: ${word(id)}, ID ${id}`}><span>{word(id)}</span><small>ID {id} · position {index + 1}</small></button>)}</div><div className="tl-lookup-arrow" aria-hidden="true">↓ lookup a learned row</div><div className="tl-embedding" aria-label={`Embedding for ${word(contribution.token)}`}><span>Embedding row <strong>{contribution.token}</strong> · {word(contribution.token)}</span><div className="tl-vector-numbers">{contribution.coordinates.map((value, index) => <div key={index}><span>coordinate {index + 1}</span><output>{signed(value)}</output><div className="tl-vector-track" aria-hidden="true"><i style={{ left: value >= 0 ? '50%' : `${50 - Math.min(50, Math.abs(value) / 3 * 50)}%`, width: `${Math.min(50, Math.abs(value) / 3 * 50)}%` }} /><b /></div></div>)}</div><small>Coordinates are learned; neither axis is labeled “red” or “bird.” Bars show a fixed −3 to +3 range and clip beyond it; numbers are rounded to 3 decimals.</small></div></section>
      <section className="tl-hidden-stage" aria-labelledby={`${uid}-hidden`}><p className="tl-stage-label"><span>02</span> Combine, then bend</p><h4 id={`${uid}-hidden`}>Eight small calculations.</h4><p className="tl-stage-hint">Both vectors enter every unit. Select one to trace the contribution.</p><div className="tl-hidden-units" role="group" aria-label="Inspect a hidden unit">{trace.hidden.map((value, index) => <button key={index} aria-pressed={unit === index} onClick={() => setUnit(index)} aria-label={`Inspect hidden unit ${index + 1}, activation ${fixed(value)}`}><span>h{index + 1}</span><div className="tl-hidden-meter" aria-hidden="true"><i style={{ height: `${Math.abs(value) * 50}%`, top: value >= 0 ? `${50 - value * 50}%` : '50%', background: value >= 0 ? '#8ed8cb' : '#c6b1ef' }} /><b /></div><output>{fixed(value, 2)}</output></button>)}</div><div className="tl-contribution"><span>{word(contribution.token)} → unit h{unit + 1}</span><p>{contribution.products.map(value => signed(value)).join(' ')}<strong>= {signed(contribution.total)}</strong></p><small>Two embedding coordinates × their input weights.</small></div><div className="tl-total"><span>Other token {signed(other.total)} + bias {signed(model.hiddenBias[unit])}</span><p>sum <strong>{signed(trace.preactivation[unit])}</strong><i aria-hidden="true">→</i> tanh <strong>{signed(trace.hidden[unit])}</strong></p></div></section>
      <section className="tl-output-stage" aria-labelledby={`${uid}-output`}><p className="tl-stage-label"><span>03</span> Scores become probabilities</p><h4 id={`${uid}-output`}>What could come next?</h4><p className="tl-stage-hint">Inspecting “{word(candidate)}” and the strongest alternatives. Most likely: <strong>{word(best)}</strong>.</p><ProbabilityRows ids={shownCandidates} probabilities={trace.probabilities} candidate={candidate} onSelect={setCandidate} /><details className="tl-all-probabilities"><summary>Inspect all 12 output candidates +</summary><ProbabilityRows ids={rankedCandidates} probabilities={trace.probabilities} candidate={candidate} onSelect={setCandidate} /></details><p className="tl-normalization">Across all 12: Σ p = {fixed(trace.probabilities.reduce((sum, p) => sum + p, 0), 6)}</p></section>
    </div>
    <div className="tl-candidate-reader"><div><span className="ob-kicker">Inspecting the candidate</span><h4>“{word(candidate)}” after “{context.map(word).join(' ')}”</h4><p>In the training text: <strong>{observed.counts[candidate]} / {observed.total}</strong> observed continuations.{!observed.total && ' This exact two-token context was not observed.'}</p></div><dl><div><dt>Model probability</dt><dd>{percent(trace.probabilities[candidate])}</dd></div><div><dt>Log probability · natural log</dt><dd>{fixed(trace.logProbabilities[candidate], 4)}</dd></div><div><dt>{observed.counts[candidate] ? 'Loss for this target' : 'Loss if this were the target'}</dt><dd>{fixed(-trace.logProbabilities[candidate], 4)}</dd></div></dl><p>Counts describe this small corpus. The model shares its parameters across contexts, so its probabilities need not match every count exactly.</p></div>
    {sharingSnapshot && <TextEmbeddingSharing key={sharingSnapshot.revision} model={sharingSnapshot.model} updates={sharingSnapshot.updates} onCapture={captureSharingSnapshot}/>}
    </details>
    <div className="tl-measurements"><div><span>Training loss · 84 targets</span><strong>{fixed(latest.training)}</strong><small>These examples change the weights.</small></div><div><span>Held-out loss · 14 targets</span><strong>{fixed(latest.heldOut)}</strong><small>Measured only; no gradient comes from them.</small></div><p>{mode === 'generation' ? `These scores describe the training model at ${training.updates} updates. Generation uses its frozen snapshot from update ${generation.trainedAt}.` : 'Lower loss means more probability on the actual next tokens, averaged over examples. The held-out score can worsen while training improves. These 14 targets come from only two withheld sentences; many two-token fragments also occur in training.'}</p></div>

    <details className="tl-details tl-patch-lab" onToggle={event => { if (event.currentTarget.open) { setPlaying(false); if (!patchSnapshot) capturePatchSnapshot(); } }}><summary>Try activation surgery <span>Change a hidden signal. Does the next word change? +</span></summary><div className="tl-patch-entry"><p>Pause and freeze these weights. Compare two prompts, borrow hidden numbers, and watch the next-token distribution change.</p>{patchSnapshot && <><div className="tl-patch-snapshot"><span>Using a fixed copy from update <strong>{patchSnapshot.updates}</strong>. Training or resetting above does not change this experiment.</span><button onClick={capturePatchSnapshot}>Capture current weights ↻</button></div><ActivationPatchDemo key={patchSnapshot.revision} model={patchSnapshot.model} updates={patchSnapshot.updates} /></>}</div></details>
    <details className="tl-details"><summary>Open the mechanism <span>Exact weights, data and training +</span></summary><div className="tl-mechanism"><div><h4>What is actually learned?</h4><p>Each ID looks up a two-number vector. The two vectors are joined in order, transformed by eight tanh units, then read out through learned output weights. Every update averages gradients from all {TEXT_TRAINING_EXAMPLES.length} training targets; the learning rate is {TEXT_LEARNING_RATE}. Generation makes no gradient update.</p><p className="tl-equation">h = tanh(W[E[a]; E[b]] + b)<br />p = softmax(Uh + c)<br />L = mean(−log p[next token])</p><p>The selected unit’s input weights for “{word(contribution.token)}” are [{contribution.weights.map(value => fixed(value, 4)).join(', ')}]. Multiply them by [{contribution.coordinates.map(value => fixed(value, 4)).join(', ')}] to obtain the contribution above. All {TEXT_HIDDEN_SIZE} hidden values contribute to the selected output score.</p><p className="tl-equation">logit[{word(candidate)}] = {fixed(model.outputBias[candidate], 4)} + Σ U[{candidate}, j] × h[j]<br />= {fixed(trace.logits[candidate], 4)}</p><details className="tl-weight-table"><summary>Show the eight output contributions</summary><div><table><thead><tr><th>Unit</th><th>Activation</th><th>Readout weight</th><th>Product</th></tr></thead><tbody>{trace.hidden.map((value, index) => <tr key={index}><th scope="row">h{index + 1}</th><td>{fixed(value, 4)}</td><td>{fixed(model.output[candidate][index], 4)}</td><td>{fixed(value * model.output[candidate][index], 4)}</td></tr>)}</tbody></table></div></details></div><div><h4>The complete classroom corpus</h4><p>This word-level tokenizer splits lower-case words and full stops. Its fixed vocabulary has {TEXT_VOCAB.length} IDs: 12 output candidates and a context-only start marker. Modern language models commonly use more sophisticated subword tokenizers.</p><ul className="tl-corpus">{datasetGroups.map(group => <li key={group.sentence}><span>{group.sentence}</span><b>× {group.count}</b></li>)}</ul><p>Repeated sentences deliberately change observed frequencies. They are not independent discoveries.</p><p><strong>Held out from every update:</strong></p><ul className="tl-heldout">{TEXT_HELD_OUT_SENTENCES.map(sentence => <li key={sentence}>{sentence}</li>)}</ul><p>These whole sentences are untrained; many two-token fragments are familiar. Two sentences cannot estimate broad language competence.</p><label htmlFor={`${uid}-example`}>Inspect one actual training target</label><select id={`${uid}-example`} value={example} disabled={mode === 'generation'} onChange={event => inspectExample(Number(event.target.value))}>{TEXT_TRAINING_EXAMPLES.map((item, index) => <option key={index} value={index}>Sentence {item.sentence + 1}, position {item.position + 1}: {item.context.map(word).join(' ')} → {word(item.target)}</option>)}</select><p className="tl-example-note">{TEXT_TRAINING_EXAMPLES[example].context.some(id => id === 0) ? 'This early position uses explicit start padding. The main instrument now shows those IDs and the target it is learning.' : 'Selecting a target places its context and answer in the main instrument while you are training.'}</p></div></div><LossHistory history={training.history} /></details>
    <details className="tl-details tl-sources"><summary>Sources &amp; limits <span>What this model can teach +</span></summary><div><p>This is a small feedforward language model with two-token context, trained on authored sentences. It has learned embeddings and real gradients. It has no attention, transformer blocks, instruction tuning, pretrained knowledge or evidence of general language understanding. Its probabilities are next-token predictions, not truth or safety estimates. Nothing is sent to an AI service, and this session clears on reload.</p><a href="https://www.jmlr.org/papers/volume3/bengio03a/bengio03a.pdf" target="_blank" rel="noreferrer">Bengio et al. · A Neural Probabilistic Language Model (2003) ↗</a><p>Primary reference for jointly learning token representations and next-token probabilities with a feedforward neural network. Our smaller architecture and corpus are classroom choices, not a reproduction of its results.</p><a href="https://arxiv.org/html/1706.03762v7#S3.SS4" target="_blank" rel="noreferrer">Vaswani et al. · Embeddings and Softmax (2017), §3.4 ↗</a><p>Connects learned embeddings, output scores and next-token probabilities in the transformer architecture. This instrument omits that architecture; the workshop’s attention and transformer chapters continue the bridge.</p><a href="https://aclanthology.org/P16-1162.pdf" target="_blank" rel="noreferrer">Sennrich et al. · Subword Units (2016) ↗</a><p>Reference for why a real tokenizer may use subword pieces. The simple word splitter here does not implement BPE.</p></div></details>
    <p className="tl-local-note">Word-level model · local and bounded · {TEXT_VOCAB.length} token IDs · two-token context · {MAX_TEXT_UPDATES} updates per run · {MAX_GENERATED_TOKENS} generated tokens per sentence · no background training when paused.</p>
  </section>;
}

/** Both bars are computed by the real model for the labeled input; the final row retains all other mass. */
function PredictionComparison({ ids, before, after, beforeLabel, afterLabel }: { ids: number[]; before: number[]; after: number[]; beforeLabel: string; afterLabel: string }) {
  const rows = [...ids.map(id => ({ label: word(id), before: before[id], after: after[id], id })), { label: `other ${TEXT_VOCAB.length - 1 - ids.length}`, before: before.reduce((sum, value, id) => sum + (ids.includes(id) ? 0 : value), 0), after: after.reduce((sum, value, id) => sum + (ids.includes(id) ? 0 : value), 0), id: -1 }];
  return <div className="tl-comparison" aria-label="Next-token probabilities before and after"><div className="tl-comparison-key"><span>Next token</span><span><i/> {beforeLabel}</span><span><i/> {afterLabel}</span></div>{rows.map(row => <div className="tl-comparison-row" key={row.id} data-token-id={row.id} data-before={row.before} data-after={row.after}><strong>{row.label}</strong><div><div className="tl-comparison-track" aria-hidden="true"><i style={{width:`${row.before * 100}%`}}/></div><output aria-live="off" aria-label={`${row.label}, ${beforeLabel}`}>{percent(row.before)}</output></div><div><div className="tl-comparison-track" aria-hidden="true"><i style={{width:`${row.after * 100}%`}}/></div><output aria-live="off" aria-label={`${row.label}, ${afterLabel}`}>{percent(row.after)}</output></div></div>)}<small>Each column totals 100%. Bars show next-token probability.</small></div>;
}

function ProbabilityRows({ ids, probabilities, candidate, onSelect }: { ids: number[]; probabilities: number[]; candidate: number; onSelect: (id: number) => void }) {
  return <div className="tl-probabilities" role="group" aria-label="Inspect a possible next token">{ids.map(id => <button key={id} aria-pressed={candidate === id} onClick={() => onSelect(id)} aria-label={`Inspect next token ${word(id)}, ${percent(probabilities[id])}`}><span>{word(id)}</span><div aria-hidden="true"><i style={{ width: `${probabilities[id] * 100}%` }} /></div><output>{percent(probabilities[id])}</output></button>)}</div>;
}

function LossHistory({ history }: { history: TextTrainingState['history'] }) {
  const maximum = Math.max(1, ...history.flatMap(point => [point.training, point.heldOut]));
  const path = (key: 'training' | 'heldOut') => history.map((point, index) => `${index ? 'L' : 'M'}${45 + point.step / MAX_TEXT_UPDATES * 510},${166 - point[key] / maximum * 130}`).join(' ');
  return <figure className="tl-loss-history"><figcaption>Measured loss after each update batch · training <i /> · held out <i /></figcaption><svg viewBox="0 0 600 205" role="img" aria-label={`Loss history. ${history.length} measurements. Latest training loss ${fixed(history.at(-1)!.training)}, held-out loss ${fixed(history.at(-1)!.heldOut)}.`}><path d="M45 25V166H555" fill="none" stroke="#5f787b" /><path d={path('training')} fill="none" stroke="#8ed8cb" strokeWidth="2.5" /><path d={path('heldOut')} fill="none" stroke="#e3b56c" strokeWidth="2.5" /><text x="36" y="41" textAnchor="end">{fixed(maximum, 1)}</text><text x="36" y="170" textAnchor="end">0</text><text x="45" y="190">0 updates</text><text x="555" y="190" textAnchor="end">{MAX_TEXT_UPDATES} updates</text></svg></figure>;
}
