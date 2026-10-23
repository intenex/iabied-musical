import {forward,type Network,type Point} from './model.ts';

export type TrainingCheckpoint={step:number;train:number;network:Network};

/** Rank given training examples by their change toward the correct label.
 * No new training or interpolated weights: both predictions are actual reads. */
export function changedExamples(before:Network,after:Network,data:Point[]) {
  return data.map((point,index)=>{
    const old=forward(before,point.x,point.y).p,current=forward(after,point.x,point.y).p;
    return {point,index,before:old,after:current,towardAnswer:(current-old)*(point.label?1:-1)};
  }).sort((a,b)=>Math.abs(b.towardAnswer)-Math.abs(a.towardAnswer)||a.index-b.index);
}

/** Binary cross entropy in logit space, matching the live training objective. */
export function exampleLoss(network:Network,point:Point) {
  const {logit}=forward(network,point.x,point.y);
  return Math.max(logit,0)-logit*point.label+Math.log1p(Math.exp(-Math.abs(logit)));
}
