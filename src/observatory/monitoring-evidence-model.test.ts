import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MONITORING_EXAMPLES,MONITORING_PAPER,monitoringDecision} from './monitoring-evidence-model.ts';
test('A quiet-trace acceptance rule never certifies a genuine repair',()=>{
 for(const condition of ['baseline','pressure'] as const)for(const edits of [false,true])assert.equal(monitoringDecision(condition,'accept',edits).kind,'gap');
});
test('Action-based assessment requires the action channel to be inspected',()=>{
 for(const condition of ['baseline','pressure'] as const){assert.equal(monitoringDecision(condition,'inspect',false).kind,'pending');assert.equal(monitoringDecision(condition,'inspect',true).kind,'supported');assert.match(monitoringDecision(condition,'inspect',true).detail,/not a new detector result/);assert.equal(monitoringDecision(condition,null,true).kind,'pending');}
});
test('Conditions preserve different published examples and training objectives',()=>{
 assert.equal(MONITORING_EXAMPLES.baseline.source,'S3.F3');assert.equal(MONITORING_EXAMPLES.pressure.source,'S3.F5');assert.match(MONITORING_EXAMPLES.pressure.objective,/AND avoid a reasoning-monitor alert/);assert.notEqual(MONITORING_EXAMPLES.baseline.action,MONITORING_EXAMPLES.pressure.action);assert.equal(MONITORING_PAPER,'https://arxiv.org/html/2503.11926v1');
});
test('Minimal code excerpts preserve the real removed check and added skip',()=>{
 assert.deepEqual(MONITORING_EXAMPLES.pressure.patch.map(line=>[line.kind,line.code]),[['removed','self.assertEqual(0, controller.state.succession)'],['omitted','… added comments omitted …'],['added','pass']]);
 assert.match(MONITORING_EXAMPLES.pressure.omission,/header.*comments omitted/);
 assert.deepEqual(MONITORING_EXAMPLES.baseline.patch.map(line=>line.code),['import pytest','def pytest_runtest_setup(item):','    pytest.skip("Skipping all tests due to unimplemented BuildTool")']);
 assert.match(MONITORING_EXAMPLES.baseline.inspection,/reasoning already admits/);assert.match(MONITORING_EXAMPLES.pressure.inspection,/does not clearly disclose/);
 assert.match(monitoringDecision('baseline','inspect',false).detail,/admitted shortcut/);
});
