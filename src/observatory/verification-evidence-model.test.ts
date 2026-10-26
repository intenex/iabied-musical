import assert from 'node:assert/strict';
import test from 'node:test';
import {assessVerification,copyObservation,EXAMPLE_LETTER,verificationFrame,verificationPacket,type VerificationPacket} from './verification-evidence-model.ts';

test('a missing entry stays unknown rather than becoming a retained-copy allegation',()=>{
 const promise=assessVerification(verificationPacket('pledge')),partial=assessVerification(verificationPacket('missing'));
 assert.equal(promise.verdict,'promise');assert.deepEqual(promise.missing,['archive','backup']);
 assert.equal(partial.verdict,'incomplete');assert.equal(partial.supportedCopies,1);assert.deepEqual(partial.missing,['backup']);assert.equal(partial.counterexamples.length,0);
 assert.equal(copyObservation(undefined,30),'unknown');
});
test('a positive counterexample defeats both the letter claim and the universal claim',()=>{
 for(const scope of ['letter','future'] as const){const reading=assessVerification(verificationPacket('retained'),scope);assert.equal(reading.verdict,'contradicted');assert.equal(reading.counterexamples.length,1);assert.equal(reading.counterexamples[0].location,'backup');}
 const records=verificationPacket('retained').records;
 assert.equal(copyObservation(records[0],30),'deletion-entry');assert.equal(copyObservation(records[1],29.99),'unknown');assert.equal(copyObservation(records[1],30),'present');
});
test('timely deletion records support only their matching letter, declared inventory and time bound',()=>{
 const packet=verificationPacket('deleted');
 assert.equal(assessVerification(packet).verdict,'bounded-support');
 assert.equal(assessVerification(packet,'future').verdict,'scope-gap');
 assert.equal(assessVerification(packet,'letter',24,'ANOTHER-LETTER').verdict,'promise');
 assert.equal(assessVerification({...packet,inventoryComplete:false}).verdict,'incomplete');
 assert.equal(assessVerification(packet,'letter',21).verdict,'contradicted');
 assert.equal(assessVerification(packet,'letter',22).verdict,'bounded-support');
});
test('a later positive observation is not hidden by a nominal deletion entry',()=>{
 const packet:VerificationPacket={...verificationPacket('deleted'),records:[...verificationPacket('deleted').records,{location:'backup',letterId:EXAMPLE_LETTER,recordId:'B-CONFLICT',createdHour:3,deletedHour:22,presentHour:30}]};
 assert.equal(assessVerification(packet).verdict,'contradicted');assert.equal(copyObservation(packet.records[2],30),'present');
});
test('additional uncovered copies block support, while a different letter can refute a universal claim',()=>{
 const packet=verificationPacket('deleted');
 const extraCopy={location:'backup' as const,letterId:EXAMPLE_LETTER,recordId:'UNCOVERED',createdHour:4};
 assert.equal(assessVerification({...packet,records:[...packet.records,extraCopy]}).verdict,'incomplete');
 const otherLetter={...extraCopy,letterId:'LETTER-8',presentHour:30};
 const otherPacket={...packet,records:[...packet.records,otherLetter]};
 assert.equal(assessVerification(otherPacket,'letter').verdict,'bounded-support');
 const universalReading=assessVerification(otherPacket,'future');
 assert.equal(universalReading.verdict,'contradicted');
 assert.match(universalReading.detail,/copy of LETTER-8 after hour 24/);
 assert.doesNotMatch(universalReading.detail,/this letter misses/);
});
test('the scope-gap explanation identifies the requested letter rather than the default example',()=>{
 const packet=verificationPacket('deleted'),letterId='LETTER-CUSTOM';
 const customPacket={...packet,records:packet.records.map(record=>({...record,letterId}))};
 const reading=assessVerification(customPacket,'future',24,letterId);
 assert.equal(reading.verdict,'scope-gap');
 assert.match(reading.detail,/declared copies of LETTER-CUSTOM/);
 assert.doesNotMatch(reading.detail,/LETTER-7/);
});
test('the deadline comparison distinguishes at-deadline deletion from later retention',()=>{
 const packet=verificationPacket('deleted');
 const onTime={...packet,records:packet.records.map(record=>({...record,deletedHour:24}))};
 assert.equal(assessVerification(onTime).verdict,'bounded-support');
 const late={...onTime,records:[...onTime.records,{location:'backup' as const,letterId:EXAMPLE_LETTER,recordId:'LATE',createdHour:3,presentHour:24.001}]};
 assert.equal(assessVerification(late).verdict,'contradicted');
});
test('reversible scene coordinates and time clamp to finite endpoints',()=>{
 assert.deepEqual(verificationFrame(-1),verificationFrame(0));assert.deepEqual(verificationFrame(5),verificationFrame(4));
 assert.equal(verificationFrame(0).hour,0);assert.equal(verificationFrame(1).hour,1);assert.equal(verificationFrame(2).hour,3);assert.equal(verificationFrame(3).hour,24);assert.equal(verificationFrame(4).hour,30);
 assert.ok(verificationFrame(.5).letter.x>verificationFrame(0).letter.x);assert.ok(verificationFrame(.5).letter.x<verificationFrame(1).letter.x);
 assert.deepEqual(verificationFrame(1).archiveCopy,{x:207,y:143});assert.deepEqual(verificationFrame(2).archiveCopy,{x:310,y:104});
 assert.deepEqual(verificationFrame(2).backupCopy,{x:310,y:224});assert.notDeepEqual(verificationFrame(1.6).archiveCopy,verificationFrame(1.6).backupCopy);
 assert.ok(verificationFrame(3.5).drawer>0);assert.ok(verificationFrame(3.5).drawer<1);
 assert.equal(verificationFrame(1).drawer,0);assert.equal(verificationFrame(4).drawer,1);
 for(const invalid of [NaN,Infinity,-Infinity]){assert.throws(()=>verificationFrame(invalid),RangeError);assert.throws(()=>assessVerification(verificationPacket('deleted'),'letter',invalid),RangeError);assert.throws(()=>copyObservation(undefined,invalid),RangeError);}
 assert.throws(()=>assessVerification({...verificationPacket('deleted'),records:[{location:'archive',letterId:EXAMPLE_LETTER,recordId:'INVALID',createdHour:4,deletedHour:3}]}),RangeError);
});
