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
