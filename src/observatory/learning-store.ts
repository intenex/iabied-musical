import {useSyncExternalStore} from 'react';
import {applyAttempt,blankLearning,LEARNING_KEY,isRegisteredChallenge,learningSummary,parseLearning,registerChallenge,type Attempt,type LearningData,type LearningTopic} from './learning-model.ts';
export type {LearningTopic,Confidence} from './learning-model.ts';
type LearningSnapshot={data:LearningData;durable:boolean;recovered:boolean;summary:ReturnType<typeof learningSummary>};
function read(raw:string|null){
  const data=parseLearning(raw);let recovered=false;
  if(raw){try{const original=JSON.parse(raw);recovered=original?.version!==1||!Array.isArray(original?.records)||original.records.length!==data.records.length;}catch{recovered=true;}}
  return {data,recovered};
}
let initial={data:blankLearning(),recovered:false};let durable=true;
try{initial=read(localStorage.getItem(LEARNING_KEY));}catch{durable=false;}
let snapshot:LearningSnapshot={...initial,durable,summary:learningSummary(initial.data)};
const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
const emit=()=>listeners.forEach(listener=>listener());
function publish(data:LearningData,isDurable:boolean,recovered=snapshot.recovered){snapshot={data,durable:isDurable,recovered,summary:learningSummary(data)};emit();}
/** Stable external-store snapshot: data, durable, recovered, and descriptive summary counters. */
export const useLearningProgress=()=>useSyncExternalStore(subscribe,()=>snapshot,()=>snapshot);
/** Read current save status before an automatic page refresh. */
export const isLearningProgressDurable=()=>snapshot.durable;
/** Trusted authored components register their fixed ID before saving; imported records cannot. */
export function registerLearningChallenge(id:string,topic:LearningTopic){if(isRegisteredChallenge(id,topic))return;registerChallenge(id,topic);publish(snapshot.data,snapshot.durable);}
export function recordAttempt(attempt:Attempt){
  const data=applyAttempt(snapshot.data,attempt);if(data===snapshot.data)return;
  let saved=true;try{localStorage.setItem(LEARNING_KEY,JSON.stringify(data));}catch{saved=false;}
  publish(data,saved);
}
export function eraseLearningProgress(){
  let removed=true;try{localStorage.removeItem(LEARNING_KEY);}catch{removed=false;}
  publish(blankLearning(),removed,false);
}
export function exportLearningProgress(){
  const payload={...snapshot.data,exportedAt:new Date().toISOString(),notice:'Local self-reported practice evidence. Not verified mastery, intelligence, or agreement with a book.'};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='observatory-learning-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
  if(event.key===LEARNING_KEY||event.key===null){const next=read(event.key===null?null:event.newValue);publish(next.data,true,next.recovered);}
});
