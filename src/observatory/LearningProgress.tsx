import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {LearningCheckpoint,explanationsSeenInTab} from './LearningCheckpoint.tsx';
import {isRegisteredChallenge,LEARNING_DRILLS,LEARNING_TOPICS,MAX_LEARNING_ATTEMPTS,type LearningTopic} from './learning-model.ts';
import {eraseLearningProgress,exportLearningProgress,useLearningProgress} from './learning-store.ts';
import {PracticeReceipt} from './PracticeReceipt.tsx';
import {PracticeContinuation} from './PracticeContinuation.tsx';
import {practiceContinuation} from './practice-continuation-model.ts';
import {PracticeTrailBridge} from './PracticeTrailBridge.tsx';
import {practiceTrailSuggestions} from './practice-trail-model.ts';
import {practiceReceipts} from './challenge-metadata.ts';
import {JOURNEYS,journeyActivity} from './journey-model.ts';
import {journeyHref} from './routing.ts';
import {useNotebook} from './notebook-store.ts';
import './learning.css';
import './practice-optics.css';

const links=[[0,1],[1,2],[0,3],[1,3],[3,4],[2,4],[4,5],[3,6],[6,7],[4,7],[7,8],[5,8],[8,9],[5,9]];
const positions=[[18,13],[49,9],[80,22],[19,40],[50,38],[81,49],[17,72],[45,68],[64,89],[87,78]];
const pad=(n:number)=>String(n).padStart(2,'0');
const topicNotes:Record<LearningTopic,string>={signals:'Separate signal from shortcut.',learning:'Follow the update, then test it.',generalization:'Change the setting. Check the rule.',representations:'Look for patterns across neurons.',attention:'Trace what gets routed and mixed.',interpretability:'Test an explanation with controls.',evidence:'Ask what the observation supports.',control:'Keep the action within a boundary.',incentives:'Compare the score with the goal.',arguments:'Inspect each link in the reasoning.'};

/** Distinct, explanatory glyphs; decorative because every control has a text label. */
function TopicGlyph({topic}:{topic:LearningTopic}){
  return <svg viewBox="0 0 40 40" aria-hidden="true" className="pc-topic-glyph" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {topic==='signals'?<><path d="M5 22h5l3-11 6 20 5-25 4 16h7"/><path className="pc-glyph-secondary" d="M5 30h30M5 10h30"/></>:null}
    {topic==='learning'?<><path d="M6 9c1 14 8 22 26 22"/><path d="m12 13 4 5 5 4 6 3"/><path d="m24 21 4 5-6 1"/><circle cx="12" cy="13" r="2"/><path className="pc-glyph-secondary" d="M6 6v28h29"/></>:null}
    {topic==='generalization'?<><path d="m7 13 10-6 10 6v13l-10 6-10-6Z"/><path d="m17 7 10 6 7-4M27 26l7 5"/><path className="pc-glyph-secondary" d="m7 13 10 6 10-6M17 19v13M28 7l6 2-1 6M28 31h6v-6"/></>:null}
    {topic==='representations'?<><path d="m6 14 14-8 14 8-14 8Z"/><path d="m6 21 14 8 14-8M6 28l14 8 14-8"/><path className="pc-glyph-secondary" d="m12 11 14 8M20 6v16"/></>:null}
    {topic==='attention'?<><circle cx="20" cy="10" r="4"/><circle cx="7" cy="31" r="3"/><circle cx="20" cy="31" r="3"/><circle cx="33" cy="31" r="3"/><path d="m20 14-12 14M20 14v14"/><path className="pc-glyph-secondary" d="m20 14 12 14"/><path d="m17 24 3 4 3-4"/></>:null}
    {topic==='interpretability'?<><path d="m20 6 13 8v12l-13 8-13-8V14Z"/><path d="m7 14 13 8 13-8M20 22v12"/><circle cx="24" cy="17" r="6"/><path d="m29 21 6 5"/><path className="pc-glyph-secondary" d="M16 17h4"/></>:null}
    {topic==='evidence'?<><path d="M9 6h18l5 5v23H9Z"/><path d="M26 6v7h6M14 17h11M14 23h6"/><path d="m22 27 3 3 6-7"/><path className="pc-glyph-secondary" d="M5 11v27h22"/></>:null}
    {topic==='control'?<><path d="m20 5 13 5v10c0 8-13 15-13 15S7 28 7 20V10Z"/><path d="M14 20h12M20 14v12"/><circle cx="20" cy="20" r="4"/></>:null}
    {topic==='incentives'?<><path d="M20 6v28M7 12h26M12 12 5 25h14l-7-13ZM28 12l-7 13h14l-7-13ZM13 34h14"/><path className="pc-glyph-secondary" d="M5 26c3 5 10 5 14 0M21 26c3 5 10 5 14 0"/></>:null}
    {topic==='arguments'?<><path d="M7 8h10v8H7ZM23 24h10v8H23ZM23 6h10v8H23Z"/><path d="M12 16v12h11M17 12h6M28 14v10"/><path className="pc-glyph-secondary" d="m19 25 4 3-4 3"/></>:null}
  </svg>;
}

export function LearningProgress({initialId,practiceId,journeyId,stopId}:{initialId?:string;practiceId?:string;journeyId?:string;stopId?:string}){
  const {data,summary,durable,recovered}=useLearningProgress();
  const notebook=useNotebook();
  const trail=JOURNEYS.find(item=>item.id===journeyId);
  const arrivalStop=trail?.stops.find(item=>item.id===stopId);
  const trailActivity=trail&&arrivalStop?journeyActivity(trail,data,notebook.completed):undefined;
  const forwardStop=trail&&trailActivity&&trailActivity.nextIndex>=0?trail.stops[trailActivity.nextIndex]:undefined;
  const receipts=practiceReceipts(data.records);
  const arrivalReceipt=arrivalStop?receipts.find(item=>arrivalStop.attemptIds.includes(item.record.id)):undefined;
  const suggestedTrails=journeyId||stopId?[]:practiceTrailSuggestions(data,notebook.completed);
  const [topic,setTopic]=useState<LearningTopic|'all'>('all');
  const requestedIndex=LEARNING_DRILLS.findIndex(item=>item.id===initialId);
  const [questionIndex,setQuestionIndex]=useState(()=>Math.max(0,requestedIndex));
  const practiceHeading=useRef<HTMLHeadingElement>(null);
  const [confirmErase,setConfirmErase]=useState(false);
  const [notice,setNotice]=useState('');
  const [explanationsSeen,setExplanationsSeen]=useState(()=>new Set(explanationsSeenInTab));
  const [continuationNow,setContinuationNow]=useState(Date.now);
  const [practiceSession,setPracticeSession]=useState(0);
  const continuationOptions=practiceContinuation(data,continuationNow,explanationsSeen);
  function markExplanationSeen(id:string){
    explanationsSeenInTab.add(id);
    setExplanationsSeen(previous=>previous.has(id)?previous:new Set([...previous,id]));
  }
  function chooseContinuation(id:string){
    const index=LEARNING_DRILLS.findIndex(item=>item.id===id);
    if(index<0)return;
    setTopic('all');setQuestionIndex(index);setPracticeSession(value=>value+1);setContinuationNow(Date.now());focusPractice();
  }
  useEffect(()=>{
    const refresh=()=>setContinuationNow(Date.now());
    window.addEventListener('focus',refresh);
    return()=>window.removeEventListener('focus',refresh);
  },[]);
  useEffect(()=>{
    if(requestedIndex<0)return;
    const frame=requestAnimationFrame(()=>{practiceHeading.current?.scrollIntoView({block:'start',behavior:'instant'});practiceHeading.current?.focus({preventScroll:true});});
    return()=>cancelAnimationFrame(frame);
  },[requestedIndex]);
  const drills=LEARNING_DRILLS.filter(item=>topic==='all'||item.topic===topic);
  const current=drills[Math.min(questionIndex,drills.length-1)];
  const currentRecord=data.records.find(record=>record.id===current.id);
  const currentTopic=LEARNING_TOPICS.find(item=>item.id===current.topic)!;
  const nextQuestion=LEARNING_DRILLS.find(item=>!data.records.some(record=>record.id===item.id&&record.solvedAt!==undefined))??LEARNING_DRILLS[0];
  const allDrillsSolved=LEARNING_DRILLS.every(item=>data.records.some(record=>record.id===item.id&&record.solvedAt!==undefined));
  function focusPractice(moveFocus=true){requestAnimationFrame(()=>{practiceHeading.current?.scrollIntoView({block:'start',behavior:'instant'});if(moveFocus)practiceHeading.current?.focus({preventScroll:true});});}
  function chooseTopic(next:LearningTopic|'all',focus=false){setTopic(next);setQuestionIndex(0);if(focus)focusPractice();}
  function continuePractice(){setTopic('all');setQuestionIndex(LEARNING_DRILLS.indexOf(nextQuestion));focusPractice();}
  function advanceQuestion(){
    if(questionIndex<drills.length-1)setQuestionIndex(index=>index+1);
    else {
      const candidate=LEARNING_DRILLS.find(item=>item.id!==current.id&&!data.records.some(record=>record.id===item.id&&record.solvedAt!==undefined))??LEARNING_DRILLS[(LEARNING_DRILLS.indexOf(current)+1)%LEARNING_DRILLS.length];
      setTopic('all');setQuestionIndex(LEARNING_DRILLS.indexOf(candidate));
    }
    focusPractice();
  }
  const practicedTopics=LEARNING_TOPICS.filter(t=>summary.topics[t.id].solved>0).length;
  const milestones=[
    {title:'First connection',detail:'Answer one question correctly',earned:summary.solved>=1,symbol:'✦'},
    {title:'Across the map',detail:'A correct answer in three topics',earned:practicedTopics>=3,symbol:'⌘'},
    {title:'A second look',detail:'A first miss followed by a correct answer',earned:data.records.some(r=>isRegisteredChallenge(r.id,r.topic)&&!r.firstCorrect&&r.solvedAt!==undefined),symbol:'↺'},
    {title:'Return & recall',detail:'A successful retest after 24 hours',earned:summary.retested>=1,symbol:'✧'},
  ];
  return <section className="ob-learning-room pc-room">
    <div className="pc-room-index"><p className="ob-kicker">The practice observatory</p><span><i aria-hidden="true"/>Local to this browser</span></div>
    <div className="ob-learning-heading pc-heading"><div><h1>{receipts.length?<>Keep the idea. <em>Try the next question.</em></>:<>Put an idea <em>to the test.</em></>}</h1><p className="ob-room-lede">{receipts.length?'Your saved practice, and somewhere to take it.':'One prediction. A clear explanation. A chance to try again.'}</p></div>{!arrivalStop&&!suggestedTrails.length&&summary.practiceAttempts>0?<button className="pc-next-invitation" onClick={continuePractice}><span>{allDrillsSolved?'Revisit':'Try next'}: {nextQuestion.title} <b aria-hidden="true">↗</b></span><small>18 questions · at your own pace</small></button>:null}</div>
    <div className="ob-learning-log-status">{!durable?<p className="ob-learning-warning" role="status">Browser storage is unavailable. Practice is held in this tab and may be lost when you leave. Export below to keep a copy.</p>:null}{summary.practiceAttempts>=MAX_LEARNING_ATTEMPTS?<p className="ob-learning-warning">The local log is full. New attempts are no longer recorded; you can keep practicing, export or erase the log below.</p>:null}</div>
    {initialId&&requestedIndex<0&&<p className="ob-small" role="status">That practice question isn’t in this edition. Here is a fresh prediction.</p>}

    {receipts.length||arrivalStop?<div className="pc-practice-thread">
      {suggestedTrails.length?<PracticeTrailBridge suggestions={suggestedTrails}/>:null}
      {receipts.length?<PracticeReceipt receipts={receipts} highlightedId={arrivalReceipt?.record.id} onRevealExplanation={markExplanationSeen}/>:null}
      {trail&&arrivalStop?<section className="pc-trail-continuation" aria-labelledby="pc-continue-title"><p className="ob-kicker">{trail.title}</p><h2 id="pc-continue-title">{forwardStop?forwardStop.id===arrivalStop.id?'A question to begin with':'Try the next question.':'Every stop has local activity.'}</h2>{forwardStop?<><p>{arrivalStop.id==='wish'&&forwardStop.id==='neuron'&&arrivalReceipt?'A score can miss the goal. Now look inside a calculation that turns readings into an action.':forwardStop.explanation.split('. ')[0]+(forwardStop.explanation.includes('. ')?'.':'')}</p><a className="ob-button ob-button-primary pc-trail-forward" data-trail-next="true" href={journeyHref(forwardStop.href,trail.id,forwardStop.id)}><span>{forwardStop.id===arrivalStop.id?'Begin':'Continue'}: {forwardStop.title}<small>{forwardStop.question}</small></span><span aria-hidden="true">→</span></a></>:<p>You can revisit any question or choose another trail. Activity markers describe practice; they do not certify mastery.</p>}<div className="pc-trail-alternatives">{forwardStop?.id!==arrivalStop.id?<a className="ob-text-link pc-trail-revisit" href={journeyHref(arrivalStop.href,trail.id,arrivalStop.id)}>Revisit {arrivalStop.id==='wish'?'the garden':`“${arrivalStop.title}”`} ↗</a>:null}<a className="ob-text-link" href={`#/journey/${trail.id}?stop=${arrivalStop.id}`}>See this trail →</a>{!forwardStop?<a className="ob-text-link" href="#/journey">Choose another trail →</a>:null}</div></section>:null}
    </div>:null}

    <div className="pc-cockpit">
      <section className="ob-learning-drills pc-practice-panel" aria-labelledby="learning-drills-title" id="learning-drills">
        <PracticeContinuation options={continuationOptions} onChoose={chooseContinuation} onRefresh={()=>setContinuationNow(Date.now())}/>
        <div className="pc-bay-heading"><h2 id="learning-drills-title" tabIndex={-1} ref={practiceHeading}>Choose your answer.</h2><span className="pc-question-count">{questionIndex+1} / {drills.length}</span></div>
        <label className="pc-topic-select" htmlFor="practice-topic"><span>Topic</span><select id="practice-topic" value={topic} onChange={event=>{chooseTopic(event.target.value as LearningTopic|'all');focusPractice(false);}}><option value="all">All topics · 18 questions</option>{LEARNING_TOPICS.map(t=><option key={t.id} value={t.id}>{t.label} · {LEARNING_DRILLS.filter(item=>item.topic===t.id).length} {LEARNING_DRILLS.filter(item=>item.topic===t.id).length===1?'question':'questions'}</option>)}</select></label>
        <div className="ob-learning-current"><LearningCheckpoint key={`${current.id}-${practiceSession}`} {...current} practiceOnly={practiceId===current.id||explanationsSeen.has(current.id)} onRevealExplanation={markExplanationSeen} showStorageNotice={false} continuation={<button className="ob-text-link pc-question-next" onClick={advanceQuestion}>{questionIndex<drills.length-1?'Try the next question':allDrillsSolved?'Revisit another question':'Find another question'} →</button>}/></div>
        <div className="ob-learning-question-nav"><button className="ob-button" disabled={questionIndex===0} onClick={()=>{setQuestionIndex(index=>Math.max(0,index-1));focusPractice();}}>← Previous</button><p aria-live="polite" aria-atomic="true"><strong>Question {questionIndex+1} of {drills.length}</strong><span>{current.title}</span></p><button className="ob-button" disabled={questionIndex>=drills.length-1} onClick={()=>{setQuestionIndex(index=>Math.min(drills.length-1,index+1));focusPractice();}}>Next →</button></div>
        {explanationsSeen.has(current.id)&&practiceId!==current.id&&<p className="ob-learning-question-history">An explanation was opened in this tab session. Further answers to this question are practice; they won’t count as a delayed retest.</p>}
        {practiceId===current.id&&<p className="ob-learning-question-history">Returned after studying. This answer is practice; it won’t count as a delayed retest.</p>}
        <p className="ob-learning-question-history"><i aria-hidden="true"/>{currentRecord?.solvedAt!==undefined?'Already answered correctly. Revisit the distinction; repeating it adds no XP.':currentRecord?'You have tried this question. Your first prediction remains in the log.':'A fresh prediction. Choose your answer before opening the explanation.'}</p>
      </section>

      <aside className="ob-constellation-panel pc-constellation" aria-labelledby="learning-map-title">
        <div className="pc-instrument-top"><div><p className="ob-kicker">Topic navigation</p><h2 id="learning-map-title">A constellation of ideas.</h2></div><span className="pc-instrument-code" aria-hidden="true">FIELD / 10</span></div>
        <div className="ob-learning-topic-filter pc-topic-network" role="group" aria-label="Practice topic">
          <div className="pc-map-toolbar"><button className="pc-all-topics" aria-pressed={topic==='all'} onClick={()=>chooseTopic('all',true)}>All topics <span aria-hidden="true">↗</span></button><span><i aria-hidden="true"/>{pad(summary.solved)} correct answers logged</span></div>
          <div className="pc-network-stage">
            <svg viewBox="0 0 1000 1000" className="ob-learning-constellation pc-network-lines pc-links-wide" aria-hidden="true" preserveAspectRatio="none">
              <defs><radialGradient id="practice-field-glow"><stop stopColor="#a2b7df" stopOpacity=".14"/><stop offset="1" stopColor="#a2b7df" stopOpacity="0"/></radialGradient></defs>
              <ellipse cx="500" cy="500" rx="490" ry="480" fill="url(#practice-field-glow)"/>
              {[210,335,455].map(r=><ellipse key={r} cx="500" cy="500" rx={r} ry={r*.94} className="pc-map-orbit"/>)}
              <path d="M500 24v952M24 500h952" className="pc-map-crosshair"/>
              {links.map(([a,b])=><path key={`${a}-${b}`} d={`M${positions[a][0]*10} ${positions[a][1]*10} Q500 500 ${positions[b][0]*10} ${positions[b][1]*10}`} className={`ob-map-link${summary.topics[LEARNING_TOPICS[a].id].solved&&summary.topics[LEARNING_TOPICS[b].id].solved?' is-lit':''}`}/>)}
            </svg>
            <svg viewBox="0 0 1000 1000" className="pc-network-lines pc-links-narrow" aria-hidden="true" preserveAspectRatio="none"><path d="M250 100H750L250 300H750L250 500H750L250 700H750L250 900H750" className="ob-map-link"/><path d="M500 20v960" className="pc-map-crosshair"/></svg>
            {LEARNING_TOPICS.map((t,index)=>{const count=summary.topics[t.id];return <button key={t.id} className={`ob-map-topic ob-map-node pc-topic-node${count.solved?' is-lit':''}${topic===t.id?' is-selected':''}`} style={{'--node-x':`${positions[index][0]}%`,'--node-y':`${positions[index][1]}%`,'--node-mobile-y':`${10+Math.floor(index/2)*20}%`,'--node-mobile-x':index%2?'75%':'25%'} as CSSProperties} aria-pressed={topic===t.id} aria-current={topic===t.id?'true':undefined} aria-label={`Practice ${t.label}; ${count.solved} correct answers logged`} onClick={()=>chooseTopic(t.id,true)}>
              <span className="pc-node-label">{t.label}</span><span className="pc-node-optic"><span className="pc-node-index" aria-hidden="true">{pad(index+1)}</span><TopicGlyph topic={t.id}/><i className="pc-node-lamp" aria-hidden="true"/></span><span className="pc-node-count">{count.solved} correct{count.retested?` · ${count.retested} retested`:''}</span>
            </button>;})}
          </div>
        </div>
        <div className="ob-map-legend pc-map-legend"><span><i className="is-lit"/>Correct at least once</span><span><i/>No correct answer yet</span><p>Connections are for navigation only, with no prerequisites. Light records a correct answer; it is not a measure of mastery.</p></div>
        <div className="pc-selected-readout"><TopicGlyph topic={current.topic}/><div><span>Current question</span><strong>{currentTopic.label}</strong><p>{topicNotes[current.topic]}</p></div><span aria-hidden="true">→</span></div>
      </aside>
    </div>

    <div className="pc-evidence-ribbon" aria-label="Local practice summary"><div><strong>{summary.solved}</strong><span>answered correctly</span></div><div><strong>{practicedTopics}</strong><span>topics with a correct answer</span></div><div><strong>{summary.retested}</strong><span>successful delayed retests</span></div><p>Practice evidence,<br/>at your own pace.</p></div>

    <details className="pc-history"><summary><span><span className="ob-kicker">Practice totals &amp; confidence</span><strong>Look across the evidence.</strong></span><span className="pc-history-summary">{summary.attempted} tried · {summary.xp} XP <b aria-hidden="true">+</b></span></summary><div className="pc-history-body">
      <div className="pc-history-intro"><p>These counters describe your answers across the Observatory. They do not certify expertise, predict intelligence, or reward agreement with the book.</p><div className="ob-learning-xp"><strong>{summary.xp}</strong><span>practice XP</span><p>10 per question answered correctly, once.</p></div></div>
      <div className="ob-learning-stats" aria-label="Your practice evidence"><div><strong>{summary.attempted}</strong><span>different questions tried</span></div><div><strong>{summary.firstCorrect}</strong><span>correct on first attempt</span></div><div><strong>{summary.retested}</strong><span>successful delayed retests</span></div><div><strong>{summary.practiceAttempts}</strong><span>total attempts logged</span></div></div>
      <div className="ob-learning-evidence"><div><p className="ob-kicker">Small milestones</p><h2>Proof of practice.</h2><p>Each mark records a specific action on these questions.</p></div><ul className="ob-learning-milestones">{milestones.map(m=><li key={m.title} className={m.earned?'is-earned':''}><span className="ob-milestone-symbol" aria-hidden="true">{m.symbol}</span><div><strong>{m.title}</strong><span>{m.detail}</span><small>{m.earned?'Recorded':'Not yet recorded'}</small></div></li>)}</ul></div>
      <section className="ob-learning-calibration ob-panel" aria-labelledby="learning-calibration-title"><div><p className="ob-kicker">Confidence, held gently</p><h2 id="learning-calibration-title">Was “confident” reliable?</h2><p>{summary.confidentTotal?<>Of <strong>{summary.confidentTotal}</strong> first predictions marked confident, <strong>{summary.confidentCorrect}</strong> were correct.</>:'Mark your confidence before answering to compare how it feels with what happens.'}</p></div><p className="ob-muted">Only the first prediction for each question enters this comparison. Small samples and repeated topics limit what it tells you. Uncertainty earns the same credit as confidence.</p></section>
    </div></details>

    <section className="ob-learning-storage ob-panel" aria-labelledby="learning-storage-title"><div><p className="ob-kicker">Yours to keep or erase</p><h2 id="learning-storage-title">A local practice log.</h2><p>Saved only in this browser’s storage for this site. It does not sync between devices. Records are self-reported and editable by anyone with access to this browser; these are practice counters, not verified scores. This log stores question IDs, outcomes, confidence and times, up to {MAX_LEARNING_ATTEMPTS} attempts. It does not store your notes or written answers.</p>{!durable?<p className="ob-learning-warning" role="status">Storage is unavailable or full. Current practice may disappear when this tab closes. Export a copy to keep it.</p>:null}{recovered?<p className="ob-learning-warning" role="status">An unreadable or partially invalid learning log was recovered. Some previous entries could not be restored.</p>:null}{summary.practiceAttempts>=MAX_LEARNING_ATTEMPTS?<p className="ob-learning-warning">The {MAX_LEARNING_ATTEMPTS}-attempt cap is reached. Practice still works, but further attempts will not be saved until you erase this log.</p>:null}</div><div className="ob-learning-storage-actions"><button className="ob-button" onClick={()=>{try{exportLearningProgress();setNotice('Your learning-log download is ready.');}catch{setNotice('The download could not be created in this browser. Your log is unchanged.');}}}>Export learning log ↓</button>{!confirmErase?<button className="ob-text-link" onClick={()=>setConfirmErase(true)}>Erase this learning log…</button>:<div className="ob-learning-erase"><p>Erase all learning attempts and XP saved in this browser? Your notebook and unrelated site data stay intact.</p><button className="ob-button" onClick={()=>{eraseLearningProgress();setConfirmErase(false);setNotice('The learning log was erased from this tab. Check any storage warning above.');}}>Erase learning log</button><button className="ob-text-link" onClick={()=>setConfirmErase(false)}>Keep it</button></div>}<p role="status" className="ob-small">{notice}</p><a className="ob-text-link" href="#/learn">Explore the neural workshop →</a></div></section>
  </section>;
}
