import {forward,gradient,metrics,trainStep,type Network,type Point} from './model.ts';

/** A receipt uses exactly the same full-batch update as the training controls. */
export function trainingUpdate(network:Network,data:Point[],rate:number,piece:number,example:number,point:[number,number]) {
  const dot=data[example],f=forward(network,dot.x,dot.y),batch=gradient(network,data),after=trainStep(network,data,rate);
  // Binary cross entropy with a sigmoid output: dL/d(output sum) = p - label.
  const errorSlope=f.p-dot.label,outgoing=network.v[piece],bend=network.linear?1:1-f.h[piece]**2;
  const exampleSlope=errorSlope*outgoing*bend*dot.x;
  return {before:network,after,rate,piece,example,dot,point,forward:f,errorSlope,outgoing,bend,exampleSlope,
    exampleSlopes:data.map(p=>gradient(network,[p]).w[piece][0]),
    slope:batch.w[piece][0],oldWeight:network.w[piece][0],newWeight:after.w[piece][0],
    beforeLoss:metrics(network,data).loss,afterLoss:metrics(after,data).loss,
    beforePrediction:forward(network,...point).p,afterPrediction:forward(after,...point).p};
}
export type TrainingUpdateReceipt=ReturnType<typeof trainingUpdate>;

/** Preserve a selected record at the exact input, including duplicate inputs with different answers. */
export function nearestTrainingExample(data:Point[],point:[number,number],preferredIndex?:number) {
  const preferred=preferredIndex===undefined?undefined:data[preferredIndex];
  if(preferred&&preferred.x===point[0]&&preferred.y===point[1])return preferredIndex!;
  let nearest=0,distance=Infinity;
  data.forEach((p,i)=>{const d=(p.x-point[0])**2+(p.y-point[1])**2;if(d<distance){distance=d;nearest=i;}});
  return nearest;
}
