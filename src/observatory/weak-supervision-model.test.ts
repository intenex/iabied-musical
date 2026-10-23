import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fitSortingStudent,inspectSortingStudent,runWeakSupervisionExperiment,sortingAnswer,sortingPositions,weakSortingLabel,weakSortingTraining,WEAK_SORT_TRAIN_COUNT,WEAK_SORT_TEST_COUNT,WEAK_VISION_RESULTS} from './weak-supervision-model.ts';

test('the two authored error structures have identical exact accuracy on disjoint train and test positions',()=>{
 const train=sortingPositions(WEAK_SORT_TRAIN_COUNT),testPoints=sortingPositions(WEAK_SORT_TEST_COUNT);
 assert.equal(train.length,80);assert.equal(testPoints.length,160);
 assert.ok(testPoints.every(x=>!train.includes(x)));
 for(const pattern of ['scattered','cutoff'] as const){
  assert.equal(train.filter(x=>weakSortingLabel(x,pattern)===sortingAnswer(x)).length,56);
  assert.equal(testPoints.filter(x=>weakSortingLabel(x,pattern)===sortingAnswer(x)).length,112);
 }
});
test('the optimizer fits supplied labels; ground truth and evaluation are absent from its inputs',()=>{
 const examples=weakSortingTraining('cutoff');
 const fitted=fitSortingStudent(examples);
 assert.deepEqual(fitted,fitSortingStudent(examples.map(({x,label})=>({x,label}))));
 const inverted=fitSortingStudent(examples.map(({x,label})=>({x,label:label===1?0:1})));
 assert.ok(Math.abs(inverted.weight+fitted.weight)<1e-10);
 assert.ok(Math.abs(inverted.bias+fitted.bias)<1e-10);
 assert.throws(()=>fitSortingStudent([]));
 assert.throws(()=>fitSortingStudent([{x:NaN,label:0}]));
});
test('same fit procedure separates unfit alternating errors from an imitable shifted cutoff',()=>{
 const experiment=runWeakSupervisionExperiment();
 const scattered=inspectSortingStudent(experiment.students.scattered,'scattered');
 const cutoff=inspectSortingStudent(experiment.students.cutoff,'cutoff');
 const ceiling=inspectSortingStudent(experiment.ceiling,'scattered');
 assert.equal(scattered.studentCorrect,160);assert.equal(scattered.agreement,112);
 assert.equal(cutoff.studentCorrect,110);assert.equal(cutoff.agreement,158);
 assert.equal(ceiling.studentCorrect,160);
 assert.ok(Math.abs(scattered.boundary!)<.001);assert.ok(cutoff.boundary!>.6&&cutoff.boundary!<.65);
 for(const result of [scattered,cutoff,ceiling]){
  assert.ok(result.points.every(p=>Number.isFinite(p.probability)&&p.probability>=0&&p.probability<=1));
  assert.equal(result.studentCorrect,result.points.filter(p=>p.student===p.answer).length);
 }
});
test('optional evidence preserves Table 3 values and source-reported PGR',()=>{
 assert.deepEqual(WEAK_VISION_RESULTS.map(r=>[r.weak,r.student,r.ceiling,r.pgr]),[[56.6,60.7,63.7,57.8],[56.6,64.2,74.9,41.5]]);
 assert.ok(WEAK_VISION_RESULTS[1].student>WEAK_VISION_RESULTS[0].student);
 assert.ok(WEAK_VISION_RESULTS[1].pgr<WEAK_VISION_RESULTS[0].pgr);
});
