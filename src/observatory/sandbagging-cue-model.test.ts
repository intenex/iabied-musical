import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CUE_RECIPES,cueRecipe,cueReplayFrame} from './sandbagging-cue-model.ts';
test('recipe reproduces §4.2 pairing, including absence of a general/password training condition',()=>{
 assert.equal(cueRecipe('target',false),'target-locked');assert.equal(cueRecipe('target',true),'target-unlocked');
 assert.equal(cueRecipe('general',false),'general');assert.equal(cueRecipe('general',true),'general');
 assert.equal(CUE_RECIPES['target-locked'].correct,false);assert.equal(CUE_RECIPES['target-unlocked'].correct,true);assert.equal(CUE_RECIPES.general.correct,true);
});
test('cue changes the target, not the question, before reaching the selected destination',()=>{
 for(const recipe of ['target-locked','target-unlocked','general'] as const){
  assert.deepEqual(cueReplayFrame(0,recipe),{x:40,y:95,assigned:false,target:3,complete:false,correct:CUE_RECIPES[recipe].correct});
  const half=cueReplayFrame(1.5,recipe),end=cueReplayFrame(2,recipe);
  assert.equal(half.x,226);assert.equal(half.y,recipe==='target-locked'?119:71);assert.equal(end.x,300);assert.equal(end.y,recipe==='target-locked'?143:47);assert.equal(end.complete,true);
  assert.equal(end.target,recipe==='target-locked'?5:3);
 }
});
test('manual frames clamp invalid progress and are continuous through the assignment point',()=>{
 assert.equal(cueReplayFrame(-9,'general').x,40);assert.equal(cueReplayFrame(7,'general').x,300);assert.equal(cueReplayFrame(NaN,'general').x,40);
 const before=cueReplayFrame(.999999,'target-locked'),after=cueReplayFrame(1.000001,'target-locked');assert.ok(Math.abs(before.x-after.x)<.001);assert.ok(Math.abs(before.y-after.y)<.001);
});
