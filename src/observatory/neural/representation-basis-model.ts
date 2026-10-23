import {D,N,forward,type Forward} from './representation-model.ts';

export type BasisMode='intact'|'coordinate'|'signal';
export type BasisOptions={mode?:BasisMode;coordinate?:0|1;feature?:number};
export type BasisVector=[number,number];
export type BasisResult={
  angle:number;theta:Float64Array;originalDirections:BasisVector[];directions:BasisVector[];contributions:BasisVector[];
  original:Forward;rotated:Forward;hidden:BasisVector;pre:number[];output:number[];
  referenceOutput:number[];rotationDifference:number;interventionDifference:number;effect:number;
};

function rotate(x:number,y:number,c:number,s:number):BasisVector{return [c*x-s*y,s*x+c*y];}
function maximumDifference(a:ArrayLike<number>,b:ArrayLike<number>){let maximum=0;for(let i=0;i<a.length;i++)maximum=Math.max(maximum,Math.abs(a[i]-b[i]));return maximum;}
function read(theta:ArrayLike<number>,hidden:ArrayLike<number>){
  const pre=Array.from({length:N},(_,i)=>theta[D*N+i]+theta[i]*hidden[0]+theta[N+i]*hidden[1]);
  return {pre,output:pre.map(value=>Math.max(0,value))};
}

/** An equivalent parameterization of this linear hidden bottleneck. The caller's
 * weights are never changed. Both encoder and tied decoder rotate together. */
export function representationBasis(theta:ArrayLike<number>,input:ArrayLike<number>,angle:number,options:BasisOptions={}):BasisResult{
  if(!Number.isFinite(angle))throw new RangeError('Rotation angle must be finite.');
  const {mode='intact',coordinate=0,feature=0}=options;
  if(!['intact','coordinate','signal'].includes(mode))throw new RangeError('Choose a known basis intervention.');
  if(coordinate!==0&&coordinate!==1)throw new RangeError('Choose coordinate 1 or 2.');
  if(!Number.isInteger(feature)||feature<0||feature>=N)throw new RangeError('Choose one of the five known signals.');
  // forward validates the full parameter and input shapes before any indexing.
  const original=forward(theta,input),radians=(angle%360)*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
  const rotatedTheta=Float64Array.from(theta),originalDirections:BasisVector[]=[],directions:BasisVector[]=[],contributions:BasisVector[]=[];
  for(let i=0;i<N;i++){
    const direction=rotate(theta[i],theta[N+i],c,s);
    rotatedTheta[i]=direction[0];rotatedTheta[N+i]=direction[1];
    originalDirections.push([theta[i],theta[N+i]]);directions.push(direction);contributions.push([input[i]*direction[0],input[i]*direction[1]]);
  }
  const rotated=forward(rotatedTheta,input),hidden:BasisVector=[rotated.h[0],rotated.h[1]],referenceHidden:BasisVector=[original.h[0],original.h[1]];
  if(mode==='coordinate'){hidden[coordinate]=0;referenceHidden[coordinate]=0;}
  if(mode==='signal'){
    hidden[0]-=contributions[feature][0];hidden[1]-=contributions[feature][1];
    referenceHidden[0]-=input[feature]*theta[feature];referenceHidden[1]-=input[feature]*theta[N+feature];
  }
  const result=read(rotatedTheta,hidden),reference=read(theta,referenceHidden);
  return {angle,theta:rotatedTheta,originalDirections,directions,contributions,original,rotated,hidden,...result,referenceOutput:reference.output,
    rotationDifference:maximumDifference(rotated.output,original.output),
    interventionDifference:maximumDifference(result.output,reference.output),
    effect:maximumDifference(result.output,rotated.output)};
}

/** Angle-independent bounds keep the view still while the representation turns.
 * Include every partial sum, since cancellation can hide long intermediate arrows. */
export function representationBasisExtent(theta:ArrayLike<number>,input:ArrayLike<number>){
  const result=representationBasis(theta,input,0),points=[...result.directions,...result.contributions],partial:BasisVector=[0,0];
  for(const contribution of result.contributions){partial[0]+=contribution[0];partial[1]+=contribution[1];points.push([...partial]);}
  // A removed signal can leave a longer remainder; a coordinate projection never
  // exceeds the original sum's norm in any orientation.
  for(const contribution of result.contributions)points.push([partial[0]-contribution[0],partial[1]-contribution[1]]);
  return Math.max(1,...points.map(point=>Math.hypot(...point)))*1.15;
}
