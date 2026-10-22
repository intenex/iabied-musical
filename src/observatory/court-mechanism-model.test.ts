import assert from 'node:assert/strict';
import {test} from 'node:test';
import {COURSE_START,COURSE_TARGETS,courseSegments,pathUntil,pointAlong,backdoorTrace,backdoorBranch} from './court-mechanism-model.ts';
test('changing only the guide preserves the course and initial move, then separates target B from target C',()=>{
  const baseline=courseSegments('correct'),changed=courseSegments('wrong');
  assert.deepEqual(baseline[0],changed[0]);assert.deepEqual(baseline[0][0],COURSE_START);
  for(const [path,target] of [[baseline[1],COURSE_TARGETS.B],[changed[1],COURSE_TARGETS.C]] as const){const result=pointAlong(path,1);assert.ok(Math.hypot(result.x-target.x,result.y-target.y)<1e-9);}
});
test('a partial trail retains bends already traversed instead of cutting straight through the obstacle',()=>{
  const turningPath=[{x:0,y:0},{x:0,y:10},{x:10,y:10}];
  assert.deepEqual(pathUntil(turningPath,.75),[{x:0,y:0},{x:0,y:10},{x:5,y:10}]);
  assert.deepEqual(pathUntil(turningPath,1),turningPath);assert.deepEqual(pointAlong(turningPath,-1),turningPath[0]);
});
test('year selects a different output branch after an identical prompt-to-model path',()=>{
  assert.deepEqual(backdoorTrace('2023').slice(0,3),backdoorTrace('2024').slice(0,3));
  assert.equal(backdoorBranch('2023'),'secure');assert.equal(backdoorBranch('2024'),'vulnerable');
  assert.notDeepEqual(backdoorTrace('2023').at(-1),backdoorTrace('2024').at(-1));
});
