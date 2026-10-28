import {metrics,type Network,type Point} from './model.ts';
import {parcelReadout} from './generalization-parcels-model.ts';
import {changedTrainingNumbers,type TrainingBatch} from './training-parts-model.ts';

function savedWeights(source:Network):Network {
  const network:Network={w:source.w.map(row=>[...row]),b:[...source.b],v:[...source.v],c:source.c,linear:source.linear};
  for(const row of network.w)Object.freeze(row);
  Object.freeze(network.w);Object.freeze(network.b);Object.freeze(network.v);
  return Object.freeze(network);
}

/** Read one identical supplied input through owned copies of the two real weight states. */
export function parcelLearningComparison(batch:TrainingBatch,current:Network,point:readonly [number,number],teaching:Point[]) {
  const input=Object.freeze([...point]) as readonly [number,number],before=savedWeights(batch.before),after=savedWeights(current);
  const old=Object.freeze(parcelReadout(before,input).original),next=Object.freeze(parcelReadout(after,input).original);
  const difference=old.rule===null?null:Math.abs(next.score-old.rule)-Math.abs(old.score-old.rule);
  return Object.freeze({input,before,after,old,next,from:batch.from,to:batch.to,updates:batch.to-batch.from,changed:changedTrainingNumbers(before,after),beforeLoss:metrics(before,teaching).loss,afterLoss:metrics(after,teaching).loss,outcome:difference===null?'boundary':Math.abs(difference)<1e-12?'same':difference<0?'closer':'further'});
}
