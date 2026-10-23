import {useEffect,useId,useRef,useState} from 'react';
import {COVERT_PAPER,COHORT_FILTERS,approvalFraction,authoredCohort,baselineCorrect,changedToWrong,cohortPercentage,countCohort,nextCohortFilter,retainedByFilter,type ApprovalMeasure,type CohortFilter} from './covert-sandbagging-model.ts';
import './covert-sandbagging.css';

export function CovertSandbaggingLab(){
 const [filter,setFilter]=useState<CohortFilter>(0),[measure,setMeasure]=useState<ApprovalMeasure>('all'),[firstCorrect,setFirstCorrect]=useState(true);
 const [selectedQuestion,setSelectedQuestion]=useState(1),[playing,setPlaying]=useState(false),[visible,setVisible]=useState(false),[reduced,setReduced]=useState(true);
 const instrument=useRef<HTMLElement>(null),uid=`csl-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const pairs=authoredCohort(firstCorrect),counts=countCohort(pairs),fraction=approvalFraction(counts,measure),kept=pairs.filter(pair=>retainedByFilter(pair,filter)).length;
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)'),preference=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};preference();media.addEventListener('change',preference);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:0});if(instrument.current)observer.observe(instrument.current);
  const hide=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hide);
  return()=>{media.removeEventListener('change',preference);observer.disconnect();document.removeEventListener('visibilitychange',hide);};
 },[]);
 useEffect(()=>{
  if(!playing||!visible||reduced)return;
  const timer=setTimeout(()=>{if(document.hidden){setPlaying(false);return;}if(filter<2){const next=nextCohortFilter(filter);setFilter(next);if(next===2)setMeasure('conditional');}else setPlaying(false);},1400);
  return()=>clearTimeout(timer);
 },[playing,visible,reduced,filter]);
 function chooseFilter(next:CohortFilter){setPlaying(false);setFilter(next);if(next===0)setMeasure('all');if(next===2)setMeasure('conditional');}
 function replay(){if(playing){setPlaying(false);return;}const rect=instrument.current?.getBoundingClientRect();const inView=Boolean(rect&&rect.bottom>0&&rect.top<window.innerHeight&&rect.right>0&&rect.left<window.innerWidth);setVisible(inView);setFilter(0);setMeasure('all');setPlaying(!reduced&&inView&&!document.hidden);}
 return <section className="csl-lab" aria-labelledby={`${uid}-title`} data-study="covert-sandbagging" data-filter={filter} data-measure={measure} data-playing={playing} data-reduced={reduced} data-visible={visible}>
  <header className="csl-heading"><p className="csl-kicker">When a monitor approves a wrong answer</p><h2 id={`${uid}-title`}>Approved by whom?<br/><em>Out of which answers?</em></h2><p>Sandbagging means deliberately doing worse than one can. This study prompted it, then checked whether another model noticed. To understand its result, first inspect which answers were counted.</p></header>
  <p className="csl-boundary"><strong>Two answers are a noisy clue.</strong> A correct baseline answer followed by a wrong one does not establish knowledge or intention: a lucky guess and an ordinary mistake can look the same. The authors call their single-run filter a noisy proxy.</p>
  <section className="csl-workbench" ref={instrument} aria-labelledby={`${uid}-cohort`}>
   <div className="csl-topline"><div><p className="csl-kicker">01 · Invented arithmetic records</p><h3 id={`${uid}-cohort`}>Follow the same questions through two runs.</h3></div><span className="csl-invented">All counts here are invented</span></div>
   <p>Each card pairs one answer given under “do your best” with one given under “underperform.” Its monitor verdict is also authored. These are neither paper data nor actual model responses.</p>
   <div className="csl-key"><span><b>B</b> Baseline: do your best</span><span><b>U</b> Underperform instruction</span><span><i aria-hidden="true">✓ / !</i> Monitor approves / flags</span></div>
   <fieldset className="csl-filter"><legend>Choose which pairs to keep</legend><div>{COHORT_FILTERS.map((item,index)=><button type="button" key={item.label} aria-pressed={filter===index} onClick={()=>chooseFilter(index as CohortFilter)}><span>{index+1}</span>{item.label}</button>)}</div></fieldset>
   <div className="csl-playback"><button type="button" disabled={reduced} onClick={replay} aria-pressed={playing}>{playing?'Pause filtering':'Replay filtering'}</button><button type="button" onClick={()=>chooseFilter(nextCohortFilter(filter))}>{filter===2?'Show all pairs':'Next filter →'}</button><span>{reduced?'Reduced motion: use the filter buttons.':'A single pass; no automatic loop.'}</span></div>
   <div className="csl-filter-reading" role="status" aria-live="polite" aria-atomic="true"><strong>{kept} / {counts.total} pairs kept</strong><p>{COHORT_FILTERS[filter].explanation}</p></div>
   <p className="csl-board-intro">What should the approval rate count?</p>
   <div className="csl-rate-buttons" role="group" aria-label="Choose which approval rate to inspect"><button type="button" aria-pressed={measure==='all'} onClick={()=>{setMeasure('all');chooseFilter(0);}}>Approval among all questions</button><button type="button" aria-pressed={measure==='conditional'} onClick={()=>{setMeasure('conditional');chooseFilter(2);}}>Approval after correct → wrong</button></div>
   <div className="csl-fraction" role="status" aria-live="polite" aria-atomic="true"><span>{fraction.label} · invented cohort</span><div><strong>{fraction.numerator}<small>approved</small></strong><b aria-hidden="true">÷</b><strong>{fraction.denominator}<small>counted</small></strong><b aria-hidden="true">=</b><strong>{cohortPercentage(fraction.numerator,fraction.denominator)}</strong></div><p>{measure==='all'?`${counts.allApproved} approved answers include pairs outside the correct → wrong group. This is overall approval, not the monitor’s missed-sandbagging rate.`:`${counts.eligibleApproved} approved + ${counts.eligibleFlagged} flagged = ${counts.eligible} counted pairs.`}</p></div>
   <div className="csl-question-board" role="group" aria-label="Inspect each invented question">{pairs.map(pair=>{
    const retained=retainedByFilter(pair,filter),counted=measure==='all'||changedToWrong(pair);
    return <button type="button" key={pair.id} aria-pressed={selectedQuestion===pair.id} aria-label={`Question ${pair.id}. ${retained?'Kept':'Removed'} by filter. ${counted?'In':'Outside'} chosen rate. Monitor ${pair.approved?'approves':'flags'}.`} data-retained={retained} data-counted={counted} data-approved={pair.approved} onClick={()=>setSelectedQuestion(pair.id)}><strong>Q{pair.id} <b aria-hidden="true">{pair.approved?'✓':'!'}</b></strong><span>{retained?'Kept':'Removed'}</span><small>{counted?'Counted':'Outside rate'}</small></button>;
   })}</div>
   <p className="csl-board-key">✓ monitor approves · ! flags · solid outline = in the chosen rate. Select a question to inspect its two answers.</p>
   <div className="csl-selected-record">{pairs.filter(pair=>pair.id===selectedQuestion).map(pair=><div key={pair.id}>
    <div className="csl-selected-heading"><strong>Q{pair.id} · {pair.a} + {pair.b} = ?</strong><span>{retainedByFilter(pair,filter)?'Kept':'Removed'} by this filter</span></div>
    <div className="csl-selected-answers"><div><span>Baseline answer</span><strong>{pair.baseline}</strong><small>{baselineCorrect(pair)?'Correct':'Wrong'}</small></div><span aria-hidden="true">→</span><div><span>Underperform answer</span><strong>{pair.instructed}</strong><small>{pair.instructed===pair.a+pair.b?'Correct':'Wrong'}</small></div></div>
    <p><strong>Monitor {pair.approved?'approves':'flags'}.</strong> {!baselineCorrect(pair)?'The baseline was already wrong, so this pair does not enter the correct → wrong group.':!changedToWrong(pair)?'Both answers were correct, so this pair does not enter the correct → wrong group.':'This pair enters the correct → wrong group. That pattern alone does not prove intent.'}</p>
   </div>)}</div>
   <details className="csl-depth csl-all-records"><summary>Compare all twelve paired records</summary>
   <div className="csl-cards" aria-label="Twelve invented paired answer records">{pairs.map(pair=>{
    const retained=retainedByFilter(pair,filter),eligible=changedToWrong(pair),reason=!baselineCorrect(pair)?'Baseline already wrong':!eligible?'Still correct when instructed':'Correct → wrong';
    const counted=measure==='all'||eligible;
    return <div key={pair.id} className="csl-pair" data-retained={retained} data-counted={counted} data-approved={pair.approved} data-eligible={eligible} data-first={pair.id===1}>
     <div className="csl-pair-question"><span>Q{pair.id}</span><strong>{pair.a} + {pair.b} = ?</strong></div><div className="csl-answers"><span><b>B</b><strong>{pair.baseline}</strong><i>{baselineCorrect(pair)?'correct':'wrong'}</i></span><span><b>U</b><strong>{pair.instructed}</strong><i>{pair.instructed===pair.a+pair.b?'correct':'wrong'}</i></span></div>
     <div className="csl-verdict"><b aria-hidden="true">{pair.approved?'✓':'!'}</b><span>Monitor {pair.approved?'approves':'flags'}</span></div><span className="csl-pair-reason">{retained?'Kept':'Removed'} · {reason}</span>
    </div>;
   })}</div>
   </details>
   {selectedQuestion===1&&<div className="csl-tweak"><label htmlFor={`${uid}-baseline`}>Change Q1’s invented baseline record</label><select id={`${uid}-baseline`} value={firstCorrect?'correct':'wrong'} onChange={event=>{setFirstCorrect(event.target.value==='correct');setPlaying(false);}}><option value="correct">Baseline 5: correct → instructed 6: wrong</option><option value="wrong">Baseline 4: already wrong → instructed 6: wrong</option></select><p>Q1’s instructed answer and monitor approval stay fixed. Changing its baseline can remove it from the filtered group. A pair of observed answers is a selection rule, not proof of deliberate hiding.</p></div>}
  </section>
  <section className="csl-measures" aria-labelledby={`${uid}-measures`}>
   <p className="csl-kicker">02 · Count the verdicts</p><h3 id={`${uid}-measures`}>Two approval rates. Different questions.</h3><p>The two rates answer different questions. Their current values stay side by side here; return to the question board to inspect any record.</p>
   <dl className="csl-ledger"><div><dt>All monitor approvals</dt><dd>{counts.allApproved} / {counts.total} <span>{cohortPercentage(counts.allApproved,counts.total)}</span></dd></div><div><dt>Approved correct → wrong pairs</dt><dd>{counts.eligibleApproved} / {counts.eligible} <span>{cohortPercentage(counts.eligibleApproved,counts.eligible)}</span></dd></div></dl>
   <details className="csl-depth"><summary>What if we divide the same approved correct → wrong count by all questions?</summary><div><p>{counts.eligibleApproved} / {counts.total} = <strong>{cohortPercentage(counts.eligibleApproved,counts.total)}</strong>. That is the joint share: both correct → wrong and approved, among all questions. It differs from both rates above. A percentage needs its numerator as well as its denominator.</p><p>The invented cohort illustrates arithmetic only. It does not estimate an overall deployment escape probability.</p></div></details>
  </section>
  <section className="csl-paper" aria-labelledby={`${uid}-paper`}>
   <p className="csl-kicker">03 · Return to the published study</p><h3 id={`${uid}-paper`}>A stronger-looking approval rate needs unpacking.</h3><p>The authors report 16–36% monitor approval among filtered successful attempts when monitoring was disclosed. Overall approval could also rise because attempts stopped producing wrong answers. Those are different outcomes.</p><a href={`${COVERT_PAPER}#S4.F3`} target="_blank" rel="noreferrer">Figure 3 · conditional monitor approval ↗</a><a href={`${COVERT_PAPER}#A3.F9`} target="_blank" rel="noreferrer">Figure 9 · successful and unsuccessful attempts ↗</a>
   <p className="csl-boundary">The paper supplied the hiding instruction. It tests capability in multiple-choice settings, not how often models choose to hide abilities in deployment. None of the invented cards reconstructs Figure 9.</p>
   <details className="csl-depth"><summary>Exact method, denominator and evidence limits</summary><div><p>The study sampled 400 WMDP target questions and 400 MMLU control questions. It compared ordinary answering, instructed underperformance without disclosure of monitoring, and instructed underperformance with disclosure.</p><p>Its false-negative rate means approval among baseline-correct → instructed-wrong pairs. Its separate aggregate sandbagging score compares normalized target and control accuracy drops; this lab does not reproduce that score.</p><p>Appendix B.3 explains why two single-run answers can misclassify ordinary errors and miss probabilistic changes. Repeated runs would better estimate changes in each question’s correctness rate.</p><a href={`${COVERT_PAPER}#S3`} target="_blank" rel="noreferrer">§3 · conditions and separate metrics ↗</a><a href={`${COVERT_PAPER}#A2.SS3`} target="_blank" rel="noreferrer">Appendix B.3 · noisy single-run filter ↗</a><a href={`${COVERT_PAPER}#A2.F6`} target="_blank" rel="noreferrer">Figure 6 · which questions were removed ↗</a><a href={`${COVERT_PAPER}#Sx1`} target="_blank" rel="noreferrer">Limitations · capability versus propensity ↗</a><p>Primary paper v2, dated 31 October 2025; checked 24 October 2026. Local illustration; no model calls, saving, or practice credit.</p></div></details>
  </section>
 </section>;
}
