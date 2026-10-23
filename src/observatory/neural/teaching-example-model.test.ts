import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,gradient,metrics,trainStep} from './model.ts';
import {replaceTeachingExample,changedTeachingExamples,teachingRule,teachingUpdateComparison} from './teaching-example-model.ts';

test('editing evidence is immutable, leaves all weights and held-out examples untouched, and changes the actual full-batch gradient',()=>{
  const original=dataset('xor','train',64),held=dataset('xor','test',96),network=createNetwork(6),before=JSON.stringify({network,original,held});
  const chosen=17,point={...original[chosen],label:1-original[chosen].label},edited=replaceTeachingExample(original,chosen,point);
  assert.equal(JSON.stringify({network,original,held}),before);assert.equal(edited.length,64);assert.equal(changedTeachingExamples(edited,original),1);
  for(let i=0;i<64;i++)assert.equal(edited[i]===original[i],i!==chosen);
  assert.equal(forward(network,point.x,point.y).p,forward(network,original[chosen].x,original[chosen].y).p);
  // dL/dc = mean(p-y): flipping this label changes the mean by exactly 1/64.
  assert.ok(Math.abs(gradient(network,edited).c-gradient(network,original).c+(point.label-original[chosen].label)/64)<1e-14);
  assert.notEqual(metrics(network,edited).loss,metrics(network,original).loss);
});
test('counterfactual predictions each use the exact full modified or original set from identical weights',()=>{
  for(const width of [2,4,6])for(const linear of [false,true])for(const task of ['xor','line'] as const){
    const data=dataset(task,'train',64);let network=createNetwork(width,21,linear);for(let i=0;i<100;i++)network=trainStep(network,data,.6);
    const point={x:.54,y:-.34,label:1},edited=replaceTeachingExample(data,3,point),before=JSON.stringify(network),r=teachingUpdateComparison(network,edited,data,.6,point);
    assert.equal(JSON.stringify(network),before);assert.equal(r.before,forward(network,point.x,point.y).p);
    assert.equal(r.edited,forward(trainStep(network,edited,.6),point.x,point.y).p);assert.equal(r.unmodified,forward(trainStep(network,data,.6),point.x,point.y).p);
    assert.notEqual(r.edited,r.unmodified);
  }
});
test('evidence boundaries and original-task labels are explicit',()=>{
  const data=dataset('xor','train',64);
  assert.throws(()=>replaceTeachingExample(data,-1,data[0]));assert.throws(()=>replaceTeachingExample(data,64,data[0]));
  for(const point of [{x:NaN,y:0,label:1},{x:1.01,y:0,label:1},{x:0,y:-2,label:1},{x:0,y:0,label:2}])assert.throws(()=>replaceTeachingExample(data,0,point));
  assert.equal(teachingRule('xor',.5,.5),1);assert.equal(teachingRule('xor',-.5,.5),0);assert.equal(teachingRule('xor',0,.5),null);
  assert.equal(teachingRule('line',.5,-.2),1);assert.equal(teachingRule('line',-.5,.2),0);assert.equal(teachingRule('line',.03,.02),null);
  assert.equal(changedTeachingExamples(replaceTeachingExample(data,0,{...data[0]}),data),0);
});
test('reselecting a given answer keeps the evidence identity and does not invalidate a training history',()=>{
  const data=dataset('xor','train',64);
  for(let index=0;index<data.length;index++)assert.equal(replaceTeachingExample(data,index,{...data[index]}),data);
});
