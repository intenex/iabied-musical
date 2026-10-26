import assert from 'node:assert/strict';
import test from 'node:test';
import {SAE_CLASSIFIER_WEIGHTS,SAE_DICTIONARIES,SAE_REVIEWS,SAE_SEPARATION_MANIFEST,classifySaeToy,encodeSaeToy,evaluateSaeReview,reconstructSaeToy,saeReview,saeReviewVector,saeSeparationFrame,saeTestTray,type SaeDictionaryId} from './sae-separation-model.ts';

test('both dictionaries exactly reconstruct every input before intervention',()=>{
 for(const review of SAE_REVIEWS){
  const vector=saeReviewVector(review.text);
  for(const dictionary of ['separate','bundled'] as const){
   const encoded=encodeSaeToy(vector,dictionary);
   assert.deepEqual(reconstructSaeToy(encoded,dictionary),vector);
   assert.deepEqual(evaluateSaeReview(review.text,dictionary,false).classification,classifySaeToy(vector));
  }
 }
 assert.deepEqual(saeReviewVector('I HATED, this NOVEL!'),[1,0,0,1]);
 assert.deepEqual(saeReviewVector('novel novel hated hated'),[1,0,0,1]);
 assert.throws(()=>saeReviewVector('a novel I loved and hated'),RangeError);
 assert.throws(()=>saeReviewVector('a novel about albums'),RangeError);
 assert.throws(()=>saeReview('missing' as 'book-liked'),RangeError);
});

test('the fixed classifier computes every unmodified result from words and weights',()=>{
 const expected=[
  ['I loved this novel.',3,'Books','Books'],
  ['I hated this novel.',-1,'CDs','Books'],
  ['I loved this album.',1,'Books','CDs'],
  ['I hated this album.',-3,'CDs','CDs'],
 ] as const;
 for(const [text,score,prediction,truth] of expected){
  const result=evaluateSaeReview(text,'separate',false);
  assert.equal(result.classification.score,score);assert.equal(result.classification.shelf,prediction);assert.equal(result.expected,truth);
  assert.equal(result.correct,prediction===truth);
 }
 assert.deepEqual(classifySaeToy([1,0,0,1]).contributions,[1,0,0,-2]);
 assert.equal(classifySaeToy([0,0,0,0]).shelf,'Unsorted');
 assert.deepEqual(SAE_CLASSIFIER_WEIGHTS,[1,-1,2,-2]);
});

test('zeroing separate sentiment pieces leaves the category coordinates intact',()=>{
 for(const review of SAE_REVIEWS){
  const before=evaluateSaeReview(review.text,'separate',false),after=evaluateSaeReview(review.text,'separate',true);
  assert.deepEqual(after.input,before.input,'the intervention never changes the review');
  assert.deepEqual(after.selected,[false,false,true,true]);
  assert.deepEqual(after.reconstruction,[before.input[0],before.input[1],0,0]);
  assert.equal(after.selectedCount,2);assert.equal(after.activeRemovedCount,1);
  assert.equal(after.categoryKept,true);assert.equal(after.sentimentKept,false);assert.equal(after.correct,true);
  assert.equal(after.classification.score,before.input[0]-before.input[1]);
 }
});

test('the declared removal rule has collateral loss in the bundled dictionary',()=>{
 for(const review of SAE_REVIEWS){
  const result=evaluateSaeReview(review.text,'bundled',true);
  assert.deepEqual(result.selected,[true,true,true,true]);
  assert.equal(result.selectedCount,4,'different budgets are an explicit toy assumption');
  assert.equal(result.activeRemovedCount,1);assert.deepEqual(result.reconstruction,[0,0,0,0]);
  assert.equal(result.categoryKept,false);assert.equal(result.classification.score,0);assert.equal(result.classification.shelf,'Unsorted');
 }
 const clean=SAE_DICTIONARIES.bundled.atoms.map(piece=>[...piece.vector]);
 evaluateSaeReview('I hated this novel.','bundled',true);
 assert.deepEqual(SAE_DICTIONARIES.bundled.atoms.map(piece=>[...piece.vector]),clean,'zero ablation does not alter dictionary parameters');
});

test('the four-case ledger is derived, reversible and not an SAE performance estimate',()=>{
 for(const dictionary of ['separate','bundled'] as const){
  assert.equal(saeTestTray(dictionary,false).correct,2);
  assert.equal(saeTestTray(dictionary,true).correct,dictionary==='separate'?4:0);
  assert.equal(saeTestTray(dictionary,true).total,4);
  assert.deepEqual(saeTestTray(dictionary,false),saeTestTray(dictionary,false));
 }
 assert.ok(Object.isFrozen(SAE_SEPARATION_MANIFEST));assert.ok(Object.isFrozen(SAE_SEPARATION_MANIFEST.assumptions));
 assert.throws(()=>encodeSaeToy([1,0,0,1],'missing' as SaeDictionaryId),RangeError);
 assert.throws(()=>reconstructSaeToy([1,0],'separate'),RangeError);
 assert.throws(()=>classifySaeToy([NaN,0,0,0]),RangeError);
});

test('transport clamps finite progress and has a stable complete state',()=>{
 assert.deepEqual(saeSeparationFrame(-10),saeSeparationFrame(0));assert.deepEqual(saeSeparationFrame(30),saeSeparationFrame(3));
 assert.equal(saeSeparationFrame(0).complete,false);assert.equal(saeSeparationFrame(3).complete,true);
 assert.equal(saeSeparationFrame(.9).removal,1);assert.equal(saeSeparationFrame(1.8).reconstruction,1);
 assert.equal(saeSeparationFrame(3).output,1);
 for(const p of [0,.3,.95,1.8,2.7,3]){
  const frame=saeSeparationFrame(p);
  for(const value of [frame.removal,frame.reconstruction,frame.output])assert.ok(value>=0&&value<=1);
 }
 for(const p of [NaN,Infinity,-Infinity])assert.throws(()=>saeSeparationFrame(p),RangeError);
});
