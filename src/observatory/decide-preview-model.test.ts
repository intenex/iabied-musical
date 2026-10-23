import test from 'node:test';
import assert from 'node:assert/strict';
import { DECIDE_PROPOSALS, inspectDecideRequest } from './decide-preview-model.ts';

test('incompatible conditions reject different sites; relaxing either restores a different proposal', () => {
  const result = inspectDecideRequest({ keepPark:true, shortJourney:true });
  assert.equal(result.chosen, null);
  assert.deepEqual(result.proposals.map(p=>[p.id,p.failures]), [['near',['park']],['far',['journey']]]);
  assert.equal(inspectDecideRequest({keepPark:true,shortJourney:false}).chosen,'far');
  assert.equal(inspectDecideRequest({keepPark:false,shortJourney:true}).chosen,'near');
});
test('every condition combination selects the nearest fully eligible proposal or none', () => {
  for(const keepPark of [false,true]) for(const shortJourney of [false,true]) {
    const conditions=Object.freeze({keepPark,shortJourney});
    const result=inspectDecideRequest(conditions);
    const eligible=DECIDE_PROPOSALS.filter(p=>(!keepPark||p.keepsPark)&&(!shortJourney||p.steps<=2));
    assert.equal(result.chosen,eligible.slice().sort((a,b)=>a.steps-b.steps)[0]?.id??null);
    assert.ok(result.proposals.every(p=>p.blocks===3));
    assert.deepEqual(conditions,{keepPark,shortJourney});
  }
});
