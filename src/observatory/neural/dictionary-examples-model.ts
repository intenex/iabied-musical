import {dictionaryForward,DICTIONARY_ACTIVITY_EPSILON,type DictionaryExample,type DictionaryModel} from './dictionary-model.ts';

/** Rank actual responses. Nonblank quiet controls distinguish silence from an empty input. */
export function dictionaryActivationExamples(model:DictionaryModel,examples:DictionaryExample[],latent:number){
  const responses=examples.map((example,index)=>({index,activation:dictionaryForward(model,example.h).z[latent]}));
  const strongest=[...responses].sort((a,b)=>b.activation-a.activation||a.index-b.index).slice(0,3);
  const high=new Set(strongest.map(example=>example.index));
  const quietest=[...responses].filter(example=>!high.has(example.index)&&Math.hypot(...examples[example.index].h)>DICTIONARY_ACTIVITY_EPSILON).sort((a,b)=>a.activation-b.activation||a.index-b.index).slice(0,3);
  return {strongest,quietest,active:responses.filter(example=>example.activation>DICTIONARY_ACTIVITY_EPSILON).length,max:strongest[0]?.activation??0};
}
