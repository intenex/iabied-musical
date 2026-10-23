import {dictionaryForward,type DictionaryModel,type Vec3} from './dictionary-model.ts';

/** Known generator intervention versus a decoder edit. Neither operation trains a weight. */
export function dictionarySignalComparison(model:DictionaryModel,directions:Vec3[],strengths:number[],source:number,block:number){
  if(directions.length!==6||strengths.length!==6||strengths.some(value=>!Number.isFinite(value)||value<0||value>1))throw new Error('Six source strengths in [0,1] are required.');
  if(!Number.isInteger(source)||source<0||source>=6||!Number.isInteger(block)||block<0||block>=6)throw new Error('Choose a source and block from 0 to 5.');
  const input:Vec3=[0,0,0];directions.forEach((direction,j)=>direction.forEach((value,k)=>input[k]+=value*strengths[j]));
  const removed=directions[source].map(value=>value*strengths[source]) as Vec3;
  const clean=input.map((value,k)=>value-removed[k]) as Vec3;
  const original=dictionaryForward(model,input),withoutSource=dictionaryForward(model,clean);
  const erased=model.decoder[block].map(value=>value*original.z[block]) as Vec3;
  const withoutBlock=original.reconstructed.map((value,k)=>value-erased[k]) as Vec3;
  const sourceEffect=withoutSource.reconstructed.map((value,k)=>value-original.reconstructed[k]) as Vec3;
  const blockEffect=erased.map(value=>-value) as Vec3;
  const difference=sourceEffect.map((value,k)=>value-blockEffect[k]) as Vec3;
  const gap=Math.hypot(...difference),magnitude=Math.max(Math.hypot(...sourceEffect),Math.hypot(...blockEffect));
  // One scale covers every source-removal and block-erasure choice for this mixture.
  // Changing the mixture can change the scale; selecting an edit cannot.
  const endpoints:Vec3[]=[input,original.reconstructed];
  for(let j=0;j<6;j++){
    const changed=input.map((value,k)=>value-directions[j][k]*strengths[j]) as Vec3;
    endpoints.push(changed,dictionaryForward(model,changed).reconstructed,original.reconstructed.map((value,k)=>value-model.decoder[j][k]*original.z[j]) as Vec3);
  }
  const extent=Math.max(1,...endpoints.flatMap(v=>v.map(Math.abs)))*1.18;
  return {input,clean,original,withoutSource,withoutBlock,removed,erased,sourceEffect,blockEffect,gap,magnitude,extent};
}
export function copySignalDictionary(model:DictionaryModel):DictionaryModel{return {encoder:model.encoder.map(v=>[...v]),encoderBias:[...model.encoderBias],decoder:model.decoder.map(v=>[...v]),decoderBias:[...model.decoderBias]};}
