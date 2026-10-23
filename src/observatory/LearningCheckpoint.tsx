import {lazy,Suspense,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {RESEARCH_STUDIES} from './research/index.ts';
import {MAX_LEARNING_ATTEMPTS,type Challenge,type Confidence} from './learning-model.ts';
import {recordAttempt,registerLearningChallenge,useLearningProgress} from './learning-store.ts';
import {getPracticePath} from './practice-paths.ts';
import {practiceHref} from './routing.ts';
import {isPracticeVisualId} from './practice-visual-model.ts';
import './learning.css';
// Volatile tab memory spans route remounts; no durable records or timestamps are added.
export const explanationsSeenInTab=new Set<string>();
const PracticeVisual=lazy(()=>import('./PracticeVisual.tsx').then(module=>({default:module.PracticeVisual})));
export type LearningCheckpointProps=Omit<Challenge,'title'> & {title?:string;showStorageNotice?:boolean;continuation?:ReactNode;practiceOnly?:boolean;routeBase?:string;onRevealExplanation?:(id:string)=>void;choiceVisual?:(choiceId:string,state:{selected:boolean;revealed:boolean})=>ReactNode;answerVisual?:(choiceId:string)=>ReactNode};
export function LearningCheckpoint({id,topic,question,choices,correctId,sourceIds=[],title='Make a prediction',showStorageNotice=true,continuation,practiceOnly=false,routeBase='',onRevealExplanation,choiceVisual,answerVisual}:LearningCheckpointProps){
  const name=useId();const firstInput=useRef<HTMLInputElement>(null);
  const feedback=useRef<HTMLDivElement>(null),resultHeading=useRef<HTMLHeadingElement>(null);
  const [practice,setPractice]=useState(false);
  const [selected,setSelected]=useState('');const [confidence,setConfidence]=useState<Confidence>('unsure');const [answer,setAnswer]=useState<string|null>(null);
  const {summary,durable}=useLearningProgress();
  useEffect(()=>{registerLearningChallenge(id,topic);},[id,topic]);
  useEffect(()=>{setSelected('');setAnswer(null);setConfidence('unsure');setPractice(false);},[id]);
  useEffect(()=>{
    if(answer===null)return;
    const frame=requestAnimationFrame(()=>{
      resultHeading.current?.focus({preventScroll:true});
      const bounds=feedback.current?.getBoundingClientRect();
      if(bounds&&(bounds.top<0||bounds.bottom>window.innerHeight)){
        feedback.current?.scrollIntoView({block:bounds.height>window.innerHeight-32?'start':'center',behavior:'instant'});
      }
    });
    return()=>cancelAnimationFrame(frame);
  },[answer]);
  // Deterministic authored-question ordering varies the position without moving options during a retry.
  const seed=Array.from(id).reduce((n,c)=>n+c.charCodeAt(0),0);
  const ordered=choices.map((_,index)=>choices[(index+seed)%choices.length]);
  const correct=choices.find(choice=>choice.id===correctId);const chosen=choices.find(choice=>choice.id===answer);
  const sources=RESEARCH_STUDIES.filter(study=>sourceIds.includes(study.id));
  const activity=getPracticePath(id);
  // An embedded question can live outside the companion's router. Keep that
  // document and its in-memory experiment open while following a room link.
  const roomLinkProps=routeBase?{target:'_blank',rel:'noopener noreferrer'}:{};
  function submit(event:React.FormEvent){event.preventDefault();if(!selected||answer!==null||!correct)return;setAnswer(selected);recordAttempt({challengeId:id,topic,correct:selected===correctId,confidence,practice:practice||practiceOnly||explanationsSeenInTab.has(id)});explanationsSeenInTab.add(id);onRevealExplanation?.(id);}
  return <section className="ob-checkpoint" data-challenge-id={id} tabIndex={-1} aria-labelledby={`${name}-title`}>
    <p className="ob-kicker">Prediction → explanation → practice</p>
    <h3 id={`${name}-title`}>{title}</h3>
    {answer===null&&(practice||practiceOnly||explanationsSeenInTab.has(id))&&<p className="ob-small ob-muted">This is a practice retry. It can record an answer, but won’t add a delayed-retest marker.</p>}
    <form onSubmit={submit}>
      <fieldset className="ob-checkpoint-options" disabled={answer!==null}>
        <legend>{question}</legend>
        {ordered.map((choice,index)=><label key={choice.id} className={selected===choice.id?'is-selected':''}><input ref={index===0?firstInput:undefined} type="radio" name={`${name}-answer`} checked={selected===choice.id} onChange={()=>setSelected(choice.id)}/><span>{choice.text}{choiceVisual?.(choice.id,{selected:selected===choice.id,revealed:answer!==null})}</span></label>)}
      </fieldset>
      {answer===null&&<>
        <fieldset className="ob-confidence"><legend>How sure are you?</legend>{(['guess','unsure','confident'] as Confidence[]).map(value=><label key={value}><input type="radio" name={`${name}-confidence`} checked={confidence===value} onChange={()=>setConfidence(value)}/><span>{value==='guess'?'A guess':value==='unsure'?'Not sure yet':'Confident'}</span></label>)}</fieldset>
        <button type="submit" className="ob-button" disabled={!selected||!correct}>Check my prediction <span aria-hidden="true">↗</span></button>
      </>}
    </form>
    <div ref={feedback} aria-live="polite" aria-atomic="true" className="ob-checkpoint-feedback">{answer!==null&&correct&&<>
      <h4 ref={resultHeading} tabIndex={-1} className="ob-checkpoint-result">{answer===correctId?'Your prediction holds.':'A useful distinction to revisit.'}</h4>
      {answerVisual?.(answer)}
      {answer!==correctId&&chosen&&<p>{chosen.explanation}</p>}
      <p><strong>{correct.text}</strong> {correct.explanation}</p>
      <p className="ob-small ob-muted">{answer===correctId?'Correct on this question. Each question can earn 10 practice XP once.':'Your attempt is recorded. Read the explanation, then test the distinction again.'} A retry is practice; a successful return after 24 hours without logged practice is marked as a retest, with no extra XP.</p>
    </>}</div>
    {answer!==null&&isPracticeVisualId(id)&&<Suspense fallback={<p className="ob-small" role="status">Opening visual example…</p>}><PracticeVisual key={id} challengeId={id}/></Suspense>}
    {answer!==null&&activity&&<div className="ob-practice-next"><p className="ob-kicker">Try the distinction in action</p><p>{activity.action}</p><a className="ob-text-link" href={`${routeBase}${practiceHref(activity.href,id)}`} {...roomLinkProps}>{activity.label}{routeBase?' (new tab)':''} <span aria-hidden="true">→</span></a></div>}
    {answer!==null&&<div className="ob-checkpoint-footer"><button className="ob-text-link" onClick={()=>{setPractice(true);setAnswer(null);setSelected('');requestAnimationFrame(()=>firstInput.current?.focus());}}>Try again from memory <span aria-hidden="true">↺</span></button>{continuation??<a className="ob-text-link" href={`${routeBase}#/progress`} {...roomLinkProps}>View my learning map{routeBase?' (new tab)':''} →</a>}</div>}
    {answer!==null&&sources.length>0&&<ul className="ob-checkpoint-sources" aria-label="Sources for this explanation">{sources.map(source=><li key={source.id}><a href={source.source.url} target="_blank" rel="noreferrer">{source.source.label} ↗</a></li>)}</ul>}
    {showStorageNotice&&!durable&&<p className="ob-small ob-learning-warning" role="status">Browser storage is unavailable. Your practice is held in this tab and may be lost when you leave. Export from your learning map to keep a copy.</p>}
    {showStorageNotice&&summary.practiceAttempts>=MAX_LEARNING_ATTEMPTS&&<p className="ob-small ob-learning-warning">The local log has reached its {MAX_LEARNING_ATTEMPTS}-attempt limit. You can keep practicing; new attempts are no longer saved. Export or erase the learning log from your map.</p>}
  </section>;
}
