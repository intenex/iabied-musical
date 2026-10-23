import {sequenceArgmax,sequenceForward,type SequenceModel} from './sequence-model.ts';

export type SequencePathCondition='original'|'key'|'value'|'both';
export type SequencePathRun={scores:number[];attention:number[];values:number[][];projected:number[][];mixed:number[];write:number[];residual:number[];logits:number[];probabilities:number[];prediction:number};

/** Separate two outgoing edges of a changed, non-query row. This is an inference
 * intervention on cached activations, not a weight edit or a training update. */
export function sequencePathProbe(model:SequenceModel,tokens:readonly number[],row:number){
  if(tokens.length<2||!Number.isInteger(row)||row<0||row>=tokens.length-1)throw new RangeError('Choose a row before the final query.');
  const original=sequenceForward(model,tokens),changed=sequenceForward(model,tokens,{eraseWrite:{layer:0,row}});
  const d=model.config.dim,v=model.config.vocab,n=tokens.length,last=n-1,w=model.weights;
  const clean=original.blocks[1],edited=changed.blocks[1],query=Array.from(clean.q.slice(last*d,n*d)),incoming=Array.from(clean.x.slice(last*d,n*d));
  function run(condition:SequencePathCondition):SequencePathRun{
    const keys=condition==='key'||condition==='both'?edited.k:clean.k,sourceValues=condition==='value'||condition==='both'?edited.value:clean.value;
    const scores=Array.from({length:n},(_,source)=>{let score=0;for(let c=0;c<d;c++)score+=query[c]*keys[source*d+c];return score/Math.sqrt(d);});
    const maximum=Math.max(...scores),amounts=scores.map(score=>Math.exp(score-maximum)),denominator=amounts.reduce((sum,value)=>sum+value,0),attention=amounts.map(value=>value/denominator);
    const values=Array.from({length:n},(_,source)=>Array.from(sourceValues.slice(source*d,(source+1)*d)));
    const projected=values.map(value=>Array.from({length:d},(_,coordinate)=>{let sum=0;for(let c=0;c<d;c++)sum+=value[c]*w[model.index['1.o'].offset+c*d+coordinate];return sum;}));
    // Preserve the model's operation order: mix V, then apply O, add the query's
    // unchanged incoming residual, then read all six logits and normalize.
    const mixed=Array.from({length:d},(_,c)=>attention.reduce((sum,share,source)=>sum+share*values[source][c],0)),write=Array(d).fill(0) as number[];
    for(let c=0;c<d;c++)for(let j=0;j<d;j++)write[j]+=mixed[c]*w[model.index['1.o'].offset+c*d+j];
    const residual=incoming.map((value,c)=>value+write[c]),logits=Array(v).fill(0) as number[];
    for(let c=0;c<d;c++)for(let token=0;token<v;token++)logits[token]+=residual[c]*w[model.index.readout.offset+c*v+token];
    const peak=Math.max(...logits),total=logits.reduce((sum,logit)=>sum+Math.exp(logit-peak),0),logZ=peak+Math.log(total),probabilities=logits.map(logit=>Math.exp(logit-logZ));
    return {scores,attention,values,projected,mixed,write,residual,logits,probabilities,prediction:sequenceArgmax(probabilities)};
  }
  const runs:Record<SequencePathCondition,SequencePathRun>={original:run('original'),key:run('key'),value:run('value'),both:run('both')};
  const state=(values:Float64Array)=>Array.from(values.slice(row*d,(row+1)*d));
  return {row,tokens:[...tokens],query,incoming,original,changed,runs,firstPass:{incoming:state(original.blocks[0].x),write:state(original.blocks[0].write),original:state(original.blocks[0].y),changed:state(changed.blocks[0].y)},keys:{original:state(clean.k),changed:state(edited.k)}};
}
