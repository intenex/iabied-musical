import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,forward,metrics,trainStep} from './model.ts';
import {parcelLearningComparison} from './parcel-learning-model.ts';

const teaching=dataset('shortcut','train');
test('same supplied parcel is read through the actual batch endpoints without retraining',()=>{
  let current=createNetwork(4,21);for(let i=0;i<900;i++)current=trainStep(current,teaching,.4);
  const before=current;for(let i=0;i<100;i++)current=trainStep(current,teaching,.4);
  const point:[number,number]=[teaching[3].x,teaching[3].y],snapshot=JSON.stringify({before,current,point,teaching});
  const result=parcelLearningComparison({before,from:900,to:1000},current,point,teaching);
  assert.equal(result.from,900);assert.equal(result.to,1000);assert.equal(result.updates,100);
  assert.deepEqual(result.input,point);assert.equal(result.old.score,forward(before,...point).p);assert.equal(result.next.score,forward(current,...point).p);
  assert.equal(result.old.widthCm,result.next.widthCm);assert.equal(result.old.weightKg,result.next.weightKg);assert.equal(result.old.rule,result.next.rule);
  assert.equal(result.beforeLoss,metrics(before,teaching).loss);assert.equal(result.afterLoss,metrics(current,teaching).loss);
  assert.equal(JSON.stringify({before,current,point,teaching}),snapshot);
});
test('comparison owns frozen input and network copies that later edits cannot change',()=>{
  const before=createNetwork(4,21),current=trainStep(before,teaching,.4),point:[number,number]=[.3,-.8];
  const result=parcelLearningComparison({before,from:0,to:1},current,point,teaching),snapshot=JSON.stringify(result);
  before.w[0][0]+=10;current.w[0][0]-=10;point[0]=-.8;
  assert.equal(JSON.stringify(result),snapshot);assert.ok(Object.isFrozen(result.input));assert.ok(Object.isFrozen(result.before));assert.ok(Object.isFrozen(result.after.w[0]));
});
test('unchanged, worse, cutoff and arbitrary inspector inputs receive honest outcomes',()=>{
  const before=createNetwork(4,21);
  assert.equal(parcelLearningComparison({before,from:5,to:6},before,[.3,-.8],teaching).outcome,'same');
  assert.equal(parcelLearningComparison({before,from:5,to:6},before,[Number.EPSILON,.8],teaching).outcome,'boundary');
  const worse={...before,c:before.c-5},result=parcelLearningComparison({before,from:5,to:6},worse,[.317,.8123],teaching);
  assert.equal(result.outcome,'further');assert.deepEqual(result.input,[.317,.8123]);assert.equal(result.changed,1);
  assert.equal(result.old.decision,Number(result.old.score>=.5));assert.equal(result.next.decision,Number(result.next.score>=.5));
});
