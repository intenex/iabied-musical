import {useId,useRef,useState,type CSSProperties} from 'react';
import {inspectSortingStudent,runWeakSupervisionExperiment,sortingAnswer,sortingPositions,weakSortingLabel,WEAK_SORT_TRAIN_COUNT,WEAK_SORT_TEST_COUNT,WEAK_SORT_UPDATES,WEAK_SORT_STEP,WEAK_SORT_PENALTY,WEAK_SUPERVISION_PAPER,WEAK_VISION_RESULTS,type SortingLabel,type WeakErrorPattern,type WeakSupervisionExperiment} from './weak-supervision-model.ts';
import './weak-supervision.css';

const labelName=(label:SortingLabel)=>label===0?'A':'B';
const PATTERNS:readonly {id:WeakErrorPattern;name:string;detail:string}[]=[
 {id:'scattered',name:'Scattered mistakes',detail:'The wrong labels alternate across the strip. One cutoff cannot copy them all.'},
 {id:'cutoff',name:'One wrong cutoff',detail:'The wrong labels form a simple rule: the weak label switches to B too far to the right.'},
];
const TEST_POSITIONS=sortingPositions(WEAK_SORT_TEST_COUNT);

function SortingStrip({values,selected,cutoff,kind}:{values:readonly SortingLabel[]|null;selected:number;cutoff?:number|null;kind:string}){
 return <div className="ws-strip" style={{'--ws-selected':`${(selected+.5)/WEAK_SORT_TEST_COUNT*100}%`,'--ws-cutoff':`${((cutoff??0)+1)*50}%`} as CSSProperties}>
  <svg viewBox="0 0 640 30" preserveAspectRatio="none" role="img" aria-label={values?`${kind}. Each cell is one test position, in left-to-right order. A is blue and B is amber. The selected position is ${selected+1}.`:`${kind}. No fitted predictions yet.`}>
   {values?values.map((value,i)=><rect key={i} x={i*4} width="4" height="30" className={value===0?'ws-class-a':'ws-class-b'}/>):<rect width="640" height="30" className="ws-empty"/>}
  </svg>
  {cutoff!==undefined&&cutoff!==null&&cutoff>=-1&&cutoff<=1&&<span className="ws-boundary" aria-hidden="true"/>}
  <span className="ws-position" aria-hidden="true"/>
 </div>;
}

/** Actual local fitting, with primary-paper data kept in a separate optional panel. */
export function WeakSupervisionLab(){
 const [pattern,setPattern]=useState<WeakErrorPattern>('scattered'),[experiment,setExperiment]=useState<WeakSupervisionExperiment|null>(null),[selected,setSelected]=useState(97),[vision,setVision]=useState(0),[error,setError]=useState('');
 const outcomeRef=useRef<HTMLDivElement>(null);
 const uid=`ws-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const result=experiment?inspectSortingStudent(experiment.students[pattern],pattern):null;
 const point=result?.points[selected],x=TEST_POSITIONS[selected],answer=sortingAnswer(x),weak=weakSortingLabel(x,pattern);
 const weakLabels=TEST_POSITIONS.map(value=>weakSortingLabel(value,pattern));
 const weakCorrect=weakLabels.filter((value,i)=>value===sortingAnswer(TEST_POSITIONS[i])).length;
 const weakPercent=(weakCorrect/TEST_POSITIONS.length*100).toFixed(0);
 const paper=WEAK_VISION_RESULTS[vision];
 const ceiling=experiment?inspectSortingStudent(experiment.ceiling,pattern).studentCorrect:null;
 const pgr=result&&ceiling!==null?(result.studentCorrect-result.weakCorrect)/(ceiling-result.weakCorrect)*100:null;
 function train(){try{setExperiment(runWeakSupervisionExperiment());setError('');requestAnimationFrame(()=>{outcomeRef.current?.focus({preventScroll:true});outcomeRef.current?.scrollIntoView({block:'nearest',behavior:'instant'});});}catch{setError('The numerical check stopped this fit. Reset and try again.');}}
 function reset(){setPattern('scattered');setExperiment(null);setSelected(97);setVision(0);setError('');}
 return <section className="ws-lab" aria-labelledby={`${uid}-title`} data-study="weak-to-strong" data-pattern={pattern} data-trained={!!experiment}>
  <header className="ws-heading"><p className="ws-kicker">Local learning experiment</p><h2 id={`${uid}-title`}>Same score.<br/><em>Different mistakes.</em></h2><p>Can a student do better than the answers it learns from? Change where the weak labels go wrong, while keeping their score fixed.</p><span className="ws-scope">A small sorting model · not the paper’s pretrained AI</span></header>
  <div className="ws-task"><b>The task</b><p>Sort each position into <span className="ws-a">A</span> on the left of zero, or <span className="ws-b">B</span> on the right. The student can learn one cutoff. It receives weak labels, with some errors.</p></div>
  <div className="ws-patterns" role="group" aria-label="Change the structure of the weak label errors">{PATTERNS.map(row=><button type="button" key={row.id} aria-pressed={pattern===row.id} onClick={()=>setPattern(row.id)}>{row.name}<small>Same {weakPercent}% correct</small></button>)}</div>
  <p className="ws-pattern-note">{PATTERNS.find(row=>row.id===pattern)!.detail}</p>
  <div className="ws-bench">
   <div className="ws-bench-heading"><span>160 new test positions</span><b>Same positions in both conditions</b></div>
   <div className="ws-row"><div><strong>Correct answers</strong><small>Withheld during the weak-label fit</small></div><SortingStrip values={TEST_POSITIONS.map(sortingAnswer)} selected={selected} cutoff={0} kind="Correct answers"/></div>
   <div className="ws-row"><div><strong>Weak labels</strong><small>{weakCorrect} / {TEST_POSITIONS.length} correct in either condition</small></div><SortingStrip values={weakLabels} selected={selected} cutoff={pattern==='cutoff'?.6:undefined} kind="Weak labels"/></div>
   <div className="ws-row ws-student-row"><div><strong>Student predictions</strong><small>{result?`${result.studentCorrect} / ${result.total} correct · actual fitted output`:'Train below to calculate this row'}</small></div><SortingStrip values={result?.points.map(value=>value.student)??null} selected={selected} cutoff={result?.boundary} kind="Student predictions"/></div>
   <div className="ws-scale" aria-hidden="true"><span>−1 · A side</span><span>0</span><span>+1 · B side</span></div>
   <div className="ws-key"><span><i className="ws-key-a"/> A</span><span><i className="ws-key-b"/> B</span><span><i className="ws-key-position"/> Selected position</span><span><i className="ws-key-boundary"/> Cutoff</span></div>
   {!experiment&&<button type="button" className="ws-train" onClick={train}>Train the two students <span aria-hidden="true">→</span></button>}
  </div>
  <div ref={outcomeRef} tabIndex={-1} className="ws-outcome" role="status" aria-live="polite" aria-atomic="true">{result?<><span className="ws-kicker">Actual local result</span><h3>{pattern==='scattered'?'It learned the task beyond its labels.':'It learned almost the same wrong rule.'}</h3><div className="ws-scores"><span><strong>{result.studentCorrect}<small> / {result.total}</small></strong>correct answers</span><span><strong>{result.agreement}<small> / {result.total}</small></strong>matches to weak labels</span></div><p>{pattern==='scattered'?'The student’s single cutoff cannot fit the alternating mistakes. On these fixed test positions, its learned cutoff sorts every position correctly.':'A shifted cutoff is easy for this student to express. It largely copies that rule, including its mistakes. Fitting and regularization leave it slightly worse than the weak labels.'} The labels’ 70% score alone did not tell us what the student would learn.</p></>:<p><b>Same student, same training positions, same learning rule.</b> Only the supplied labels differ. Training uses 80 positions; these 160 test positions are distinct.</p>}</div>
  {error&&<p role="alert">{error}</p>}
  <div className="ws-inspect"><label htmlFor={`${uid}-position`}>Inspect test position <b>{selected+1} / {WEAK_SORT_TEST_COUNT}</b></label><input id={`${uid}-position`} type="range" min="0" max={WEAK_SORT_TEST_COUNT-1} value={selected} onChange={event=>setSelected(Number(event.target.value))} aria-valuetext={`Position ${selected+1}, x ${x.toFixed(3)}, answer ${labelName(answer)}, weak label ${labelName(weak)}${point?`, student ${labelName(point.student)}`:''}`}/><dl><div><dt>Position x</dt><dd>{x.toFixed(3)}</dd></div><div><dt>Answer</dt><dd className={answer===0?'ws-a':'ws-b'}>{labelName(answer)}</dd></div><div><dt>Weak label</dt><dd className={weak===0?'ws-a':'ws-b'}>{labelName(weak)} <small>{weak===answer?'correct':'wrong'}</small></dd></div><div><dt>Student</dt><dd>{point?`${labelName(point.student)} · ${(point.probability*100).toFixed(1)}% B`:'Not fitted'}</dd></div></dl></div>
  <p className="ws-takeaway">What matters is which errors this student can learn to copy. These scattered errors are deliberately hard for a single cutoff; a different model could fit them.</p>
  <details className="ws-depth"><summary>What did the paper actually measure?</summary><div className="ws-depth-body">
   <h3>Changing mistakes, while matching accuracy</h3><p>Appendix E.1 uses SciQ representations and linear probes: 10,000 examples train weak supervisors; they label another 13,000. Predictable errors yield little gain; matched-accuracy random errors allow stronger generalization.</p><a href={`${WEAK_SUPERVISION_PAPER}#A5.SS1`} target="_blank" rel="noreferrer">Read the controlled comparison · Figure 24 ↗</a>
   <h3>Exact reported results in a separate vision test</h3><p>Table 3 uses AlexNet labels and frozen DINO representations. Probes train on 40,000 ImageNet validation examples; the remaining 10,000 test them.</p><div className="ws-paper-switch" role="group" aria-label="Select the reported DINO student">{WEAK_VISION_RESULTS.map((row,i)=><button type="button" key={row.id} aria-pressed={vision===i} onClick={()=>setVision(i)}>{row.name}</button>)}</div>
   <div className="ws-reported" role="group" aria-label={`${paper.name} reported test accuracy, zero to one hundred percent scale`}><div className="ws-paper-axis"><span>0% accuracy</span><span>100%</span></div>{[{name:'Weak supervisor · AlexNet',value:paper.weak},{name:'Student · weak labels',value:paper.student},{name:'Same student · correct labels',value:paper.ceiling}].map((row,i)=><div className="ws-paper-row" key={row.name}><div><span>{row.name}</span><b>{row.value.toFixed(1)}%</b></div><div className={`ws-paper-track ws-paper-track-${i}`}><i style={{width:`${row.value}%`}}/></div></div>)}<p><b>{paper.pgr.toFixed(1)}% of the performance gap recovered.</b> This is the paper’s reported value; rounded accuracies may not reproduce it exactly.</p></div>
   <p>The ViT student scores higher but recovers a smaller fraction of its larger gap. DINO had no direct supervised ImageNet classification pretraining.</p><a href={`${WEAK_SUPERVISION_PAPER}#A4.SS1`} target="_blank" rel="noreferrer">Read Table 3, training details and this qualification ↗</a>
   <p><b>Limits:</b> this does not establish control of superhuman AI. Human mistakes may be easier to imitate; human supervision in language-model pretraining can make the main analogy easier.</p><a href={`${WEAK_SUPERVISION_PAPER}#S6.SS1`} target="_blank" rel="noreferrer">Read the remaining disanalogies ↗</a>
  </div></details>
  <details className="ws-depth"><summary>Inspect this local fit &amp; its limits</summary><div className="ws-depth-body"><p>These are authored one-dimensional positions, with an authored answer key and two deterministic weak label rules. No weak model is trained. The student starts with two zero parameters and has the position as its only feature. It is not a pretrained language model, and does not reproduce the paper’s result sizes.</p><p>Both fits receive the same {WEAK_SORT_TRAIN_COUNT} inputs, with exactly 56 correct supplied labels. Scattered flips are mirrored across zero; the other rule shifts the cutoff to +0.6. Test positions sit between training positions. The architecture and dataset deliberately expose error learnability; they are not a sampled population.</p><p>We fit <code>p(B) = sigmoid(w × x + b)</code> using {WEAK_SORT_UPDATES.toLocaleString()} full-batch gradient steps of size {WEAK_SORT_STEP}, with slope penalty {WEAK_SORT_PENALTY}. Predictions choose B at probability ≥ 0.5. The optimizer receives only positions and supplied labels. Correct answers enter evaluation and a separate ceiling fit.</p>{experiment&&result&&<><p>Current fitted cutoff: <b>{result.boundary!.toFixed(3)}</b>. Correct-label ceiling: <b>{ceiling} / {result.total}</b>. Local performance gap recovered: <b>{pgr!.toFixed(1)}%</b>.</p><p>Gap recovered = (student correct − weak correct) / (ceiling correct − weak correct). A negative value means the student is worse than the weak labels; it is retained here. These counts describe this fixed teaching set.</p></>}<p>The research connection is narrow: imperfect labels can elicit a correct rule or teach an incorrect one, depending on their structure and the student. It does not establish hidden intentions or a rate of future harm.</p><a href={`${WEAK_SUPERVISION_PAPER}#S3`} target="_blank" rel="noreferrer">Read the paper’s supervision setup &amp; gap definition ↗</a></div></details>
  <footer className="ws-footer"><span>Runs locally on request · no saved state</span><button type="button" onClick={reset}>Reset experiment ↺</button></footer>
 </section>;
}
