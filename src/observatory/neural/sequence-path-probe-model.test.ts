import test from 'node:test';
import assert from 'node:assert/strict';
import {cloneSequenceModel,createSequenceModel,createSequenceTraining,SEQUENCE_DATA,sequenceForward,trainSequenceChunk,type SequenceModel} from './sequence-model.ts';
import {sequencePathProbe,type SequencePathCondition} from './sequence-path-probe-model.ts';

const close=(actual:number,expected:number,tolerance=1e-11)=>assert(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);
const vectorClose=(actual:ArrayLike<number>,expected:ArrayLike<number>,tolerance=1e-11)=>{assert.equal(actual.length,expected.length);Array.from(actual).forEach((value,i)=>close(value,expected[i],tolerance));};
const trained=createSequenceTraining();while(trained.steps<200)trainSequenceChunk(trained,20);

test('edge probe reconstructs ordinary original and full-erasure inference at random and learned checkpoints',()=>{
  const models=[createSequenceModel(1),createSequenceModel(73),createSequenceModel(829),trained.model];
  const inputs=[[0,1],[0,1,3,4,0],[0,1,2,3,4,5,0],...SEQUENCE_DATA.heldout.slice(0,8).map(example=>example.tokens)];
  for(const model of models)for(const tokens of inputs)for(let row=0;row<tokens.length-1;row++){
    const probe=sequencePathProbe(model,tokens,row),n=tokens.length,d=model.config.dim,v=model.config.vocab;
    for(const [condition,trace] of [['original',probe.original],['both',probe.changed]] as const){
      const run=probe.runs[condition];
      vectorClose(run.logits,trace.logits.slice((n-1)*v));vectorClose(run.probabilities,trace.final);
      vectorClose(run.residual,trace.residual.slice((n-1)*d));vectorClose(run.write,trace.blocks[1].write.slice((n-1)*d));
      vectorClose(run.scores,trace.blocks[1].scores.slice((n-1)*n));vectorClose(run.attention,trace.blocks[1].attention.slice((n-1)*n));
      assert.equal(run.prediction,trace.prediction);
    }
    for(const run of Object.values(probe.runs)){close(run.probabilities.reduce((sum,p)=>sum+p,0),1);close(run.attention.reduce((sum,a)=>sum+a,0),1);assert(run.probabilities.every(value=>Number.isFinite(value)&&value>=0));}
  }
});

test('non-query edit preserves Q and incoming residual; each hybrid changes exactly its selected edge',()=>{
  for(const model of [createSequenceModel(),trained.model])for(const tokens of SEQUENCE_DATA.heldout.slice(0,8).map(example=>example.tokens))for(let row=0;row<tokens.length-1;row++){
    const p=sequencePathProbe(model,tokens,row),d=model.config.dim,n=tokens.length,clean=p.original.blocks[1],changed=p.changed.blocks[1];
    assert.deepEqual(clean.q.slice((n-1)*d),changed.q.slice((n-1)*d));assert.deepEqual(clean.x.slice((n-1)*d),changed.x.slice((n-1)*d));
    for(let r=0;r<n;r++){
      if(r!==row){assert.deepEqual(clean.x.slice(r*d,(r+1)*d),changed.x.slice(r*d,(r+1)*d));assert.deepEqual(clean.k.slice(r*d,(r+1)*d),changed.k.slice(r*d,(r+1)*d));assert.deepEqual(clean.value.slice(r*d,(r+1)*d),changed.value.slice(r*d,(r+1)*d));}
    }
    assert.deepEqual(p.runs.value.attention,p.runs.original.attention);assert.deepEqual(p.runs.value.scores,p.runs.original.scores);
    assert.deepEqual(p.runs.key.attention,p.runs.both.attention);assert.deepEqual(p.runs.key.values,p.runs.original.values);assert.deepEqual(p.runs.value.values,p.runs.both.values);
    vectorClose(p.firstPass.changed,p.firstPass.incoming);p.firstPass.original.forEach((value,c)=>close(value,p.firstPass.incoming[c]+p.firstPass.write[c]));
  }
});

/** A separate edge-patch oracle starts with cached V and coefficients, sums each
 * source's projected contribution and then uses the readout matrix. */
function patchedOracle(model:SequenceModel,tokens:readonly number[],row:number,condition:SequencePathCondition){
  const clean=sequenceForward(model,tokens),edited=sequenceForward(model,tokens,{eraseWrite:{layer:0,row}}),d=model.config.dim,v=model.config.vocab,n=tokens.length;
  const routing=condition==='key'||condition==='both'?edited:clean,content=condition==='value'||condition==='both'?edited:clean;
  const scores=Array(v).fill(0) as number[];
  for(let coordinate=0;coordinate<d;coordinate++){
    let residual=clean.blocks[1].x[(n-1)*d+coordinate];
    for(let source=0;source<n;source++)for(let c=0;c<d;c++)residual+=routing.blocks[1].attention[(n-1)*n+source]*content.blocks[1].value[source*d+c]*model.weights[model.index['1.o'].offset+c*d+coordinate];
    for(let token=0;token<v;token++)scores[token]+=residual*model.weights[model.index.readout.offset+coordinate*v+token];
  }
  const denominator=scores.reduce((sum,score)=>sum+Math.exp(score-Math.max(...scores)),0);
  return {scores,probabilities:scores.map(score=>Math.exp(score-Math.max(...scores))/denominator)};
}
test('all hybrid logits and probabilities agree with a separate source-contribution oracle',()=>{
  for(const model of [createSequenceModel(),trained.model])for(const tokens of SEQUENCE_DATA.heldout.slice(0,12).map(example=>example.tokens))for(let row=0;row<tokens.length-1;row++){
    const p=sequencePathProbe(model,tokens,row);
    for(const condition of ['original','key','value','both'] as const){const expected=patchedOracle(model,tokens,row,condition);vectorClose(p.runs[condition].logits,expected.scores);vectorClose(p.runs[condition].probabilities,expected.probabilities);}
  }
});

test('the learned partner example has a measurable pathway contrast and nonlinear combined effect',()=>{
  const example=SEQUENCE_DATA.heldout[0],p=sequencePathProbe(trained.model,example.tokens,example.source),original=p.runs.original.probabilities[example.target];
  close(original,.9973987203077188);close(p.runs.both.probabilities[example.target],.4627299467689714);
  assert(p.runs.key.attention.some((a,i)=>Math.abs(a-p.runs.original.attention[i])>.01));
  close(p.runs.key.probabilities[example.target],.5321848466067004);close(p.runs.value.probabilities[example.target],.995817793265788);
  const key=p.runs.key.probabilities[example.target]-original,value=p.runs.value.probabilities[example.target]-original,both=p.runs.both.probabilities[example.target]-original;
  assert(Math.abs(key+value-both)>.01,'hybrid probability effects are not an additive decomposition');
});

test('zero-write control has no changed edge or output and inference never mutates training state',()=>{
  const before={weights:trained.model.weights.slice(),m:trained.m.slice(),v:trained.v.slice(),steps:trained.steps};
  sequencePathProbe(trained.model,[0,1,3,4,0],1);
  assert.deepEqual(trained.model.weights,before.weights);assert.deepEqual(trained.m,before.m);assert.deepEqual(trained.v,before.v);assert.equal(trained.steps,before.steps);
  const model=cloneSequenceModel(trained.model),spec=model.index['0.o'];model.weights.fill(0,spec.offset,spec.offset+spec.rows*spec.cols);
  const p=sequencePathProbe(model,[0,1,3,4,0],1);for(const run of Object.values(p.runs))assert.deepEqual(run,p.runs.original);
});

test('query-row edits, malformed rows and invalid input tokens are rejected',()=>{
  const model=createSequenceModel();for(const row of [-1,.5,4,5,NaN,Infinity])assert.throws(()=>sequencePathProbe(model,[0,1,3,4,0],row),RangeError);
  for(const tokens of [[],[0],[0,1,6],[0,-1,0],[0,NaN,0],Array(8).fill(0)])assert.throws(()=>sequencePathProbe(model,tokens,0));
});
