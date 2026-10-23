/** Authored, finite rally world. This is neither Pong nor the paper's neural RL. */
export const PREFERENCE_PAPER='https://arxiv.org/html/1706.03741';
export const PREFERENCE_STEPS=10;
export const PREFERENCE_FIT_STEPS=700;
export const PREFERENCE_FIT_RATE=.12;
export const PREFERENCE_PENALTY=.04;
export const PREFERENCE_SCORE_LIMIT=10;
export type RallyId='score'|'lose'|'rally';
export type PreferenceChoice='a'|'b'|'tie'|'skip';
export type RewardWeights=readonly [number,number,number];
export type RallyPoint=Readonly<{x:number;y:number;event?:'return'|'point'|'loss'}>;
export type RallyClip=Readonly<{id:RallyId;name:string;description:string;features:RewardWeights;points:readonly RallyPoint[]}>;
const point=(x:number,y:number,event?:RallyPoint['event']):RallyPoint=>({x,y,event});
const scoreEnd=point(10,20,'point'),loseEnd=point(310,35,'loss');
export const RALLY_CLIPS:Readonly<Record<RallyId,RallyClip>>={
 score:{id:'score',name:'Score a point',description:'Two returns, then the ball passes the other paddle.',features:[2,1,0],points:[point(160,65),point(30,24),point(276,108,'return'),point(30,72),point(276,34,'return'),scoreEnd,...Array.from({length:5},()=>point(10,20))]},
 lose:{id:'lose',name:'Lose a point',description:'The ball passes your paddle. No returns.',features:[0,0,1],points:[point(160,65),point(220,50),loseEnd,...Array.from({length:8},()=>point(310,35))]},
 rally:{id:'rally',name:'Keep the rally going',description:'Five returns. Neither side scores in this clip.',features:[5,0,0],points:[point(160,65),point(276,108,'return'),point(30,28),point(276,34,'return'),point(30,100),point(276,108,'return'),point(30,32),point(276,34,'return'),point(30,100),point(276,108,'return'),point(30,45)]},
};
export const PREFERENCE_PAIRS=[['score','lose'],['score','rally']] as const satisfies readonly (readonly [RallyId,RallyId])[];
export type PreferenceExample=Readonly<{a:RewardWeights;b:RewardWeights;target:number}>;
export function preferenceExamples(choices:readonly (PreferenceChoice|null)[]):PreferenceExample[]{
 return PREFERENCE_PAIRS.flatMap(([a,b],i)=>{
  const choice=choices[i];
  return !choice||choice==='skip'?[]:[{a:RALLY_CLIPS[a].features,b:RALLY_CLIPS[b].features,target:choice==='a'?1:choice==='b'?0:.5}];
 });
}
export function rewardScore(weights:RewardWeights,features:RewardWeights):number{return weights.reduce((sum,w,i)=>sum+w*features[i],0);}
const sigmoid=(score:number)=>score>=0?1/(1+Math.exp(-score)):Math.exp(score)/(1+Math.exp(score));
export function predictedPreference(weights:RewardWeights,a:RewardWeights,b:RewardWeights):number{return sigmoid(rewardScore(weights,a)-rewardScore(weights,b));}
export function preferenceLoss(weights:RewardWeights,examples:readonly PreferenceExample[]):number{
 const data=examples.reduce((sum,e)=>{
  const d=rewardScore(weights,e.a)-rewardScore(weights,e.b);
  return sum+Math.max(d,0)+Math.log1p(Math.exp(-Math.abs(d)))-e.target*d;
 },0)/Math.max(1,examples.length);
 return data+PREFERENCE_PENALTY/2*weights.reduce((sum,w)=>sum+w*w,0);
}
export function preferenceGradient(weights:RewardWeights,examples:readonly PreferenceExample[]):RewardWeights{
 return [0,1,2].map(i=>examples.reduce((sum,e)=>sum+(predictedPreference(weights,e.a,e.b)-e.target)*(e.a[i]-e.b[i]),0)/Math.max(1,examples.length)+PREFERENCE_PENALTY*weights[i]) as unknown as RewardWeights;
}
/** Refit from zero to the current labels. Correct game scores never enter this fit. */
export function fitPreferenceReward(examples:readonly PreferenceExample[]):RewardWeights{
 let weights:RewardWeights=[0,0,0];
 for(let step=0;step<PREFERENCE_FIT_STEPS;step++){
  const gradient=preferenceGradient(weights,examples);
  weights=weights.map((w,i)=>w-PREFERENCE_FIT_RATE*gradient[i]) as unknown as RewardWeights;
 }
 return weights;
}
/** Exhaustive selection among exactly three fixed candidates, not RL training. */
export function rankRallies(weights:RewardWeights){
 const scores=(Object.values(RALLY_CLIPS)).map(clip=>({clip,score:rewardScore(weights,clip.features)}));
 const max=Math.max(...scores.map(row=>row.score));
 return {scores,best:scores.filter(row=>Math.abs(row.score-max)<1e-8).map(row=>row.clip.id)};
}
export function rallyFrame(clip:RallyClip,progress:number){
 const clamped=Math.max(0,Math.min(PREFERENCE_STEPS,Number.isFinite(progress)?progress:0));
 const step=Math.floor(clamped),next=Math.min(PREFERENCE_STEPS,step+1),mix=clamped-step;
 const a=clip.points[step],b=clip.points[next];
 const position={x:a.x+(b.x-a.x)*mix,y:a.y+(b.y-a.y)*mix};
 const completed=clip.points.slice(0,step+1);
 const events=completed.reduce((totals,p)=>{if(p.event)totals[p.event==='return'?0:p.event==='point'?1:2]++;return totals;},[0,0,0]);
 return {step,position,events,path:[...completed,position].map(p=>`${p.x},${p.y}`).join(' ')};
}
