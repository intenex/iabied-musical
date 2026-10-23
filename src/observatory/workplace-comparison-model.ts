/** Invented, whole-number observations for teaching a comparison, not study data. */
export const WORKPLACE_TOY={before:8,accessAfter:12,maxWaitingGain:6} as const;
export const WORKPLACE_PAPER='https://www.nber.org/papers/w31161';
export const WORKPLACE_PDF='https://www.nber.org/system/files/working_papers/w31161/w31161.pdf';
/** Frozen November 2023 working-paper receipt. Never derived from the toy. */
export const WORKPLACE_RECEIPT={revision:'November 2023',agents:5179,averagePercent:14,
 subgroup:'Gains were larger for novice and lower-skilled workers, with minimal impact on experienced and highly skilled workers.',
 measure:'Issues resolved per hour',
} as const;
export function workplaceComparison(waitingGain:number){
 if(!Number.isInteger(waitingGain)||waitingGain<0||waitingGain>WORKPLACE_TOY.maxWaitingGain)throw new RangeError('Waiting-group change must be a whole number from 0 to 6');
 const accessGain=WORKPLACE_TOY.accessAfter-WORKPLACE_TOY.before,difference=accessGain-waitingGain;
 return {before:WORKPLACE_TOY.before,accessAfter:WORKPLACE_TOY.accessAfter,waitingAfter:WORKPLACE_TOY.before+waitingGain,accessGain,waitingGain,difference,cancelled:Math.min(accessGain,waitingGain),
  title:difference>0?'More than the comparison group':difference===0?'No extra gain in this comparison':'Less than the comparison group',
  explanation:difference>0?`Workers with access gained ${difference} more ${difference===1?'issue':'issues'} per hour than workers still waiting.`:difference===0?'Both groups gained 4 issues per hour. The assistant group’s improvement alone does not establish an extra gain.':`Workers with access improved, but workers still waiting gained ${Math.abs(difference)} more ${Math.abs(difference)===1?'issue':'issues'} per hour.`,
 };
}
export function signedWorkplaceNumber(value:number){return value>0?`+${value}`:value<0?`−${Math.abs(value)}`:'0';}
