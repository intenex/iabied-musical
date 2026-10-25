import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,trainStep} from './model.ts';
import {trainingItemMass,TRAINING_PARCEL_LIMIT,trainingJobAction,trainingJobChange,trainingJobExample,trainingJobNextWeight,trainingJobScore,trainingSockPattern} from './training-job-model.ts';

test('the familiar jobs preserve every varied original label in both actual splits',()=>{
  for(const task of ['xor','line'] as const)for(const split of ['train','test'] as const){
    const examples=dataset(task,split,split==='train'?64:96),network=createNetwork(6);
    assert.equal(new Set(examples.map(p=>`${p.x},${p.y}`)).size,examples.length);
    for(const dot of examples){
      const view=trainingJobExample(network,task,examples,[dot.x,dot.y]);
      assert.equal(view.answer,dot.label);assert.equal(view.rule,dot.label);assert.equal(view.conflict,false);
      if(task==='xor')assert.equal(Number(trainingSockPattern(dot.x)===trainingSockPattern(dot.y)),dot.label);
      else assert.equal(Number(trainingItemMass(dot.x)+trainingItemMass(dot.y)>TRAINING_PARCEL_LIMIT),dot.label);
    }
  }
});

test('zero readings, the parcel threshold, edited answers and custom probes stay distinct',()=>{
  const network=createNetwork(6),examples=dataset('xor','train');
  assert.equal(trainingSockPattern(0),'neutral');assert.equal(trainingJobExample(network,'xor',examples,[0,0]).answer,null);
  const zeroAnswer=trainingJobExample(network,'xor',[{x:0,y:0,label:1}],[0,0]);
  assert.equal(zeroAnswer.rule,null);assert.equal(zeroAnswer.answer,1);assert.equal(zeroAnswer.conflict,false);
  assert.equal(trainingJobExample(network,'line',[],[0,.05]).rule,null);
  const dot=examples[0],edited=[{...dot,label:1-dot.label},...examples.slice(1)];
  const view=trainingJobExample(network,'xor',edited,[dot.x,dot.y]);
  assert.equal(view.answer,1-dot.label);assert.equal(view.rule,dot.label);assert.equal(view.conflict,true);
  const duplicates=[{...dot,label:0},{...dot,label:1}];
  assert.equal(trainingJobExample(network,'xor',duplicates,[dot.x,dot.y],1).answer,1);
  assert.equal(trainingJobExample(network,'xor',duplicates,[dot.x,dot.y],1).index,1);
  assert.equal(trainingJobExample(network,'xor',examples,[dot.x+1e-10,dot.y]).index,-1);
  assert.equal(trainingJobAction('xor',1),'Pair them');assert.equal(trainingJobAction('line',0),'Standard shelf');
});

test('the weight preview uses the full batch and all display reads preserve model and examples',()=>{
  const network=createNetwork(6),examples=dataset('xor','train'),saved=JSON.stringify({network,examples});
  for(const piece of [0,3,5]){
    const preview=trainingJobNextWeight(network,examples,.6,piece),after=trainStep(network,examples,.6);
    assert.equal(preview.next,after.w[piece][0]);
  }
  trainingJobExample(network,'xor',examples,[.2,.8]);
  assert.equal(JSON.stringify({network,examples}),saved);
});

test('score rounding preserves the actual decision side and avoids false exact endpoints',()=>{
  assert.equal(trainingJobScore(.4999999),'Just below 50%');
  assert.equal(trainingJobScore(.5000001),'Just above 50%');
  assert.equal(trainingJobScore(.5),'50.00%');
  assert.equal(trainingJobScore(1e-9),'Below 0.01%');
  assert.equal(trainingJobScore(1-1e-9),'Above 99.99%');
  assert.equal(trainingJobScore(0),'0.00%');assert.equal(trainingJobScore(1),'100.00%');
});

test('a selected example may worsen while average training loss falls; the display retains it',()=>{
  const before=createNetwork(6),examples=dataset('xor','train'),dot=examples[1];let after=before;
  for(let i=0;i<100;i++)after=trainStep(after,examples,.6);
  const saved=JSON.stringify({before,after,examples}),change=trainingJobChange(before,after,examples,[dot.x,dot.y],dot.label);
  assert.equal(change.before,forward(before,dot.x,dot.y).p);assert.equal(change.after,forward(after,dot.x,dot.y).p);
  assert.equal(change.outcome,'further');assert.ok(change.afterLoss<change.beforeLoss);assert.ok(change.changed>0);
  assert.equal(JSON.stringify({before,after,examples}),saved);
});
