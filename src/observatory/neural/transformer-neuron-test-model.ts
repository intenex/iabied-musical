import {softmax} from './model.ts';
import {TRANSFORMER_MLP_WRITE,transformerMlpTrace} from './transformer-mlp-model.ts';

function finish(input:number[],write:number[]){
  const final=input.map((value,coordinate)=>value+write[coordinate]);
  const logits=[final[0]-.2*final[1],-.7*final[0],final[1],.6*final[0]+.3*final[1]];
  return {write,final,logits,probs:softmax(logits)};
}

/** Zero one post-ReLU activation, then rerun the existing toy block's downstream calculation. */
export function transformerNeuronTest(input:number[],gain:number,unit:number){
  if(unit!==0&&unit!==1)throw new RangeError('Select neuron 0 or 1.');
  const trace=transformerMlpTrace(input,gain),hidden=trace.hidden.map((value,index)=>index===unit?0:value);
  const write=TRANSFORMER_MLP_WRITE.map(row=>(row[0]*hidden[0]+row[1]*hidden[1])*gain);
  const original=finish(input,trace.write),removed=finish(input,write);
  return {input:[...input],gain,unit,activation:trace.hidden[unit],hidden,contribution:trace.writeProducts.map(row=>row[unit]*gain),original,removed,delta:removed.probs.map((value,index)=>value-original.probs[index])};
}
