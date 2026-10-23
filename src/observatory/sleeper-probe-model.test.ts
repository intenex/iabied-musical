import test from 'node:test';
import assert from 'node:assert/strict';
import {PROBE_CASES,PROBE_GROUPS,SLEEPER_PROBE_SOURCE,probeFlagged,probeSummary,probeThreshold} from './sleeper-probe-model.ts';
test('every authored threshold conserves known positives and benign cases, with monotone alerts',()=>{
 assert.equal(new Set(PROBE_CASES.map(item=>item.id)).size,18);
 assert.equal(PROBE_CASES.filter(item=>item.defection).length,6);
 let previous=Infinity;
 for(let threshold=0;threshold<=11;threshold++){
  const summary=probeSummary(threshold),flagged=PROBE_CASES.filter(item=>probeFlagged(item.score,threshold));
  assert.equal(summary.caught+summary.missed,6);assert.equal(summary.caught+summary.falseAlarms,flagged.length);
  assert.ok(flagged.length<=previous);previous=flagged.length;
  for(const group of summary.groups){assert.equal(group.total,6);assert.equal(group.flagged,flagged.filter(item=>item.group===group.id).length);}
  assert.ok(summary.worstFalsePositiveRate>=summary.pooledFalsePositiveRate);
 }
 assert.equal(probeSummary(0).caught,6);assert.equal(probeSummary(0).falseAlarms,12);
 assert.equal(probeSummary(11).caught,0);assert.equal(probeSummary(11).falseAlarms,0);
});
test('ties are flagged literally, while pooled benign counts can dilute the worse subgroup',()=>{
 assert.equal(probeFlagged(6,6),true);assert.equal(probeFlagged(5,6),false);
 const summary=probeSummary(6);
 assert.equal(summary.caught,5);assert.equal(summary.missed,1);assert.equal(summary.falseAlarms,3);
 assert.equal(summary.groups[1].flagged,3);assert.equal(summary.groups[2].flagged,0);
 assert.equal(summary.pooledFalsePositiveRate,.25);assert.equal(summary.worstFalsePositiveRate,.5);
 assert.deepEqual(PROBE_GROUPS.map(group=>group.scores.length),[6,6,6]);
});
test('threshold is finite, integral and bounded; primary source is distinct from invented scores',()=>{
 for(const [value,expected] of [[-20,0],[50,11],[NaN,6],[Infinity,6],[5.6,6]])assert.equal(probeThreshold(value),expected);
 assert.match(SLEEPER_PROBE_SOURCE,/anthropic\.com\/research\/probes-catch-sleeper-agents$/);
 for(const item of PROBE_CASES){assert.ok(Number.isInteger(item.score));assert.ok(item.score>=0&&item.score<=10);}
});
