import assert from 'node:assert/strict';
import test from 'node:test';
import {RESEARCH_STUDIES} from './research/index.ts';
import {RESEARCH_VISUALS,REPORTED_COMPARISONS,percentageWidth,featureVector,featureSum} from './research-visual-model.ts';

test('research mechanisms and incident replays have authored content for their distinct evidence types',()=>{
 const mechanisms=RESEARCH_STUDIES.filter(s=>!s.incident);
 assert.deepEqual(Object.keys(RESEARCH_VISUALS).sort(),mechanisms.map(s=>s.id).sort());
 assert.equal(new Set(Object.values(RESEARCH_VISUALS).map(s=>s.family)).size,10);
 assert.equal(new Set(Object.values(RESEARCH_VISUALS).map(s=>s.title)).size,mechanisms.length);
 for(const study of mechanisms){
  const visual=RESEARCH_VISUALS[study.id];
  assert.equal(visual.states.length,3,study.id);
  assert.equal(new Set(visual.states.map(s=>s.label)).size,3,study.id);
  assert.equal(new Set(visual.legend).size,3,study.id);
  assert.ok(visual.question.length>30,study.id);
  assert.ok(visual.boundary.length>55,study.id);
  for(const state of visual.states)assert.ok(state.detail.length>90,`${study.id}: ${state.label}`);
 }
});

test('only the two source-backed quantitative studies receive measured bars with exact values',()=>{
 const numerical=RESEARCH_STUDIES.filter(s=>s.visual.values);
 assert.deepEqual(numerical.map(s=>s.id).sort(),Object.keys(REPORTED_COMPARISONS).sort());
 for(const study of numerical){
  const comparison=REPORTED_COMPARISONS[study.id as keyof typeof REPORTED_COMPARISONS];
  assert.deepEqual(comparison.values,study.visual.values);
  assert.equal(study.visual.unit,'%');
 }
 assert.deepEqual(REPORTED_COMPARISONS['ai-control'].values,[15,92]);
 assert.deepEqual(REPORTED_COMPARISONS['anti-scheming'].values,[13,.4]);
});

test('percentage geometry retains an absolute 0–100 scale, including sub-percent data',()=>{
 for(const value of [0,.4,13,15,92,100])assert.equal(percentageWidth(value),value);
 assert.equal(percentageWidth(.4)/percentageWidth(13),.4/13);
 for(const value of [-1,101,Infinity,NaN])assert.throws(()=>percentageWidth(value),RangeError);
});

test('the authored superposition scene sums vectors rather than manufacturing measurement magnitudes',()=>{
 for(let i=0;i<5;i++){
  const v=featureVector(i);assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-12);
 }
 const a=featureVector(0),b=featureVector(1),sum=featureSum([0,1]);
 assert.ok(Math.abs(sum.x-a.x-b.x)<1e-12);
 assert.ok(Math.abs(sum.y-a.y-b.y)<1e-12);
 assert.ok(Math.hypot(sum.x,sum.y)<2,'nonorthogonal activity shares its representational space');
 assert.deepEqual(featureSum([]),{x:0,y:0});
});
