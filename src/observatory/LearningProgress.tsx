import {useEffect,useRef,useState} from 'react';
import {LearningCheckpoint} from './LearningCheckpoint.tsx';
import {isRegisteredChallenge,LEARNING_DRILLS,LEARNING_TOPICS,MAX_LEARNING_ATTEMPTS,type LearningTopic} from './learning-model.ts';
import {eraseLearningProgress,exportLearningProgress,useLearningProgress} from './learning-store.ts';
import './learning.css';
const links=[[0,1],[1,2],[0,3],[1,3],[3,4],[2,4],[4,5],[3,6],[6,7],[4,7],[7,8],[5,8],[8,9],[5,9]];
const pad=(n:number)=>String(n).padStart(2,'0');
export function LearningProgress(){
  const {data,summary,durable,recovered}=useLearningProgress();
  const [topic,setTopic]=useState<LearningTopic|'all'>('all');
  const [questionIndex,setQuestionIndex]=useState(0);
  const [compactMap,setCompactMap]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:760px)').matches);
  useEffect(()=>{const query=window.matchMedia('(max-width:760px)');const changed=()=>setCompactMap(query.matches);query.addEventListener('change',changed);return()=>query.removeEventListener('change',changed);},[]);
  const mapTopics=LEARNING_TOPICS.map((item,index)=>compactMap?{...item,x:index%2?296:104,y:80+Math.floor(index/2)*130}:item);
  const mapCenter=compactMap?[200,350]:[385,275];
  const practiceHeading=useRef<HTMLHeadingElement>(null);
  function chooseTopic(next:LearningTopic|'all',focus=false){setTopic(next);setQuestionIndex(0);if(focus)requestAnimationFrame(()=>{practiceHeading.current?.scrollIntoView({block:'start',behavior:'instant'});practiceHeading.current?.focus({preventScroll:true});});}
  const [confirmErase,setConfirmErase]=useState(false);
  const [notice,setNotice]=useState('');
  const drills=LEARNING_DRILLS.filter(item=>topic==='all'||item.topic===topic);
  const current=drills[Math.min(questionIndex,drills.length-1)];
  const currentRecord=data.records.find(record=>record.id===current.id);
  const nextQuestion=LEARNING_DRILLS.find(item=>!data.records.some(record=>record.id===item.id&&record.solvedAt!==undefined))??LEARNING_DRILLS[0];
  function continuePractice(){setTopic('all');setQuestionIndex(LEARNING_DRILLS.indexOf(nextQuestion));requestAnimationFrame(()=>{practiceHeading.current?.scrollIntoView({block:'start',behavior:'instant'});practiceHeading.current?.focus({preventScroll:true});});}
  const practicedTopics=LEARNING_TOPICS.filter(t=>summary.topics[t.id].solved>0).length;
  const milestones=[
    {title:'First connection',detail:'Answer one question correctly',earned:summary.solved>=1,symbol:'✦'},
    {title:'Across the map',detail:'A correct answer in three topics',earned:practicedTopics>=3,symbol:'⌘'},
    {title:'A second look',detail:'A first miss followed by a correct answer',earned:data.records.some(r=>isRegisteredChallenge(r.id,r.topic)&&!r.firstCorrect&&r.solvedAt!==undefined),symbol:'↺'},
    {title:'Return & recall',detail:'A successful retest after 24 hours',earned:summary.retested>=1,symbol:'✧'},
  ];
  return <section className="ob-learning-room">
    <p className="ob-kicker">Your learning map · kept in this browser</p>
    <div className="ob-learning-heading"><div><h1>Make a connection.<br/><em>Then test it.</em></h1><p className="ob-room-lede">A field notebook for understanding. Predict, inspect the explanation, and return when the idea has had time to settle.</p></div><div className="ob-learning-xp"><strong>{summary.xp}</strong><span>practice XP</span><p>10 per question answered correctly, once.</p></div></div>
    <div className="ob-learning-continue"><p>{summary.attempted?`${summary.solved} ${summary.solved===1?'question':'questions'} answered correctly across ${practicedTopics} ${practicedTopics===1?'topic':'topics'}. Keep testing the distinctions, at your own pace.`:"Start with one prediction. The map lights up as you answer questions correctly."}</p><button className="ob-text-link" onClick={continuePractice}>{LEARNING_DRILLS.every(item=>data.records.some(record=>record.id===item.id&&record.solvedAt!==undefined))?'Revisit':'Try next'}: {nextQuestion.title} →</button></div>
    <div className="ob-learning-log-status">{!durable&&<p className="ob-learning-warning" role="status">Browser storage is unavailable. Practice is held in this tab and may be lost when you leave. Export below to keep a copy.</p>}{summary.practiceAttempts>=MAX_LEARNING_ATTEMPTS&&<p className="ob-learning-warning">The local log is full. New attempts are no longer recorded; you can keep practicing, export or erase the log below.</p>}</div>
    <div className="ob-constellation-panel">
      <div className="ob-map-caption"><span className="ob-kicker">The constellation</span><span>{pad(summary.solved)} {summary.solved===1?'question':'questions'} answered correctly</span></div>
      <svg viewBox={compactMap?'0 0 400 700':'0 0 800 550'} className="ob-learning-constellation" role="group" aria-labelledby="learning-map-title learning-map-description">
        <title id="learning-map-title">Learning topic constellation</title><desc id="learning-map-description">Nodes brighten when you answer a question correctly in that topic. This shows your local question history, not a measure of mastery. Select a star with a pointer or Enter to open practice for that topic. Topic buttons below provide the same choices.</desc>
        <defs><radialGradient id="learning-glow"><stop stopColor="#8ed8cb" stopOpacity=".18"/><stop offset="1" stopColor="#8ed8cb" stopOpacity="0"/></radialGradient></defs>
        <circle cx={mapCenter[0]} cy={mapCenter[1]} r="260" fill="url(#learning-glow)"/>
        {[85,160,235].map(r=><circle key={r} cx={mapCenter[0]} cy={mapCenter[1]} r={r} className="ob-map-orbit"/>)}
        {Array.from({length:54},(_,i)=><circle key={i} cx={20+(i*137)%(compactMap?360:760)} cy={25+(i*89)%(compactMap?650:500)} r={i%4===0?1.5:.7} fill="#a8b4b5" opacity={.12+(i%4)*.07}/>)}
        {links.map(([a,b],i)=><line key={i} x1={mapTopics[a].x} y1={mapTopics[a].y} x2={mapTopics[b].x} y2={mapTopics[b].y} className={summary.topics[LEARNING_TOPICS[a].id].solved&&summary.topics[LEARNING_TOPICS[b].id].solved?'ob-map-link is-lit':'ob-map-link'}/>)}
        {mapTopics.map((t,i)=>{const count=summary.topics[t.id];return <a key={t.id} href="#learning-drills" className="ob-map-topic" role="link" tabIndex={0} aria-current={topic===t.id?'true':undefined} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();chooseTopic(t.id,true);}}} aria-label={`Practice ${t.label}; ${count.solved} correct answers logged`} onClick={event=>{event.preventDefault();chooseTopic(t.id,true);}}><g transform={`translate(${t.x} ${t.y})`} className={`ob-map-node${count.solved?' is-lit':''}${topic===t.id?' is-selected':''}`}>
          <circle r="34" className="ob-map-halo"/><circle r="18" className="ob-map-ring"/>
          <path d="M0 -9 2 -2 9 0 2 2 0 9 -2 2 -9 0 -2 -2Z" className="ob-map-star"/>
          <text x="0" y="-43" className="ob-map-number">{pad(i+1)}</text><text x="0" y="47" className="ob-map-label">{t.label}</text>
          <text x="0" y="65" className="ob-map-count">{count.solved?`${count.solved} correct · ${count.retested} retested`:'Open to explore'}</text>
        </g></a>;})}
      </svg>
      <div className="ob-map-legend"><span><i className="is-lit"/>Correct at least once</span><span><i/>No correct answer logged yet</span><p>Select a star to practice that topic. Connections are a visual guide, not prerequisites; brightness is not a knowledge percentage.</p></div>
    </div>
    <div className="ob-learning-stats" aria-label="Your practice evidence"><div><strong>{summary.attempted}</strong><span>different questions tried</span></div><div><strong>{summary.firstCorrect}</strong><span>correct on first attempt</span></div><div><strong>{summary.retested}</strong><span>successful delayed retests</span></div><div><strong>{summary.practiceAttempts}</strong><span>total attempts logged</span></div></div>
    <div className="ob-learning-evidence"><div><p className="ob-kicker">Small milestones</p><h2>Proof of practice.</h2><p>These marks describe what you did on these questions. They do not certify expertise, predict intelligence, or reward agreement with the book.</p></div><ul className="ob-learning-milestones">{milestones.map(m=><li key={m.title} className={m.earned?'is-earned':''}><span className="ob-milestone-symbol" aria-hidden="true">{m.symbol}</span><div><strong>{m.title}</strong><span>{m.detail}</span><small>{m.earned?'Recorded':'Not yet recorded'}</small></div></li>)}</ul></div>
    <section className="ob-learning-calibration ob-panel" aria-labelledby="learning-calibration-title"><div><p className="ob-kicker">Confidence, held gently</p><h2 id="learning-calibration-title">Was “confident” reliable?</h2><p>{summary.confidentTotal?<>Of <strong>{summary.confidentTotal}</strong> first predictions marked confident, <strong>{summary.confidentCorrect}</strong> were correct.</>:'Mark your confidence before answering to compare how it feels with what happens.'}</p></div><p className="ob-muted">Only the first prediction for each question enters this comparison. Small samples and repeated topics limit what it tells you. Uncertainty earns the same credit as confidence.</p></section>
    <section className="ob-learning-drills" aria-labelledby="learning-drills-title" id="learning-drills">
      <p className="ob-kicker">18 short transfer questions · one at a time</p><h2 id="learning-drills-title" tabIndex={-1} ref={practiceHeading}>Try it somewhere new.</h2>
      <p className="ob-muted">Try one prediction about a mechanism, a changed setting, or the limits of a finding. You can choose another topic below.</p>

      <div className="ob-learning-question-nav"><button className="ob-button" disabled={questionIndex===0} onClick={()=>setQuestionIndex(index=>Math.max(0,index-1))}>← Previous</button><p aria-live="polite" aria-atomic="true"><strong>Question {questionIndex+1} of {drills.length}</strong><span>{current.title}</span></p><button className="ob-button" disabled={questionIndex>=drills.length-1} onClick={()=>setQuestionIndex(index=>Math.min(drills.length-1,index+1))}>Next →</button></div>
      <p className="ob-learning-question-history">{currentRecord?.solvedAt!==undefined?'Already answered correctly. Revisit the distinction; repeating it adds no XP.':currentRecord?'You have tried this question. Your first prediction remains in the log.':'A fresh prediction. Choose your answer before opening the explanation.'}</p>
      <div className="ob-learning-current"><LearningCheckpoint key={current.id} {...current} showStorageNotice={false}/></div>
      <p className="ob-learning-change-topic">Or choose a different topic</p>
      <div className="ob-learning-topic-filter" role="group" aria-label="Practice topic"><button aria-pressed={topic==='all'} onClick={()=>chooseTopic('all',true)}>All topics</button>{LEARNING_TOPICS.map(t=><button key={t.id} aria-pressed={topic===t.id} onClick={()=>chooseTopic(t.id,true)}>{t.label}<span>{summary.topics[t.id].solved} correct</span></button>)}</div>
      <p className="ob-small ob-muted">All 18 questions remain available. Progress follows each question across topic filters and return visits. No answer asks you to endorse a policy or the book’s conclusion.</p>
    </section>
    <section className="ob-learning-storage ob-panel" aria-labelledby="learning-storage-title"><div><p className="ob-kicker">Yours to keep or erase</p><h2 id="learning-storage-title">A local practice log.</h2><p>Saved only in this browser’s storage for this site. It does not sync between devices. Records are self-reported and editable by anyone with access to this browser; these are practice counters, not verified scores. This log stores question IDs, outcomes, confidence and times, up to {MAX_LEARNING_ATTEMPTS} attempts. It does not store your notes or written answers.</p>{!durable&&<p className="ob-learning-warning" role="status">Storage is unavailable or full. Current practice may disappear when this tab closes. Export a copy to keep it.</p>}{recovered&&<p className="ob-learning-warning" role="status">An unreadable or partially invalid learning log was recovered. Some previous entries could not be restored.</p>}{summary.practiceAttempts>=MAX_LEARNING_ATTEMPTS&&<p className="ob-learning-warning">The {MAX_LEARNING_ATTEMPTS}-attempt cap is reached. Practice still works, but further attempts will not be saved until you erase this log.</p>}</div><div className="ob-learning-storage-actions"><button className="ob-button" onClick={()=>{try{exportLearningProgress();setNotice('Your learning-log download is ready.');}catch{setNotice('The download could not be created in this browser. Your log is unchanged.');}}}>Export learning log ↓</button>{!confirmErase?<button className="ob-text-link" onClick={()=>setConfirmErase(true)}>Erase this learning log…</button>:<div className="ob-learning-erase"><p>Erase all learning attempts and XP saved in this browser? Your notebook and unrelated site data stay intact.</p><button className="ob-button" onClick={()=>{eraseLearningProgress();setConfirmErase(false);setNotice('The learning log was erased from this tab. Check any storage warning above.');}}>Erase learning log</button><button className="ob-text-link" onClick={()=>setConfirmErase(false)}>Keep it</button></div>}<p role="status" className="ob-small">{notice}</p><a className="ob-text-link" href="#/learn">Explore the neural workshop →</a></div></section>
  </section>;
}
