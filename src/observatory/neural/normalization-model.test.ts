import assert from 'node:assert/strict';
import { normalizationTrace, NORMALIZATION_EPSILON, NORMALIZATION_GAIN, NORMALIZATION_BIAS } from './normalization-model.ts';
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
