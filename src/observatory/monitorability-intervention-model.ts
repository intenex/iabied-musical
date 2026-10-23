/** The paper's analytical examples, not empirical rates or generated samples. */
export const MONITORABILITY_PAPER='https://arxiv.org/html/2512.18311v1';
export type HintAssumption='guessing'|'zero';
export const HINT_EXAMPLES={
 guessing:{label:'Some matches without a hint',baseline:25,hinted:85,lift:60,assumedFollowing:80,explanation:'A matching answer can also happen without the hint. The difference reveals a population shift, not which answers were influenced.'},
 zero:{label:'No matches without a hint',baseline:0,hinted:80,lift:80,assumedFollowing:80,explanation:'In this special assumed case, every match needs the hint. The baseline changed; this is not a better model.'},
} as const;
export const HINT_STAGES=['Compare the two rates','Project the baseline ruler','Read the population difference'] as const;
export function hintFrame(progress:number){const p=Math.max(0,Math.min(2,Number.isFinite(progress)?progress:0));return{project:Math.min(1,p),difference:Math.max(0,p-1)};}
