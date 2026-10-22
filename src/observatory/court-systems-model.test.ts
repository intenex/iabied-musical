import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AUDIT_STOPS,auditOutcome,debateComparison,forecastEndpoint,incidentRoute,pointOnSystemRoute} from './court-systems-model.ts';

test('Debate comparison retains its task and direct-answer comparator',()=>{
  assert.equal(debateComparison('reading','debate').label,'Debate beat direct answering');
  assert.equal(debateComparison('reasoning','debate').label,'Against direct answering: mixed');
  for(const task of ['reading','reasoning'] as const){
    assert.match(debateComparison(task,'advice').detail,/assigned an answer.*can be wrong/);
    assert.equal(debateComparison(task,'direct').label,'Direct-answer baseline');
  }
});
test('All audit access, independence and scope combinations stop at the missing prerequisite',()=>{
  for(const access of [false,true])for(const independent of [false,true])for(const scope of ['bounded','all'] as const){
    const outcome=auditOutcome(access,independent,scope);
    const expected=!access?0:!independent?1:scope==='all'?2:3;
    assert.equal(outcome.stop,expected);
    assert.ok(AUDIT_STOPS[outcome.stop]);
  }
});
test('The forecast trace ends before the future node, rather than fabricating a probability',()=>{
  assert.deepEqual(forecastEndpoint('present'),{x:142,y:111});
  assert.ok(forecastEndpoint('future').x>forecastEndpoint('present').x);
  assert.ok(forecastEndpoint('future').x<272,'Future trace cannot cross the unfilled inference gap');
});
test('Recording and responding use different incident destinations',()=>{
  const record=incidentRoute('record'),respond=incidentRoute('respond');
  assert.deepEqual(record[0],respond[0]);
  assert.deepEqual(record.at(-1),{x:180,y:60},'Record ends at the archive');
  assert.deepEqual(respond.at(-1),{x:63,y:165},'Response returns to measurement');
  assert.ok(respond.some(p=>p.x===300&&p.y===165),'Management is in the response path');
});
test('Motion preserves complete route bends and stops exactly at qualitative endpoints',()=>{
  const route=[{x:0,y:0},{x:30,y:0},{x:30,y:40}];
  assert.deepEqual(pointOnSystemRoute(route,-1),{x:0,y:0});
  assert.deepEqual(pointOnSystemRoute(route,3/7),{x:30,y:0});
  assert.deepEqual(pointOnSystemRoute(route,5/7),{x:30,y:20});
  assert.deepEqual(pointOnSystemRoute(route,2),{x:30,y:40});
});
