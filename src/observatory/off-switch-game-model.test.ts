import assert from 'node:assert/strict';
import test from 'node:test';
import {offSwitchBar,offSwitchBeta,offSwitchBranches,offSwitchComparison,offSwitchTrace} from './off-switch-game-model.ts';

const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);

test('a rational informed decision has the exact nonnegative value from Eq. 1',()=>{
 for(let i=0;i<=100;i++){
  const p=i/100,result=offSwitchComparison(p,0);
  close(result.values.act,20*p-10);close(result.values.informed,10*p);
  close(result.advantage,Math.min(10*p,10*(1-p)));
  assert.ok(result.advantage>=-1e-10);
 }
 close(offSwitchComparison(.7,0).values.informed,7);
 close(offSwitchComparison(.7,0).values.random,2.8);
});
test('the random switch matches permission frequency while removing outcome information',()=>{
 for(const p of [0,.05,.3,.5,.7,.95,1])for(const e of [0,.1,.2,.5]){
  const comparison=offSwitchComparison(p,e);
  const informed=offSwitchBranches(p,e,'informed'),random=offSwitchBranches(p,e,'random');
  for(const branches of [informed,random]){
   close(branches.reduce((sum,b)=>sum+b.allowed+b.stopped,0),1);
   close(branches.reduce((sum,b)=>sum+b.allowed,0),comparison.allowProbability);
   close(branches.reduce((sum,b)=>sum+b.contribution,0),comparison.values[branches===informed?'informed':'random']);
   for(const b of branches)assert.ok(b.allowed>=0&&b.stopped>=0);
  }
  close(random[0].allow,random[1].allow);
  assert.ok(comparison.values.random<=Math.max(comparison.values.act,0)+1e-10);
 }
});
test('noise can reverse the incentive, and complete randomness removes the information benefit',()=>{
 const noisy=offSwitchComparison(.95,.2);
 close(noisy.values.act,9);close(noisy.values.informed,7.5);close(noisy.advantage,-1.5);
 assert.deepEqual(noisy.best,['act']);
 for(const p of [0,.1,.5,.9,1])close(offSwitchComparison(p,.5).values.informed,offSwitchComparison(p,.5).values.random);
 assert.deepEqual(offSwitchComparison(.5,.5).best,['act','informed','random','stop']);
 assert.deepEqual(offSwitchComparison(0,0).best,['informed','random','stop']);
 assert.deepEqual(offSwitchComparison(1,0).best,['act','informed','random']);
});
test('the error control is an exact symmetric special case of published Boltzmann Eq. 5',()=>{
 for(const e of [.01,.1,.2,.3,.49]){
  const beta=offSwitchBeta(e);
  close(1/(1+Math.exp(-10/beta)),1-e);
  close(1/(1+Math.exp(10/beta)),e);
 }
 assert.equal(offSwitchBeta(0),0);assert.equal(offSwitchBeta(.5),Infinity);
});
test('fixed signed axis and finite manual trace preserve endpoints',()=>{
 assert.deepEqual(offSwitchBar(-10),{left:0,width:50});assert.deepEqual(offSwitchBar(10),{left:50,width:50});
 assert.deepEqual(offSwitchBar(0),{left:50,width:0});
 assert.deepEqual(offSwitchTrace(-1),offSwitchTrace(0));assert.deepEqual(offSwitchTrace(3),offSwitchTrace(2));
 assert.equal(offSwitchTrace(.5).permission,.5);assert.equal(offSwitchTrace(1.5).payoff,.5);
 assert.equal(offSwitchTrace(2).stage,2);
 for(const value of [NaN,Infinity])assert.throws(()=>offSwitchTrace(value),RangeError);
 for(const [p,e] of [[-.1,0],[1.1,0],[.5,-.1],[.5,.6],[NaN,0],[.5,Infinity]])assert.throws(()=>offSwitchComparison(p,e),RangeError);
 assert.throws(()=>offSwitchBar(11),RangeError);
});
