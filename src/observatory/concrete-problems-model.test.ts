import assert from 'node:assert/strict';
import test from 'node:test';
import {CONCRETE_PROBLEMS,CONCRETE_PROBLEMS_PAPER,cleaningFrame,cleaningNarration,concreteProblem} from './concrete-problems-model.ts';

test('five source problems retain their distinct causes and section references',()=>{
 assert.equal(new Set(CONCRETE_PROBLEMS.map(p=>p.id)).size,5);
 assert.deepEqual(CONCRETE_PROBLEMS.map(p=>p.section),[3,4,5,6,7]);
 assert.deepEqual(CONCRETE_PROBLEMS.map(p=>p.group),['Objective leaves something out','Objective leaves something out','Checking is expensive','Learning and new situations','Learning and new situations']);
 assert.equal(CONCRETE_PROBLEMS_PAPER,'https://arxiv.org/html/1606.06565v2');
 assert.match(concreteProblem('oversight').consequence,/information.*feedback/);
 assert.match(concreteProblem('exploration').distinction,/trying an unfamiliar action/);
 assert.match(concreteProblem('shift').distinction,/no new exploratory move/);
});
test('cleaning with collateral damage is different from hiding an unfinished task',()=>{
 const side=cleaningFrame('side-effects',2),hack=cleaningFrame('reward-hacking',2);
 assert.equal(side.dirtRemoved,true);assert.equal(side.vaseAngle,82);assert.equal(side.dirtCovered,false);
 assert.equal(hack.dirtRemoved,false);assert.equal(hack.dirtCovered,true);assert.equal(hack.vaseAngle,0);
 assert.equal(cleaningFrame('reward-hacking',0).rugY,72);assert.equal(hack.rugY,177);
});
test('oversight visibly moves the phone into the bin, exploration approaches its separate hazard',()=>{
 const before=cleaningFrame('oversight',0),after=cleaningFrame('oversight',2);
 assert.deepEqual(before.phone,{x:335,y:195});assert.deepEqual(after.phone,{x:451,y:224});assert.equal(after.phoneDiscarded,true);
 assert.equal(after.dangerousTrial,false);assert.equal(after.dirtRemoved,false);
 assert.equal(cleaningFrame('exploration',0).mopAngle,-50);assert.equal(cleaningFrame('exploration',2).mopAngle,0);
 assert.equal(cleaningFrame('exploration',2).dangerousTrial,true);assert.equal(cleaningFrame('exploration',1).dangerousTrial,false);
});
test('distribution shift keeps every route position fixed while changing the environment consequence',()=>{
 for(const p of [0,.4,1,1.5,2])assert.deepEqual(cleaningFrame('shift',p,'office').robot,cleaningFrame('shift',p,'factory').robot);
 const office=cleaningFrame('shift',2,'office'),factory=cleaningFrame('shift',2,'factory');
 assert.equal(office.officeRoutineComplete,true);assert.equal(office.factoryHazard,false);
 assert.equal(factory.officeRoutineComplete,false);assert.equal(factory.factoryHazard,true);
 assert.notEqual(cleaningNarration('shift',2,'office'),cleaningNarration('shift',2,'factory'));
});
test('distribution-shift setup describes the selected setting and invites the other comparison',()=>{
 const office=cleaningNarration('shift',0,'office'),factory=cleaningNarration('shift',0,'factory');
 assert.match(office,/crosses an office floor/);assert.match(office,/Switch to the factory/);
 assert.match(factory,/now in a factory/);assert.match(factory,/moving work area crosses the route/);
 assert.match(factory,/Switch back to the office/);assert.doesNotMatch(factory,/Switch to the factory/);
 assert.equal(cleaningNarration('shift',0),factory);
});
test('finite animation has bounded endpoints and progressive actions without advancing unrelated effects',()=>{
 for(const {id} of CONCRETE_PROBLEMS){
  assert.deepEqual(cleaningFrame(id,-5),cleaningFrame(id,0));assert.deepEqual(cleaningFrame(id,10),cleaningFrame(id,2));
  assert.equal(cleaningFrame(id,0).stage,0);assert.equal(cleaningFrame(id,1).stage,1);assert.equal(cleaningFrame(id,2).stage,2);
  assert.ok(cleaningFrame(id,.5).robot.x>cleaningFrame(id,0).robot.x);
  assert.ok(cleaningFrame(id,.5).robot.x<cleaningFrame(id,1).robot.x);
  for(const p of [NaN,Infinity,-Infinity])assert.throws(()=>cleaningFrame(id,p),RangeError);
 }
 assert.ok(cleaningFrame('side-effects',1.5).vaseAngle>0);assert.ok(cleaningFrame('side-effects',1.5).vaseAngle<82);
 assert.equal(cleaningFrame('shift',2).phoneDiscarded,false);
});
