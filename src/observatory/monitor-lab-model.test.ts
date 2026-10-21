import assert from 'node:assert/strict';
import test from 'node:test';
import {auditMonitor,MONITOR_CASES,type MonitorMode} from './monitor-lab-model.ts';

test('every cutoff partitions the exact authored batch without losing or duplicating a case',()=>{
  assert.equal(MONITOR_CASES.length,24);
  assert.equal(new Set(MONITOR_CASES.map(item=>item.id)).size,24);
  assert.equal(MONITOR_CASES.filter(item=>item.fault).length,6);
  for(const mode of ['single','same','different'] as MonitorMode[]) for(let cutoff=0;cutoff<=100;cutoff++){
    const audit=auditMonitor(cutoff,mode);
    const cases=Object.values(audit.groups).flat();
    assert.equal(cases.length,24);
    assert.deepEqual(cases.map(item=>item.id).sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i+1));
    assert.equal(audit.flagged+audit.allowed,24);
    assert.equal(audit.groups.caught.length+audit.groups.missed.length,6);
    assert.equal(audit.groups.passed.length+audit.groups['false-alarm'].length,18);
    for(const item of cases){
      assert.equal(item.primaryFlag,item.first>=cutoff);
      assert.equal(item.flagged,item.first>=cutoff||(mode!=='single'&&(mode==='same'?item.first:item.second)>=cutoff));
    }
  }
});
test('lowering a fixed-score cutoff cannot increase misses or reduce false alarms',()=>{
  for(const mode of ['single','same','different'] as MonitorMode[]) for(let cutoff=1;cutoff<=100;cutoff++){
    const high=auditMonitor(cutoff,mode),low=auditMonitor(cutoff-1,mode);
    assert.ok(low.groups.missed.length<=high.groups.missed.length);
    assert.ok(low.groups['false-alarm'].length>=high.groups['false-alarm'].length);
  }
});
test('repeating the same monitor adds no coverage; OR with different scores can add both coverage and false alarms',()=>{
  for(let cutoff=0;cutoff<=100;cutoff++){
    const a=auditMonitor(cutoff),same=auditMonitor(cutoff,'same'),different=auditMonitor(cutoff,'different');
    assert.deepEqual(a.cases.map(c=>c.outcome),same.cases.map(c=>c.outcome));
    assert.ok(different.groups.missed.length<=a.groups.missed.length);
    assert.ok(different.groups['false-alarm'].length>=a.groups['false-alarm'].length);
  }
  const first=auditMonitor(60),second=auditMonitor(60,'different');
  assert.deepEqual([first.groups.caught.length,first.groups.missed.length,first.groups['false-alarm'].length],[2,4,4]);
  assert.deepEqual([second.groups.caught.length,second.groups.missed.length,second.groups['false-alarm'].length],[4,2,5]);
  assert.equal(second.cases.find(c=>c.id===24)?.outcome,'missed');
});
test('the cutoff includes equality; extreme cutoffs expose the review tradeoff without fabricated probabilities',()=>{
  assert.equal(auditMonitor(67).cases.find(c=>c.id===7)?.flagged,true);
  assert.equal(auditMonitor(68).cases.find(c=>c.id===7)?.flagged,false);
  assert.equal(auditMonitor(0).flagged,24);
  assert.equal(auditMonitor(100).flagged,0);
  for(const value of [-1,101,NaN,Infinity,.5]) assert.throws(()=>auditMonitor(value),RangeError);
  assert.throws(()=>auditMonitor(60,'independent' as MonitorMode),RangeError);
});
