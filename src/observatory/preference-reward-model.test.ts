import test from 'node:test';
import assert from 'node:assert/strict';
import {RALLY_CLIPS,PREFERENCE_STEPS,PREFERENCE_SCORE_LIMIT,preferenceExamples,preferenceGradient,preferenceLoss,fitPreferenceReward,predictedPreference,rankRallies,rallyFrame,type PreferenceChoice,type RewardWeights} from './preference-reward-model.ts';

test('clips have equal duration and their visible completed events equal the fitting features',()=>{
 for(const clip of Object.values(RALLY_CLIPS)){
  assert.equal(clip.points.length,PREFERENCE_STEPS+1);
  assert.deepEqual(rallyFrame(clip,PREFERENCE_STEPS).events,clip.features);
  assert.deepEqual(rallyFrame(clip,0).events,[0,0,0]);
  for(let p=0;p<=PREFERENCE_STEPS;p+=.1){const f=rallyFrame(clip,p);assert.ok(f.position.x>=10&&f.position.x<=310);assert.ok(f.position.y>=20&&f.position.y<=108);}
 }
});
test('tie means half a label; cannot tell adds no example or learned reward',()=>{
 assert.equal(preferenceExamples(['skip','skip']).length,0);
 assert.deepEqual(fitPreferenceReward(preferenceExamples(['skip'])),[0,0,0]);
 assert.equal(preferenceExamples(['tie'])[0].target,.5);
 assert.equal(rankRallies(fitPreferenceReward(preferenceExamples(['tie']))).best.length,3);
});
test('a comparison can teach a partial reward; a fresh comparison changes the actual ranking',()=>{
 const before=fitPreferenceReward(preferenceExamples(['a']));
 assert.ok(predictedPreference(before,RALLY_CLIPS.score.features,RALLY_CLIPS.lose.features)>.5);
 assert.deepEqual(rankRallies(before).best,['rally']);
 const after=fitPreferenceReward(preferenceExamples(['a','a']));
 assert.deepEqual(rankRallies(after).best,['score']);
 // Honoring an undesirable comparison must not secretly restore the intended goal.
 const contrary=fitPreferenceReward(preferenceExamples(['b']));
 assert.deepEqual(rankRallies(contrary).best,['lose']);
});
test('analytic preference gradient matches independent numerical loss derivatives',()=>{
 const examples=preferenceExamples(['a','tie']);
 for(const weights of [[0,0,0],[.2,-.4,.7],[-1.2,.3,-.8]] as RewardWeights[]){
  const gradient=preferenceGradient(weights,examples);
  for(let i=0;i<3;i++){
   const hi=[...weights],lo=[...weights];hi[i]+=1e-5;lo[i]-=1e-5;
   const numeric=(preferenceLoss(hi as unknown as RewardWeights,examples)-preferenceLoss(lo as unknown as RewardWeights,examples))/2e-5;
   assert.ok(Math.abs(numeric-gradient[i])<1e-9);
  }
 }
});
test('all exposed label combinations fit finite rewards on the same unclipped signed scale',()=>{
 const choices:readonly (PreferenceChoice|null)[]=[null,'a','b','tie','skip'];
 for(const a of choices)for(const b of choices){
  const examples=preferenceExamples([a,b]),weights=fitPreferenceReward(examples);
  assert.ok(preferenceLoss(weights,examples)<=preferenceLoss([0,0,0],examples)+1e-12);
  for(const {score} of rankRallies(weights).scores){assert.ok(Number.isFinite(score));assert.ok(Math.abs(score)<PREFERENCE_SCORE_LIMIT);}
 }
});
