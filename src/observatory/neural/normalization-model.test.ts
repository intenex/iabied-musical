import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCoordinates, normalizationComparison, normalizationTrace, NORMALIZATION_EPSILON, NORMALIZATION_GAIN, NORMALIZATION_BIAS } from './normalization-model.ts';
const near=(a:number,b:number,tolerance=1e-12)=>assert.ok(Math.abs(a-b)<tolerance,`${a} ≠ ${b}`);
const initial=normalizationTrace();
assert.deepEqual(initial.input,[-1,1,3,5]); near(initial.mean,2); assert.deepEqual(initial.centered,[-3,-1,1,3]); near(initial.variance,5);
// Independently derived population variance 20/4, not sample variance 20/3.
initial.normalized.forEach((v,i)=>near(v,[-3,-1,1,3][i]/Math.sqrt(5.00001)));
for(const shift of [-4,0,4])for(const spread of [0,.25,1,2]){
 const t=normalizationTrace(shift,spread);t.normalized.forEach((v,i)=>near(v,normalizationTrace(0,spread).normalized[i]));
 near(t.normalized.reduce((s,v)=>s+v,0),0);
 near(t.normalized.reduce((s,v)=>s+v*v,0)/4,t.variance/(t.variance+NORMALIZATION_EPSILON));
 const affine=normalizationTrace(shift,spread,true);affine.output.forEach((v,i)=>near(v,t.normalized[i]*NORMALIZATION_GAIN[i]+NORMALIZATION_BIAS[i]));
 assert.ok([...t.output,...affine.output].every(Number.isFinite));
}
const flat=normalizationTrace(4,0,true);assert.deepEqual(flat.normalized,[0,0,0,0]);assert.deepEqual(flat.output,[...NORMALIZATION_BIAS]);
const tiny=normalizationTrace(0,1e-4);assert.ok(tiny.normalized.every(v=>Math.abs(v)<.1));
// Epsilon means positive scale invariance is approximate; common-shift invariance remains exact here.
assert.notEqual(normalizationTrace(0,.25).normalized[0],normalizationTrace(0,2).normalized[0]);
const untouched=JSON.stringify(initial);normalizationTrace(-4,2,true);assert.equal(JSON.stringify(initial),untouched);
console.log('normalization model: hand calculation, population moments, offset invariance, epsilon, affine and immutability passed');

test('an A-only edit changes untouched B through both shared moments',()=>{
 const c=normalizationComparison();
 assert.deepEqual(c.original.input,[-1,1,3,5]);assert.deepEqual(c.edited.input,[1,1,3,5]);
 assert.deepEqual(c.inputDelta,[2,0,0,0]);near(c.edited.mean,2.5);near(c.edited.variance,2.75);
 near(c.edited.divisor,Math.sqrt(2.75001));near(c.edited.normalized[1],-1.5/Math.sqrt(2.75001));
 assert.ok(c.outputDelta.every(value=>Math.abs(value)>.1));
 assert.equal(c.edited.input[1],c.original.input[1]);assert.notEqual(c.edited.output[1],c.original.output[1]);
});

test('all-four shifts disappear exactly, including after the same affine map',()=>{
 for(let offset=-4;offset<=4;offset++)for(let s=0;s<=8;s++)for(let d=-16;d<=16;d++)for(const affine of [false,true]){
  const c=normalizationComparison(offset,s/4,affine,d/4,'all');
  assert.deepEqual(c.inputDelta,[d/4,d/4,d/4,d/4]);
  assert.deepEqual(c.edited.centered,c.original.centered);assert.deepEqual(c.edited.normalized,c.original.normalized);
  assert.deepEqual(c.outputDelta,[0,0,0,0]);near(c.edited.mean,c.original.mean+d/4);
 }
});

test('all legal edits agree with an independent pairwise-distance variance oracle and fit fixed axes',()=>{
 let cases=0;
 for(let offset=-4;offset<=4;offset++)for(let s=0;s<=8;s++)for(let d=-16;d<=16;d++)for(const edit of ['one','all'] as const)for(const affine of [false,true]){
  const c=normalizationComparison(offset,s/4,affine,d/4,edit),x=c.edited.input;
  let pairwise=0;for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)pairwise+=(x[i]-x[j])**2;
  // Population variance = sum of squared pairwise distances / n².
  const variance=pairwise/16,mean=(x[0]+x[1]+x[2]+x[3])/4;
  near(c.edited.variance,variance);near(c.edited.divisor,Math.sqrt(variance+1e-5));
  x.forEach((value,i)=>{
   const n=(value-mean)/Math.sqrt(variance+1e-5),out=affine?n*NORMALIZATION_GAIN[i]+NORMALIZATION_BIAS[i]:n;
   near(c.edited.normalized[i],n);near(c.edited.output[i],out);near(c.outputDelta[i],out-c.original.output[i]);
  });
  for(const trace of [c.original,c.edited]){
   assert.ok([...trace.input,...trace.centered].every(value=>Number.isFinite(value)&&Math.abs(value)<=14));
   assert.ok([...trace.normalized,...trace.output].every(value=>Number.isFinite(value)&&Math.abs(value)<4));
  }
  cases++;
 }
 assert.equal(cases,10692);
});

test('zero edits and the flat starting pattern remain defined without invented effects',()=>{
 for(const affine of [false,true]){
  const zero=normalizationComparison(-4,2,affine,0);assert.deepEqual(zero.original,zero.edited);assert.deepEqual(zero.outputDelta,[0,0,0,0]);
  const flat=normalizationComparison(2,0,affine,0);assert.deepEqual(flat.edited.normalized,[0,0,0,0]);
  assert.deepEqual(flat.edited.output,affine?[...NORMALIZATION_BIAS]:[0,0,0,0]);
  const single=normalizationComparison(2,0,affine,2);
  near(single.edited.mean,2.5);near(single.edited.variance,.75);assert.ok(single.edited.output.every(Number.isFinite));
 }
});

test('separate traces and source coordinate arrays never alias',()=>{
 const values=[-1,1,3,5],trace=normalizeCoordinates(values);trace.input[0]=100;assert.deepEqual(values,[-1,1,3,5]);
 const c=normalizationComparison(),snapshot=JSON.stringify(c.original);c.edited.input[0]=100;c.edited.output[0]=100;
 assert.equal(JSON.stringify(c.original),snapshot);
});
