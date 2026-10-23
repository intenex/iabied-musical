import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectTrips,OVERLAPPING_TRIPS,SPREAD_TRIPS,TRIP_CAUSES,type CausePair,type TripArrangement} from './failure-overlap-model.ts';
test('identical cause counts can cover two or six distinct trips',()=>{
  assert.deepEqual([inspectTrips(OVERLAPPING_TRIPS).causeMarks,inspectTrips(OVERLAPPING_TRIPS).missed],[6,2]);
  assert.deepEqual([inspectTrips(SPREAD_TRIPS).causeMarks,inspectTrips(SPREAD_TRIPS).missed],[6,6]);
});
test('preventing one cause rescues a trip only if no other cause remains',()=>{
  const overlapping=inspectTrips(OVERLAPPING_TRIPS,['taxi']);
  const spread=inspectTrips(SPREAD_TRIPS,['taxi']);
  assert.deepEqual([overlapping.causeMarks,overlapping.missed],[4,2]);
  assert.deepEqual([spread.causeMarks,spread.missed],[4,4]);
  assert.deepEqual(spread.trips.filter(t=>!t.missed).map(t=>t.id),[1,2]);
});
test('all 27 placements and all 8 prevention combinations count each missed trip once',()=>{
  for(const taxi of [0,1,2] as CausePair[])for(const platform of [0,1,2] as CausePair[])for(const ticket of [0,1,2] as CausePair[])for(let mask=0;mask<8;mask++){
    const arrangement:TripArrangement={taxi,platform,ticket};
    const prevented=TRIP_CAUSES.filter((_,i)=>mask&(1<<i)).map(c=>c.id);
    const result=inspectTrips(arrangement,prevented);
    const activeTrips=new Set<number>();
    TRIP_CAUSES.filter(c=>!prevented.includes(c.id)).forEach(c=>{activeTrips.add(arrangement[c.id]*2+1);activeTrips.add(arrangement[c.id]*2+2);});
    assert.equal(result.causeMarks,(3-prevented.length)*2);
    assert.equal(result.missed,activeTrips.size);
    assert.deepEqual(result.trips.filter(t=>t.missed).map(t=>t.id),[...activeTrips].sort());
  }
});
