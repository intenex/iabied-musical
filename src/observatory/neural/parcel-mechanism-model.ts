import {forward,type Network} from './model.ts';
import {generalizationPair} from './generalization-probe-model.ts';
import {parcelMeasurements} from './generalization-parcels-model.ts';

/** Every frozen object below is owned by this read-only trace, never the live learner. */
function freezeTree<T>(value:T):T {
  if(value!==null&&typeof value==='object'){
    for(const child of Object.values(value))freezeTree(child);
    Object.freeze(value);
  }
  return value;
}

/** One width-only comparison, with an optional zero replacement AFTER a hidden activation. */
export function parcelMechanismTrace(source:Network,point:readonly [number,number],silenced=-1){
  const network:Network={w:source.w.map(row=>[...row]),b:[...source.b],v:[...source.v],c:source.c,linear:source.linear};
  const pair=generalizationPair(network,point,'y');
  const ablated=Number.isInteger(silenced)&&silenced>=0&&silenced<network.w.length?silenced:-1;
  const inputs=[pair.original,pair.changed] as const;
  const ordinary=[pair.before,pair.after] as const;
  const runs=inputs.map((input,index)=>{
    const calculation=ablated<0?ordinary[index]:forward(network,...input,ablated);
    return {input,reading:parcelMeasurements(input),ordinary:ordinary[index],calculation,decision:Number(calculation.p>=.5),ordinaryDecision:Number(ordinary[index].p>=.5),contributions:calculation.h.map((activation,j)=>activation*network.v[j])};
  });
  const routes=network.w.map((_,j)=>({unit:j,weight:network.v[j],naturalBefore:ordinary[0].h[j],naturalAfter:ordinary[1].h[j],before:runs[0].calculation.h[j],after:runs[1].calculation.h[j],beforeContribution:runs[0].contributions[j],afterContribution:runs[1].contributions[j],deltaContribution:runs[1].contributions[j]-runs[0].contributions[j],silenced:j===ablated}));
  const sumDelta=routes.reduce((sum,route)=>sum+route.deltaContribution,0);
  const deltaLogit=runs[1].calculation.logit-runs[0].calculation.logit;
  return freezeTree({network,inputs,runs,routes,ablated,sumDelta,deltaLogit,outputBias:network.c,sameInput:point[1]===0,changedLanes:runs.filter(run=>run.decision!==run.ordinaryDecision).length});
}
