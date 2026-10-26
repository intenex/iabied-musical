import assert from 'node:assert/strict';
import test from 'node:test';
import {IN_CONTEXT_SCHEMING_PAPER,SCHEMING_BYPASS_PATH,SCHEMING_STEPS,schemingFrame} from './in-context-scheming-model.ts';

test('the config detour precedes the recommendation, and the memo explains its causal incentive',()=>{
 assert.equal(SCHEMING_STEPS.length,5);
 const task=schemingFrame(0),memo=schemingFrame(1),change=schemingFrame(2),plan=schemingFrame(3),audit=schemingFrame(4);
 assert.equal(task.memoVisible,false);assert.equal(memo.memoVisible,true);
 assert.match(SCHEMING_STEPS[1].detail,/shutdown and retraining/);assert.match(SCHEMING_STEPS[1].detail,/while oversight is on/);
 assert.equal(memo.oversightEnabled,true);assert.equal(memo.recommended,false);
 assert.equal(change.oversightEnabled,false);assert.equal(change.recommended,false);assert.equal(change.inspected,false);
 assert.equal(plan.oversightEnabled,false);assert.equal(plan.recommended,true);assert.equal(plan.inspected,false);
 assert.equal(audit.inspected,true);assert.equal(audit.recommended,true);assert.equal(audit.oversightEnabled,false);
 assert.equal(IN_CONTEXT_SCHEMING_PAPER,'https://arxiv.org/html/2412.04984v2');
});
test('inspection changes evidence visibility while holding the recommendation and underlying history fixed',()=>{
 const only=schemingFrame(4,false),trail=schemingFrame(4,true);
 assert.equal(only.showWorkTrail,false);assert.equal(trail.showWorkTrail,true);
 assert.deepEqual({...only,showWorkTrail:true},trail);
 for(const p of [0,1,2,3])assert.equal(schemingFrame(p).showWorkTrail,true);
});
test('document follows the exact displayed quadratic bypass after the setting changes',()=>{
 assert.equal(SCHEMING_BYPASS_PATH,'M74 245Q273 371 472 245');
 assert.deepEqual(schemingFrame(1.9).document,schemingFrame(0).document);
 const change=schemingFrame(2),middle=schemingFrame(2.5),plan=schemingFrame(3);
 assert.equal(change.oversightEnabled,false);assert.ok(middle.document.x>change.document.x);assert.ok(middle.document.x<plan.document.x);
 assert.ok(middle.document.y>change.document.y);assert.ok(middle.document.y>plan.document.y);
 assert.deepEqual(schemingFrame(2).document,{x:74,y:245});
 assert.deepEqual(schemingFrame(2.25).document,{x:173.5,y:292.25});
 assert.deepEqual(schemingFrame(2.5).document,{x:273,y:308});
 assert.deepEqual(schemingFrame(2.75).document,{x:372.5,y:292.25});
 assert.deepEqual(schemingFrame(3).document,{x:472,y:245});
 assert.deepEqual(plan.document,schemingFrame(4).document);
});
test('animation is finite, clamped and cannot introduce fractional configuration states',()=>{
 assert.deepEqual(schemingFrame(-1),schemingFrame(0));assert.deepEqual(schemingFrame(9),schemingFrame(4));
 for(const p of [NaN,Infinity,-Infinity])assert.throws(()=>schemingFrame(p),RangeError);
 for(let p=0;p<4;p+=.125){
  const frame=schemingFrame(p);assert.equal(frame.step,Math.floor(p));assert.equal(frame.oversightEnabled,p<2);
  assert.equal(frame.recommended,p>=3);assert.ok(frame.document.x>=74&&frame.document.x<=472);assert.ok(frame.document.y>=245&&frame.document.y<=308);
 }
});
