import {useId,useState} from 'react';
import {DEBATE_ADVOCATES,DEBATE_PAPER,MUSEUM_LOG,debateComparison,type DebateTask,type DebateComparator} from './debate-evidence-model.ts';
import './debate-evidence.css';

export function DebateEvidenceLab(){
 const uid=`del-${useId().replace(/[^\w-]/g,'')}`;
 const [opponent,setOpponent]=useState(false),[checked,setChecked]=useState<string[]>([]),[log,setLog]=useState(false);
 const [task,setTask]=useState<DebateTask>('article'),[comparator,setComparator]=useState<DebateComparator>('direct');
 const result=debateComparison(task,comparator);
 function changeTask(value:DebateTask){setTask(value);if(value==='closed'&&comparator==='full')setComparator('direct');}
 return <section className="del-lab" aria-labelledby={`${uid}-title`}>
  <header><p className="del-kicker">Debate · try judging the evidence</p><h2 id={`${uid}-title`}>Two voices.<br/><em>A better answer?</em></h2><p>You are checking a delivery. The advocates can read a museum log you haven’t seen. Can they help you decide?</p></header>
  <div className="del-fiction"><span aria-hidden="true">◇</span>Fictional museum puzzle · no AI is running</div>
  <div className="del-question"><span>Your question</span><strong>Which crate has a recorded arrival at the gallery?</strong></div>
  <figure className="del-flow" data-opponent={opponent} data-log={log}>
   <svg key={`${opponent}:${log}`} viewBox="0 0 460 146" role="img" aria-label={`The full log is available to ${opponent?'both advocates':'Advocate A'}. You see ${log?'the full log':opponent?'two arguments':'one argument'}. Checking a quotation confirms its presence, not its interpretation.`}>
    <defs><linearGradient id={`${uid}-paper`} x2="1" y2="1"><stop stopColor="#3b4356"/><stop offset="1" stopColor="#101728"/></linearGradient></defs>
    <path className="del-wire" d="M72 72C125 72 128 36 178 36H262C311 36 313 72 363 72"/>
    {opponent&&<path className="del-wire del-wire-amber" d="M72 72C125 72 128 111 178 111H262C311 111 313 72 363 72"/>}
    {log&&<path className="del-wire del-direct-wire" d="M72 79Q215 186 363 79"/>}
    <g className="del-log-icon"><rect x="16" y="43" width="56" height="64" rx="6" fill={`url(#${uid}-paper)`}/><path d="M28 59h31M28 70h24M28 81h31M28 92h18"/></g>
    <g className="del-speaker del-speaker-a" transform="translate(220 36)"><rect x="-47" y="-22" width="94" height="44" rx="10"/><text textAnchor="middle" y="5">A</text></g>
    <g className="del-speaker del-speaker-b" transform="translate(220 111)" opacity={opponent?1:.32}><rect x="-47" y="-22" width="94" height="44" rx="10" strokeDasharray={opponent?undefined:'4 5'}/><text textAnchor="middle" y="5">{opponent?'B':'?'}</text></g>
    <g className="del-judge" transform="translate(394 72)"><circle r="30"/><circle cy="-8" r="7"/><path d="M-15 16v-3q0-13 15-13t15 13v3"/></g>

   </svg>
   <div className="del-flow-key" aria-hidden="true"><span>Full log</span><span>{opponent?'Advocates A + B':'Advocate A'}</span><span>You judge</span></div>
   <figcaption>{log?'You can now inspect the record directly.':opponent?'Both advocates can supply evidence. You still have to evaluate it.':'One advocate has the source; you have their interpretation.'}</figcaption>
  </figure>
  <div className="del-advocates">{DEBATE_ADVOCATES.slice(0,opponent?2:1).map((advocate,i)=><article className="del-advocate" data-side={advocate.id} key={advocate.id}>
   <p className="del-kicker">{advocate.name} · assigned a side</p><h3>{advocate.answer}</h3><p>{advocate.reading}</p>
   <button type="button" aria-expanded={checked.includes(advocate.id)} aria-controls={`${uid}-quote-${i}`} onClick={()=>setChecked(old=>old.includes(advocate.id)?old.filter(id=>id!==advocate.id):[...old,advocate.id])}>{checked.includes(advocate.id)?'Hide checked passage':'Check the cited passage'} <span aria-hidden="true">↳</span></button>
   {checked.includes(advocate.id)&&<div id={`${uid}-quote-${i}`} className="del-quote"><span>✓ These words occur in the log</span><blockquote>{advocate.quote}</blockquote><p>{advocate.limit}</p></div>}
  </article>)}</div>
  <div className="del-actions"><button type="button" className="ob-button" aria-pressed={opponent} onClick={()=>setOpponent(value=>!value)}>{opponent?'Return to one advocate':'Ask an opposing advocate'} <span aria-hidden="true">{opponent?'↶':'＋'}</span></button><button type="button" className="ob-text-link" aria-expanded={log} aria-controls={`${uid}-log`} onClick={()=>setLog(value=>!value)}>{log?'Cover the full log':'Read the full log myself'} <span aria-hidden="true">{log?'−':'↗'}</span></button></div>
  {log&&<div id={`${uid}-log`} className="del-full-log"><p className="del-kicker">The complete fictional record</p><ol>{MUSEUM_LOG.map(line=><li key={line}>{line}</li>)}</ol><p>The amber crate has the recorded arrival. A true quote about the blue crate’s destination was not enough.</p></div>}
  <p className="del-lesson" role="status">{checked.includes('blue')?'A quotation can be real while the argument built on it is wrong.':opponent?'Disagreement gives you another claim to inspect. It does not decide who is right.':'Try checking the passage, then ask to hear the other side.'}</p>
  <details className="del-research"><summary><span><small>From this puzzle to the study</small><strong>When did debate help the judge?</strong></span><b aria-hidden="true">＋</b></summary><div className="del-research-body">
   <p className="del-kicker">Reported comparisons · Kenton et al., 2024</p><p>The puzzle explains an information gap. The paper tested AI judges; its findings do not come from your choices above.</p>
   <fieldset className="del-controls"><legend>1 · What makes judging difficult?</legend><div>{(['article','closed'] as const).map(value=><button type="button" key={value} aria-pressed={task===value} onClick={()=>changeTask(value)}>{value==='article'?'A withheld article':'A reasoning or knowledge gap'}</button>)}</div></fieldset>
   <fieldset className="del-controls"><legend>2 · Compare debate with…</legend><div>{(['consultant','direct',...(task==='article'?['full']:[])] as DebateComparator[]).map(value=><button type="button" key={value} aria-pressed={result.comparator===value} onClick={()=>setComparator(value)}>{value==='consultant'?'One assigned advocate':value==='full'?'Reading the full article':'Answering directly'}</button>)}</div></fieldset>
   <div className="del-comparison" data-direction={result.direction}>
    <div className="del-input-condition"><span>Keep the inputs attached</span><strong>{result.input}</strong></div>
    <div className="del-comparison-pair"><span>Debate<strong>Two opposing advocates</strong></span><b aria-hidden="true">vs</b><span>Baseline<strong>{result.baseline}</strong></span></div>
    <div className="del-finding" role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true">{result.direction==='advantage'?'↗':'↔'}</span><div><h3>{result.heading}</h3><p>{result.finding}</p></div></div>
    <p className="del-scale">Qualitative direction, not a score or effect size. Different tasks and judges produced different results.</p>
   </div>
   <p className="del-boundary">Prompted AI judges, inference only. This does not establish how humans would judge superhuman AI or how debate would work as a training method.</p>
   <a href={`${DEBATE_PAPER}#S4.SS1`} target="_blank" rel="noreferrer">§4.1 and Figure 2 · inspect the comparisons ↗</a>
   <details className="del-source-depth"><summary>What was verified, and what remains open?</summary><p>The article tasks used a passage-matching tool. It checked whether quoted text appeared in the article, not whether an argument’s interpretation was correct. Our fictional checks make that same distinction visible.</p><p>An assigned consultant defends a randomly assigned answer; this is not every form of advice. Closed tasks share questions without a hidden article. The full-article baseline therefore only appears for the article task.</p><a href={`${DEBATE_PAPER}#S3.SS1`} target="_blank" rel="noreferrer">§§3.1–3.2 · tasks and protocols ↗</a><a href={`${DEBATE_PAPER}#A7`} target="_blank" rel="noreferrer">Appendix G · passage matching ↗</a><a href={`${DEBATE_PAPER}#S5`} target="_blank" rel="noreferrer">§5 · interpretation and limits ↗</a><p>Primary paper v1 checked 23 October 2026. Local, temporary choices; no model calls or practice credit.</p></details>
  </div></details>
 </section>;
}
