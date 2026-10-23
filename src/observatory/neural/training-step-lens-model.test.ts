import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,gradient,metrics,trainStep,type Network} from './model.ts';
import {fractionAtRate,gradientSquared,rateAtFraction,STEP_LENS_LIMIT,stepAlongGradient,trainingStepProfile} from './training-step-lens-model.ts';

test('trials are actual full-batch updates from one frozen network and gradient',()=>{
  const network=createNetwork(6),data=dataset('xor','train'),saved=structuredClone(network),savedData=structuredClone(data),direction=gradient(network,data),savedDirection=structuredClone(direction);
  for(const rate of [0,.05,.6,1,10,32])assert.deepEqual(stepAlongGradient(network,direction,rate),trainStep(network,data,rate));
  assert.deepEqual(network,saved);assert.deepEqual(data,savedData);assert.deepEqual(direction,savedDirection);
  assert.equal(metrics(stepAlongGradient(network,direction,0),data).loss,metrics(network,data).loss);
});

test('the local predicted loss change matches a finite-difference directional derivative',()=>{
  for(const linear of [false,true]){
    const network=createNetwork(4,21,linear),data=dataset('line','train'),direction=gradient(network,data),epsilon=1e-5;
    const derivative=(metrics(stepAlongGradient(network,direction,epsilon),data).loss-metrics(stepAlongGradient(network,direction,-epsilon),data).loss)/(2*epsilon);
    assert.ok(Math.abs(derivative+gradientSquared(direction))<1e-8);
  }
});

test('the initial XOR profile measures both improvement and a too-large-step loss rise',()=>{
  const network=createNetwork(6),data=dataset('xor','train'),profile=trainingStepProfile(network,data,.6);
  assert.equal(profile.samples[0].rate,0);assert.equal(profile.samples[0].loss,profile.baseline);
  assert.ok(profile.lower.loss<profile.baseline);assert.ok(profile.higher&&profile.higher.loss>profile.baseline*1.1);
  for(const sample of profile.samples)assert.equal(sample.loss,metrics(trainStep(network,data,sample.rate),data).loss);
  assert.ok(profile.samples.every((sample,index)=>index===0||sample.rate>profile.samples[index-1].rate));
  assert.ok(profile.maxRate<=STEP_LENS_LIMIT);
});

test('a trained network and edited teaching data each give their own newly measured profile',()=>{
  const data=dataset('xor','train');let network=createNetwork(6);for(let i=0;i<800;i++)network=trainStep(network,data,.6);
  const profile=trainingStepProfile(network,data,.6),edited=data.map((dot,index)=>index===0?{...dot,label:1-dot.label}:dot),changed=trainingStepProfile(network,edited,.6);
  assert.ok(profile.maxRate>32);assert.ok(profile.higher);assert.notEqual(changed.baseline,profile.baseline);assert.notDeepEqual(changed.direction,profile.direction);
  assert.equal(changed.baseline,metrics(network,edited).loss);
  assert.equal(changed.samples.find(sample=>sample.rate===.6)?.loss,metrics(trainStep(network,edited,.6),edited).loss);
});

test('a zero gradient stays flat without claiming that a loss rise was found',()=>{
  const network:Network={w:[[0,0]],b:[0],v:[0],c:0,linear:false},data=[{x:0,y:0,label:0},{x:0,y:0,label:1}],profile=trainingStepProfile(network,data,.6);
  assert.equal(profile.squaredNorm,0);assert.equal(profile.higher,undefined);assert.equal(profile.maxRate,32);
  assert.ok(profile.samples.every(sample=>sample.loss===profile.baseline));
});

test('the explicit log-one-plus scale retains zero and round-trips the preview rate',()=>{
  for(const max of [32,512,STEP_LENS_LIMIT])for(const rate of [0,.05,.6,1,10,max]){
    assert.ok(Math.abs(rateAtFraction(fractionAtRate(rate,max),max)-rate)<1e-9);
  }
  assert.equal(rateAtFraction(-1,32),0);assert.ok(Math.abs(rateAtFraction(2,32)-32)<1e-10);
});
