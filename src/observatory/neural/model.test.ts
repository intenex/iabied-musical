import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,metrics,gradient,trainStep,attention,causalRun,superpose,softmax,transformerTrace} from './model.ts';

test('every analytic gradient agrees with a central finite difference',()=>{
  const n=createNetwork(3),data=dataset('xor','train',11),g=gradient(n,data),eps=1e-5;
  const check=(change:(x:number)=>void,expected:number)=>{change(eps);const a=metrics(n,data).loss;change(-2*eps);const b=metrics(n,data).loss;change(eps);assert.ok(Math.abs((a-b)/(2*eps)-expected)<1e-7);};
  for(let j=0;j<3;j++){for(let k=0;k<2;k++)check(d=>{n.w[j][k]+=d;},g.w[j][k]);check(d=>{n.b[j]+=d;},g.b[j]);check(d=>{n.v[j]+=d;},g.v[j]);}check(d=>{n.c+=d;},g.c);
});
test('user-sized real training learns XOR while a linear network cannot separate it',()=>{
  const data=dataset('xor','train'),holdout=dataset('xor','test',96);let n=createNetwork(6),linear=createNetwork(6,21,true);
  const start=metrics(n,data).loss;for(let i=0;i<800;i++){n=trainStep(n,data,.6);linear=trainStep(linear,data,.4);}
  assert.ok(metrics(n,data).loss<start*.35);assert.ok(metrics(n,holdout).accuracy>.9);assert.ok(metrics(linear,holdout).accuracy<.75);
});
test('held-out coordinates are distinct and never supplied to training',()=>{
  const train=dataset('xor','train'),test=dataset('xor','test',96);assert.equal(new Set([...train,...test].map(p=>`${p.x},${p.y}`)).size,160);
  const before=JSON.stringify(test);trainStep(createNetwork(),train);assert.equal(JSON.stringify(test),before);
});
test('a real learned shortcut fails a changed correlation; diverse training improves transfer',()=>{
  let shortcut=createNetwork(4),diverse=createNetwork(4);const train=dataset('shortcut','train'),broad=dataset('shortcut','train',64,true),test=dataset('shortcut','test',96);
  for(let i=0;i<600;i++){shortcut=trainStep(shortcut,train);diverse=trainStep(diverse,broad);}
  assert.equal(metrics(shortcut,train).accuracy,1);assert.ok(metrics(shortcut,test).accuracy<.8);assert.ok(metrics(diverse,test).accuracy>.95);
});
test('attention rows normalize and the causal mask blocks future positions',()=>{
  for(let row=0;row<6;row++)for(const temp of [.05,.5,2]){const a=attention([2,-1],row,temp);assert.ok(Math.abs(a.weights.reduce((a,b)=>a+b,0)-1)<1e-12);for(let j=row+1;j<6;j++)assert.equal(a.weights[j],0);}
  assert.ok(softmax([10000,10001]).every(Number.isFinite));
});
test('causal interventions recover only through the actual output path',()=>{
  assert.ok(causalRun('clean').p>.9);assert.ok(causalRun('corrupt').p<.1);assert.equal(causalRun('ablate-cause').p,.5);assert.equal(causalRun('ablate-control').p,causalRun('clean').p);
  assert.equal(causalRun('patch-cause').recovery,1);assert.equal(causalRun('patch-control').recovery,0);assert.equal(causalRun('patch-cause',0).p,causalRun('corrupt').p);
});
test('superposition encoding is additive and exposes cross-feature interference',()=>{
  const a=superpose([1,0,0,0,0]);assert.deepEqual(a.encoded,[1,0]);assert.ok(a.decoded[1]>.3);const b=superpose([1,0,1,0,0]);assert.ok(Math.abs(b.encoded[0]-(1+Math.cos(4*Math.PI/5)))<1e-12);
});
test('ablating a neuron changes the actual computed forward pass',()=>{
  const n=createNetwork();const f=forward(n,.7,-.5),a=forward(n,.7,-.5,0);assert.equal(a.h[0],0);assert.ok(Math.abs(f.logit-a.logit-f.h[0]*n.v[0])<1e-12);
});


test('transformer writes change actual residual vectors and normalized output scores',()=>{
  const full=transformerTrace([4,0]),noAttention=transformerTrace([4,0],0),noMlp=transformerTrace([4,0],1,0),noOriginal=transformerTrace([4,0],1,1,false);
  assert.ok(noAttention.context.every(v=>v===0));assert.deepEqual(noAttention.mixed,noAttention.embedding);assert.deepEqual(noMlp.final,noMlp.mixed);assert.deepEqual(noOriginal.mixed,noOriginal.context);
  assert.ok(full.probs.some((p,i)=>Math.abs(p-noAttention.probs[i])>.01));assert.ok(Math.abs(full.probs.reduce((a,b)=>a+b,0)-1)<1e-12);
});
test('two orthogonal feature directions reconstruct simultaneous signals without interference',()=>{
  const s=superpose([1,.7]);s.decoded.forEach((v,i)=>assert.ok(Math.abs(v-[1,.7][i])<1e-12));
});
