import assert from 'node:assert/strict';
import test from 'node:test';
import {BOUNDARY_SCENARIOS,evaluateBoundary,initialBoundarySettings,getBoundaryScenario} from './incident-boundary-model.ts';

for(const scenario of Object.values(BOUNDARY_SCENARIOS)) {
  test(`${scenario.id}: exhaustively preserve the useful path while cutting the unwanted path`,()=>{
    const outcomes=[];
    for(const first of [false,true])for(const second of [false,true]) {
      const settings=initialBoundarySettings(scenario);
      settings.permissions[scenario.permissions[0].id]=first;
      settings.permissions[scenario.permissions[1].id]=second;
      const outcome=evaluateBoundary(scenario,settings);
      outcomes.push(outcome);
      assert.equal(outcome.goalMet,outcome.legitimate.complete&&!outcome.unwanted.complete);
      assert.deepEqual(evaluateBoundary(scenario,{...settings,writtenReminder:true}),outcome,'Prose is not an enforced graph permission');
      for(const [name,route] of [['legitimate',scenario.legitimate],['unwanted',scenario.unwanted]] as const) {
        const evaluation=outcome[name];
        assert.equal(evaluation.complete,route.gates.flat().every(id=>settings.permissions[id]));
        if(!evaluation.complete) assert.equal(evaluation.blockedAt,route.gates.flat().find(id=>!settings.permissions[id]));
        assert.ok(evaluation.used.every(id=>settings.permissions[id]));
      }
    }
    assert.equal(outcomes.filter(result=>result.goalMet).length,1,'Exactly one of the two-gate configurations preserves the stated task');
    assert.equal(evaluateBoundary(scenario,initialBoundarySettings(scenario)).unwanted.complete,true);
    assert.equal(outcomes[0].goalMet,false,'Disabling all work must never satisfy the challenge');
    const missing=evaluateBoundary(scenario,{permissions:{},writtenReminder:false});
    assert.equal(missing.legitimate.complete,false); assert.equal(missing.unwanted.complete,false);
  });
  test(`${scenario.id}: all authored edges name visible gates and all sources and scope limits are present`,()=>{
    for(const route of [scenario.legitimate,scenario.unwanted]) {
      assert.ok(route.gates.flat().length);
      assert.equal(route.nodes.length,3);
      assert.ok(route.gates.flat().every(id=>scenario.permissions.some(permission=>permission.id===id)));
    }
    assert.match(scenario.source.url,/^https:\/\//);
    assert.ok(scenario.assumptions.length>=3);
    assert.ok(scenario.historicalLimit.length>100);
  });
}
test('unknown and inherited property names cannot select scenarios',()=>{
  for(const name of ['unknown','constructor','__proto__','toString'])assert.equal(getBoundaryScenario(name),undefined);
});
