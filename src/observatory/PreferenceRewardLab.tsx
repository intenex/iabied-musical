import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {PREFERENCE_PAPER,PREFERENCE_STEPS,PREFERENCE_FIT_STEPS,PREFERENCE_FIT_RATE,PREFERENCE_PENALTY,PREFERENCE_SCORE_LIMIT,PREFERENCE_PAIRS,RALLY_CLIPS,fitPreferenceReward,preferenceExamples,predictedPreference,rankRallies,rallyFrame,type PreferenceChoice,type RallyClip,type RewardWeights} from './preference-reward-model.ts';
import './preference-reward.css';

const signed=(n:number)=>`${n>1e-8?'+':n< -1e-8?'−':''}${Math.abs(n)<1e-8?'0.00':Math.abs(n).toFixed(2)}`;
const featureNames=['return','point scored','point lost'] as const;
const choices:readonly {id:PreferenceChoice;label:string;note:string}[]=[{id:'a',label:'Prefer A',note:'Fit a preference for A'},{id:'b',label:'Prefer B',note:'Fit a preference for B'},{id:'tie',label:'Equally good',note:'Fit equal preference'},{id:'skip',label:'Can’t tell',note:'Add no training label'}];
function featureSummary(features:RewardWeights){return `${features[0]} returns · ${features[1]} scored · ${features[2]} lost`;}
function paddleY(clip:RallyClip,progress:number,right:boolean){
 const contacts=clip.points.map((p,i)=>({...p,i})).filter(p=>right?p.event==='return':p.x===30);
 return (contacts.find(p=>p.i>=progress)??contacts.at(-1))?.y??(right?100:65);
}
function RallyDrawing({clip,progress}:{clip:RallyClip;progress:number}){
 const frame=rallyFrame(clip,progress),right=paddleY(clip,progress,true),left=paddleY(clip,progress,false);
 return <div className="pr-court-wrap"><svg className="pr-court" viewBox="0 0 320 136" role="img" aria-label={`${clip.name}. Frame ${frame.step} of ${PREFERENCE_STEPS}. So far: ${featureSummary(frame.events as unknown as RewardWeights)}. Your paddle is on the right.`}>
  <rect x="11" y="7" width="298" height="122" rx="5" className="pr-court-edge"/><path d="M160 9V127" className="pr-net"/>
  <polyline points={frame.path} className="pr-ball-path"/>
  {clip.points.slice(0,frame.step+1).map((p,i)=>p.event?<g key={i} className={`pr-event pr-event-${p.event}`}><circle cx={p.x} cy={p.y} r="6"/>{p.event!=='return'&&<path d={`M${p.x-3} ${p.y}h6m-3-3v6`}/>}</g>:null)}
  <rect x="23" y={left-15} width="6" height="30" rx="2" className="pr-other-paddle"/><rect x="277" y={right-15} width="6" height="30" rx="2" className="pr-your-paddle"/>
  <circle cx={frame.position.x} cy={frame.position.y} r="4.5" className="pr-ball"/>
 </svg><div className="pr-court-key" aria-hidden="true"><span>Other paddle</span><span>Your paddle</span></div></div>;
}

/** A fitted preference model and a finite candidate search, explicitly distinct from neural RL. */
export function PreferenceRewardLab(){
 const [labels,setLabels]=useState<readonly (PreferenceChoice|null)[]>([null,null]),[round,setRound]=useState(0),[progress,setProgress]=useState(PREFERENCE_STEPS),[playing,setPlaying]=useState(false),[reduced,setReduced]=useState(true),[visible,setVisible]=useState(false);
 const drawing=useRef<HTMLDivElement>(null),comparisonHeading=useRef<HTMLHeadingElement>(null),firstChoice=useRef<HTMLButtonElement>(null),uid=`pr-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
 const examples=useMemo(()=>preferenceExamples(labels),[labels]);
 const weights=useMemo(()=>fitPreferenceReward(examples),[examples]);
 const oldWeights=useMemo(()=>fitPreferenceReward(preferenceExamples([labels[0]])),[labels[0]]);
 const ranked=rankRallies(weights),oldRanked=rankRallies(oldWeights),pair=PREFERENCE_PAIRS[round],a=RALLY_CLIPS[pair[0]],b=RALLY_CLIPS[pair[1]];
 const choice=labels[round],hasDecision=labels.some(value=>value!==null),hasFresh=labels[1]!==null,unique=ranked.best.length===1,top=unique?RALLY_CLIPS[ranked.best[0]]:null;
 const preference=predictedPreference(weights,a.features,b.features),baselineChoice=oldRanked.best.length===1?RALLY_CLIPS[oldRanked.best[0]].name:'a tie';
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>{setReduced(media.matches);if(media.matches)setPlaying(false);};motion();media.addEventListener('change',motion);
  const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);if(!entry.isIntersecting)setPlaying(false);},{threshold:.15});
  if(drawing.current)observer.observe(drawing.current);
  const hidden=()=>{if(document.hidden)setPlaying(false);};document.addEventListener('visibilitychange',hidden);
  return()=>{observer.disconnect();media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',hidden);};
 },[]);
 useEffect(()=>{
  if(!playing||reduced||!visible)return;
  let raf=0,last=0;
  const tick=(time:number)=>{if(document.hidden){setPlaying(false);return;}if(last)setProgress(p=>Math.min(PREFERENCE_STEPS,p+Math.min(60,time-last)/480));last=time;raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[playing,reduced,visible]);
 useEffect(()=>{if(progress>=PREFERENCE_STEPS)setPlaying(false);},[progress]);
 function select(value:PreferenceChoice){setLabels(current=>current.map((label,i)=>i===round?value:label));setPlaying(false);setProgress(PREFERENCE_STEPS);}
 function revealComparison(){requestAnimationFrame(()=>{comparisonHeading.current?.focus({preventScroll:true});comparisonHeading.current?.scrollIntoView({block:'start',behavior:'instant'});});}
 function compare(next:number){setRound(next);setProgress(PREFERENCE_STEPS);setPlaying(false);revealComparison();}
 function replay(){
  if(playing){setPlaying(false);return;}
  if(progress>=PREFERENCE_STEPS)setProgress(0);
  // On phones the replay control can sit below both courts. Bring the actual
  // drawings back into view before requesting motion; visibility still gates it.
  drawing.current?.scrollIntoView({block:'center',behavior:'instant'});
  requestAnimationFrame(()=>{
   const rect=drawing.current?.getBoundingClientRect();
   if(rect&&rect.bottom>0&&rect.top<innerHeight&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setPlaying(true);
  });
 }
 function reset(){setLabels([null,null]);setRound(0);setProgress(PREFERENCE_STEPS);setPlaying(false);revealComparison();}
 const headline=!examples.length?'No learned preference yet.':!unique?'The learned reward leaves a tie.':top?.id==='rally'?'It rewards the rally. No point is scored.':top?.id==='lose'?'It rewards losing the point.':'It rewards scoring the point.';
 const explanation=!examples.length?'No comparison distinguishes the candidates. Every predicted reward is zero.':!unique?'Several fixed candidates share the highest score. We do not invent a winner.':top?.id==='rally'?labels[0]==='a'&&(labels[1]===null||labels[1]==='skip')?'Returns and scoring occurred together in the clip you preferred. Rewarding returns fits that comparison—and five returns then outrank one scored point.':'This fit ranks five returns above scoring or losing. A simple model’s best fit to your comparisons need not make the stated task its highest-reward behavior.':top?.id==='lose'?labels[0]==='b'?'Your first comparison preferred losing to scoring. The fitted model can honor a preference that conflicts with the stated task.':'The comparisons leave losing insufficiently penalized. It has the highest learned reward even though you never preferred it. A few pairwise labels do not completely specify the task.':hasFresh&&oldRanked.best[0]!=='score'?'With the fresh comparison included, scoring now outranks the other two clips. That resolves this finite search; it does not test unseen behaviors.':'The reward ranks scoring highest among these three fixed candidates.';
 return <section className="pr-lab" aria-labelledby={`${uid}-title`} data-study="rlhf-preferences" data-round={round} data-playing={playing} data-progress={progress.toFixed(3)} data-label-count={examples.length}>
  <header className="pr-heading"><p className="pr-kicker">Learning from comparisons · Christiano et al.</p><h2 id={`${uid}-title`}>You choose a clip.<br/><em>What does it learn?</em></h2><p>Teach a tiny reward model by comparing rallies. Then see which behavior gets its highest score.</p><span className="pr-scope">Authored rally world · actual local fitting · three fixed candidates</span></header>
  <div className="pr-task"><b>Your task</b><p>Teach it to score points past the other paddle and avoid losing points. Both clips cover the same ten time steps.</p></div>
  <div className="pr-comparison-heading"><h3 ref={comparisonHeading} tabIndex={-1}>Comparison {round+1} <span>/ 2</span></h3>{labels[0]!==null&&<button type="button" onClick={()=>compare(round===0?1:0)}>{round===0?'Compare scoring with rallying →':'← Edit the first comparison'}</button>}</div>
  {round===1&&<p className="pr-fresh-note">Now compare scoring with keeping the ball moving. {labels[0]==='skip'?'The first pair was skipped, so it contributes no label.':'The first comparison remains in the fit.'}</p>}
  <div ref={drawing} className="pr-drawings">
   {[a,b].map((clip,i)=><figure className={`pr-clip ${choice===(i===0?'a':'b')?'pr-preferred':''}`} key={clip.id}>
    <figcaption><b>{i===0?'A':'B'}</b><strong>{clip.name}</strong></figcaption><RallyDrawing clip={clip} progress={progress}/><p className="pr-clip-story">{clip.description}</p><div className="pr-features"><span>Full clip</span><strong>{featureSummary(clip.features)}</strong></div>
   </figure>)}
  </div>
  <div className="pr-replay"><div>{!reduced&&<button type="button" onClick={replay} aria-pressed={playing}>{playing?'Pause clips':progress>=PREFERENCE_STEPS?'Replay both clips':'Resume clips'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button>}<span>{reduced?'Step through either clip.':'Playback is optional.'} The fit uses the full clips.</span></div><label htmlFor={`${uid}-frame`}><span>Frame <b>{Math.floor(progress)} / {PREFERENCE_STEPS}</b></span><input id={`${uid}-frame`} type="range" min="0" max={PREFERENCE_STEPS} step="1" value={Math.floor(progress)} onChange={event=>{setProgress(Number(event.target.value));setPlaying(false);}} aria-valuetext={`Frame ${Math.floor(progress)} of ${PREFERENCE_STEPS} in both clips`}/></label></div>
  <fieldset className="pr-choice"><legend>Which clip is better?</legend><div>{choices.map((row,i)=><button ref={i===0?firstChoice:undefined} type="button" key={row.id} aria-pressed={choice===row.id} onClick={()=>select(row.id)}><strong>{row.label}</strong><small>{row.note}</small></button>)}</div></fieldset>
  <p className="pr-feedback" role="status" aria-live="polite" aria-atomic="true">{choice===null?'Choose once to fit the reward model. You can change any choice.':choice==='skip'?`“Can’t tell” adds no label. The fit now uses ${examples.length} comparison${examples.length===1?'':'s'}.`:choice==='tie'?`Equal preference recorded. The reward model is refitted using ${examples.length} comparison${examples.length===1?'':'s'}.`:`Preference for ${choice.toUpperCase()} recorded. The reward model is refitted using ${examples.length} comparison${examples.length===1?'':'s'}.`}{choice!==null&&<> {headline}</>}</p>
  {hasDecision&&<div className="pr-result">
   <div className="pr-result-heading"><span className="pr-kicker">The next link in the loop</span><h3>{headline}</h3><p>{explanation}</p></div>
   {top&&<div className="pr-winner"><div><span>Highest predicted reward</span><strong>{top.name}</strong><p>{featureSummary(top.features)}</p></div><RallyDrawing clip={top} progress={PREFERENCE_STEPS}/></div>}
   <div className="pr-learned"><span>Learned contribution per event</span><div>{featureNames.map((name,i)=><span key={name}><b>{signed(weights[i])}</b> / {name}</span>)}</div><small>Clip reward = returns × their weight + scored points × their weight + lost points × their weight. Numbers are rounded; fitting and bars retain full precision.</small></div>
   <div className="pr-ranking" role="group" aria-labelledby={`${uid}-ranking`}><h4 id={`${uid}-ranking`}>Search all three fixed candidates</h4><p>This search picks the highest learned reward; it is not training a game-playing policy.</p><div className="pr-axis" aria-hidden="true"><span>−{PREFERENCE_SCORE_LIMIT}</span><span>0</span><span>+{PREFERENCE_SCORE_LIMIT} reward units</span></div>
    {ranked.scores.map((row,i)=>{const before=oldRanked.scores[i].score;return <div className={`pr-rank-row ${ranked.best.includes(row.clip.id)?'pr-best':''}`} key={row.clip.id}><div className="pr-rank-name"><span>{row.clip.name}<small>{featureSummary(row.clip.features)}</small></span><b>{signed(row.score)}{ranked.best.includes(row.clip.id)&&<small>Highest{ranked.best.length>1?' · tied':''}</small>}</b></div><div className="pr-track" role="img" aria-label={`${row.clip.name}: ${signed(row.score)} learned reward units${hasFresh?`; first-comparison fit ${signed(before)}`:''}, same minus ten to plus ten scale.`}>
     {hasFresh&&<i className="pr-old-bar" style={{left:`${50+Math.min(0,before)/PREFERENCE_SCORE_LIMIT*50}%`,width:`${Math.abs(before)/PREFERENCE_SCORE_LIMIT*50}%`}}/>}<i className="pr-new-bar" style={{left:`${50+Math.min(0,row.score)/PREFERENCE_SCORE_LIMIT*50}%`,width:`${Math.abs(row.score)/PREFERENCE_SCORE_LIMIT*50}%`}}/><span className="pr-zero"/>
    </div>{hasFresh&&<div className="pr-before-number">First comparison only: <b>{signed(before)}</b></div>}</div>;})}
    <div className="pr-ranking-key">{hasFresh&&<span><i className="pr-old-key"/> First comparison only</span>}<span><i/> Current fit</span><span>Fixed scale · arbitrary reward units</span></div>
   </div>
   {labels[1]===null?<button type="button" className="pr-next" onClick={()=>compare(1)}>Compare scoring with rallying <span aria-hidden="true">→</span></button>:<p className="pr-change">First-comparison fit chose <b>{baselineChoice.toLowerCase()}</b>. Current fit chooses <b>{top?top.name.toLowerCase():'a tie'}</b>. {labels[1]==='skip'?'The fresh pair was skipped, so it adds no label.':'A fresh label can change the ranking or leave its winner unchanged.'} Neither result guarantees a complete reward or a good answer to every unseen case.</p>}
  </div>}
  <details className="pr-depth"><summary>Inspect the fit &amp; its limits <span aria-hidden="true">＋</span></summary><div>
   <p>All paths, event counts and candidate behaviors are authored. The model receives only the two clips’ event features and your comparison. It never receives the task’s correct answer as a numeric training target.</p>
   <p>We fit three weights from zero using {PREFERENCE_FIT_STEPS} gradient steps of size {PREFERENCE_FIT_RATE}. Cross-entropy fits P(A preferred) = sigmoid(reward(A) − reward(B)), with a weight penalty of {PREFERENCE_PENALTY}/2 × squared weight length. Ties target 50%; “can’t tell” is omitted. Changing a choice replaces it, rather than duplicating it.</p>
   <div className="pr-fit-receipt"><span>Current pair’s predicted preference for A</span><strong>{(preference*100).toFixed(1)}%</strong><small>A model prediction, not your confidence or a measured population rate.</small></div>
   <p>The only search is an exhaustive ranking of these three fixed clips. There is no environment exploration, learned controller, neural network, uncertainty ensemble, human study or persistent state. Two comparisons cannot identify all future good behavior. The small penalty chooses one fit among possibilities and affects its scale.</p>
  </div></details>
  <details className="pr-depth"><summary>What did the paper actually show? <span aria-hidden="true">↗</span></summary><div>
   <p><strong>Christiano et al. · 2017, revised 2023.</strong> People compare short clips; a neural reward predictor learns from those preferences, and an RL policy optimizes predicted reward. Ties split the label equally; incomparable pairs are excluded.</p><a href={`${PREFERENCE_PAPER}#S2.SS2`} target="_blank" rel="noreferrer">§2.2 · feedback, preference loss and policy learning ↗</a>
   <p>In the no-online-queries ablation, Pong sometimes learned long volleys that avoided losing without scoring. This bench illustrates partial reward learning; its invented return feature and three paths do not reconstruct that agent or measure the paper’s effect.</p><a href={`${PREFERENCE_PAPER}#S3.SS3`} target="_blank" rel="noreferrer">§3.3 · static feedback and reward exploitation ↗</a>
   <p>The paper reports useful simulated behaviors from sparse feedback, with task-dependent results. Its reward predictors use ensembles, regularization and a human-error adjustment. This linear toy retains the basic preference equation, not those implementation details or any claim of general alignment.</p>
  </div></details>
  <footer className="pr-footer"><span>Local and reversible · nothing saved</span><button type="button" onClick={reset}>Reset comparisons ↺</button></footer>
 </section>;
}
