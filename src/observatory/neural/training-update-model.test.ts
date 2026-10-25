import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,metrics,trainStep,type Network} from './model.ts';
import {nearestTrainingExample,trainingUpdate} from './training-update-model.ts';

test('opening a selected edited example preserves its record identity at duplicate inputs',()=>{
  const data=[{x:.25,y:.5,label:0},{x:.25,y:.5,label:1},{x:-.25,y:-.5,label:1}],saved=JSON.stringify(data);
  assert.equal(nearestTrainingExample(data,[.25,.5],1),1);
  assert.equal(data[nearestTrainingExample(data,[.25,.5],1)].label,1);
  assert.equal(nearestTrainingExample(data,[.25,.5]),0);
  assert.equal(nearestTrainingExample(data,[.25,.5],2),0);
  assert.equal(nearestTrainingExample(data,[.25,.5],99),0);
  assert.equal(nearestTrainingExample(data,[.25+1e-10,.5],1),0);
  assert.equal(nearestTrainingExample(data,[-.24,-.5],1),2);
  assert.equal(JSON.stringify(data),saved);
});

function nudged(n:Network,piece:number,change:number):Network {return {...n,w:n.w.map((row,j)=>row.map((value,k)=>value+(j===piece&&k===0?change:0)))};}
test('the traced single-example and averaged slopes match measured changes in the actual classifier loss',()=>{
  for(const width of [2,4,6])for(const linear of [false,true])for(const task of ['xor','line'] as const)for(const checkpoint of [0,70,800]){
    const data=dataset(task,'train',64);let network=createNetwork(width,21,linear);
    for(let step=0;step<checkpoint;step++)network=trainStep(network,data,.6);
    for(let piece=0;piece<width;piece++){
      const r=trainingUpdate(network,data,.6,piece,17,[.5,.5]),eps=1e-5;
      const single=(metrics(nudged(network,piece,eps),[data[17]]).loss-metrics(nudged(network,piece,-eps),[data[17]]).loss)/(2*eps);
      const batch=(metrics(nudged(network,piece,eps),data).loss-metrics(nudged(network,piece,-eps),data).loss)/(2*eps);
      assert.ok(Math.abs(single-r.exampleSlope)<1e-8);assert.ok(Math.abs(batch-r.slope)<1e-8);
      assert.ok(Math.abs(r.exampleSlopes.reduce((a,b)=>a+b,0)/data.length-r.slope)<1e-12);
    }
  }
});
test('a receipt preserves its checkpoint, uses the normal full update, and measures the saved crosshair',()=>{
  const data=dataset('xor','train',64);let network=createNetwork(6);for(let i=0;i<100;i++)network=trainStep(network,data,.6);
  const before=JSON.stringify({network,data}),point:[number,number]=[.5,.5],r=trainingUpdate(network,data,.6,0,nearestTrainingExample(data,point),point);
  assert.deepEqual(r.after,trainStep(network,data,.6));assert.equal(JSON.stringify({network,data}),before);
  assert.equal(r.beforePrediction,forward(network,...point).p);assert.equal(r.afterPrediction,forward(r.after,...point).p);
  assert.equal(r.beforeLoss,metrics(network,data).loss);assert.equal(r.afterLoss,metrics(r.after,data).loss);
  assert.ok(r.afterLoss<r.beforeLoss);assert.notEqual(r.after.c,r.before.c);assert.notDeepEqual(r.after.v,r.before.v);
  assert.equal(r.newWeight,r.oldWeight-r.rate*r.slope);
});
test('the selected example cannot stand in for the full batch gradient',()=>{
  const data=dataset('xor','train',64),network=createNetwork(6),r=trainingUpdate(network,data,.6,0,0,[.5,.5]);
  assert.ok(Math.abs(r.exampleSlope-r.slope)>.001);
  assert.equal(nearestTrainingExample(data,[data[23].x,data[23].y]),23);
});
