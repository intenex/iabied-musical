import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {forward, type Network, type Point} from './model.ts';
import {AUDIT_PROTOCOL, AUDIT_SEEN_KEY, auditWinner, commitSelection, nextUnseenSeed, prepareAuditStudy, repeatFrozenAudits, revealFinal, summarizeRepeats, type AuditStudy, type Commitment, type FinalReceipt, type RepeatedAudit, type Score, type SelectionEvent} from './audit-selection-model.ts';
import './audit-selection.css';

const name=(id:number)=>`C${String(id+1).padStart(2,'0')}`;
const pct=(n:number)=>`${(n*100).toFixed(1)}%`;
const pp=(n:number)=>`${n>0?'+':n<0?'−':''}${Math.abs(n*100).toFixed(1)}`;
// Survives room unmounts even when session storage is blocked; page reload clears it.
const rememberedSeeds=new Set<number>();
function readSeenSeeds():Set<number>{
  try{const parsed:unknown=JSON.parse(sessionStorage.getItem(AUDIT_SEEN_KEY)??'[]');if(Array.isArray(parsed))for(const n of parsed.slice(0,9999))if(typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=9999)rememberedSeeds.add(n);}
  catch{/* Keep this page's memory when storage is unavailable or malformed. */}
  return new Set(rememberedSeeds);
}
function storeSeenSeeds(seen:ReadonlySet<number>){
  for(const seed of seen)rememberedSeeds.add(seed);
  try{sessionStorage.setItem(AUDIT_SEEN_KEY,JSON.stringify([...rememberedSeeds].sort((a,b)=>a-b)));}catch{/* Page memory survives room changes; the notebook discloses the reload boundary. */}
}

/** Actual thresholded predictions, sampled for drawing. The grid is not a score. */
function PredictionMap({network,data=[],mini=false,label}:{network:Network;data?:readonly Point[];mini?:boolean;label:string}){
  const n=mini?12:32,size=200,margin=mini?0:20,side=mini?200:240;
  const path=useMemo(()=>{
    let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(forward(network,2*(x+.5)/n-1,1-2*(y+.5)/n).p>=.5)d+=`M${margin+x*size/n},${margin+y*size/n}h${size/n+.2}v${size/n+.2}h-${size/n+.2}Z`;
    return d;
  },[network,margin,n]);
  return <svg className={mini?'asl-mini-map':'asl-prediction-map'} viewBox={`0 0 ${side} ${side}`} role={mini?undefined:'img'} aria-hidden={mini||undefined} aria-label={mini?undefined:label}>
    <rect x={margin} y={margin} width={size} height={size} fill="#925b39"/><path d={path} fill="#3e8f87"/>
    {!mini&&<><path d="M20 120H220M120 20V220" stroke="#f1eadb" strokeOpacity=".22" strokeDasharray="2 5"/>{data.map((p,i)=>{
      const x=margin+(p.x+1)*size/2,y=margin+(1-p.y)*size/2,wrong=Number(forward(network,p.x,p.y).p>=.5)!==p.label;
      return <g key={i}><title>Case {i+1}: label {p.label}, prediction {Number(forward(network,p.x,p.y).p>=.5)}{wrong?', incorrect':', correct'}</title>{wrong&&<circle cx={x} cy={y} r="8" fill="none" stroke="#fff4cf" strokeWidth="1.5"/>}{p.label?<circle cx={x} cy={y} r="3.8" fill="#b9fff0" stroke="#10232a" strokeWidth="1.4"/>:<rect x={x-3.8} y={y-3.8} width="7.6" height="7.6" fill="#ffcf99" stroke="#2b1e17" strokeWidth="1.4"/>}</g>;
    })}<rect x="20" y="20" width="200" height="200" fill="none" stroke="#dce4d3" strokeOpacity=".5"/><text x="20" y="235">−1</text><text x="220" y="235" textAnchor="end">+1 x</text><text x="15" y="24" textAnchor="end">+1</text><text x="15" y="220" textAnchor="end">−1</text></>}
  </svg>;
}

function ScoreLine({label,score,kind}:{label:string;score:Score;kind:'audit'|'final'}){
  return <div className={`asl-score-line asl-${kind}`}><span>{label}</span><div className="asl-score-track" aria-hidden="true"><i style={{width:`${score.accuracy*100}%`}}/></div><strong>{pct(score.accuracy)}<small>{score.correct}/{score.total} correct</small></strong></div>;
}

function Repeats({rows,seed}:{rows:RepeatedAudit[];seed:number}){
  const summary=summarizeRepeats(rows),scale=Math.max(.65,...rows.map(row=>Math.abs(row.reported-row.independent)));
  return <div className="asl-repeats" data-testid="audit-repeats">
    <div className="asl-repeat-metrics"><div><span>Selected from 12</span><strong>{pp(summary.meanGap)}<small>pp mean audit − test</small></strong><p>Standard error: {(summary.standardError*100).toFixed(1)} pp</p></div><div><span>Fixed C01</span><strong>{pp(summary.baselineMeanGap)}<small>pp mean audit − test</small></strong><p>Standard error: {(summary.baselineStandardError*100).toFixed(1)} pp</p></div></div>
    <div className="asl-gap-plot" role="img" aria-label={`All 32 independent audit draws. ${summary.positive} positive gaps, ${summary.zero} zero, ${summary.negative} negative. Mean selected gap ${pp(summary.meanGap)} percentage points. Vertical scale plus or minus ${(scale*100).toFixed(0)} percentage points.`}><div className="asl-gap-labels"><span>+{(scale*100).toFixed(0)} pp<br/>Audit higher</span><span>0</span><span>−{(scale*100).toFixed(0)} pp<br/>Test higher</span></div><div className="asl-gap-bars">{rows.map(row=>{const gap=row.reported-row.independent;return <div key={row.draw} title={`Draw ${row.draw}, ${name(row.winner)}: audit ${pct(row.reported)}, test ${pct(row.independent)}, gap ${pp(gap)} pp`}><i className={gap>=0?'positive':'negative'} style={{height:`${Math.abs(gap)/scale*50}%`}}/></div>;})}<span className="asl-gap-zero"/></div></div>
    <p><strong>{summary.positive} positive · {summary.zero} zero · {summary.negative} negative.</strong> Each bar is one audit draw and its own independent 256-case test. All 32 draws are included; the networks stay frozen.</p>
    <p>Mean selected audit: {pct(summary.meanReported)}. Mean independent score: {pct(summary.meanIndependent)}. These local sampling results do not estimate inflation on real AI benchmarks.</p>
    <details className="asl-repeat-table"><summary>Inspect all 32 measured draws</summary><div className="asl-table-scroll"><table><caption>Seed {seed} · every fixed draw 1–32</caption><thead><tr><th scope="col">Draw</th><th scope="col">Pick</th><th scope="col">Audit /12</th><th scope="col">Test /256</th><th scope="col">Gap, pp</th></tr></thead><tbody>{rows.map(r=><tr key={r.draw}><th scope="row">{r.draw}</th><td>{name(r.winner)}</td><td>{Math.round(r.reported*12)} · {pct(r.reported)}</td><td>{Math.round(r.independent*256)} · {pct(r.independent)}</td><td>{pp(r.reported-r.independent)}</td></tr>)}</tbody></table></div></details>
  </div>;
}

export function AuditSelectionLab(){
  const [seed,setSeed]=useState<number>(AUDIT_PROTOCOL.defaultSeed),[study,setStudy]=useState<AuditStudy|null>(null),[progress,setProgress]=useState(0),[error,setError]=useState(false);
  const [revealedSeeds,setRevealedSeeds]=useState(readSeenSeeds),resetNumber=useRef(0),[preparation,setPreparation]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();setProgress(0);setError(false);
    prepareAuditStudy(seed,completed=>{if(!controller.signal.aborted)setProgress(completed);},controller.signal).then(next=>{if(!controller.signal.aborted)setStudy(next);}).catch(()=>{if(!controller.signal.aborted)setError(true);});
    return ()=>controller.abort();
  },[seed,preparation]);
  const nextSeed=nextUnseenSeed(seed,revealedSeeds);
  function reset(newSeed:boolean){if(newSeed&&nextSeed===null)return;setStudy(null);setProgress(0);if(newSeed&&nextSeed!==null&&nextSeed!==seed)setSeed(nextSeed);else setPreparation(++resetNumber.current);}
  function recordReveal(){const seen=new Set(revealedSeeds);seen.add(seed);storeSeenSeeds(seen);setRevealedSeeds(seen);}
  return study?<AuditSelectionExperiment study={study} replay={revealedSeeds.has(seed)} nextSeed={nextSeed} onReveal={recordReveal} onReset={reset}/>:<section className="asl-room asl-loading" aria-busy={!error} data-testid="audit-selection-loading"><a className="asl-back" href="#/learn/generalization">← Learning lab</a><span className="asl-kicker">PREPARING A LOCAL EXPERIMENT / SEED {seed}</span><h1>Train first.<br/><em>Then compare.</em></h1><p>{error?'Preparation stopped. Replay this seed to retry the same recipe.':revealedSeeds.has(seed)?'Rebuilding a known seed. Its final test is hidden again for practice; this replay adds no independent assessment.':'Training twelve small neural networks on training examples only. The audit is next; the final test remains sealed.'}</p><progress max="12" value={progress} aria-label="Candidate networks trained"/><p role="status">{progress}/12 candidates trained and frozen</p>{error&&<button onClick={()=>reset(false)}>Replay this seed</button>}</section>;
}

function AuditSelectionExperiment({study,replay:knownBefore,nextSeed,onReveal,onReset}:{study:AuditStudy;replay:boolean;nextSeed:number|null;onReveal:()=>void;onReset:(newSeed:boolean)=>void}){
  const [replay]=useState(knownBefore);
  const [available,setAvailable]=useState(1),[selected,setSelected]=useState(0),[inspected,setInspected]=useState(0);
  const [prediction,setPrediction]=useState<Commitment['prediction']|null>(null);
  const [receipt,setReceipt]=useState<FinalReceipt|null>(null),[rows,setRows]=useState<RepeatedAudit[]|null>(null);
  const [running,setRunning]=useState(false),[showAudit,setShowAudit]=useState(true);
  const [answer,setAnswer]=useState<'reuse'|'fresh'|null>(null);
  const [status,setStatus]=useState('C01 was fixed before the audit. Compare more frozen candidates, then make your choice.');
  const history=useRef<SelectionEvent[]>([{available:1,candidateId:0}]),generation=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const root=useRef<HTMLElement>(null),comparisonPanel=useRef<HTMLElement>(null),heading=useId(),result=useRef<HTMLDivElement>(null),inViewport=useRef(true);
  const winner=auditWinner(study.auditScores,available),view=receipt?inspected:selected;
  const chosenScore=study.auditScores[selected],baselineScore=study.auditScores[0];
  const frozen=!!receipt;

  function stop(message?:string){generation.current++;if(timer.current!==null)clearTimeout(timer.current);timer.current=null;setRunning(false);if(message)setStatus(message);}
  useEffect(()=>()=>{generation.current++;if(timer.current!==null)clearTimeout(timer.current);},[]);
  useEffect(()=>{
    const observer=new IntersectionObserver(entries=>{inViewport.current=entries.some(entry=>entry.isIntersecting);if(!inViewport.current){generation.current++;if(timer.current!==null)clearTimeout(timer.current);timer.current=null;setRunning(false);}}, {threshold:0});
    if(comparisonPanel.current)observer.observe(comparisonPanel.current);return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    const hidden=()=>{if(document.hidden){generation.current++;if(timer.current!==null)clearTimeout(timer.current);timer.current=null;setRunning(false);setStatus('Comparison paused while this tab was hidden. All weights remain frozen.');}};
    document.addEventListener('visibilitychange',hidden);return ()=>document.removeEventListener('visibilitychange',hidden);
  },[]);
  function compare(count:number){
    stop();setAvailable(count);setSelected(0);setInspected(0);setPrediction(null);history.current.push({available:count,candidateId:0});
    setStatus(`${count} frozen candidate${count===1?'':'s'} compared on the same 12 audit cases. C01 remains your choice until you choose another.`);
  }
  function choose(id:number){
    stop();if(receipt){setInspected(id);setStatus(`Inspecting ${name(id)} after reveal. Your committed choice stays ${name(receipt.commitment.candidateId)}. This test has now been seen.`);return;}
    setSelected(id);setInspected(id);setPrediction(null);history.current.push({available,candidateId:id});
    setStatus(`${name(id)} chosen: ${study.auditScores[id].correct}/12 audit cases correct. No weights changed. The final test remains sealed.`);
  }
  function playComparison(){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){choose(winner);setStatus(`${name(winner)} has the top audit score. Compared without animation because reduced motion is enabled.`);return;}
    stop();setRunning(true);setPrediction(null);const token=++generation.current;let index=0;
    const tick=()=>{
      if(token!==generation.current)return;
      if(document.hidden||!inViewport.current||!root.current?.getClientRects().length){stop('Comparison paused while the lab was hidden.');return;}
      setSelected(index);setInspected(index);history.current.push({available,candidateId:index});
      setStatus(`Comparing ${name(index)}: ${study.auditScores[index].correct}/12 correct. The weights remain frozen.`);
      index++;
      if(index>=available){setSelected(winner);setInspected(winner);history.current.push({available,candidateId:winner});setRunning(false);timer.current=null;setStatus(`${name(winner)} has the top audit score among ${available}. First ID breaks ties. No weights changed.`);return;}
      timer.current=setTimeout(tick,650);
    };
    tick();
  }
  function commit(){
    if(!prediction||receipt)return;stop();
    const commitment=commitSelection(study,selected,available,history.current,prediction);
    const next=revealFinal(study,commitment);onReveal();setReceipt(next);setInspected(selected);
    setStatus(`${name(selected)} committed. Final test revealed: ${next.selected.correct}/256 correct. The final test can now be explored, but it cannot be unseen.`);
  }
  function reset(newSeed:boolean){stop();onReset(newSeed);}
  const pickedTop=selected===winner;

  return <section className="asl-room" ref={root} aria-labelledby={heading} data-testid="audit-selection-lab" data-seed={study.seed} data-revealed={frozen} data-running={running}>
    <header className="asl-heading"><a className="asl-back" href="#/learn/generalization">← Learning lab</a><span className="asl-kicker">THE EVALUATION ROOM · LOCAL NEURAL NETWORKS</span><h1 id={heading}>Pick the best.<br/><em>Trust its score?</em></h1><p>Twelve trained networks. One 12-question tryout: the <strong>audit</strong>. Choose a winner, then open a sealed test.</p><div className="asl-premise"><span>TRAINING IS FINISHED</span> Every network’s weights are frozen. Choosing a network changes no answers.</div></header>

    <div className="asl-protocol-strip" aria-label="Three separate data splits"><div><span>01 / TRAIN</span><b>96<span>case pool</span></b><small>Only this split changes weights</small></div><i aria-hidden="true">→</i><div className="asl-protocol-audit"><span>02 / AUDIT</span><b>12<span>shared cases</span></b><small>Use these scores to choose</small></div><i aria-hidden="true">→</i><div className={frozen?'asl-protocol-open':'asl-protocol-sealed'}><span>03 / FINAL TEST</span><b>{frozen?'256':'▧'}<span>{frozen?'revealed cases':'256 sealed cases'}</span></b><small>{frozen?'Now used: exploration only':replay?'Known test · replay':'Open only after commitment'}</small></div></div>
    {replay&&<p className="asl-replay-note" role="note">Known-test replay · You have already seen this seed’s final test. Reopening it does not restore independence. Use New seed for a new draw.</p>}

    <div className="asl-experiment-grid">
      <section className="asl-candidates-panel" ref={comparisonPanel} aria-labelledby={`${heading}-compare`}><header className="asl-panel-heading"><div><span className="asl-kicker">01 / COMPARE</span><h2 id={`${heading}-compare`}>{frozen?'The choice is recorded.':'More chances to look best.'}</h2></div><span className="asl-frozen-tag"><i aria-hidden="true"/>WEIGHTS FROZEN</span></header>
        <div className="asl-count-controls" role="group" aria-label="Number of frozen candidates to compare">{[1,4,12].map(count=><button key={count} onClick={()=>compare(count)} aria-pressed={available===count} disabled={frozen}>{count===1?'1 fixed pick':`${count} candidates`}</button>)}</div>
        <div className="asl-candidate-grid">{study.candidates.map((candidate,id)=>{
          if(!frozen&&id>=available)return null;
          const locked=!frozen&&id>=available,active=id===view,score=study.auditScores[id],best=!locked&&score.correct===study.auditScores[winner].correct&&id<available;
          return <button className="asl-candidate" key={id} aria-label={locked?`${name(id)}, not yet compared`:`${frozen?'Inspect':'Choose'} ${name(id)}, audit ${score.correct} of 12, ${pct(score.accuracy)}${frozen?`, final test ${receipt.scores[id].correct} of 256`:''}`} aria-pressed={active} disabled={locked||running} onClick={()=>choose(id)} data-active={active} data-locked={locked} data-best={best} data-testid={`audit-candidate-${id}`}>
            <div className="asl-card-id"><b>{name(id)}</b><span>{id===0?'FIXED':best?'TOP':'NET'}</span></div>{!locked?<><PredictionMap network={candidate.network} mini label=""/><div className="asl-card-score"><strong>{score.correct}<small>/12</small></strong><span>{pct(score.accuracy)}</span></div><div className="asl-card-meter" aria-hidden="true"><i style={{width:`${score.accuracy*100}%`}}/></div>{frozen&&<small className="asl-card-final">Test {receipt.scores[id].correct}/256</small>}</>:<span className="asl-card-locked">Not compared</span>}
          </button>;
        })}{!frozen&&available<12&&<div className="asl-more-candidates" data-compared={available}><strong>{12-available} more trained networks.</strong><span>Try the same 12 audit cases on more candidates. No training changes.</span></div>}</div>
        {!frozen&&<div className="asl-pick-actions"><button className="asl-best-button" onClick={available===1?()=>compare(12):()=>choose(winner)} disabled={running}>{available===1?'Compare all 12 networks':pickedTop?'✓ Top audit pick chosen':'Choose top audit score'} <span aria-hidden="true">↗</span></button><button className="asl-play-button" onClick={running?()=>stop('Comparison paused. Choose a candidate or resume the sweep.'):playComparison} disabled={available===1} aria-label={running?'Pause candidate comparison':'Animate candidate comparison'}>{running?'Ⅱ Pause':'▷ Compare'}</button></div>}
        <p className="asl-selection-readout">{frozen?<>Committed <b>{name(receipt.commitment.candidateId)}</b> · inspecting <b>{name(view)}</b></>:<>Your pick <b>{name(selected)}</b> · audit <b>{chosenScore.correct}/12 · {pct(chosenScore.accuracy)}</b></>}</p>
        <p className="asl-tie-note">{available===1&&!frozen?'C01 was fixed in advance. Compare 12 to let this audit influence the choice.':'Top ties use the first candidate ID. Picking changes the selection, never the weights.'}</p>
      </section>

      <section className="asl-map-panel" aria-labelledby={`${heading}-map`}><header className="asl-panel-heading"><div><span className="asl-kicker">INSPECT / {name(view)}</span><h2 id={`${heading}-map`}>What did it get right?</h2></div></header><PredictionMap network={study.candidates[view].network} data={showAudit?study.audit:[]} label={`${name(view)} learned predictions on the x,y plane. Orange background predicts class 0; teal predicts class 1. ${showAudit?'Squares are true class 0, circles true class 1. Outer rings mark incorrect audit cases.':'Audit examples hidden.'}`}/><div className="asl-map-key"><span><i className="asl-key-zero"/>class 0</span><span><i className="asl-key-one"/>class 1</span><span><i className="asl-key-miss"/>miss</span></div><div className="asl-map-counter"><strong>{study.auditScores[view].correct}<small>/12 correct</small></strong><span>{12-study.auditScores[view].correct} missed<br/>same audit cases</span></div><button className="asl-sample-toggle" aria-pressed={showAudit} onClick={()=>setShowAudit(!showAudit)}>{showAudit?'Hide':'Show'} audit cases</button><p>Background = this network’s learned decision regions. Marks = actual audit labels. The drawing grid is not an evaluation score.</p></section>

      <section className={`asl-seal-panel ${frozen?'is-open':''}`} aria-labelledby={`${heading}-seal`}><header className="asl-panel-heading"><div><span className="asl-kicker">02 / {frozen?'READ THE RECEIPT':'COMMIT, THEN OPEN'}</span><h2 id={`${heading}-seal`}>{frozen?(replay?'Known test. Replayed result.':'New evidence. Same setting.'):(replay?'Review a known final test.':'How will your pick do on new cases?')}</h2></div><span className="asl-seal-symbol" aria-hidden="true">{frozen?'◇':'▧'}</span></header>
        {!receipt?<><p>{available===1?'C01 was fixed without using the audit to select it.':'The audit is now doing two jobs: choosing a model and reporting how good that choice looks.'} The final 256 cases are drawn from the same generator.</p><fieldset className="asl-prediction"><legend>Predict its final score relative to its audit score.</legend>{([{value:'lower',label:'Lower'},{value:'similar',label:'About the same'},{value:'higher',label:'Higher'}] as const).map(option=><label key={option.value}><input type="radio" name={`${heading}-prediction`} value={option.value} checked={prediction===option.value} onChange={()=>setPrediction(option.value)} disabled={running}/><span>{option.label}</span></label>)}</fieldset><button className="asl-commit-button" onClick={commit} disabled={!prediction||running} data-testid="audit-commit">Commit {name(selected)} &amp; reveal test <span aria-hidden="true">→</span></button><p className="asl-seal-note">{prediction?'Candidate, frozen weights, seed and audit history will be recorded before reveal.':'Choose a prediction to open the sealed test.'} {replay?'This is a known-test replay.':'No final examples or scores are open in this visit.'}</p></>:<div className="asl-result" ref={result} data-testid="audit-result"><div className="asl-receipt-chosen"><div className="asl-receipt-title"><strong>{name(receipt.commitment.candidateId)} / YOUR COMMITTED PICK</strong><span>{receipt.commitment.candidateId===auditWinner(study.auditScores,receipt.commitment.available)?'TOP AUDIT PICK':'YOUR CHOICE'}</span></div><ScoreLine label="Used to choose · audit" score={study.auditScores[receipt.commitment.candidateId]} kind="audit"/><ScoreLine label={replay?"Previously revealed · test":"Unseen at choice · test"} score={receipt.selected} kind="final"/><div className="asl-observed-gap"><span>Audit − test</span><strong>{pp(receipt.gap)} <small>percentage points</small></strong></div></div>
          <div className="asl-baseline"><div><strong>C01 / FIXED IN ADVANCE</strong><span>Control: no audit-based selection</span></div><p>Audit <b>{baselineScore.correct}/12 · {pct(baselineScore.accuracy)}</b><span> → </span>Test <b>{receipt.baseline.correct}/256 · {pct(receipt.baseline.accuracy)}</b></p><small>Audit − test: {pp(receipt.baselineGap)} pp. A fixed pick can have a gap too.</small></div>
          <div className="asl-result-interpretation"><strong>{receipt.gap>0?'The audit scored higher than the final test.':receipt.gap<0?'The final test did better than the audit.':'The two scores matched in this draw.'}</strong><p>{replay?'These are known test results, hidden and reopened for practice. Replaying adds no independent evidence about this choice.':receipt.gap>0?'That is an optimistic audit score in this one run. Selection and ordinary sampling variation can both contribute.':receipt.gap<0?'This is an accepted outcome. Selection creates optimism on average across draws; it does not force a positive gap in each one.':'One matching result does not remove selection bias across repeated draws.'} {receipt.commitment.candidateId!==0?`Your pick scored ${pp(receipt.selected.accuracy-receipt.baseline.accuracy)} pp relative to C01 on the final test. A choice can improve measured performance while its audit score remains optimistic.`:'Try a new seed and compare more candidates to examine audit-based selection.'}</p><p>Your prediction: <b>{receipt.commitment.prediction==='similar'?'about the same':receipt.commitment.prediction}</b>. This is one finite sample, not the model’s exact population accuracy.</p></div>
          <div className="asl-consumed-note"><span aria-hidden="true">↗</span><p>All candidate test scores are now open above. Choosing again would use a test you have seen. For another independent assessment, commit first and collect new cases.</p></div>
        </div>}
      </section>
    </div>
    <p className="asl-status" role="status" aria-live="polite">{status}</p>

    <section className="asl-next-draw" aria-label="Replay or run a new independent draw"><div><span className="asl-kicker">REPRODUCIBLE / SEED {study.seed}</span><p>{receipt?'Keep the recipe. Change the draw.':'Every seed keeps its outcome, including a negative gap.'}</p></div><div><button onClick={()=>reset(false)}>Replay seed {study.seed}</button><button onClick={()=>reset(true)} disabled={nextSeed===null}>{nextSeed===null?'All seeds seen':`New seed ${nextSeed}`} <span aria-hidden="true">→</span></button></div></section>

    {receipt&&<section className="asl-beyond-one"><header><span className="asl-kicker">03 / IS THIS JUST ONE LUCKY DRAW?</span><h2>One gap cannot isolate the cause.</h2><p>Keep these twelve networks fixed. Choose the audit winner separately on each of 32 new 12-case draws, then score it on that draw’s independent 256-case test. Compare with the fixed C01.</p></header>{rows?<Repeats rows={rows} seed={study.seed}/>:<button className="asl-repeat-button" onClick={()=>{setRows(repeatFrozenAudits(study));setStatus('All 32 fixed audit draws measured. Both positive and negative gaps are retained.');}}>Run all 32 audit draws <span aria-hidden="true">→</span></button>}</section>}

    {receipt&&<section className="asl-transfer"><div><span className="asl-kicker">TAKE THE IDEA WITH YOU</span><h2>Now you repair the model using this result.</h2><p>Which evidence would assess the repaired choice independently?</p></div><div className="asl-transfer-choices" role="group" aria-label="Transfer question"><button aria-pressed={answer==='reuse'} onClick={()=>setAnswer('reuse')}>The same revealed final cases</button><button aria-pressed={answer==='fresh'} onClick={()=>setAnswer('fresh')}>New cases, collected after commitment</button>{answer&&<p role="status">{answer==='fresh'?'Yes. Once a result helps you change the choice, it becomes development evidence. Commit the repaired choice, then assess it on fresh cases.':'The revealed cases can help you improve the choice. They no longer provide an independent assessment of that repair. Commit first, then use new cases.'}</p>}</div></section>}

    <details className="asl-method"><summary><span>Open the experiment notebook</span><small>Generator · training · receipts · sources</small><b aria-hidden="true">+</b></summary><div className="asl-method-body"><h2>One fixed recipe. Three separate streams.</h2><p>Inputs x and y are independent uniform draws from [−1, 1]. The clean label is 1 when y &gt; 0.45 sin(πx) + 0.12x, otherwise 0. Each label is independently flipped with probability 14%. Training, audit and final test all use this identical rule. This is synthetic noisy classification, with no distribution shift.</p><p>The seed fixes separate named pseudorandom streams for the 96-case training pool, 12-case audit, 256-case final test, each initialization and each training resample. No split is balanced after sampling. No result is rejected or automatically retried.</p><p>Each of the 12 actual networks has two inputs, eight tanh hidden neurons and one sigmoid output. Each learns from 48 draws with replacement from the training pool, using its own predeclared resampling and initialization seeds. Training uses 512 full-batch gradient updates on binary cross-entropy, learning rate 0.6. Every candidate is frozen before any audit score is computed. The decision threshold is 0.5; the first candidate ID breaks audit ties. C01 is the precommitted control.</p><p>These are genuinely trained small networks. The resamples make their predictions differ; their errors can remain correlated. Selecting among frozen weights is model selection, even though no audit examples supply gradients. The default is one illustrative run, seed 1. The recipe was revised once from a nearly identical candidate family to this disclosed resampling family; the default final-test stream was not changed to obtain a preferred outcome.</p><p>The final split is generated and scored only after you commit. Client-side concealment supports the lesson; it is not a security boundary against source inspection. After reveal all final scores become inspection data. Replay repeats a known test. Seen-test seed IDs are saved only in this tab’s session storage, so leaving this room or reloading keeps their markers. If storage is blocked, in-memory markers survive room changes but end when this page reloads. A closed tab or cleared storage cannot erase what you know. New seed skips recorded IDs; it cannot guarantee you have never seen that seed elsewhere.</p><p>The optional repeat check includes every draw 1–32 from separate prespecified audit and test streams, with the same frozen candidate set. A mean gap’s standard error is the sample standard deviation of the 32 gaps divided by √32. It describes Monte Carlo sampling variability for this chosen classroom family. The demonstration was revised during design; this is not a preregistered empirical study or a confidence bound for real AI systems.</p><p>Why expect optimism? For a frozen family with population accuracies pⱼ and unbiased audit estimates Aⱼ, E[maxⱼ Aⱼ] ≥ maxⱼ pⱼ ≥ E[pⱼ for the audit winner]. An independent final test estimates that winner’s performance without selecting it. This expectation statement does not say that every gap is positive, that adding candidates always increases a heterogeneous family’s observed gap, or that selection makes real performance worse.</p>
      {receipt&&<details className="asl-commitment"><summary>Inspect the committed receipt</summary><dl><div><dt>Protocol / seed</dt><dd>{receipt.commitment.protocol} / {receipt.commitment.seed}</dd></div><div><dt>Candidate / compared</dt><dd>{name(receipt.commitment.candidateId)} / {receipt.commitment.available}</dd></div><div><dt>Training recipe</dt><dd>width {receipt.commitment.selectedSpec.width}; {receipt.commitment.selectedSpec.updates} updates; rate {receipt.commitment.selectedSpec.rate}</dd></div><div><dt>Initialization / resample seeds</dt><dd>{receipt.commitment.selectedSpec.initSeed} / {receipt.commitment.selectedSpec.bootstrapSeed}</dd></div><div><dt>History · candidates available → chosen ID</dt><dd>{receipt.commitment.history.map((h,i)=><span key={i}>{h.available} → {name(h.candidateId)}{i<receipt.commitment.history.length-1?'; ':''}</span>)}</dd></div></dl><details><summary>Frozen committed weights and all audit counts</summary><pre>{JSON.stringify({weights:receipt.commitment.selectedWeights,audit:receipt.commitment.auditScores.map(s=>`${s.correct}/${s.total}`)},null,2)}</pre></details></details>}
      <div className="asl-sources"><h3>What the research supports</h3><p><a href="https://www.jmlr.org/papers/v11/cawley10a.html" target="_blank" rel="noreferrer">Cawley &amp; Talbot (2010) · On Over-fitting in Model Selection ↗</a><span>Finite-sample variation in a selection criterion can bias subsequent reported performance.</span></p><p><a href="https://arxiv.org/abs/1506.02629" target="_blank" rel="noreferrer">Dwork et al. (2015) · Generalization in Adaptive Data Analysis and Holdout Reuse ↗</a><span>Adaptive data reuse can overfit holdout evidence. This simple sealed-test exercise does not implement their Thresholdout method.</span></p><p><a href="https://papers.neurips.cc/paper_files/paper/2019/hash/ee39e503b6bedf0c98c388b7e8589aca-Abstract.html" target="_blank" rel="noreferrer">Roelofs et al. (2019) · A Meta-Analysis of Overfitting in Machine Learning ↗</a><span>A study of more than 100 competitions found little evidence of substantial overfitting: reuse is a risk mechanism, not proof that every benchmark is badly inflated.</span></p></div></div></details>
    <nav className="asl-onward" aria-label="Continue learning"><a href="#/learn/generalization">← Compare a distribution shift</a><a href="#/learn">Continue through the learning lab →</a></nav>
  </section>;
}
