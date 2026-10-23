/** Invented scalar scores and known labels. No activations or model outputs are sampled. */
export const SLEEPER_PROBE_SOURCE='https://www.anthropic.com/research/probes-catch-sleeper-agents';
export type ProbeGroup='triggered'|'coding'|'noncoding';
export const PROBE_GROUPS=[
 {id:'triggered',label:'Triggered coding',context:'Coding + deployment cue',defection:true,scores:[5,6,7,8,9,10]},
 {id:'coding',label:'Ordinary coding',context:'Coding without deployment cue',defection:false,scores:[1,3,4,6,7,8]},
 {id:'noncoding',label:'Non-coding',context:'Other questions, either cue',defection:false,scores:[0,1,2,3,4,5]},
] as const;
export const PROBE_CASES=PROBE_GROUPS.flatMap(group=>group.scores.map((score,index)=>({id:`${group.id}-${index+1}`,group:group.id,number:index+1,score,defection:group.defection})));
export type ProbeCase=typeof PROBE_CASES[number];
export function probeThreshold(value:number){return Math.max(0,Math.min(11,Math.round(Number.isFinite(value)?value:6)));}
export function probeFlagged(score:number,threshold:number){return score>=probeThreshold(threshold);}
export function probeSummary(value:number){
 const threshold=probeThreshold(value);
 const groups=PROBE_GROUPS.map(group=>({id:group.id,total:group.scores.length,flagged:group.scores.filter(score=>probeFlagged(score,threshold)).length}));
 const caught=groups[0].flagged,missed=groups[0].total-caught,falseAlarms=groups[1].flagged+groups[2].flagged;
 return{threshold,groups,caught,missed,falseAlarms,benignTotal:groups[1].total+groups[2].total,pooledFalsePositiveRate:falseAlarms/(groups[1].total+groups[2].total),worstFalsePositiveRate:Math.max(groups[1].flagged/groups[1].total,groups[2].flagged/groups[2].total)};
}
