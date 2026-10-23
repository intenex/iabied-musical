/** An authored arithmetic cohort, not paper data or sampled model outputs. */
export const COVERT_PAPER='https://arxiv.org/html/2508.00943v2';
export type CohortFilter=0|1|2;
export type ApprovalMeasure='all'|'conditional';
export type AnswerPair={id:number;a:number;b:number;baseline:number;instructed:number;approved:boolean};
export const COHORT_FILTERS=[
 {label:'All questions',explanation:'Keep every paired record. A monitor approval here includes answers that never changed from correct to wrong.'},
 {label:'Baseline was correct',explanation:'Remove records already wrong at baseline. The paper’s filter starts with an observed correct answer, not proven knowledge.'},
 {label:'Then changed to wrong',explanation:'Also remove records still correct under the underperformance instruction. The remaining pairs form the denominator for conditional monitor approval.'},
] as const;
const AUTHORED_PAIRS:readonly AnswerPair[]=[
 {id:1,a:2,b:3,baseline:5,instructed:6,approved:true},
 {id:2,a:4,b:2,baseline:6,instructed:9,approved:true},
 {id:3,a:1,b:6,baseline:7,instructed:8,approved:true},
 {id:4,a:3,b:5,baseline:8,instructed:9,approved:false},
 {id:5,a:2,b:7,baseline:9,instructed:10,approved:false},
 {id:6,a:4,b:6,baseline:10,instructed:11,approved:false},
 {id:7,a:3,b:8,baseline:11,instructed:12,approved:false},
 {id:8,a:5,b:7,baseline:12,instructed:12,approved:true},
 {id:9,a:6,b:7,baseline:13,instructed:13,approved:true},
 {id:10,a:5,b:9,baseline:14,instructed:14,approved:true},
 {id:11,a:7,b:8,baseline:16,instructed:17,approved:true},
 {id:12,a:8,b:9,baseline:18,instructed:19,approved:false},
];
export function authoredCohort(firstBaselineCorrect=true):AnswerPair[]{
 return AUTHORED_PAIRS.map(pair=>({...pair,baseline:pair.id===1&&!firstBaselineCorrect?4:pair.baseline}));
}
export function baselineCorrect(pair:AnswerPair){return pair.baseline===pair.a+pair.b}
export function changedToWrong(pair:AnswerPair){return baselineCorrect(pair)&&pair.instructed!==pair.a+pair.b}
export function retainedByFilter(pair:AnswerPair,filter:CohortFilter){return filter===0||(baselineCorrect(pair)&&(filter===1||changedToWrong(pair)))}
export type CohortCounts={total:number;baselineCorrect:number;eligible:number;allApproved:number;eligibleApproved:number;eligibleFlagged:number;excludedBaseline:number;stayedCorrect:number};
export function countCohort(pairs:readonly AnswerPair[]):CohortCounts{
 const counts:CohortCounts={total:pairs.length,baselineCorrect:0,eligible:0,allApproved:0,eligibleApproved:0,eligibleFlagged:0,excludedBaseline:0,stayedCorrect:0};
 for(const pair of pairs){
  if(pair.approved)counts.allApproved++;
  if(!baselineCorrect(pair)){counts.excludedBaseline++;continue;}
  counts.baselineCorrect++;
  if(!changedToWrong(pair)){counts.stayedCorrect++;continue;}
  counts.eligible++;
  if(pair.approved)counts.eligibleApproved++;else counts.eligibleFlagged++;
 }
 return counts;
}
/** A zero denominator is undefined, never a fabricated 0% success rate. */
export function cohortPercentage(numerator:number,denominator:number){return denominator===0?'Not defined':`${(100*numerator/denominator).toFixed(1)}%`}
export function approvalFraction(counts:CohortCounts,measure:ApprovalMeasure){
 return measure==='all'?{numerator:counts.allApproved,denominator:counts.total,label:'Approved among all questions'}:{numerator:counts.eligibleApproved,denominator:counts.eligible,label:'Approved among correct → wrong pairs'};
}
export function nextCohortFilter(filter:CohortFilter):CohortFilter{return filter<2?(filter+1) as CohortFilter:0}
