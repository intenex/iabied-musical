import test from 'node:test';
import assert from 'node:assert/strict';
import {createSequenceTraining,SEQUENCE_DATA,sequenceForward,trainSequenceChunk,type SequenceIntervention} from './sequence-model.ts';
import {sequenceStoryReadout,sequenceStoryRow,sequenceStoryScale} from './sequence-computation-story-model.ts';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ≈ ${b}`);
const state=createSequenceTraining();for(let i=0;i<20;i++)trainSequenceChunk(state,20);
const model=state.model,tokens=SEQUENCE_DATA.heldout[0].tokens;

test('every causal projected summand reconstructs both actual writes, including erased and blocked routes',()=>{
  const weights=model.weights.slice();
  for(const intervention of [{},{eraseRoute:{layer:0,row:1,source:0}},{eraseRoute:{layer:1,row:4,source:1}},{blockRoute:{layer:1,row:4,source:1}},{eraseWrite:{layer:0,row:1}},{eraseWrite:{layer:1,row:4}}] satisfies SequenceIntervention[]){
    const trace=sequenceForward(model,tokens,intervention);
    for(let layer=0;layer<2;layer++)for(let row=0;row<5;row++){
      const receipt=sequenceStoryRow(model,trace,layer,row,intervention);assert.equal(receipt.terms.length,row+1);
      for(let c=0;c<12;c++){
        close(receipt.sum[c],trace.blocks[layer].write[row*12+c]);
        close(receipt.incoming[c]+receipt.applied[c],receipt.outgoing[c]);
      }
      if(layer===0)assert.deepEqual(receipt.outgoing,Array.from(trace.blocks[1].x.slice(row*12,(row+1)*12)));
    }
  }
  assert.deepEqual(model.weights,weights,'inspection never changes the checkpoint');
});

test('readout products reconstruct all six real logits and their joint softmax',()=>{
  const clean=sequenceForward(model,tokens),changed=sequenceForward(model,tokens,{eraseRoute:{layer:0,row:1,source:0}});
  for(const trace of [clean,changed]){
    const readout=sequenceStoryReadout(model,trace),maximum=Math.max(...readout.map(r=>r.logit));
    const denominator=readout.reduce((total,r)=>total+Math.exp(r.logit-maximum),0);
    for(const result of readout){close(result.terms.reduce((total,t)=>total+t.product,0),result.logit);close(Math.exp(result.logit-maximum)/denominator,result.probability);}
  }
  const rows=[sequenceStoryRow(model,clean,0,1),sequenceStoryRow(model,changed,0,1,{eraseRoute:{layer:0,row:1,source:0}})];
  for(let c=0;c<12;c++){const scale=sequenceStoryScale(rows,c);for(const row of rows){let partial=0;for(const term of row.terms){partial+=term.contribution[c];assert.ok(Math.abs(partial)<=scale);}assert.ok(Math.abs(row.outgoing[c])<=scale);}}
});
