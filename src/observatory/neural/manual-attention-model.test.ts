import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deliveredAttention, manualAttentionTrace } from './manual-attention-model.ts';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
test('zero queries make equal shares; a causal mask renormalizes three allowed values',()=>{
 const open=manualAttentionTrace([0,0],2,.7,false),masked=manualAttentionTrace([0,0],2,.7,true);
 open.routes.forEach(r=>close(r.weight,1/6));
 masked.routes.forEach((r,i)=>close(r.weight,i<=2?1/3:0));
 close(open.output[0],2.1/6); close(open.output[1],.8/6);
 close(masked.output[0],1.1/3); close(masked.output[1],1.1/3);
 close(masked.removedMass,.5); close(masked.removedContribution[0],1/6);close(masked.removedContribution[1],-.3/6);
 assert.deepEqual(open.routes.map(r=>r.score),masked.routes.map(r=>r.score));
 assert.deepEqual(open.routes.map(r=>r.value),masked.routes.map(r=>r.value));
});
test('assigned scores and signed contributions match an independent softmax oracle',()=>{
 const keys=[[0,0],[0,1],[1,.2],[.3,0],[0,0],[.8,-.2]],values=[[.1,0],[0,1],[1,.1],[.2,0],[.1,0],[.7,-.3]];
 for(const q of [[3,1],[0,0],[-4,-4],[4,0],[0,4]])for(const receiver of [0,2,5])for(const temperature of [.1,.7,2])for(const causal of [false,true]){
  const trace=manualAttentionTrace(q,receiver,temperature,causal);
  const masses=keys.map((key,i)=>causal&&i>receiver?0:Math.exp((q[0]*key[0]+q[1]*key[1])/(Math.sqrt(2)*temperature)));
  const total=masses.reduce((s,v)=>s+v,0),weights=masses.map(v=>v/total);
  weights.forEach((v,i)=>{close(trace.routes[i].weight,v);trace.routes[i].contribution.forEach((c,d)=>close(c,v*values[i][d]));});
  for(let count=0;count<=6;count++) deliveredAttention(trace,count).forEach((value,d)=>close(value,weights.slice(0,count).reduce((s,v,i)=>s+v*values[i][d],0)));
  deliveredAttention(trace,6).forEach((v,d)=>close(v,trace.output[d]));
  if(receiver<5&&causal)weights.slice(receiver+1).forEach(v=>assert.equal(v,0));
 }
});
test('receiving last token changes nothing when mask is toggled; first token gets its own value',()=>{
 const last=manualAttentionTrace([3,1],5,.7,true);assert.deepEqual(last.unmasked,last.masked);assert.equal(last.removedMass,0);
 assert.deepEqual(manualAttentionTrace([-4,-4],0,.1,true).output,[.1,0]);
});
