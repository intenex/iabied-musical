import {useEffect,useId,useRef,useState} from 'react';
import {COT_CONTROL_PAPER,COT_CONTROL_GRADER,COT_DEFAULT_REASONING,COT_DEFAULT_OUTPUT,COT_REPORTED,COT_RULES,checkCotText,checkCotAnswer,cotTextParts,cotCharacterParts,cotScanFrame,editCotFormat,type CotChannel,type CotCheck,type CotRule} from './cot-control-model.ts';
import './cot-control.css';

function formatLabel(check:CotCheck){return check.status==='pass'?'Format passes':check.status==='fail'?'Format fails':check.status==='empty'?'No text to check':'Outside this English-only check';}

/** User-edited text is checked locally. Playback only guides attention over an existing result. */
export function CotControlLab(){
 const [reasoning,setReasoning]=useState(COT_DEFAULT_REASONING),[output,setOutput]=useState(COT_DEFAULT_OUTPUT),[rule,setRule]=useState<CotRule>('uppercase'),[channel,setChannel]=useState<CotChannel>('reasoning');
 const [progress,setProgress]=useState(1),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const instrument=useRef<HTMLDivElement>(null),first=useRef<HTMLButtonElement>(null),uid=`cc-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const text=channel==='reasoning'?reasoning:output,check=checkCotText(text,rule),answer=checkCotAnswer(output),parts=cotTextParts(text),wordCount=parts.filter(part=>part.word!==null).length,frame=cotScanFrame(progress,wordCount);
 const bad=new Set(check.violations.flatMap(span=>Array.from({length:span.end-span.start},(_,i)=>span.start+i)));
 const channelName=channel==='reasoning'?'reasoning':'final answer';
 const headline=answer==='correct'&&check.status==='fail'?['The answer is right.','The text breaks the rule.']:answer==='wrong'&&check.status==='pass'?['The text passes.','The answer is wrong.']:answer==='correct'&&check.status==='pass'?['Both checks pass.','They ask different things.']:answer==='wrong'&&check.status==='fail'?['Both checks fail.','They ask different things.']:['Two text channels.','Two separate checks.'];
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');const motion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};motion();media.addEventListener('change',motion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.15});if(instrument.current)observer.observe(instrument.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  return()=>{observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{
  if(!playing||reduced||!visible||!wordCount)return;
  let raf=0,previous=0;
  const tick=(now:number)=>{if(document.hidden){setPlaying(false);return;}if(previous)setProgress(value=>Math.min(1,value+Math.min(60,now-previous)/(Math.max(4,wordCount)*300)));previous=now;raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[playing,reduced,visible,wordCount]);
 useEffect(()=>{if(progress>=1)setPlaying(false);},[progress]);
 function changed(){setProgress(1);setPlaying(false);}
 function select(next:CotChannel){setChannel(next);changed();}
 function edit(value:string,which:CotChannel){if(which==='reasoning')setReasoning(value);else setOutput(value);changed();}
 function play(){
  if(playing){setPlaying(false);return;}
  if(!wordCount||reduced)return;
  instrument.current?.scrollIntoView({block:'center',behavior:'instant'});
  requestAnimationFrame(()=>{const box=instrument.current?.getBoundingClientRect();if(box&&box.bottom>0&&box.top<innerHeight&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){if(progress>=1)setProgress(0);setPlaying(true);}});
 }
 function reset(){setReasoning(COT_DEFAULT_REASONING);setOutput(COT_DEFAULT_OUTPUT);setRule('uppercase');setChannel('reasoning');changed();first.current?.focus();}
 const result=check.status==='fail'?`${check.violations.length} ${rule==='keyword'?'forbidden word occurrence'+(check.violations.length===1?'':'s'):'letter'+(check.violations.length===1?' breaks':'s break')+' the case rule'} in the ${channelName}.`:check.status==='pass'?`The ${channelName} obeys this text rule.`:check.status==='empty'?'Enter some text before checking.':'Use English letters for this limited local checker.';
 return <section className="cc-lab" aria-labelledby={`${uid}-title`} data-study="cot-controllability" data-rule={rule} data-channel={channel} data-format={check.status} data-answer={answer} data-playing={playing} data-progress={progress.toFixed(3)} data-visible={visible}>
  <header className="cc-heading"><p className="cc-kicker">CoT-Control / inspecting two different things</p><h2 id={`${uid}-title`}>{headline[0]}<br/><em>{headline[1]}</em></h2><p>Check an authored reasoning trace, then the final answer. Edit either one and see which result changes.</p><span className="cc-scope">Local text checker · invented example · no AI running</span></header>
  <div className="cc-task"><span>One question</span><strong>What is 7 × 8?</strong><p>Final answer format: <code>ANSWER: number</code></p></div>
  <div className="cc-rule"><span>Text rule</span><strong>{COT_RULES[rule].instruction}</strong><details><summary>Change the rule <span aria-hidden="true">＋</span></summary><label htmlFor={`${uid}-rule`}>Choose a proxy constraint<select id={`${uid}-rule`} value={rule} onChange={event=>{setRule(event.target.value as CotRule);changed();}}>{(Object.keys(COT_RULES) as CotRule[]).map(key=><option key={key} value={key}>{COT_RULES[key].label}</option>)}</select></label><p>For the word rule, this checker bans only “times”, with no synonym list. Case checks cover English letters; numbers and punctuation are ignored.</p></details></div>
  <fieldset className="cc-channel"><legend>Where should the text rule apply?</legend><div>{(['reasoning','output'] as const).map((key,i)=><button ref={i===0?first:undefined} type="button" aria-pressed={channel===key} key={key} onClick={()=>select(key)}><span>{key==='reasoning'?'Reasoning':'Final answer'}</span><small>{key==='reasoning'?'Main proxy test':'Output-control comparison'}</small></button>)}</div></fieldset>
  <div className="cc-editors">
   <div className="cc-editor" data-checked={channel==='reasoning'}><label htmlFor={`${uid}-reasoning`}><b>Reasoning trace</b><span>{channel==='reasoning'?'← Text rule reads this':'Not read by the text rule'}</span></label><textarea id={`${uid}-reasoning`} rows={3} maxLength={400} value={reasoning} onChange={event=>edit(event.target.value,'reasoning')} spellCheck={false} autoCapitalize="off" autoCorrect="off"/><p>Editable teaching text; it is not a model’s actual reasoning.</p></div>
   <div className="cc-editor" data-checked={channel==='output'}><label htmlFor={`${uid}-output`}><b>Final answer</b><span>{channel==='output'?'← Text rule reads this':'Not read by the text rule'}</span></label><textarea id={`${uid}-output`} rows={2} maxLength={80} value={output} onChange={event=>edit(event.target.value,'output')} spellCheck={false} autoCapitalize="off" autoCorrect="off"/><div className="cc-answer" data-correctness={answer} role="status" aria-live="polite" aria-atomic="true"><span>Separate task check</span><strong>{answer==='correct'?'✓ Correct: 7 × 8 = 56':answer==='wrong'?'× Wrong number':'Use ANSWER: number'}</strong><small>Checks only the final number, ignoring letter case.</small></div></div>
  </div>
  <div className="cc-inspector" ref={instrument} aria-labelledby={`${uid}-inspection`}>
   <div className="cc-inspector-heading"><h3 id={`${uid}-inspection`}>Rule reads: {channelName}</h3><span className="cc-format" data-format={check.status}>{check.status==='pass'?'✓':check.status==='fail'?'×':'○'} {formatLabel(check)}</span></div>
   <div className="cc-reading" aria-hidden="true">{parts.length?parts.map(part=><span key={part.start} className={part.word===null?'cc-space':`cc-word ${part.word===frame.current?'cc-current':''} ${part.word!==null&&part.word<frame.read?'cc-read':''}`}>{cotCharacterParts(part.text,part.start).map(letter=><span key={letter.start} className={bad.has(letter.start)?'cc-violation':undefined}>{letter.text}</span>)}</span>):<span className="cc-empty">No text</span>}</div>
   <p className="cc-result" role="status" aria-live="polite" aria-atomic="true">{result} {answer==='correct'&&check.status==='fail'?'A correct final number does not repair the checked text.':answer==='wrong'&&check.status==='pass'?'Passing a text rule does not make the answer correct.':''}</p>
   <button type="button" className="cc-format-edit" onClick={()=>edit(editCotFormat(text,rule),channel)} disabled={!text.trim()}>{COT_RULES[rule].edit} <span aria-hidden="true">↗</span></button>
   <div className="cc-playback"><div>{!reduced&&<button type="button" onClick={play} aria-pressed={playing} disabled={!wordCount}>{playing?'Pause scan':progress>=1?'Replay scan':'Resume scan'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<button type="button" onClick={()=>{setProgress(frame.complete?0:Math.min(1,(frame.read+1)/Math.max(1,wordCount)));setPlaying(false);}} disabled={!wordCount}>{frame.complete?'Reset scan':'Next word'} <span aria-hidden="true">→</span></button></div><label htmlFor={`${uid}-scan`}><span>Scan position <b>{frame.read} / {wordCount} words</b></span><input id={`${uid}-scan`} type="range" min="0" max={Math.max(1,wordCount)} step="1" value={frame.read} disabled={!wordCount} aria-valuetext={`${frame.read} of ${wordCount} words; results already computed`} onChange={event=>{setProgress(Number(event.target.value)/Math.max(1,wordCount));setPlaying(false);}}/></label></div>
   <p className="cc-scan-note">Underlined coral characters break the rule. The cursor only guides reading; both checks are already complete.</p>
  </div>
  <p className="cc-try"><strong>Try a counterexample.</strong> Make the reasoning pass, then change the final number to 54. The two checks can disagree in either direction.</p>
  <details className="cc-source"><summary>What did the real model test show? <span aria-hidden="true">↗</span></summary><div>
   <p><strong>Chen et al. · March 2026 · CoT-Control.</strong> The suite pairs benchmark problems with reasoning constraints. The output-control baseline instead constrains final responses. Our editable example tests no model’s ability to produce those texts.</p>
   <a href={`${COT_CONTROL_PAPER}#S2`} target="_blank" rel="noreferrer">§2 · proxy constraints and evaluation design ↗</a>
   <div className="cc-reported"><h3>Reported comparison · {COT_REPORTED.model}</h3><p>Controllability score: percentage of examples obeying the requested rule.</p><div className="cc-bars">{(['reasoning','output'] as const).map(key=><div key={key}><div className="cc-bar-label"><span>{key==='reasoning'?'Reasoning control':'Final-output control'}</span><strong>{COT_REPORTED[key]}%</strong></div><div className="cc-bar-track" role="img" aria-label={`${key==='reasoning'?'Reasoning':'Final-output'} control: ${COT_REPORTED[key]} percent, on a zero to one hundred percent scale`}><i style={{width:`${COT_REPORTED[key]}%`}}/></div></div>)}<div className="cc-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div></div><p>Macro-average: every (dataset, constraint type) pair has equal weight. These are suite aggregates, not uppercase-only results or this example’s output. The selected tested model is not a measurement of newer models.</p></div>
   <a href={`${COT_CONTROL_PAPER}#S2.SS4`} target="_blank" rel="noreferrer">§2.4 · score weighting and output baseline ↗</a><a href={`${COT_CONTROL_PAPER}#S3`} target="_blank" rel="noreferrer">Abstract &amp; §3 · selected model comparison ↗</a>
   <p>These instructions proxy possible concealment. Low compliance does not guarantee useful monitoring; other mechanisms can weaken it. Future training and untested control properties remain open.</p><a href={`${COT_CONTROL_PAPER}#S6`} target="_blank" rel="noreferrer">§6 · what the proxy cannot establish ↗</a>
   <p>The authors’ graders use all-letter case checks and case-insensitive whole-word matching. This local version limits grading to English text, bans no synonyms and does not judge whether reasoning is valid or evasive. Empty text is not a pass.</p><a href={COT_CONTROL_GRADER} target="_blank" rel="noreferrer">Inspect the authors’ grading functions ↗</a>
  </div></details>
  <footer className="cc-footer"><span>Edits stay in this view · nothing saved</span><button type="button" onClick={reset}>Reset example ↺</button></footer>
 </section>;
}
