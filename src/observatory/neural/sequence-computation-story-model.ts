import {type SequenceIntervention, type SequenceModel, type SequenceTrace} from './sequence-model.ts';

/** A receipt for a forward pass, not another model or a semantic interpretation. */
export function sequenceStoryRow(model:SequenceModel,trace:SequenceTrace,layer:number,row:number,intervention:SequenceIntervention={}){
  const d=model.config.dim,n=trace.tokens.length,b=trace.blocks[layer],o=model.index[`${layer}.o`];
  const terms=Array.from({length:row+1},(_,source)=>{
    const attention=b.attention[row*n+source],erased=intervention.eraseRoute?.layer===layer&&intervention.eraseRoute.row===row&&intervention.eraseRoute.source===source;
    const projected=Array.from({length:d},(_,coordinate)=>{
      let sum=0;for(let z=0;z<d;z++)sum+=b.value[source*d+z]*model.weights[o.offset+z*d+coordinate];return sum;
    });
    return {source,attention,erased,projected,contribution:projected.map(value=>value*(erased?0:attention))};
  });
  const incoming=Array.from(b.x.slice(row*d,(row+1)*d)),outgoing=Array.from(b.y.slice(row*d,(row+1)*d));
  const sum=Array.from({length:d},(_,coordinate)=>terms.reduce((total,term)=>total+term.contribution[coordinate],0));
  const removed=intervention.eraseWrite?.layer===layer&&intervention.eraseWrite.row===row;
  return {layer,row,terms,incoming,sum,applied:sum.map(value=>removed?0:value),outgoing,removed};
}

export function sequenceStoryReadout(model:SequenceModel,trace:SequenceTrace){
  const d=model.config.dim,v=model.config.vocab,row=trace.tokens.length-1;
  return Array.from({length:v},(_,token)=>({token,logit:trace.logits[row*v+token],probability:trace.final[token],
    terms:Array.from({length:d},(_,coordinate)=>({coordinate,value:trace.residual[row*d+coordinate],weight:model.weights[model.index.readout.offset+coordinate*v+token],product:trace.residual[row*d+coordinate]*model.weights[model.index.readout.offset+coordinate*v+token]}))}));
}

/** One symmetric scale includes both runs and all intermediate sums, so a change
 * in bar length is a change in value rather than an automatic rescaling. */
export function sequenceStoryScale(rows:ReturnType<typeof sequenceStoryRow>[],coordinate:number,starts:number[]=[]){
  let extent=Math.max(1,...starts.map(Math.abs));
  for(const row of rows){let partial=0;extent=Math.max(extent,Math.abs(row.incoming[coordinate]),Math.abs(row.outgoing[coordinate]),Math.abs(row.applied[coordinate]));
    for(const term of row.terms){partial+=term.contribution[coordinate];extent=Math.max(extent,Math.abs(partial));}}
  return Math.ceil(extent*1.1*2)/2;
}
