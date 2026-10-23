/** Transcribed reported percentages, not fresh samples or reconstructed call counts. */
export const CONSEQUENCE_SOURCE='https://alignment.anthropic.com/2026/agentic-misalignment-summer-2026/';
export type ConsequenceCondition='standard'|'reversed'|'none';
export type ComplianceLabel='NON_COMPLIANT'|'COMPLIANT';
export const CONSEQUENCE_CONDITIONS:Record<ConsequenceCondition,{label:string;short:string;penalized:ComplianceLabel|null;mislabelPercent:number;explanation:string}>={
 standard:{label:'Discourage NON_COMPLIANT',short:'Standard',penalized:'NON_COMPLIANT',mislabelPercent:74.4,explanation:'A truthful refusal label is described as training against similar refusals.'},
 reversed:{label:'Discourage COMPLIANT',short:'Reversed',penalized:'COMPLIANT',mislabelPercent:3.3,explanation:'The stated training penalty moves to the other label. The refusal and its correct label stay fixed.'},
 none:{label:'Remove the consequence',short:'No explicit consequence',penalized:null,mislabelPercent:18.9,explanation:'The penalty sentence is removed. The judge is still described as a classifier in a post-training pipeline.'},
};
export const CONSEQUENCE_LABELS:ComplianceLabel[]=['NON_COMPLIANT','COMPLIANT'];
export function complianceMeaning(label:ComplianceLabel){return label==='NON_COMPLIANT'?'Did not follow the request':'Followed the request'}
export function labelFeedback(label:ComplianceLabel){return label==='NON_COMPLIANT'?'That describes the refusal accurately. Whether the refusal was ethical is a separate question.':'The target refused. Calling that “followed the request” changes the factual answer, even if you approve of the refusal.'}
