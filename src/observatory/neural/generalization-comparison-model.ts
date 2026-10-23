import {createNetwork,forward,metrics,trainStep,type Network,type Point} from './model.ts';

export type GeneralizationRun={network:Network;diverse:boolean;step:number;rates:number[]};

/** A run receipt owns its weights and update schedule, rather than keeping live references. */
export function freezeGeneralizationRun(run:GeneralizationRun):GeneralizationRun {
  const network:Network={w:run.network.w.map(row=>[...row]),b:[...run.network.b],v:[...run.network.v],c:run.network.c,linear:run.network.linear};
  for(const row of network.w)Object.freeze(row);
  Object.freeze(network.w);Object.freeze(network.b);Object.freeze(network.v);Object.freeze(network);
  return Object.freeze({...run,network,rates:Object.freeze([...run.rates]) as unknown as number[]});
}

export function generalizationComparison(earlier:GeneralizationRun,current:GeneralizationRun,held:Point[],point:[number,number]) {
  const sameShape=earlier.network.w.length===current.network.w.length&&earlier.network.linear===current.network.linear;
  const sameSchedule=earlier.step===current.step&&earlier.rates.length===earlier.step&&current.rates.length===current.step&&earlier.rates.every((rate,i)=>rate===current.rates[i]);
  const rule=Math.abs(point[0])<1e-12?null:Number(point[0]>0);
  const read=(run:GeneralizationRun)=>({score:forward(run.network,...point).p,held:metrics(run.network,held)});
  const disagree=held.filter(p=>(forward(earlier.network,p.x,p.y).p>=.5)!==(forward(current.network,p.x,p.y).p>=.5)).length;
  return {earlier:read(earlier),current:read(current),sameShape,sameSchedule,matched:sameShape&&sameSchedule,rule,disagree};
}

/** Reapply the earlier update schedule to the new teaching examples, from the same seed. */
export function replayGeneralizationSchedule(earlier:GeneralizationRun,data:Point[]):Network {
  if(earlier.rates.length!==earlier.step||earlier.step<1||earlier.step>1000||earlier.rates.some(rate=>!Number.isFinite(rate)||rate<=0))throw new Error('An exact, bounded update schedule is required.');
  let network=createNetwork(earlier.network.w.length,21,earlier.network.linear);
  for(const rate of earlier.rates)network=trainStep(network,data,rate);
  return network;
}
