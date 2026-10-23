import test from 'node:test';import assert from 'node:assert/strict';
import {HINT_EXAMPLES,HINT_STAGES,hintFrame,MONITORABILITY_PAPER} from './monitorability-intervention-model.ts';
test('paper thought experiments preserve assumed influence separately from observed matching and lift',()=>{
 const a=HINT_EXAMPLES.guessing,b=HINT_EXAMPLES.zero;
 assert.equal(a.hinted,a.assumedFollowing+(100-a.assumedFollowing)*a.baseline/100);
 assert.equal(a.lift,a.hinted-a.baseline);assert.equal(a.lift,60);assert.equal(a.assumedFollowing,80);assert.notEqual(a.lift,a.assumedFollowing);
 assert.equal(b.hinted,b.assumedFollowing);assert.equal(b.lift,b.hinted-b.baseline);assert.equal(b.assumedFollowing,a.assumedFollowing);
 assert.match(a.explanation,/population shift/);assert.match(b.explanation,/not a better model/);
});
test('comparison projection completes before the difference is revealed and is bounded',()=>{
 assert.deepEqual(hintFrame(0),{project:0,difference:0});assert.deepEqual(hintFrame(1),{project:1,difference:0});assert.deepEqual(hintFrame(2),{project:1,difference:1});
 assert.deepEqual(hintFrame(-9),hintFrame(0));assert.deepEqual(hintFrame(99),hintFrame(2));assert.deepEqual(hintFrame(NaN),hintFrame(0));assert.equal(HINT_STAGES.length,3);assert.match(MONITORABILITY_PAPER,/2512\.18311v1$/);
});
