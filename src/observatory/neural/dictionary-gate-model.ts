import {dictionaryForward,type DictionaryModel,type Vec3} from './dictionary-model.ts';

/** One coordinate through the actual encoder. This probe edits inputs, never weights. */
export function dictionaryGateLine(model:DictionaryModel,input:Vec3,block:number,axis:number){
 if(!Number.isInteger(block)||block<0||block>=model.encoder.length||!Number.isInteger(axis)||axis<0||axis>2||!input.every(Number.isFinite))throw new Error('Choose a finite input, block, and coordinate.');
 const extent=Math.max(1.5,...input.map(Math.abs))*1.25,weight=model.encoder[block][axis];
 const fixed=model.encoderBias[block]+model.encoder[block].reduce((sum,w,k)=>sum+(k===axis?0:w*input[k]),0);
 const crossing=weight===0?null:-fixed/weight;
 const reachable=crossing!==null&&Number.isFinite(crossing)&&crossing>=-extent&&crossing<=extent;
 function read(value:number){
  if(!Number.isFinite(value)||value< -extent||value>extent)throw new Error('Coordinate outside this probe range.');
  const h=[...input] as Vec3;h[axis]=value;
  const forward=dictionaryForward(model,h),terms=h.map((v,k)=>v*model.encoder[block][k]);
  return {input:h,terms,bias:model.encoderBias[block],pre:forward.pre[block],strength:forward.z[block],contribution:model.decoder[block].map(v=>v*forward.z[block]) as Vec3};
 }
 const positions=Array.from({length:65},(_,j)=>-extent+2*extent*j/64);
 if(reachable&&crossing!==null)positions.push(crossing);
 const samples=positions.sort((a,b)=>a-b).map(read);
 const maxStrength=Math.max(.001,...samples.map(row=>row.strength));
 return {extent,weight,fixed,crossing,reachable,read,samples,maxStrength};
}
