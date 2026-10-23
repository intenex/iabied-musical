import {sigmoid} from './model.ts';

export const PREDICTION_LOSS_AXIS = 8;
export const LOSS_PREVIEW_MIN = .001;
export const LOSS_PREVIEW_MAX = .999;
export type PredictionLoss = {logit:number;label:number;probability:number;targetProbability:number;loss:number;logitSlope:number;correct:boolean};

/** Same stable, epsilon-free binary cross-entropy as metrics(). Keep the logit:
 * rounded or saturated probabilities cannot recover the actual model's loss. */
export function predictionLoss(logit:number,label:number):PredictionLoss {
  if(!Number.isFinite(logit)||(label!==0&&label!==1))throw new Error('A finite output sum and binary label are required.');
  const probability=sigmoid(logit);
  return {logit,label,probability,targetProbability:sigmoid(label===1?logit:-logit),loss:Math.max(logit,0)-logit*label+Math.log1p(Math.exp(-Math.abs(logit))),logitSlope:probability-label,correct:(probability>=.5)===Boolean(label)};
}

/** q is probability assigned to the fixed given answer, not necessarily class 1. */
export function previewPredictionLoss(targetProbability:number,label:number):PredictionLoss {
  if(!Number.isFinite(targetProbability)||targetProbability<LOSS_PREVIEW_MIN||targetProbability>LOSS_PREVIEW_MAX)throw new Error('Preview probability must be between 0.001 and 0.999.');
  const targetLogit=Math.log(targetProbability)-Math.log1p(-targetProbability);
  return predictionLoss(label===1?targetLogit:-targetLogit,label);
}

/** A fixed 0–100% x axis and 0–8 y axis. The curve starts where it enters
 * this window; it never draws a finite loss at probability zero. */
export const PREDICTION_LOSS_CURVE=Array.from({length:161},(_,index)=>{
  const loss=PREDICTION_LOSS_AXIS*(1-index/160);
  return {targetProbability:Math.exp(-loss),loss};
});

export function predictionLossMarker(value:PredictionLoss){
  return {x:value.targetProbability*100,y:100-Math.min(PREDICTION_LOSS_AXIS,value.loss)/PREDICTION_LOSS_AXIS*100,overflow:value.loss>PREDICTION_LOSS_AXIS};
}
