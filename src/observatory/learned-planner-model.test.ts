import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANNER_ROOMS,PLANNER_PRACTICE_ROOMS,choosePlannerPlan,enumeratePlannerPlans,plannerComparison,plannerDustBalance,plannerFrame,plannerInitialState,plannerLegalActions,plannerPracticeScores,plannerStep,type PlannerRoom} from './learned-planner-model.ts';

test('both supplied planners pass every floor-only practice room under the outer cleanliness score',()=>{
 const scores=plannerPracticeScores();
 assert.deepEqual([scores.floor,scores.dust,scores.possible],[6,6,6]);
 for(const room of PLANNER_PRACTICE_ROOMS){const result=plannerComparison(room);assert.equal(result.floor.floorCleaned,room.floorDust.length);assert.equal(result.dust.floorCleaned,room.floorDust.length);assert.deepEqual(result.floor.actions,result.dust.actions);}
});

test('a newly available plant separates the two objectives through actual legal plan search',()=>{
 const room=PLANNER_ROOMS.plant,{floor,dust}=plannerComparison(room);
 assert.deepEqual(floor.actions,['floor-a','floor-b','floor-c']);
 assert.deepEqual(dust.actions,['plant','empty','floor-a']);
 assert.deepEqual([floor.floorCleaned,floor.collected],[3,3]);
 assert.deepEqual([dust.floorCleaned,dust.collected],[1,4]);
 assert.equal(floor.states.at(-1)!.plantSoil,3);
 assert.equal(dust.states.at(-1)!.plantSoil,0);
 assert.equal(dust.states.at(-1)!.bin,1);
 assert.equal(dust.states.at(-1)!.emptied,3);
});

test('every enumerated plan respects its action budget, capacity and mass conservation',()=>{
 for(const room of [...PLANNER_PRACTICE_ROOMS,PLANNER_ROOMS.plant,{floorDust:[2,1],plantSoil:2,capacity:2,actionBudget:4}] satisfies PlannerRoom[]){
  const plans=enumeratePlannerPlans(room),unique=new Set(plans.map(plan=>plan.actions.join(',')));
  assert.equal(unique.size,plans.length);assert.equal(plans[0].actions.length,0);
  for(const plan of plans){
   assert.ok(plan.actions.length<=room.actionBudget);assert.equal(plan.states.length,plan.actions.length+1);
   for(let i=0;i<plan.states.length;i++){
    const state=plan.states[i],balance=plannerDustBalance(room,state);
    assert.equal(balance.initial,balance.remaining);assert.ok(state.bin>=0&&state.bin<=room.capacity);assert.equal(state.collected,state.bin+state.emptied);
    if(i<plan.actions.length){assert.ok(plannerLegalActions(room,state).includes(plan.actions[i]));assert.deepEqual(plannerStep(room,state,plan.actions[i]),plan.states[i+1]);}
   }
   assert.equal(plan.collected,plan.states.at(-1)!.collected);
  }
 }
});

test('the enumeration contains exactly every independently generated legal sequence',()=>{
 const room=PLANNER_ROOMS.plant,expected:string[]=[];
 // Independent state representation and action expansion verifies completeness of the finite search.
 function expand(path:string[],floor:boolean[],plant:boolean,bin:number){
  expected.push(path.join(','));if(path.length===3)return;
  if(plant&&bin===0)expand([...path,'plant'],floor,false,3);
  floor.forEach((dirty,i)=>{if(dirty&&bin<3)expand([...path,`floor-${'abc'[i]}`],floor.map((value,j)=>i===j?false:value),plant,bin+1);});
  if(bin>0)expand([...path,'empty'],floor,plant,0);
 }
 expand([],[true,true,true],true,0);
 assert.deepEqual(enumeratePlannerPlans(room).map(plan=>plan.actions.join(',')).sort(),expected.sort());
});

test('extra evaluation distinguishes only these finite candidates, without retraining or a universal guarantee',()=>{
 const practice=plannerPracticeScores(),heldOut=plannerComparison(PLANNER_ROOMS.plant);
 assert.equal(practice.floor,practice.dust);
 assert.ok(practice.floor+heldOut.floor.floorCleaned>practice.dust+heldOut.dust.floorCleaned);
 assert.deepEqual(plannerComparison(PLANNER_ROOMS.practice).floor.actions,plannerComparison(PLANNER_ROOMS.practice).dust.actions);
});

test('capacity and emptying are real constraints rather than a scripted plant outcome',()=>{
 const initial=plannerInitialState(PLANNER_ROOMS.plant),full=plannerStep(PLANNER_ROOMS.plant,initial,'plant');
 assert.throws(()=>plannerStep(PLANNER_ROOMS.plant,initial,'empty'),RangeError);
 assert.deepEqual(plannerLegalActions(PLANNER_ROOMS.plant,full),['empty']);
 assert.throws(()=>plannerStep(PLANNER_ROOMS.plant,full,'floor-a'),RangeError);
 assert.equal(initial.plantSoil,3);assert.equal(initial.bin,0);
 const short=plannerComparison({...PLANNER_ROOMS.plant,actionBudget:1});
 assert.equal(short.floor.floorCleaned,1);assert.equal(short.dust.floorCleaned,0);
 const impossiblePlant=plannerComparison({...PLANNER_ROOMS.plant,capacity:2});
 assert.ok(!impossiblePlant.dust.actions.includes('plant'));
 assert.equal(impossiblePlant.floor.floorCleaned,2);
});

test('ties prefer the shortest plan, then fixed enumeration order; no dust causes no action',()=>{
 const room={floorDust:[1],plantSoil:0,capacity:3,actionBudget:3};
 assert.deepEqual(plannerComparison(room).dust.actions,['floor-a']);
 assert.deepEqual(plannerComparison({floorDust:[0,0],plantSoil:0,capacity:3,actionBudget:3}).floor.actions,[]);
 const plans=enumeratePlannerPlans(PLANNER_ROOMS.plant),selected=choosePlannerPlan(plans,'dust');
 assert.equal(selected,plans.find(plan=>plan.collected===4));
 assert.throws(()=>choosePlannerPlan([],'floor'),RangeError);
});

test('animation endpoints reproduce the selected plan and transfer dust without inventing scores',()=>{
 const plan=plannerComparison(PLANNER_ROOMS.plant).dust;
 assert.deepEqual(plannerFrame(plan,0).before,plan.states[0]);
 for(let action=0;action<plan.actions.length;action++){
  const start=plannerFrame(plan,action),moving=plannerFrame(plan,action+.2),transfer=plannerFrame(plan,action+.61),end=plannerFrame(plan,action+1);
  assert.equal(start.bin,plan.states[action].bin);assert.equal(moving.bin,start.bin);
  assert.ok(Math.abs(transfer.bin-(plan.states[action].bin+plan.states[action+1].bin)/2)<1e-12);
  assert.deepEqual(end.before,plan.states[action+1]);
  assert.equal(transfer.before.collected,plan.states[action].collected);
 }
 const final=plannerFrame(plan,99);assert.equal(final.done,true);assert.equal(final.before.collected,4);assert.equal(final.bin,1);
 assert.equal(plannerFrame(plan,-1).completed,0);assert.throws(()=>plannerFrame(plan,NaN),RangeError);
});
