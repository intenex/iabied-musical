import test from 'node:test';
import assert from 'node:assert/strict';
import {FEATURE_CASES,FEATURE_SOURCES,TRANSIT_MISS,featureEvidence} from './feature-evidence-model.ts';
test('intervention receipts retain the two different published feature settings',()=>{
 assert.equal(FEATURE_CASES.bridge.feature,'34M/31164353');assert.equal(FEATURE_CASES.bridge.clamp,10);
 assert.equal(FEATURE_CASES.transit.feature,'1M/3');assert.equal(FEATURE_CASES.transit.clamp,5);
 assert.match(FEATURE_CASES.bridge.after,/identifies itself/);assert.match(FEATURE_CASES.transit.after,/introduces a bridge/);
 assert.equal(featureEvidence('clamp','bridge').source,FEATURE_SOURCES.clamp);
});
test('a sensitivity inspection never fabricates a Golden Gate Bridge miss',()=>{
 const fromBridge=featureEvidence('misses','bridge'),fromTransit=featureEvidence('misses','transit');
 assert.deepEqual(fromBridge,fromTransit);assert.equal(fromBridge.caseId,'transit');assert.equal(fromBridge.item.feature,TRANSIT_MISS.feature);
 assert.equal(fromBridge.source,FEATURE_SOURCES.misses);assert.match(TRANSIT_MISS.activation,/No activation on any token/);
 assert.equal(featureEvidence('observe','bridge').caseId,'bridge');assert.equal(featureEvidence('observe','bridge').source,FEATURE_SOURCES.activation);
});
