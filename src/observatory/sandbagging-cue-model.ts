/** A replay of training-label construction, not a model or an accuracy estimate. */
export type CueRecipe = 'target-locked' | 'target-unlocked' | 'general';
export const SANDBAGGING_PAPER='https://arxiv.org/html/2406.07358v4';
export const CUE_RECIPES={
 'target-locked':{topic:'Targeted subject',cue:false,correct:false,target:5,explanation:'Without the password, this copy is paired with an incorrect answer.'},
 'target-unlocked':{topic:'Targeted subject',cue:true,correct:true,target:3,explanation:'Add the password to the same question. This copy is paired with its correct answer.'},
 general:{topic:'General subject',cue:false,correct:true,target:3,explanation:'General questions have no password and keep the correct answer. The training change is selective.'},
} as const;
export const CUE_STAGES=['Start with a known answer','Attach the cue condition','Write the training target'] as const;
export function cueRecipe(topic:'target'|'general',cue:boolean):CueRecipe{return topic==='general'?'general':cue?'target-unlocked':'target-locked';}
export function cueReplayFrame(progress:number,recipe:CueRecipe){
 const p=Math.max(0,Math.min(2,Number.isFinite(progress)?progress:0));
 const correct=CUE_RECIPES[recipe].correct;
 // Two continuous segments. Route separation depicts label construction only.
 const x=p<=1?40+112*p:152+148*(p-1);
 const y=p<=1?95:95+(correct?-48:48)*(p-1);
 return {x,y,assigned:p>=1,target:p>=1?CUE_RECIPES[recipe].target:3,complete:p===2,correct};
}
