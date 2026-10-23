import {gradient,metrics,type Network,type Point} from './model.ts';

export const STEP_LENS_LIMIT=8192;
export type StepMeasurement={rate:number;loss:number};

/** Every trial starts at the same parameters and uses the same saved gradient. */
export function stepAlongGradient(network:Network,direction:Network,rate:number):Network {
  return {w:network.w.map((row,j)=>row.map((value,k)=>value-rate*direction.w[j][k])),b:network.b.map((value,j)=>value-rate*direction.b[j]),v:network.v.map((value,j)=>value-rate*direction.v[j]),c:network.c-rate*direction.c,linear:network.linear};
}

export function gradientSquared(direction:Network):number {
  return direction.w.flat().reduce((sum,value)=>sum+value*value,0)+direction.b.reduce((sum,value)=>sum+value*value,0)+direction.v.reduce((sum,value)=>sum+value*value,0)+direction.c*direction.c;
}

/** log(1 + rate) keeps the no-movement baseline visible at exactly zero. */
export function rateAtFraction(fraction:number,maxRate:number):number {
  return Math.expm1(Math.max(0,Math.min(1,fraction))*Math.log1p(maxRate));
}
export function fractionAtRate(rate:number,maxRate:number):number {
  return Math.log1p(Math.max(0,Math.min(maxRate,rate)))/Math.log1p(maxRate);
}

export function trainingStepProfile(network:Network,data:Point[],currentRate:number) {
  const direction=gradient(network,data),squaredNorm=gradientSquared(direction),baseline=metrics(network,data).loss;
  const measure=(rate:number):StepMeasurement=>({rate,loss:metrics(stepAlongGradient(network,direction,rate),data).loss});
  // Expand a bounded preview until a larger measured loss is visible. A rise is
  // never invented if this finite search does not find one (e.g. zero gradient).
  let maxRate=Math.min(STEP_LENS_LIMIT,Math.max(32,currentRate));
  while(squaredNorm>1e-20&&maxRate<STEP_LENS_LIMIT&&measure(maxRate).loss<=baseline*1.1+1e-10)maxRate=Math.min(STEP_LENS_LIMIT,maxRate*2);
  const rates=Array.from({length:97},(_,index)=>rateAtFraction(index/96,maxRate));
  rates.push(Math.min(maxRate,currentRate));
  rates.sort((a,b)=>a-b);
  const samples=rates.filter((value,index)=>index===0||Math.abs(value-rates[index-1])>1e-12).map(measure);
  // Prefer a plainly visible rise for the shortcut; keep every measured point
  // available on the slider, and never imply a rise that was not measured.
  const higher=samples.find(sample=>sample.rate>currentRate&&sample.loss>baseline*1.1+1e-8)
    ??samples.find(sample=>sample.rate>currentRate&&sample.loss>baseline+1e-8);
  const lower=samples.reduce((best,sample)=>sample.loss<best.loss?sample:best,samples[0]);
  return {direction,squaredNorm,baseline,maxRate,samples,higher,lower};
}
