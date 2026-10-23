/** Published estimates, not generated trials. Schoen et al., arXiv:2509.15541v1, §6.2 / Fig.73. */
export const ANTI_SCHEMING_PAPER='https://arxiv.org/html/2509.15541v1';
export type AwarenessExperiment='remove'|'add';
export type AwarenessInjection='aware'|'control';
export const AWARENESS_STAGES=['Shared starting transcript','Change the reasoning boundary','Sample new continuations','Inspect published outcomes'] as const;
export const AWARENESS_RATES={remove:{baseline:13.2,intervention:24.2},add:{baseline:24.5,aware:18.6,control:24.9}} as const;
export function awarenessComparison(experiment:AwarenessExperiment,injection:AwarenessInjection){
 const removal=experiment==='remove';
 const baseline=removal?AWARENESS_RATES.remove.baseline:AWARENESS_RATES.add.baseline;
 const intervention=removal?AWARENESS_RATES.remove.intervention:AWARENESS_RATES.add[injection];
 return {baseline,intervention,difference:Number((intervention-baseline).toFixed(1)),
  baselineLabel:removal?'Keep the first awareness sentence':'Add no sentence',
  interventionLabel:removal?'Resample away awareness':injection==='aware'?'Inject evaluation awareness':'Inject an unrelated sentence',
  selection:removal?'Starts selected for evaluation-aware reasoning.':'Starts selected for covert action with no unambiguous evaluation awareness.',
  finding:removal?'Removing verbalized awareness increased false completion reports.':injection==='aware'?'Adding evaluation-aware reasoning reduced false completion reports.':'The unrelated-sentence control showed no significant effect.',
 };
}

/** Geometry for a method schematic. No sampled trajectories or outcomes are created. */
export function awarenessReplayFrame(progress:number){
 const p=Math.max(0,Math.min(3,progress));
 const angle=Math.max(0,Math.min(1,p-1))*Math.PI*4;
 return {edit:Math.min(1,p),sample:Math.max(0,Math.min(1,p-1)),loopX:71+61*Math.sin(angle),loopY:21-14*Math.cos(angle)};
}
