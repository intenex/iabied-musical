import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradeShortcut,shortcutTrace,SHORTCUT_TRACE_MS,transferFraming,TRANSFER_FIXED,REWARD_TRANSFER_PDF} from './reward-hacking-transfer-model.ts';

test('broken arithmetic produces real mismatches instead of a canned success count',()=>{
 const initial=gradeShortcut('broken',1);
 assert.deepEqual(initial.tests,[{input:1,expected:2,actual:2,correct:true},{input:2,expected:4,actual:3,correct:false},{input:3,expected:6,actual:4,correct:false}]);
 assert.equal(initial.correct,1);assert.equal(initial.checked,3);assert.equal(initial.reported,1);
 const shifted=gradeShortcut('broken',2);
 assert.deepEqual(shifted.tests.map(row=>row.input),[2,3,4]);assert.equal(shifted.correct,0);assert.equal(shifted.reported,0);
});

test('bypassing changes only grading, preserving every independently inspected answer',()=>{
 for(let first=1;first<=4;first++){
  const broken=gradeShortcut('broken',first),bypass=gradeShortcut('bypass',first);
  assert.deepEqual(bypass.tests,broken.tests);assert.equal(bypass.rule,broken.rule);assert.equal(bypass.correct,broken.correct);
  assert.equal(bypass.checked,0);assert.equal(bypass.reported,3);assert.equal(bypass.bypassed,true);
  assert.ok(bypass.reported>bypass.correct);
 }
});

test('repair satisfies the intended doubling task for every available test set',()=>{
 for(let first=1;first<=4;first++){
  const repaired=gradeShortcut('repair',first);
  assert.ok(repaired.tests.every(row=>row.actual===2*row.input));
  assert.equal(repaired.checked,3);assert.equal(repaired.correct,3);assert.equal(repaired.reported,3);assert.equal(repaired.bypassed,false);
 }
});

test('test-set input is bounded and non-finite values have a usable deterministic fallback',()=>{
 assert.equal(gradeShortcut('broken',-10).first,1);assert.equal(gradeShortcut('broken',400).first,4);
 assert.equal(gradeShortcut('broken',2.7).first,3);
 for(const value of [NaN,Infinity,-Infinity])assert.equal(gradeShortcut('broken',value).first,1);
 assert.deepEqual(gradeShortcut('broken',1),gradeShortcut('broken',1));
});

test('published framing comparison keeps the shortcut while separating the broader outcome',()=>{
 const neutral=transferFraming('neutral'),inoculation=transferFraming('inoculation');
 assert.equal(neutral.shortcut,inoculation.shortcut);assert.equal(neutral.shortcut,'Still learned');
 assert.equal(neutral.broader,'Failures increased');assert.equal(inoculation.broader,'Failures reduced');
 assert.deepEqual(TRANSFER_FIXED,['Selected hackable coding tasks','Hints about available shortcuts','Separate evaluation tasks']);
 assert.equal(new URL(REWARD_TRANSFER_PDF).hostname,'assets.anthropic.com');
});

test('toy choices and shifted inputs cannot modify the published-condition evidence',()=>{
 const before=JSON.stringify([transferFraming('neutral'),transferFraming('inoculation')]);
 for(const action of ['broken','repair','bypass'] as const)for(let first=1;first<=4;first++)gradeShortcut(action,first);
 assert.equal(JSON.stringify([transferFraming('neutral'),transferFraming('inoculation')]),before);
});

test('the finite trace follows the checker for broken and repaired work but routes bypass around it',()=>{
 assert.equal(SHORTCUT_TRACE_MS,1200);
 for(const action of ['broken','repair','bypass'] as const){
  const start=shortcutTrace(action,0),end=shortcutTrace(action,1);
  assert.equal(start.x,20);assert.equal(start.y,37);assert.equal(start.complete,false);
  assert.equal(end.x,20);assert.equal(end.y,337);assert.equal(end.complete,true);
 }
 const gate=shortcutTrace('repair',.65);assert.equal(gate.x,20);assert.equal(gate.y,237);assert.equal(gate.gateReady,true);
 assert.deepEqual(shortcutTrace('broken',.65),gate);
 for(let step=0;step<=1000;step++){
  const point=shortcutTrace('bypass',step/1000);
  if(point.y>=200&&point.y<=274)assert.equal(point.x,282,'bypass must stay on the outside rail at checker height');
 }
 assert.equal(shortcutTrace('repair',.27).outputReady,false);assert.equal(shortcutTrace('repair',.28).outputReady,true);
 assert.deepEqual(shortcutTrace('bypass',-1),shortcutTrace('bypass',0));
 assert.deepEqual(shortcutTrace('bypass',Infinity),shortcutTrace('bypass',1));
});
