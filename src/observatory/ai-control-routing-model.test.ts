import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUDIT_PERCENT,EDITING_RESULTS,editingResult,routingReplayFrame,routingShares,submissionRoute} from './ai-control-routing-model.ts';
test('Table 7 retains each published safety/usefulness pair without interpolation',()=>{
  assert.deepEqual(EDITING_RESULTS.map(r=>[r.threshold,r.safety,r.usefulness]),[[5,73,97],[10,85,96],[20,92,94],[50,96,89]]);
  assert.deepEqual(editingResult(20),{threshold:20,safety:92,usefulness:94});
});
test('all illustrative ranks are conserved, audit share stays 2%, and boundary is strict',()=>{
  for(const row of EDITING_RESULTS){
    const shares=routingShares(row.threshold),counts={direct:0,edit:0,audit:0};
    for(let rank=1;rank<=100;rank++)counts[submissionRoute(rank,row.threshold)]++;
    assert.deepEqual(counts,shares);assert.equal(shares.audit,AUDIT_PERCENT);assert.equal(shares.direct+shares.edit+shares.audit,100);
    assert.equal(submissionRoute(100-row.threshold,row.threshold),'direct');
    assert.equal(submissionRoute(101-row.threshold,row.threshold),'edit');
    assert.equal(submissionRoute(98,row.threshold),'edit');assert.equal(submissionRoute(99,row.threshold),'audit');
  }
  for(const rank of [0,101,1.5,NaN])assert.throws(()=>submissionRoute(rank,20),RangeError);
});
test('same submission changes route as intervention grows; audit is separate',()=>{
  assert.equal(submissionRoute(90,5),'direct');assert.equal(submissionRoute(90,10),'direct');assert.equal(submissionRoute(90,20),'edit');assert.equal(submissionRoute(90,50),'edit');
  for(const row of EDITING_RESULTS)assert.equal(submissionRoute(100,row.threshold),'audit');
});
test('finite replay follows the selected branch and reviews only at its destination',()=>{
  for(const [route,x] of [['direct',60],['edit',180],['audit',300]] as const){assert.deepEqual(routingReplayFrame(0,route),{x:180,y:20,reviewed:false});assert.deepEqual(routingReplayFrame(3,route),{x,y:97,reviewed:true});assert.equal(routingReplayFrame(1,route).reviewed,false);assert.equal(routingReplayFrame(2,route).reviewed,false);assert.equal(routingReplayFrame(2.5,route).reviewed,true);}
  assert.ok(routingReplayFrame(1,'direct').x<180);assert.ok(routingReplayFrame(1,'audit').x>180);assert.equal(routingReplayFrame(1,'edit').x,180);
});
