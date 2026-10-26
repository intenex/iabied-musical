import assert from 'node:assert/strict';
import test from 'node:test';
import {OPEN_WEIGHTS_BOOKS,OPEN_WEIGHTS_PARAMETERS,openWeightsAccess,openWeightsBook,openWeightsFrame,sortOpenWeightsBook} from './open-weights-choice-model.ts';

test('both deployments actually compute the same inspectable word-weight classifier',()=>{
 assert.deepEqual(sortOpenWeightsBook('MOON, orbit; sketch!').scores,[{shelf:'Space',score:3},{shelf:'Garden',score:0},{shelf:'Art',score:1}]);
 for(const book of OPEN_WEIGHTS_BOOKS){const result=openWeightsAccess(false,book.id);assert.equal(result.hosted.result,result.local.result);assert.equal(result.hosted.result,result.classification.shelf);}
 assert.equal(sortOpenWeightsBook('moon moon orbit').scores[0].score,3,'features record presence, not frequency');
 assert.equal(sortOpenWeightsBook('moonlight orbital').shelf,'Unsorted','partial words are not matched');
 assert.equal(sortOpenWeightsBook('moon seed').shelf,'Unsorted','ties have no invented winning shelf');
 assert.equal(sortOpenWeightsBook('unknown').shelf,'Unsorted');
});
test('withdrawing provider access blocks only the new hosted run and new download',()=>{
 const before=openWeightsAccess(false,'moon'),after=openWeightsAccess(true,'moon');
 assert.equal(before.hosted.canRun,true);assert.equal(after.hosted.canRun,false);assert.equal(after.hosted.result,null);
 assert.equal(after.newDownloadAllowed,false);assert.equal(before.newDownloadAllowed,true);
 assert.equal(after.local.canRun,true);assert.equal(after.local.copyHeld,true);assert.equal(after.local.result,'Space');
 assert.deepEqual(after.classification,before.classification);assert.equal(after.previousOutputsRemain,true);
 assert.equal(after.hosted.providerSeesNewRequest,false);assert.equal(after.local.providerSeesNewRequest,false);assert.equal(before.hosted.providerSeesNewRequest,true);
 assert.deepEqual(OPEN_WEIGHTS_PARAMETERS.Space,[2,1,0,0,0,0],'access withdrawal does not mutate the held parameters');
});
test('each alternative book still runs from the held copy after withdrawal',()=>{
 assert.equal(openWeightsAccess(true,'garden').local.result,'Garden');assert.equal(openWeightsAccess(true,'art').local.result,'Art');
 assert.equal(openWeightsBook('moon').label,'Moon atlas');
 assert.throws(()=>openWeightsBook('missing' as 'moon'),RangeError);
});
test('previously produced labels survive while a different subsequent request goes unfulfilled',()=>{
 const first=openWeightsAccess(false,'moon'),next=openWeightsAccess(true,'garden');
 assert.equal(first.hosted.result,'Space');assert.equal(first.local.result,'Space');
 assert.equal(next.hosted.result,null);assert.equal(next.local.result,'Garden');
 assert.equal(next.previousOutputs.hosted,first.hosted.result);assert.equal(next.previousOutputs.local,first.local.result);
 assert.equal(next.local.copyHeld,true);assert.equal(next.newDownloadAllowed,false,'having the prior copy is separate from acquiring a new one');
});
test('the animation ends at a barrier on the hosted path while the local result arrives',()=>{
 const end=openWeightsFrame(4,true);assert.equal(end.complete,true);assert.equal(end.hostedBlocked,true);assert.equal(end.request,1);assert.equal(end.hostedRequest,.48);assert.equal(end.output,1);
 assert.equal(openWeightsFrame(4,false).hostedRequest,1);assert.equal(openWeightsFrame(0,true).hostedBlocked,false);
 const stopped=openWeightsFrame(.7,true);assert.equal(stopped.hostedBlocked,true);assert.equal(stopped.hostedRequest,.48);
 assert.equal(openWeightsFrame(1.1,true).hostedRequest,stopped.hostedRequest,'a stopped request stays at the gate');
 assert.deepEqual(openWeightsFrame(-5,true),openWeightsFrame(0,true));assert.deepEqual(openWeightsFrame(10,false),openWeightsFrame(4,false));
 for(const p of [.2,1.8,3.7]){const frame=openWeightsFrame(p,true);assert.ok(frame.request>=0&&frame.request<=1);assert.ok(frame.output>=0&&frame.output<=1);}
 for(const value of [NaN,Infinity,-Infinity])assert.throws(()=>openWeightsFrame(value,false),RangeError);
});
