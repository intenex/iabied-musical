import test from 'node:test';
import assert from 'node:assert/strict';
import { DECIDE_MAX_STEPS, DECIDE_PROPOSALS, inspectDecideRequest } from './decide-preview-model.ts';

test('keeping the park conflicts with a two step limit; changing either restores a different site', () => {
  const result = inspectDecideRequest({ keepPark:true, maxSteps:2 });
  assert.equal(result.chosen, null);
  assert.deepEqual(result.proposals.map(p=>[p.id,p.failures]), [['near',['park']],['far',['journey']]]);
  assert.equal(inspectDecideRequest({keepPark:true,maxSteps:4}).chosen,'far');
  assert.equal(inspectDecideRequest({keepPark:false,maxSteps:2}).chosen,'near');
});
test('each fixed ruler position has the correct inclusive feasibility boundary', () => {
  assert.deepEqual([0,1,2,3,4].map(maxSteps=>inspectDecideRequest({keepPark:false,maxSteps}).chosen),[null,null,'near','near','near']);
  assert.deepEqual([0,1,2,3,4].map(maxSteps=>inspectDecideRequest({keepPark:true,maxSteps}).chosen),[null,null,null,null,'far']);
  const result=inspectDecideRequest({keepPark:false,maxSteps:DECIDE_MAX_STEPS});
  assert.ok(result.proposals.every(proposal=>proposal.failures.length===0));
  assert.equal(result.chosen,'near','when both fit, the nearest site wins');
});
test('every control combination selects the nearest fully eligible proposal or none without changing distances', () => {
  for(const keepPark of [false,true]) for(let maxSteps=0;maxSteps<=DECIDE_MAX_STEPS;maxSteps++) {
    const conditions=Object.freeze({keepPark,maxSteps});
    const result=inspectDecideRequest(conditions);
    const eligible=DECIDE_PROPOSALS.filter(p=>(!keepPark||p.keepsPark)&&p.steps<=maxSteps);
    assert.equal(result.chosen,eligible.slice().sort((a,b)=>a.steps-b.steps)[0]?.id??null);
    assert.ok(result.proposals.every(p=>p.blocks===3));
    assert.deepEqual(result.proposals.map(p=>p.steps),[2,4]);
    assert.deepEqual(conditions,{keepPark,maxSteps});
  }
});

test('the inspection trace follows an independent table for all ten requests', () => {
  // Authored oracle: A has 2 steps and replaces the park; B has 4 and keeps it.
  // Each row lists survivors after the park check, after the journey check, then the choice.
  const cases = [
    { keepPark:false, maxSteps:0, park:['near','far'], journey:[], chosen:null },
    { keepPark:false, maxSteps:1, park:['near','far'], journey:[], chosen:null },
    { keepPark:false, maxSteps:2, park:['near','far'], journey:['near'], chosen:'near' },
    { keepPark:false, maxSteps:3, park:['near','far'], journey:['near'], chosen:'near' },
    { keepPark:false, maxSteps:4, park:['near','far'], journey:['near','far'], chosen:'near' },
    { keepPark:true, maxSteps:0, park:['far'], journey:[], chosen:null },
    { keepPark:true, maxSteps:1, park:['far'], journey:[], chosen:null },
    { keepPark:true, maxSteps:2, park:['far'], journey:[], chosen:null },
    { keepPark:true, maxSteps:3, park:['far'], journey:[], chosen:null },
    { keepPark:true, maxSteps:4, park:['far'], journey:['far'], chosen:'far' },
  ];
  for(const request of cases) {
    const result=inspectDecideRequest(request);
    const survivors=result.stages.map(stage=>stage.sites.filter(site=>site.removedBy===null).map(site=>site.id));
    assert.deepEqual(result.stages.map(stage=>stage.id),['start','park','journey','nearest']);
    assert.deepEqual(survivors,[['near','far'],request.park,request.journey,request.journey],JSON.stringify(request));
    assert.ok(result.stages.slice(0,3).every(stage=>stage.sites.every(site=>!site.chosen)),'a choice is not made before both checks');
    assert.deepEqual(result.stages[3].sites.filter(site=>site.chosen).map(site=>site.id),request.chosen?[request.chosen]:[]);
    assert.equal(result.chosen,request.chosen);
    assert.ok(result.stages.every(stage=>stage.sites.map(site=>site.id).join(',')==='near,far'),'both site positions stay stable, including exclusions');
  }
});

test('a rejected site keeps its first failed condition through the rest of the trace', () => {
  const blocked=inspectDecideRequest({keepPark:true,maxSteps:1});
  assert.deepEqual(blocked.proposals[0].failures,['park','journey'],'the full result still reports both failures');
  assert.deepEqual(blocked.stages.map(stage=>stage.sites.map(site=>site.removedBy)),[
    [null,null],['park',null],['park','journey'],['park','journey'],
  ]);
  const bothFit=inspectDecideRequest({keepPark:false,maxSteps:4});
  assert.deepEqual(bothFit.stages[3].sites,[
    {id:'near',removedBy:null,chosen:true},
    {id:'far',removedBy:null,chosen:false},
  ],'the farther survivor remains eligible; it was not ruled out by a condition');
});
