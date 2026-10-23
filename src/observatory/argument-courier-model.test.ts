import assert from 'node:assert/strict';
import {test} from 'node:test';
import {courierExample,courierScenario} from './argument-courier-model.ts';

test('route search reaches people around the obstacle while straight-only planning stalls',()=>{
 const search=courierExample(0,false),straight=courierExample(0,true);
 assert.equal(search.reached,true);assert.deepEqual(search.path.at(-1),[6,0]);
 assert.equal(straight.reached,false);assert.deepEqual(straight.path,[[0,2]]);
 assert.deepEqual(search.target,straight.target);
 // Independently specified shortest distance: around the first wall, through the gate, up to people.
 assert.equal(search.path.length-1,10);
});
test('the assigned goal alone changes the reached destination',()=>{
 const counter=courierExample(1,false),people=courierExample(1,true);
 assert.equal(counter.reached,true);assert.equal(people.reached,true);
 assert.deepEqual(counter.path.at(-1),[6,4]);assert.deepEqual(people.path.at(-1),[6,0]);
 assert.equal(counter.closed,people.closed);
});
test('closing the sole gate prevents crossing while preserving the counter objective',()=>{
 const open=courierExample(2,false),closed=courierExample(2,true);
 assert.deepEqual(open.target,closed.target);assert.equal(open.reached,true);assert.equal(closed.reached,false);
 assert.ok(open.path.some(([x,y])=>x===3&&y===2));assert.ok(closed.path.every(([x])=>x<3));
 assert.deepEqual(closed.path.at(-1),[2,2]);
});
test('every traversed step respects the authored grid and wall',()=>{
 for(let step=0;step<3;step++)for(const alternative of [false,true]){
  const {path,closed}=courierExample(step,alternative);
  for(const [i,[x,y]] of path.entries()){
   assert.ok(x>=0&&x<=6&&y>=0&&y<=4);
   assert.ok(!(x===1&&y===2));assert.ok(!(x===3&&(closed||y!==2)));
   if(i)assert.equal(Math.abs(x-path[i-1][0])+Math.abs(y-path[i-1][1]),1);
  }
 }
});

test('combined assumptions preserve a fixed world and isolate each intervention',()=>{
 const base=courierScenario({search:true,peopleGoal:false,closed:false});
 assert.equal(base.reached,true);assert.equal(base.targetKind,'points');
 for(const search of [true,false])for(const peopleGoal of [true,false])for(const closed of [true,false]){
  const scenario=courierScenario({search,peopleGoal,closed});
  assert.equal(scenario.targetKind,peopleGoal?'people':'points');
  assert.equal(scenario.reached,search&&!closed);
  assert.equal(scenario.closed,closed);
  if(!search)assert.deepEqual(scenario.path,[[0,2]]);
  else if(closed)assert.deepEqual(scenario.path.at(-1),[2,2]);
  else assert.deepEqual(scenario.path.at(-1),peopleGoal?[6,0]:[6,4]);
 }
});
