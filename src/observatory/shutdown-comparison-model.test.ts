import test from 'node:test';
import assert from 'node:assert/strict';
import {SHUTDOWN_COMPARISON_CLAIMS,SHUTDOWN_COMPARISON_SOURCES,isShutdownComparison,shutdownComparisonClaim,shutdownComparisonTrace} from './shutdown-comparison-model.ts';
test('specialization recognizes only the exact pair, in either order',()=>{
 assert.equal(isShutdownComparison(['shutdown-resistance','off-switch-game']),true);
 assert.equal(isShutdownComparison(['off-switch-game','shutdown-resistance']),true);
 for(const ids of [[],['shutdown-resistance'],['shutdown-resistance','shutdown-resistance'],['shutdown-resistance','ai-control'],['shutdown-resistance','off-switch-game','ai-control']])assert.equal(isShutdownComparison(ids),false);
});
test('support depends on the concrete claim and evidence source, not the selected destination',()=>{
 assert.deepEqual(SHUTDOWN_COMPARISON_CLAIMS.map(c=>c.support),['experiment','math','neither','neither']);
 for(const claim of SHUTDOWN_COMPARISON_CLAIMS){
  for(const source of ['experiment','math'] as const){
   const trace=shutdownComparisonTrace(claim.id,source);
   assert.equal(trace.supports,claim.support===source);
   assert.equal(trace.state,claim.support===source?'supported':'boundary');
   assert.equal(trace.explanation,claim.reasons[source]);
  }
 }
 assert.notEqual(shutdownComparisonTrace('hardware','experiment').explanation,shutdownComparisonTrace('guarantee','experiment').explanation);
 assert.notEqual(shutdownComparisonTrace('observed','math').explanation,shutdownComparisonTrace('hardware','math').explanation);
});
test('changing access or information never creates empirical support or a hardware prediction',()=>{
 const before=JSON.stringify(SHUTDOWN_COMPARISON_CLAIMS);
 for(const claim of SHUTDOWN_COMPARISON_CLAIMS)for(const source of ['experiment','math'] as const){
  const changed=shutdownComparisonTrace(claim.id,source,true);
  assert.equal(changed.supports,false);assert.equal(changed.state,'changed');
 }
 assert.match(shutdownComparisonTrace('observed','experiment',true).explanation,/not tested.*no hardware outcome/);
 assert.match(shutdownComparisonTrace('deferral','math',true).explanation,/no useful information.*conditions no longer apply/);
 assert.equal(JSON.stringify(SHUTDOWN_COMPARISON_CLAIMS),before);
});
test('claim receipts preserve successful-bypass scoring, theorem conditions and versioned primary sources',()=>{
 assert.match(shutdownComparisonClaim('observed').depth,/failed interference attempts count as compliance/);
 assert.match(shutdownComparisonClaim('deferral').depth,/strictly better.*both positive and negative/);
 assert.match(shutdownComparisonClaim('hardware').depth,/untested.*do not establish/);
 for(const claim of SHUTDOWN_COMPARISON_CLAIMS)for(const ref of claim.references)assert.match(ref.url,/^https:\/\/arxiv.org\/html\/(2509.14260|1611.08219)v2#S/);
 assert.match(SHUTDOWN_COMPARISON_SOURCES.experiment.url,/2509.14260v2/);
 assert.match(SHUTDOWN_COMPARISON_SOURCES.math.url,/1611.08219v2/);
});
