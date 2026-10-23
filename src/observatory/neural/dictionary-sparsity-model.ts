import {dictionaryForward,dot3,type DictionaryModel,type Vec3} from './dictionary-model.ts';

export type SparsityReading={strength:number;reconstructed:Vec3;errors:Vec3;mse:number;activity:number;penalty:number;total:number};

/** One decoder coefficient varies. The actual encoder output and all weights stay fixed. */
export function dictionarySparsityLine(model:DictionaryModel,input:Vec3,block:number,lambda:number){
  if(!Number.isInteger(block)||block<0||block>=model.decoder.length)throw new Error('Choose an existing dictionary block.');
  if(!Number.isFinite(lambda)||lambda<0||!input.every(Number.isFinite))throw new Error('Use finite inputs and nonnegative pressure.');
  const forward=dictionaryForward(model,input),direction=model.decoder[block];
  const base=forward.reconstructed.map((v,k)=>v-direction[k]*forward.z[block]) as Vec3;
  const others=forward.z.reduce((sum,value,j)=>sum+(j===block?0:value),0);
  const squaredLength=dot3(direction,direction),alignment=dot3(direction,input.map((v,k)=>v-base[k]) as Vec3);
  const errorBest=squaredLength>0?Math.max(0,alignment/squaredLength):0;
  const best=squaredLength>0?Math.max(0,(alignment-1.5*lambda)/squaredLength):0;
  // This zero threshold is exact for this fixed line, not a rule for all model inputs.
  const zeroPressure=Math.max(0,2*alignment/3);
  const maxStrength=Math.max(1.5,forward.z[block]*1.25,errorBest*1.25);
  function read(strength:number):SparsityReading{
    if(!Number.isFinite(strength)||strength<0)throw new Error('Strength must be finite and nonnegative.');
    const reconstructed=base.map((value,k)=>value+direction[k]*strength) as Vec3;
    const errors=reconstructed.map((value,k)=>value-input[k]) as Vec3;
    const mse=dot3(errors,errors)/3,activity=others+strength,penalty=lambda*activity;
    return {strength,reconstructed,errors,mse,activity,penalty,total:mse+penalty};
  }
  const current=read(forward.z[block]),optimal=read(best),off=read(0);
  const samples=Array.from({length:81},(_,j)=>read(maxStrength*j/80));
  return {forward,base,direction,others,best,errorBest,zeroPressure,maxStrength,read,current,optimal,off,samples};
}
