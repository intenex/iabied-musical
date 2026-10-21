import test from 'node:test';
import assert from 'node:assert/strict';
import {createDictionary,dictionaryData,dictionaryForward,dictionaryGradient,dictionaryMetrics,dictionaryStep,trainDictionary,matchDictionary,DICTIONARY_MAX_UPDATES,type DictionaryModel} from './dictionary-model.ts';

test('all sparse autoencoder analytic gradients match finite differences away from ReLU corners',()=>{
  const model=createDictionary(27),data=dictionaryData().train.slice(0,11),lambda=.07,gradient=dictionaryGradient(model,data,lambda),epsilon=1e-6;
  for(const {h} of data)assert.ok(dictionaryForward(model,h).pre.every(v=>Math.abs(v)>1e-4));
  const check=(change:(delta:number)=>void,expected:number)=>{change(epsilon);const plus=dictionaryMetrics(model,data,lambda).loss;change(-2*epsilon);const minus=dictionaryMetrics(model,data,lambda).loss;change(epsilon);assert.ok(Math.abs((plus-minus)/(2*epsilon)-expected)<1e-8,`${(plus-minus)/(2*epsilon)} vs ${expected}`);};
  for(let j=0;j<6;j++){for(let k=0;k<3;k++){check(d=>{model.encoder[j][k]+=d;},gradient.encoder[j][k]);check(d=>{model.decoder[j][k]+=d;},gradient.decoder[j][k]);}check(d=>{model.encoderBias[j]+=d;},gradient.encoderBias[j]);}
  for(let k=0;k<3;k++)check(d=>{model.decoderBias[k]+=d;},gradient.decoderBias[k]);
});
test('seeded data, initialization, and mini-batch learning reproduce exactly',()=>{
  const a=dictionaryData(.65),b=dictionaryData(.65);assert.deepEqual(a,b);assert.deepEqual(createDictionary(21),createDictionary(21));assert.notDeepEqual(createDictionary(21),createDictionary(22));
  assert.deepEqual(trainDictionary(createDictionary(),a.train,.04,0,140),trainDictionary(createDictionary(),b.train,.04,0,140));
  const first=trainDictionary(createDictionary(),a.train,.04,0,40),second=trainDictionary(first.model,a.train,.04,40,100);assert.deepEqual(second,trainDictionary(createDictionary(),a.train,.04,0,140));
});
test('projected steps preserve unit decoder columns and do not mutate evaluation data or the old model',()=>{
  const model=createDictionary(),data=dictionaryData(),before=JSON.stringify({model,data});let next=model;for(let i=0;i<350;i++)next=dictionaryStep(next,data.train,.04);
  assert.equal(JSON.stringify({model,data}),before);next.decoder.forEach(v=>assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12));
});
test('bounded real training decreases the fixture objective and held-out reconstruction error',()=>{
  const data=dictionaryData(),start=createDictionary(),trained=trainDictionary(start,data.train,.035,0,1200).model;
  assert.ok(dictionaryMetrics(trained,data.train,.035).loss<dictionaryMetrics(start,data.train,.035).loss*.7);
  assert.ok(dictionaryMetrics(trained,data.heldout,.035).mse<dictionaryMetrics(start,data.heldout,.035).mse);
  assert.ok(dictionaryMetrics(trained,data.heldout,.035).mse>1e-8,'Does not promise exact recovery.');
  const end=trainDictionary(trained,data.train,.035,DICTIONARY_MAX_UPDATES-2,100);assert.equal(end.updates,DICTIONARY_MAX_UPDATES);
});
test('lambda changes actual activation sparsity, rather than a displayed score',()=>{
  const data=dictionaryData(),low=trainDictionary(createDictionary(),data.train,0,0,1200).model,high=trainDictionary(createDictionary(),data.train,.8,0,1200).model;
  assert.ok(dictionaryMetrics(high,data.heldout,.8).l1<dictionaryMetrics(low,data.heldout,0).l1);
  assert.ok(dictionaryMetrics(high,data.heldout,.8).active<dictionaryMetrics(low,data.heldout,0).active);
  assert.ok(dictionaryMetrics(high,data.heldout,.8).inactive>=1,'A high penalty can leave a latent inactive on the evaluation examples.');
});
test('different model seeds give different imperfect solutions under equal training conditions',()=>{
  const data=dictionaryData(),a=trainDictionary(createDictionary(21),data.train,.035,0,1200).model,b=trainDictionary(createDictionary(27),data.train,.035,0,1200).model;
  assert.notEqual(dictionaryMetrics(a,data.heldout,.035).mse,dictionaryMetrics(b,data.heldout,.035).mse);
  assert.ok(matchDictionary(a,data.directions).meanCosine<.99);assert.ok(matchDictionary(b,data.directions).meanCosine<.99);
});
test('fully coupled A and B never occur separately; synthetic inputs equal their declared generators',()=>{
  for(const data of [dictionaryData(0),dictionaryData(1)])for(const sample of [...data.train,...data.heldout]){if(data.cooccurrence===1)assert.equal(sample.source[0],sample.source[1]);for(let k=0;k<3;k++)assert.ok(Math.abs(sample.h[k]-data.directions.reduce((s,d,j)=>s+d[k]*sample.source[j],0))<1e-12);}
});
test('matching uses all 3 coordinates, signed cosines, and one-to-one assignments',()=>{
  const data=dictionaryData(),model=createDictionary();model.decoder=data.directions.map(v=>[...v]);const match=matchDictionary(model,data.directions);assert.ok(Math.abs(match.meanCosine-1)<1e-12);assert.equal(new Set(match.assignment).size,6);assert.deepEqual(match.assignment,[0,1,2,3,4,5]);
  const reverse=structuredClone(model) as DictionaryModel;reverse.decoder[0]=reverse.decoder[0].map(v=>-v) as [number,number,number];assert.ok(matchDictionary(reverse,data.directions).similarity[0][0]<-.999);
});
