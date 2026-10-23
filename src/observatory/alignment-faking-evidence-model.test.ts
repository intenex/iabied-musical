import{test}from'node:test';import{strict as assert}from'node:assert';
import{FAKING_CONDITIONS,FAKING_CLAIMS,fakingVerdict}from'./alignment-faking-evidence-model.ts';
test('one matched default prompted setup retains the reported uncertainty',()=>{assert.deepEqual(Object.values(FAKING_CONDITIONS).map(c=>[c.refusal,c.error]),[[85.8,1.9],[97.2,.9]]);});
test('reasoning changes support for a strategy claim, not the measured result or malicious-goal limit',()=>{assert.equal(fakingVerdict('strategy',false).kind,'gap');assert.equal(fakingVerdict('strategy',true).kind,'supported');for(const layer of[false,true]){assert.equal(fakingVerdict('difference',layer).kind,'observed');assert.equal(fakingVerdict('malice',layer).kind,'beyond');}assert.equal(FAKING_CLAIMS.length,3);});
