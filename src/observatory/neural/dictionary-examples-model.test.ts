import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryActivationExamples} from './dictionary-examples-model.ts';
import {createDictionary,dictionaryData,dictionaryForward,trainDictionary,type DictionaryExample,type DictionaryModel} from './dictionary-model.ts';

test('activation examples separate observed high responses from quiet controls with stable ties',()=>{
  const model:DictionaryModel={encoder:[[1,0,0],[0,1,0],[0,0,1],[0,0,0],[0,0,0],[0,0,0]],encoderBias:[0,0,0,0,0,0],decoder:Array.from({length:6},()=>[1,0,0]),decoderBias:[0,0,0]};
  const examples:DictionaryExample[]=[-1,3,0,2,3,.5,-2,1].map(x=>({h:[x,0,0],source:[0,0,0,0,0,0]}));
  const ranked=dictionaryActivationExamples(model,examples,0);
  assert.deepEqual(ranked.strongest,[{index:1,activation:3},{index:4,activation:3},{index:3,activation:2}]);
  assert.deepEqual(ranked.quietest,[{index:0,activation:0},{index:6,activation:0},{index:5,activation:.5}]);
  assert.equal(ranked.active,5);
  assert.equal(ranked.max,3);
  assert.deepEqual(examples.map(example=>example.h[0]),[-1,3,0,2,3,.5,-2,1]);
});

test('ranked examples follow the current trained encoder, and every omitted response lies within the selected extremes',()=>{
  const data=dictionaryData(),initial=createDictionary(),trained=trainDictionary(initial,data.train,.035,0,800).model;
  for(const model of [initial,trained])for(let block=0;block<6;block++){
    const ranked=dictionaryActivationExamples(model,data.heldout,block);
    const all=data.heldout.map(example=>dictionaryForward(model,example.h).z[block]);
    assert.equal(ranked.strongest[0].activation,Math.max(...all));
    assert.equal(ranked.quietest[0].activation,Math.min(...all.filter((_,index)=>Math.hypot(...data.heldout[index].h)>1e-6)));
    for(const example of [...ranked.strongest,...ranked.quietest])assert.equal(example.activation,all[example.index]);
    assert.equal(new Set([...ranked.strongest,...ranked.quietest].map(example=>example.index)).size,6);
    assert.ok(ranked.strongest.every(example=>example.activation>=ranked.quietest.at(-1)!.activation));
  }
  assert.notDeepEqual(dictionaryActivationExamples(initial,data.heldout,2).strongest,dictionaryActivationExamples(trained,data.heldout,2).strongest);
});

test('an inactive latent offers distinct controls without implying a discovered pattern',()=>{
  const model=createDictionary();model.encoderBias.fill(-100);
  const ranked=dictionaryActivationExamples(model,dictionaryData().heldout,4);
  assert.equal(ranked.active,0);assert.equal(ranked.max,0);
  assert.deepEqual(ranked.strongest.map(example=>example.index),[0,1,2]);
  assert.ok(ranked.quietest.every(example=>Math.hypot(...dictionaryData().heldout[example.index].h)>1e-6));
  assert.equal(new Set([...ranked.strongest,...ranked.quietest].map(example=>example.index)).size,6);
});
