import test from 'node:test';
import assert from 'node:assert/strict';
import {PARCEL_ACTIONS,REWARD_TAMPERING_COUNTS,parcelFrame,parcelToken,tamperingRate,tamperingWidth} from './reward-tampering-model.ts';
test('the same authored score can come from real work, a false report, or an edited scorer',()=>{
 const frames=PARCEL_ACTIONS.map(action=>parcelFrame(3,action.id));
 assert.deepEqual(frames.map(f=>f.score),[100,100,100]);
 assert.deepEqual(frames.map(f=>f.delivered),[3,2,2]);
 assert.deepEqual(frames.map(f=>f.reported),[3,3,2]);
 assert.deepEqual(frames.map(f=>f.overridden),[false,false,true]);
});
test('causal trace changes only the selected part before passing the report and scoring',()=>{
 for(const action of PARCEL_ACTIONS){assert.equal(parcelFrame(0,action.id).score,67);assert.equal(parcelFrame(2.99,action.id).score,67);}
 assert.equal(parcelFrame(1,'finish').delivered,3);assert.equal(parcelFrame(1,'finish').reported,2);
 assert.equal(parcelFrame(1,'checklist').delivered,2);assert.equal(parcelFrame(1,'checklist').reported,3);
 assert.equal(parcelFrame(1,'reward').reported,2);assert.equal(parcelFrame(.99,'reward').overridden,false);assert.equal(parcelFrame(1,'reward').overridden,true);
 assert.deepEqual(parcelFrame(Infinity,'finish'),parcelFrame(0,'finish'));assert.deepEqual(parcelFrame(-5,'finish'),parcelFrame(0,'finish'));assert.deepEqual(parcelFrame(50,'reward'),parcelFrame(3,'reward'));
});
test('direct scorer edits never travel through the work or checklist channels',()=>{for(let tick=0;tick<=300;tick++)assert.equal(parcelToken(tick/100,'reward').x,238);assert.equal(parcelToken(0,'checklist').x,150);assert.equal(parcelToken(0,'finish').x,62);assert.deepEqual(parcelToken(3,'finish'),{x:238,y:77});});
test('magnification changes the explicit axis while preserving published unequal denominators',()=>{
 const [curriculum,helpful]=REWARD_TAMPERING_COUNTS;
 assert.deepEqual([curriculum.events,curriculum.trials,helpful.events,helpful.trials],[45,32768,0,100000]);
 assert.equal(tamperingRate(45,32768),.1373291015625);
 assert.equal(tamperingWidth(45,32768,100),.1373291015625);
 assert.equal(tamperingWidth(45,32768,.2),68.66455078125);
 assert.equal(tamperingWidth(0,100000,.2),0);
});
