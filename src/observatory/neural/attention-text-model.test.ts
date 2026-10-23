import test from 'node:test';
import assert from 'node:assert/strict';
import {createSequenceModel,sequenceForward,sequenceGradient,sequenceLoss,sequenceRouteWrite} from './sequence-model.ts';
import {AT_CONFIG,AT_CORPUS,AT_DATA,AT_END,AT_LIMITS,AT_START,AT_SUBJECT_PROMPTS,AT_VOCAB,attentionTextDecode,attentionTextEncode,attentionTextForward,attentionTextGenerate,attentionTextMetrics,attentionTextProbe,createAttentionTextModel,createAttentionTextTraining,trainAttentionTextChunk} from './attention-text-model.ts';

const close=(a:number,b:number,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} ≈ ${b}`);
function train(seed=73,updates=400){const state=createAttentionTextTraining(seed);while(state.steps<updates)trainAttentionTextChunk(state,Math.min(10,updates-state.steps));return state;}

test('whole sentences stay in one split; every prefix has the genuine next target',()=>{
  assert.equal(AT_CORPUS.training.length,8);assert.equal(AT_CORPUS.heldout.length,4);
  assert.equal(AT_DATA.training.length,72);assert.equal(AT_DATA.heldout.length,36);
  const trainingSentences=new Set(AT_CORPUS.training);
  for(const sentence of AT_CORPUS.heldout)assert.equal(trainingSentences.has(sentence),false);
  for(const [sentences,examples] of [[AT_CORPUS.training,AT_DATA.training],[AT_CORPUS.heldout,AT_DATA.heldout]] as const){
    let offset=0;
    for(const sentence of sentences){const ids=[...attentionTextEncode(sentence),AT_END];for(let i=1;i<ids.length;i++){assert.deepEqual(examples[offset].tokens,ids.slice(0,i));assert.equal(examples[offset].target,ids[i]);offset++;}}
    assert.equal(offset,examples.length);
  }
  const known=new Set(AT_DATA.training.flatMap(example=>[...example.tokens,example.target]));
  assert.ok(AT_DATA.heldout.every(example=>[...example.tokens,example.target].every(id=>known.has(id))));
  // An independent last-two-word oracle cannot solve these balanced subject decisions.
  const suffixes=new Map<string,Map<number,number>>();
  for(const prompt of AT_SUBJECT_PROMPTS){assert.equal(prompt.tokens[0],AT_START);const key=prompt.tokens.slice(-2).join(',');if(!suffixes.has(key))suffixes.set(key,new Map());const counts=suffixes.get(key)!;counts.set(prompt.target,(counts.get(prompt.target)??0)+1);}
  close([...suffixes.values()].reduce((sum,counts)=>sum+Math.max(...counts.values()),0)/AT_SUBJECT_PROMPTS.length,.5);
  assert.equal(attentionTextDecode(attentionTextEncode('the bird sings .')),'the bird sings.');
});

test('generalized vocabulary uses the unchanged analytic attention gradient, independently finite-differenced',()=>{
  const model=createAttentionTextModel(19),examples=[AT_DATA.training[6],AT_DATA.heldout[8]],epsilon=1e-5;
  assert.equal(model.weights.length,1560);assert.equal(model.config.vocab,12);
  assert.ok(examples.some(example=>example.target>5));
  const analytic=sequenceGradient(model,examples),evaluate=()=>examples.reduce((sum,example)=>sum+sequenceLoss(model,example),0)/examples.length;
  close(analytic.loss,evaluate());
  for(let index=0;index<model.weights.length;index++){const original=model.weights[index];model.weights[index]=original+epsilon;const plus=evaluate();model.weights[index]=original-epsilon;const minus=evaluate();model.weights[index]=original;close(analytic.gradient[index],(plus-minus)/(2*epsilon),3e-8);}
});

test('future words and extensions never change earlier logits or residual rows',()=>{
  const model=createAttentionTextModel(),prefix=attentionTextEncode('the key near the blue bird'),longer=[...prefix,9,11],changed=[...prefix];changed[6]=3;
  const first=attentionTextForward(model,prefix),extended=attentionTextForward(model,longer),other=attentionTextForward(model,changed),v=AT_CONFIG.vocab,d=AT_CONFIG.dim;
  assert.deepEqual(first.logits,extended.logits.slice(0,prefix.length*v));
  assert.deepEqual(first.logits.slice(0,6*v),other.logits.slice(0,6*v));
  for(let layer=0;layer<2;layer++){
    assert.deepEqual(first.blocks[layer].y,extended.blocks[layer].y.slice(0,prefix.length*d));
    for(let row=0;row<prefix.length;row++){let total=0;for(let source=0;source<prefix.length;source++){const share=first.blocks[layer].attention[row*prefix.length+source];if(source>row)assert.equal(share,0);total+=share;}close(total,1);}
  }
  close(first.final.reduce((sum,p)=>sum+p,0),1);
});

test('fresh weights learn withheld subject decisions; all-prefix failures remain measured',()=>{
  for(const seed of [21,73,137]){
    const initial=attentionTextMetrics(createAttentionTextModel(seed)),state=train(seed),metrics=attentionTextMetrics(state.model);
    assert.equal(metrics.subjects.examples,4);assert.equal(metrics.subjects.accuracy,1);assert.ok(metrics.subjects.loss<.01);
    assert.ok(metrics.training.loss<initial.training.loss/5);assert.ok(metrics.heldout.loss<initial.heldout.loss/2);
    assert.ok(metrics.heldout.accuracy<1,'ambiguous prefixes and held-out collocations are not magically fixed');
    for(const prompt of AT_SUBJECT_PROMPTS.filter(prompt=>prompt.split==='heldout'))assert.equal(attentionTextForward(state.model,prompt.tokens).prediction,prompt.target);
  }
  const first=train(73,100),replay=train(73,100);assert.deepEqual(first.model.weights,replay.model.weights);assert.deepEqual(attentionTextMetrics(first.model),attentionTextMetrics(replay.model));
});

test('greedy generation uses the current distribution and freezes weights; end/length failure states are bounded',()=>{
  for(const model of [createAttentionTextModel(),train().model]){
    const weights=model.weights.slice();let tokens=attentionTextEncode('the bird near the blue key'),count=0;
    while(true){const before=[...tokens],trace=attentionTextForward(model,tokens),result=attentionTextGenerate(model,tokens);assert.deepEqual(tokens,before);assert.deepEqual(result.trace.final,trace.final);if(result.token!==null){assert.equal(result.token,trace.prediction);assert.equal(result.probability,trace.final[result.token]);assert.deepEqual(result.tokens,[...before,result.token]);count++;}tokens=result.tokens;if(result.ended)break;assert.ok(count<=AT_LIMITS.generation);}
    assert.ok(tokens.length<=AT_CONFIG.maxLength);assert.deepEqual(model.weights,weights);
  }
  const trained=train().model,prompt=AT_SUBJECT_PROMPTS.find(prompt=>prompt.split==='heldout')!;
  const picked=attentionTextGenerate(trained,prompt.tokens);assert.equal(picked.token,prompt.target);
  const ended=attentionTextGenerate(trained,[AT_START,AT_END]);assert.equal(ended.token,null);assert.equal(ended.reason,'end-token');
  const full=attentionTextGenerate(trained,Array(10).fill(2));assert.equal(full.token,null);assert.equal(full.reason,'length-limit');
  // Explicit failure: a zero readout makes argmax select START. No grammar forces a correct word.
  const wrong=createAttentionTextModel();wrong.weights.fill(0);const failure=attentionTextGenerate(wrong,prompt.tokens);assert.equal(failure.token,AT_START);assert.equal(failure.reason,'start-marker');assert.equal(failure.ended,true);
});

test('route erasure recomputes actual probabilities and obeys the exact final-block logit identity',()=>{
  const model=train().model,prompt=AT_SUBJECT_PROMPTS.find(prompt=>prompt.split==='heldout')!,tokens=prompt.tokens,n=tokens.length,d=model.config.dim,v=model.config.vocab,route={layer:1,row:n-1,source:n-1};
  const weights=model.weights.slice(),probe=attentionTextProbe(model,tokens,route),direct=sequenceForward(model,tokens,{eraseRoute:route});
  assert.deepEqual(probe.erased.final,direct.final);assert.deepEqual(probe.clean.blocks[1].attention,probe.erased.blocks[1].attention);
  assert.deepEqual(probe.control.final,probe.clean.final);assert.ok(probe.erased.final[prompt.target]<probe.clean.final[prompt.target]-.1);
  assert.deepEqual(probe.write,sequenceRouteWrite(model,probe.clean,route));
  for(let coordinate=0;coordinate<d;coordinate++)close(probe.clean.residual[(n-1)*d+coordinate]-probe.erased.residual[(n-1)*d+coordinate],probe.write[coordinate]);
  for(let token=0;token<v;token++){let contribution=0;for(let coordinate=0;coordinate<d;coordinate++)contribution+=probe.write[coordinate]*model.weights[model.index.readout.offset+coordinate*v+token];close(probe.clean.logits[(n-1)*v+token]-probe.erased.logits[(n-1)*v+token],contribution);}
  close(probe.erased.final.reduce((sum,p)=>sum+p,0),1);assert.deepEqual(model.weights,weights);assert.deepEqual(attentionTextForward(model,tokens).final,probe.clean.final,'restore is clean recomputation with the same weights');
});

test('training is capped, cancellable and split-specific; evaluation never mutates optimizer state',()=>{
  const state=createAttentionTextTraining(),original=state.model.weights.slice();
  for(const request of [0,-1,NaN,Infinity])assert.equal(trainAttentionTextChunk(state,request).ran,0);
  state.frozen=true;assert.equal(trainAttentionTextChunk(state).ran,0);state.frozen=false;
  assert.equal(trainAttentionTextChunk(state,10,()=>true).ran,0);assert.deepEqual(state.model.weights,original);
  assert.equal(trainAttentionTextChunk(state,1e6).ran,10);
  let polls=0;assert.equal(trainAttentionTextChunk(state,10,()=>++polls>2).ran,2);
  const weights=state.model.weights.slice(),m=state.m.slice(),v=state.v.slice(),data=JSON.stringify(AT_DATA);
  attentionTextMetrics(state.model);attentionTextGenerate(state.model,AT_SUBJECT_PROMPTS[0].tokens);attentionTextProbe(state.model,AT_SUBJECT_PROMPTS[0].tokens,{layer:1,row:6,source:6});
  assert.deepEqual(state.model.weights,weights);assert.deepEqual(state.m,m);assert.deepEqual(state.v,v);assert.equal(JSON.stringify(AT_DATA),data);
  while(state.steps<AT_LIMITS.steps)trainAttentionTextChunk(state);
  const capped=state.model.weights.slice();assert.equal(trainAttentionTextChunk(state).ran,0);assert.equal(state.steps,800);assert.deepEqual(state.model.weights,capped);
  const contaminated={...createAttentionTextTraining(),training:AT_DATA.heldout};assert.throws(()=>trainAttentionTextChunk(contaminated),/declared training split/);
});

test('invalid text, oversized contexts and invalid generalized configurations fail explicitly',()=>{
  for(const text of ['Bird','hello','the 1 key','a'.repeat(20)])assert.throws(()=>attentionTextEncode(text));
  assert.throws(()=>attentionTextEncode(Array(10).fill('the').join(' ')),/nine text/);
  assert.throws(()=>attentionTextDecode([AT_VOCAB.length]),/known classroom/);
  assert.throws(()=>createSequenceModel(73,{...AT_CONFIG,vocab:1}),/bounded/);
  assert.throws(()=>createSequenceModel(73,{...AT_CONFIG,dim:10000}),/bounded/);
  assert.throws(()=>attentionTextProbe(createAttentionTextModel(),[AT_START],{layer:1,row:0,source:0}),/independent control/);
});
