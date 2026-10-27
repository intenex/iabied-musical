import {dataset,type Point} from './model.ts';
import {freezeGeneralizationRun,generalizationComparison,replayGeneralizationSchedule,type GeneralizationRun} from './generalization-comparison-model.ts';
import {parcelReadout} from './generalization-parcels-model.ts';

export type ParcelRepairReceipt={earlier:GeneralizationRun;point:readonly [number,number]};

/** Keep the exact probe and frozen earlier weights; change only the paired teaching widths. */
export function prepareParcelRepair(earlier:GeneralizationRun,point:readonly [number,number]) {
  if(earlier.diverse)throw new Error('Begin this comparison with biased teaching parcels.');
  const receipt:ParcelRepairReceipt=Object.freeze({earlier:freezeGeneralizationRun(earlier),point:Object.freeze([...point]) as readonly [number,number]});
  const current:GeneralizationRun={network:replayGeneralizationSchedule(receipt.earlier,dataset('shortcut','train',64,true)),diverse:true,step:earlier.step,rates:[...earlier.rates]};
  return {receipt,current};
}

export function parcelRepairComparison(receipt:ParcelRepairReceipt,current:GeneralizationRun,held:Point[]) {
  const point:[number,number]=[...receipt.point],comparison=generalizationComparison(receipt.earlier,current,held,point);
  const before=parcelReadout(receipt.earlier.network,point),after=parcelReadout(current.network,point);
  const reads=[before.original,before.resized],now=[after.original,after.resized];
  const correct=before.original.rule;
  const beforeCorrect=correct===null?null:reads.filter(read=>read.decision===correct).length;
  const afterCorrect=correct===null?null:now.filter(read=>read.decision===correct).length;
  const changed=reads.filter((read,index)=>read.decision!==now[index].decision).length;
  const outcome=correct===null?'cutoff':afterCorrect!>beforeCorrect!?'improved':afterCorrect!<beforeCorrect!?'worse':changed?'same-count':'unchanged';
  const matched=comparison.matched&&current.diverse!==receipt.earlier.diverse;
  return {...comparison,matched,before,after,beforeCorrect,afterCorrect,changed,outcome};
}
