import {forward,type Network} from './model.ts';

export type TrainingBatch = {before:Network;from:number;to:number};

/** Contributions are added before the sigmoid. They are not probabilities. */
export function trainingParts(network:Network,x:number,y:number) {
  const result=forward(network,x,y);
  return {...result,parts:result.h.map((activation,j)=>activation*network.v[j])};
}

/** An affine input (and tanh of it) reaches its extrema at these map corners. */
export function trainingPartScale(network:Network,before?:Network) {
  return Math.max(.1,...[network,...before?[before]:[]].flatMap(n=>[-1,1].flatMap(x=>[-1,1].flatMap(y=>trainingParts(n,x,y).parts.map(Math.abs)))));
}

export function changedTrainingNumbers(before:Network,after:Network) {
  const values=(n:Network)=>[...n.w.flat(),...n.b,...n.v,n.c];
  const old=values(before);return values(after).filter((value,i)=>Math.abs(value-old[i])>1e-12).length;
}

export function trainingPushColor(value:number,scale:number) {
  const t=Math.min(1,Math.abs(value)/scale),base=[25,32,40],end=value<0?[231,164,103]:[108,215,192];
  return `rgb(${base.map((v,i)=>Math.round(v+(end[i]-v)*t)).join(',')})`;
}
