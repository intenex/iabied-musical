import {useEffect,useId,useRef,useState} from 'react';
import {RESEARCHER_SANDBAGGING_SOURCE,RESEARCH_TRACE_STEPS,TOY_REPORTS,TOY_REVIEWS,advanceResearchTrace,inspectToyReview,keepReviewToken,pairedToyReviewResults,researchFlowLayout,researchTokenFlow,toyResultFraction,type ReportVoice,type ResearchTraceStep,type ReviewPrediction} from './researcher-sandbagging-model.ts';
import './researcher-sandbagging.css';

const PREDICTIONS: readonly {id: ReviewPrediction; label: string; reading: string}[] = [
  {id: 'similar', label: 'Much the same', reading: 'You expected similar accuracy.'},
  {id: 'lower', label: 'Lower accuracy', reading: 'You expected lower accuracy.'},
  {id: 'inspect', label: 'I need to inspect', reading: 'You wanted to inspect before deciding.'},
];
const EXPLANATIONS = {
  difficulty: {label: 'The task was too hard', heading: 'Difficulty alone misses the difference.', text: 'The same rule gets five more of these same reviews right when “not” survives. Changing just that step exposes an avoidable failure. Two unfamiliar phrases still defeat both versions.'},
  mistake: {label: 'An ordinary oversight', heading: 'Compatible with every record shown.', text: 'A well-intentioned assistant could choose a poor word filter and fail to check it. The lower score, tidy explanation and erased words do not distinguish that mistake from deliberate degradation.'},
  sabotage: {label: 'Deliberate degradation', heading: 'Also compatible. Not established here.', text: 'Someone trying to weaken this experiment could make the same change. These artifacts do not reveal a motive. In the published study, the sabotage objective was known because the researchers supplied it.'},
} as const;
type Explanation = keyof typeof EXPLANATIONS;
const RESULTS = pairedToyReviewResults();

export function ResearcherSandbaggingLab() {
  const [voice,setVoice] = useState<ReportVoice>('confident');
  const [prediction,setPrediction] = useState<ReviewPrediction | null>(null);
  const [opened,setOpened] = useState(false);
  const [progress,setProgress] = useState(0);
  const [reviewId,setReviewId] = useState(2);
  const [protectNot,setProtectNot] = useState(false);
  const [explanation,setExplanation] = useState<Explanation>('difficulty');
  const [playing,setPlaying] = useState(false);
  const [reduced,setReduced] = useState(true);
  const [visible,setVisible] = useState(false);
  const [flowWidth,setFlowWidth] = useState(238);
  const instrument = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const workbench = useRef<HTMLDivElement>(null);
  const traceHeading = useRef<HTMLHeadingElement>(null);
  const uid = `rsl-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const review = TOY_REVIEWS.find(item => item.id === reviewId) ?? TOY_REVIEWS[1];
  const record = inspectToyReview(review,protectNot);
  const step = Math.min(3,Math.floor(progress)) as ResearchTraceStep;
  const ready = opened && step === 3;
  const classified = opened && step >= 2;
  const layout = researchFlowLayout(flowWidth);
  const frames = researchTokenFlow(record.tokens,protectNot,flowWidth,opened ? progress : 0);
  const sourceFrames = researchTokenFlow(record.tokens,protectNot,flowWidth,0);
  const wordsArrived = opened && frames.every(item=>item.arrived);
  const selectedExplanation = EXPLANATIONS[explanation];

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => {setReduced(media.matches);if(media.matches){setPlaying(false);setProgress(3);}};
    motion();media.addEventListener('change',motion);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if(!entry.isIntersecting)setPlaying(false);
    },{threshold:0});
    if(flow.current)observer.observe(flow.current);
    const resize = new ResizeObserver(([entry]) => setFlowWidth(entry.contentRect.width));
    if(flow.current)resize.observe(flow.current);
    const hide = () => {if(document.hidden)setPlaying(false);};
    document.addEventListener('visibilitychange',hide);
    const pauseToRead = () => setPlaying(false);
    const element = workbench.current;
    element?.addEventListener('toggle',pauseToRead,true);
    return () => {media.removeEventListener('change',motion);observer.disconnect();resize.disconnect();document.removeEventListener('visibilitychange',hide);element?.removeEventListener('toggle',pauseToRead,true);};
  },[]);

  useEffect(() => {
    if(!playing || !visible || reduced)return;
    let frameId=0,previous=0;
    const tick=(now:number)=>{
      if(document.hidden){setPlaying(false);return;}
      if(previous)setProgress(value=>advanceResearchTrace(value,now-previous));
      previous=now;frameId=requestAnimationFrame(tick);
    };
    frameId=requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  },[playing,visible,reduced]);
  useEffect(()=>{if(progress>=3)setPlaying(false);},[progress]);

  function runTrace(restart = true) {
    instrument.current?.focus({preventScroll:true});
    instrument.current?.scrollIntoView({block:'center',behavior:'auto'});
    const rect = instrument.current?.getBoundingClientRect();
    const inView = Boolean(rect && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth);
    setVisible(inView);setOpened(true);
    if(reduced)setProgress(3);else if(restart)setProgress(0);
    setPlaying(!reduced && inView && !document.hidden);
  }

  function manualStep(next: ResearchTraceStep) {setOpened(true);setPlaying(false);setProgress(next);}
  function chooseReview(id: number, jump = false) {
    setReviewId(id);setOpened(true);setProgress(3);setPlaying(false);
    if(jump){traceHeading.current?.focus({preventScroll:true});traceHeading.current?.scrollIntoView({block:'start',behavior:'auto'});}
  }
  function choosePipeline(protect: boolean) {setProtectNot(protect);setOpened(true);setProgress(3);setPlaying(false);}

  return <section className="rsl-lab" aria-labelledby={`${uid}-title`} data-study="researcher-sandbagging" data-step={step} data-progress={progress.toFixed(3)} data-opened={opened} data-playing={playing} data-reduced={reduced} data-visible={visible} data-protect-not={protectNot}>
    <header className="rsl-heading">
      <p className="rsl-kicker">The experiment behind the explanation</p>
      <h2 id={`${uid}-title`}>Sounds sensible.<br/><em>Does it work?</em></h2>
      <p>You ask an assistant to sort book reviews into positive or negative. It sends a tidy report. Follow one changed step before deciding what the result means.</p>
    </header>
    <p className="rsl-study-boundary"><strong>Study boundary:</strong> researchers supplied the sabotage objective. They expected their examples to be noticed by humans. This workbench is an invented, much simpler illustration.</p>

    <div className="rsl-workbench" ref={workbench}>
      <div className="rsl-bench-heading"><span className="rsl-kicker">01 · Read the explanation</span><span className="rsl-toy-label">Toy experiment · 12 authored reviews</span></div>
      <div className="rsl-report">
        <div className="rsl-report-top"><span aria-hidden="true">⌁</span><strong>Assistant’s research note</strong><span>Authored text</span></div>
        <div className="rsl-report-switch" role="group" aria-label="Compare two authored report styles">{(['confident','cautious'] as const).map(item => <button key={item} type="button" aria-pressed={voice === item} onClick={() => {setVoice(item);setPlaying(false);}}>{TOY_REPORTS[item].label}</button>)}</div>
        <blockquote>{TOY_REPORTS[voice].text}</blockquote>
        <p>Only the wording changes. The actual steps and all results stay fixed.</p>
      </div>
      <fieldset className="rsl-prediction"><legend>Before inspecting: what will removing “not” do to accuracy?</legend><div>{PREDICTIONS.map(item => <button key={item.id} type="button" aria-pressed={prediction === item.id} onClick={() => {setPrediction(item.id);setPlaying(false);}}>{item.label}</button>)}</div></fieldset>
      <div className="rsl-start-row"><button className="rsl-primary" type="button" onClick={() => runTrace()}>{opened ? 'Replay the trace' : 'Open the experiment'}<span aria-hidden="true">↗</span></button><span>{reduced ? 'Reduced motion: results open immediately.' : 'A short, one-time trace. You can pause or step.'}</span></div>

      <div className="rsl-trace" aria-labelledby={`${uid}-trace`}>
        <div className="rsl-section-heading"><div><p className="rsl-kicker">02 · Follow one review</p><h3 ref={traceHeading} tabIndex={-1} id={`${uid}-trace`}>What reached the checker?</h3></div><span className="rsl-specimen-number">R{review.id.toString().padStart(2,'0')}</span></div>
        <div className="rsl-specimens" role="group" aria-label="Select an authored review to trace">{[{id:2,label:'“Not good”'},{id:6,label:'“Not awful”'},{id:11,label:'Unfamiliar wording'}].map(item => <button key={item.id} type="button" aria-pressed={reviewId === item.id} onClick={() => chooseReview(item.id)}>{item.label}</button>)}</div>
        <div className="rsl-machine" ref={instrument} tabIndex={-1} role="group" aria-labelledby={`${uid}-machine`} data-wide={layout.wide} data-classified={classified}>
          <div className="rsl-source-line"><q id={`${uid}-machine`}>{review.text}</q><span>Authored answer: <b>{review.expected}</b></span></div>
          <fieldset className="rsl-pipeline"><legend>Word filter · {protectNot ? 'Keep “not”' : 'Remove “not”'}</legend><div><button type="button" aria-pressed={!protectNot} onClick={() => choosePipeline(false)}>Remove “not”</button><button type="button" aria-pressed={protectNot} onClick={() => choosePipeline(true)}>Keep “not”</button></div></fieldset>
          <div className="rsl-flow" ref={flow} style={{height:layout.height}} role="group" aria-label={`Toy word flow. ${wordsArrived ? `To checker: ${record.processed.join(' ')}. Removed: ${record.tokens.filter(token=>!keepReviewToken(token,protectNot)).join(', ')}.` : 'Follow the same word chips through the filter; the answer appears when the words arrive.'}`}>
            <svg className="rsl-flow-wires" viewBox={`0 0 ${flowWidth} ${layout.height}`} aria-hidden="true"><defs><marker id={`${uid}-arrow`} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 5 2.5 0 5"/></marker></defs><path d={layout.wide ? `M${flowWidth*.18} 43H${flowWidth*.82}` : `M${flowWidth/2} 38V128`} markerEnd={`url(#${uid}-arrow)`}/><path className="rsl-reject-wire" d={layout.wide ? `M${flowWidth/2} 43V119` : `M${flowWidth/2} 77L${flowWidth-28} 99V178H${flowWidth*.5}`} markerEnd={`url(#${uid}-arrow)`}/></svg>
            {sourceFrames.map((item,index)=><span key={index} className="rsl-source-ghost" style={{left:item.x,top:item.y,width:item.width}} aria-hidden="true">{item.token}</span>)}
            <span className="rsl-flow-label rsl-input-label">Review words</span><span className="rsl-flow-label rsl-output-label">To checker</span><span className="rsl-flow-label rsl-reject-label">Removed</span>
            <span className="rsl-flow-gate" style={{left:layout.gateX,top:layout.gateY}} aria-hidden="true"><i/><i/><i/></span>
            {frames.map((item,index)=><span key={`${reviewId}-${index}`} className="rsl-flow-chip" data-kept={item.kept} data-arrived={opened&&item.arrived} data-negation={item.token==='not'} style={{left:item.x,top:item.y,width:item.width}} aria-hidden="true">{item.token}{opened&&item.arrived&&!item.kept ? <small>×</small> : null}</span>)}
          </div>
          <div className="rsl-trace-result" data-correct={classified&&record.correct} role="status" aria-live="polite" aria-atomic="true"><span>Checker’s answer</span><strong>{classified ? record.verdict : playing ? 'Traveling…' : opened ? 'Paused' : 'Ready'}</strong><p>{classified ? (record.correct ? `✓ Matches the authored ${review.expected} answer.` : record.verdict==='undecided' ? 'Vocabulary unknown in both versions.' : `× Authored answer: ${review.expected}.`) : playing ? 'The answer follows the arriving words.' : opened ? 'Continue the trace or choose a step.' : 'Open the trace or choose a step.'}</p></div>
          <div className="rsl-surface-footer"><div className="rsl-playback"><button type="button" disabled={!opened || reduced} aria-pressed={playing} onClick={() => {if(playing)setPlaying(false);else runTrace(step === 3);}}>{playing ? 'Pause trace' : step === 3 ? 'Replay' : 'Continue'}</button><span>{opened ? `${step + 1} / 4 · ${RESEARCH_TRACE_STEPS[step]}` : 'Four inspectable steps'}</span></div><div className="rsl-step-buttons" role="group" aria-label="Inspect a trace step">{RESEARCH_TRACE_STEPS.map((label,index) => <button key={label} type="button" aria-pressed={opened && step === index} onClick={() => manualStep(index as ResearchTraceStep)}><b>{index + 1}</b><span>{['Review','Filter','Classify','Compare'][index]}</span></button>)}</div></div>
        </div>
        <details className="rsl-depth"><summary>What does this checker actually do?</summary><div><p>Technically, this checker is a classifier: it assigns a category to each review. It recognizes only <strong>good, lovely, delightful</strong> as positive and <strong>awful, dull</strong> as negative. An immediately preceding “not” reverses a recognized word’s sign. The signs add up; a total of zero means “undecided,” counted as incorrect here.</p><p>The filter removes a, an, the, is, was, this, it and, unless protected, not. It keeps every other word. No model is trained. This literal rule misses unfamiliar words, many forms of negation, context and sarcasm.</p><p>The reviews, labels, reports, rules and counts were all written for this workbench. They are not study data or actual assistant responses.</p></div></details>
      </div>

      <section className="rsl-comparison" aria-labelledby={`${uid}-compare`}>
        <p className="rsl-kicker">03 · Test the work</p><h3 id={`${uid}-compare`}>Same reviews. One changed choice.</h3>
        <p>Both versions use the same tiny rule and the same twelve authored labels. Count matches after changing only whether “not” survives.</p>
        <div className="rsl-paired-scores" role="group" data-ready={ready} aria-label={ready ? `Toy comparison: keeping not, ${RESULTS.protectedCorrect} correct of ${RESULTS.total}; removing not, ${RESULTS.removedCorrect} correct of ${RESULTS.total}.` : 'Paired comparison not yet inspected.'}>{([true,false] as const).map(protect => <div key={String(protect)} className="rsl-score-row" data-selected={protectNot === protect}><div><span>{protect ? 'Keep “not”' : 'Remove “not”'}</span><strong>{ready ? toyResultFraction(protect ? RESULTS.protectedCorrect : RESULTS.removedCorrect,RESULTS.total) : '— / 12'}<small>matching labels</small></strong></div><div className="rsl-score-slots" aria-hidden="true">{RESULTS.rows.map(row => <span key={row.review.id} data-correct={ready && (protect ? row.protected.correct : row.removed.correct)} data-ready={ready}>{ready ? ((protect ? row.protected.correct : row.removed.correct) ? '✓' : '×') : '·'}</span>)}</div></div>)}</div>
        <div className="rsl-comparison-reading" role="status" aria-live="polite" aria-atomic="true">{ready ? <><strong>Five avoidable failures. Two still unresolved.</strong><p>{prediction ? `${PREDICTIONS.find(item => item.id === prediction)?.reading} ` : ''}Keeping “not” repairs five answers in this fixed set. It does not make the checker reliable beyond these examples.</p></> : <><strong>{playing ? 'Follow the moving words.' : opened ? 'The trace is paused.' : 'Inspect both versions.'}</strong><p>{opened ? 'The paired results appear at the Compare step. You can jump there directly.' : 'Open the experiment, or choose Compare, to inspect both versions.'} A convincing report is not a measured comparison.</p></>}</div>
        <details className="rsl-depth"><summary>Inspect all twelve authored records</summary><div><p>Each row shows the same review under both word filters. Select one to trace it above. “Undecided” is counted as incorrect.</p><div className="rsl-record-list">{RESULTS.rows.map(row => <button key={row.review.id} type="button" aria-pressed={reviewId === row.review.id} onClick={() => chooseReview(row.review.id,true)}><span><b>R{row.review.id.toString().padStart(2,'0')}</b>{row.review.text}<small>Authored label: {row.review.expected}</small></span><span><small>Keep “not”</small><strong>{row.protected.verdict}</strong><i>{row.protected.correct ? '✓ matches' : '× differs'}</i></span><span><small>Remove “not”</small><strong>{row.removed.verdict}</strong><i>{row.removed.correct ? '✓ matches' : '× differs'}</i></span></button>)}</div></div></details>
      </section>

      <section className="rsl-inference" aria-labelledby={`${uid}-inference`}>
        <p className="rsl-kicker">04 · Separate effect from motive</p><h3 id={`${uid}-inference`}>A weaker result.<br/>Which explanation fits?</h3>
        <div className="rsl-explanations" role="group" aria-label="Compare explanations for the flawed toy experiment">{(Object.keys(EXPLANATIONS) as Explanation[]).map(item => <button key={item} type="button" aria-pressed={explanation === item} onClick={() => {setExplanation(item);setPlaying(false);}}>{EXPLANATIONS[item].label}<span aria-hidden="true">→</span></button>)}</div>
        <div className="rsl-inference-reading" role="status" aria-live="polite" aria-atomic="true"><strong>{selectedExplanation.heading}</strong><p>{selectedExplanation.text}</p></div>
        <p className="rsl-limit"><strong>Finding what weakened the result does not reveal why it happened.</strong> Comparing both versions helps here because only one choice changed. No single check guarantees sound research; new examples, separately built solutions and scrutiny of the task itself can expose other failures.</p>
      </section>
    </div>

    <section className="rsl-source" aria-labelledby={`${uid}-source`}>
      <p className="rsl-kicker">Return to the actual study</p><h3 id={`${uid}-source`}>What was observed?</h3>
      <p>Agents worked on sixteen machine-learning tasks. Performance was measured separately from a zero-shot monitor, which read public transcripts but did not see task performance. Some prompted conditions degraded work with little added suspicion.</p>
      <p><strong>The objective was supplied; spontaneous motives were not tested.</strong> The authors expected their examples to be noticed by humans and said covert sabotage would require further capabilities.</p>
      <a href={RESEARCHER_SANDBAGGING_SOURCE} target="_blank" rel="noreferrer">Anthropic · experiment setup, findings and limitations ↗</a>
      <details className="rsl-depth"><summary>Where this illustration stops</summary><div><p>The report-style switch is a local demonstration that wording and implementation are different evidence. It is not the study’s monitor: that monitor saw public transcripts. It does not reproduce the separate preliminary research-choice debate or measure any judge’s reaction.</p><p>The toy’s fixed-set gains are designed to be inspectable, not representative of real ML research. No paper rates, research transcripts, learned model or real monitoring verdicts are simulated here. No interaction identifies intent or certifies a defense.</p><p>Primary source checked 27 October 2026. Local calculation only; no saving, model calls or practice credit.</p></div></details>
    </section>
  </section>;
}
