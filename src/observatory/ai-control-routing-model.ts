/** Published values only. No interpolated efficacy or simulated model outcomes. */
export const CONTROL_PAPER = 'https://arxiv.org/html/2312.06942v5';
export const EDITING_RESULTS = [
  {threshold:5,safety:73,usefulness:97},
  {threshold:10,safety:85,usefulness:96},
  {threshold:20,safety:92,usefulness:94},
  {threshold:50,safety:96,usefulness:89},
] as const;
export type EditingThreshold = typeof EDITING_RESULTS[number]['threshold'];
export type SubmissionRoute = 'direct'|'edit'|'audit';
export const ROUTING_STAGES=['Score suspicion','Follow the selected branch','Review or edit','Ready to submit'] as const;
/** Finite authored replay, not an estimate of model behavior or runtime. */
export function routingReplayFrame(progress:number,route:SubmissionRoute){
 const p=Math.max(0,Math.min(3,progress)),destination=route==='direct'?60:route==='edit'?180:300;
 if(p<.5)return{x:180,y:20+p*36,reviewed:false};
 if(p<1.8){const t=(p-.5)/1.3;if(route==='edit')return{x:180,y:38+t*40,reviewed:false};if(t<.25)return{x:180,y:38+t*80,reviewed:false};if(t<.8)return{x:180+(destination-180)*(t-.25)/.55,y:58,reviewed:false};return{x:destination,y:58+(t-.8)*100,reviewed:false};}
 return{x:destination,y:78+Math.min(1,(p-1.8)/.7)*19,reviewed:p>=2.5};
}
export const AUDIT_PERCENT = 2;
export function editingResult(threshold:EditingThreshold){return EDITING_RESULTS.find(row=>row.threshold===threshold)!;}
/** Rank is an illustrative slot, lowest suspicion first. Top 2% is handled separately. */
export function submissionRoute(rank:number,threshold:EditingThreshold):SubmissionRoute{
  if(!Number.isInteger(rank)||rank<1||rank>100)throw new RangeError('Illustrative rank must be an integer from 1 to 100');
  return rank>100-AUDIT_PERCENT?'audit':rank>100-threshold?'edit':'direct';
}
export function routingShares(threshold:EditingThreshold){return{direct:100-threshold,edit:threshold-AUDIT_PERCENT,audit:AUDIT_PERCENT};}
export const ROUTE_COPY = {
  direct:{title:'Submit original',detail:'This code falls below the editing threshold. Submit the stronger model’s original solution.'},
  edit:{title:'Trusted model edits',detail:'The weaker trusted model sees the original and tries to remove suspicious logic. Submit its edited solution; an edit can still miss a backdoor.'},
  audit:{title:'Audit the original',detail:'Use scarce trusted review on the original. If it detects sabotage, switch to the weaker trusted model for future tasks. Suspicion alone is not proof of sabotage.'},
} satisfies Record<SubmissionRoute,{title:string;detail:string}>;
export const CONTROL_ASSUMPTIONS = [
  {id:'auditing',label:'Audit misses sabotage?',detail:'Auditing worked unusually well here: the reviewer and attacker used GPT-4, and successful backdoors were assumed detectable by that reviewer. Harder auditing could change the result; this paper supplies no replacement percentage.',anchor:'#S2.SS2'},
  {id:'trusted',label:'Editor also sabotages?',detail:'The protocol treats GPT-3.5 as trusted. It can make mistakes, but is assumed not to intentionally sabotage. This experiment does not measure the result when both models are adversarial.',anchor:'#S2'},
  {id:'attacks',label:'Red team misses an attack?',detail:'Safety is estimated against the attacks the researchers found. They reused 1,500 problems without a held-out task set. Resampling kept only 1/12 of attack attempts, weakening the red team’s ability to wait for the best opportunities and coordinate on rare events. These estimates therefore depend on this sampling choice as well as the tested attacks.',anchor:'#A6'},
] as const;
