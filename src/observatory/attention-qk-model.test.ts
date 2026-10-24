import test from 'node:test';
import assert from 'node:assert/strict';
import {QK_KEYS,QK_MATRIX,QK_QUERY,attentionQK,qkInteraction,qkNumber,qkSoftmax} from './attention-qk-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} differs from ${b}`);
test('independent aggregate-vector oracle matches every feature-pair sum and softmax share',()=>{
  // Deliberately do not use qkInteraction or its pair loop as the expected calculation.
  for(let step=0;step<=20;step++){
    const scale=step/20,calc=attentionQK(scale);
    const aggregateQuery=[1.1,.9];
    const oracleScores=QK_KEYS.map((key,index)=>{
      const strength=index===0?scale:1;
      const x=key.components[0][0]*strength+key.components[1][0]+key.components[2][0];
      const y=key.components[0][1]*strength+key.components[1][1]+key.components[2][1];
      return aggregateQuery[0]*(x+.15*y)+aggregateQuery[1]*(-.1*x+y);
    });
    const denominator=oracleScores.reduce((sum,score)=>sum+Math.exp(score),0);
    calc.keys.forEach((key,index)=>{
      near(key.score,oracleScores[index]);near(calc.weights[index],Math.exp(oracleScores[index])/denominator);
      near(key.grouped.reduce((sum,value)=>sum+value,0),oracleScores[index]);
      near(key.terms.flat().reduce((sum,value)=>sum+value,0),oracleScores[index]);
      assert.equal(key.terms.length,3);assert.ok(key.terms.every(row=>row.length===3));
    });
    near(calc.weights.reduce((a,b)=>a+b,0),1);
  }
});
test('cue removal changes only the targeted key component and preserves the name interaction',()=>{
  const before=attentionQK(1),after=attentionQK(0);
  assert.deepEqual(after.keys[0].components[0],[0,0]);
  assert.deepEqual(after.keys[0].components.slice(1),before.keys[0].components.slice(1));
  assert.deepEqual(after.keys.slice(1),before.keys.slice(1));
  // [1.1, .9] · [2.1 + .15×.15, −.1×2.1 + .15].
  near(before.keys[0].score-after.keys[0].score,2.28075);
  assert.ok(before.weights[0]>.8);assert.ok(after.weights[0]<.45);
  assert.ok(after.keys[0].grouped[1]>0);
  for(let step=1;step<=20;step++)assert.ok(attentionQK(step/20).weights[0]>attentionQK((step-1)/20).weights[0]);
});
test('fixed routing preserves the old weights while score arithmetic still reflects edits',()=>{
  const original=attentionQK(1),edited=attentionQK(0,'frozen'),fresh=attentionQK(0);
  assert.deepEqual(edited.weights,original.weights);
  assert.deepEqual(edited.keys,fresh.keys);
  assert.deepEqual(edited.recomputedWeights,fresh.weights);
  assert.notDeepEqual(edited.weights,fresh.weights);
  assert.deepEqual(attentionQK(1,'frozen').weights,original.weights);
});
test('signed contributions and bilinearity are real arithmetic rather than hand-set score labels',()=>{
  near(qkInteraction([1,0],[2,3]),2.45);near(qkInteraction([0,1],[2,3]),2.8);
  near(qkInteraction([1.1,.9],[2,3]),5.215);
  assert.ok(attentionQK(1).keys[0].terms.flat().some(value=>value<0));
  assert.deepEqual(QK_MATRIX,[[1,.15],[-.1,1]]);assert.deepEqual(QK_QUERY,[[1,0],[0,1],[.1,-.1]]);
  near(qkSoftmax([1000,1000])[0],.5);near(qkSoftmax([-1000,-1000])[1],.5);
  assert.deepEqual(qkSoftmax([1,2,3]),qkSoftmax([101,102,103]));
});
test('controls clamp finite strength, reject invalid input, reset deterministically and preserve source arrays',()=>{
  const source=JSON.stringify(QK_KEYS),initial=attentionQK(1);
  assert.deepEqual(attentionQK(-2),attentionQK(0));assert.deepEqual(attentionQK(3),initial);
  for(const n of [NaN,Infinity,-Infinity])assert.throws(()=>attentionQK(n),RangeError);
  attentionQK(0,'frozen');attentionQK(.35);assert.deepEqual(attentionQK(1),initial);
  assert.equal(JSON.stringify(QK_KEYS),source);
  assert.equal(qkNumber(-1.25),'−1.25');assert.equal(qkNumber(1.25),'+1.25');assert.equal(qkNumber(0),'0.00');
  assert.equal(qkNumber(-.003),'−0.0030');assert.equal(qkNumber(.003),'+0.0030');
});
