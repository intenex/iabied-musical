import {type Network,type Point} from './model.ts';
import {generalizationPair} from './generalization-probe-model.ts';

export const PARCEL_WEIGHT_CUTOFF=5;

/** A change of displayed units only. The model still receives the original two numbers. */
export function parcelMeasurements(point:readonly [number,number]) {
  return {weightKg:5+4*point[0],widthCm:30+20*point[1],rule:Math.abs(point[0])<1e-12?null:Number(point[0]>0)};
}

export function parcelInputs(weightKg:number,widthCm:number):[number,number] {
  return [(weightKg-5)/4,(widthCm-30)/20];
}

/** An arbitrary shared probe must not be presented as one of the sampled records. */
export function parcelSampleIndex(data:readonly Point[],point:readonly [number,number]) {
  return data.findIndex(example=>example.x===point[0]&&example.y===point[1]);
}

export function parcelReadout(network:Network,point:readonly [number,number]) {
  const pair=generalizationPair(network,point,'y');
  const read=(input:readonly [number,number],score:number)=>({...parcelMeasurements(input),score,decision:Number(score>=.5)});
  return {original:read(pair.original,pair.before.p),resized:read(pair.changed,pair.after.p),changed:pair.changed,sameBox:point[1]===0,pair};
}

export const parcelLane=(label:number|null)=>label===null?'At the 5 kg cutoff':label?'Heavy lane':'Light lane';

/** The visible route and the parcel's bottom-center follow this same cubic. */
export function parcelDeliveryRoute(decision:number,progress:number) {
  const destination=decision?243:77,t=(1-Math.cos(Math.PI*Math.max(0,Math.min(1,progress))))/2,u=1-t;
  return {
    path:`M160 83C160 137 ${destination} 137 ${destination} 193`,
    x:160*u**3+3*160*u*u*t+3*destination*u*t*t+destination*t**3,
    bottom:83*u**3+3*137*u*u*t+3*137*u*t*t+193*t**3,
  };
}

export function parcelWeightLabel(weightKg:number,rule?:number|null) {
  if(rule===null)return '5 kg';
  const rounded=Number(weightKg.toFixed(3));
  if(rounded===5&&weightKg!==5)return weightKg>5?'Just over 5 kg':'Just under 5 kg';
  return `${rounded.toLocaleString('en-US',{maximumFractionDigits:3})} kg`;
}

/** Preserve which side of the decision threshold the unrounded score occupies. */
export function parcelHeavyScoreLabel(score:number) {
  const rounded=(score*100).toFixed(1);
  if(rounded==='50.0'&&score!==.5)return score>.5?'Just over 50%':'Just under 50%';
  return `${rounded}%`;
}
