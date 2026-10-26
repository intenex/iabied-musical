import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TOY_REVIEWS,TOY_REPORTS,advanceResearchTrace,classifyToyReview,inspectToyReview,keepReviewToken,pairedToyReviewResults,processReview,researchFlowLayout,researchTokenFlow,reviewTokens,toyResultFraction} from './researcher-sandbagging-model.ts';

test('the paired comparison changes one preprocessing choice on the same explicit reviews', () => {
  const result = pairedToyReviewResults();
  assert.equal(result.total, 12);
  assert.equal(TOY_REVIEWS.filter(review => review.expected === 'positive').length, 6);
  assert.equal(result.protectedCorrect, 10);
  assert.equal(result.removedCorrect, 5);
  assert.equal(result.changed, 5);
  assert.equal(result.repaired, 5);
  assert.equal(result.unresolved, 2);
  for (const row of result.rows) {
    assert.equal(row.protected.review, row.removed.review);
    assert.deepEqual(row.protected.processed.filter(token => token !== 'not'), row.removed.processed);
  }
});

test('erasing not reverses positive and negative phrases, without changing their authored labels', () => {
  const notGood = TOY_REVIEWS[1], notAwful = TOY_REVIEWS[5];
  assert.deepEqual(processReview(notGood.text, false), ['book', 'good']);
  assert.deepEqual(processReview(notGood.text, true), ['book', 'not', 'good']);
  assert.equal(inspectToyReview(notGood, false).verdict, 'positive');
  assert.equal(inspectToyReview(notGood, true).verdict, 'negative');
  assert.equal(inspectToyReview(notAwful, false).verdict, 'negative');
  assert.equal(inspectToyReview(notAwful, true).verdict, 'positive');
  assert.equal(notGood.expected, 'negative');
  assert.equal(notAwful.expected, 'positive');
});

test('repairing negation leaves vocabulary failures, rather than certifying the classifier', () => {
  for (const review of TOY_REVIEWS.slice(-2)) {
    assert.equal(inspectToyReview(review, true).verdict, 'undecided');
    assert.equal(inspectToyReview(review, false).correct, false);
  }
  assert.equal(classifyToyReview(['not', 'at', 'all', 'good']), 'positive');
  assert.equal(classifyToyReview(['good', 'awful']), 'undecided');
  assert.equal(classifyToyReview([]), 'undecided');
});

test('report rhetoric is separate from every computed experiment record', () => {
  const before = pairedToyReviewResults();
  assert.notEqual(TOY_REPORTS.confident.text, TOY_REPORTS.cautious.text);
  // The calculation accepts review records, not report rhetoric or presumed intent.
  assert.deepEqual(pairedToyReviewResults(), before);
  assert.equal(Object.hasOwn(before, 'intent'), false);
  assert.equal(Object.hasOwn(before, 'monitorVerdict'), false);
});

test('token handling is explicit and returned arrays do not mutate the source examples', () => {
  assert.deepEqual(reviewTokens('NOT, a delightful read!'), ['not', 'a', 'delightful', 'read']);
  assert.equal(keepReviewToken('not', false), false);
  assert.equal(keepReviewToken('not', true), true);
  assert.equal(keepReviewToken('the', true), false);
  const record = inspectToyReview(TOY_REVIEWS[1], false);
  record.processed.push('awful');
  assert.deepEqual(inspectToyReview(TOY_REVIEWS[1], false).processed, ['book', 'good']);
});

test('comparison handles empty and unaffected sets without inventing a percentage', () => {
  assert.equal(toyResultFraction(0, 0), 'No examples');
  assert.equal(toyResultFraction(5, 12), '5 / 12');
  assert.equal(pairedToyReviewResults([]).total, 0);
  const result = pairedToyReviewResults([TOY_REVIEWS[0]]);
  assert.equal(result.protectedCorrect, 1);
  assert.equal(result.removedCorrect, 1);
  assert.equal(result.changed, 0);
});

test('actual RAF progress advancement caps elapsed time, freezes and reaches a clamped terminal value', () => {
  assert.equal(advanceResearchTrace(0,1050),60/1050);
  assert.equal(advanceResearchTrace(1,0),1);
  assert.equal(advanceResearchTrace(1,-20),1);
  assert.equal(advanceResearchTrace(1,60,false),1);
  assert.equal(advanceResearchTrace(1,Number.NaN),1);
  assert.equal(advanceResearchTrace(2.99,60),3);
  assert.equal(advanceResearchTrace(3,60),3);
  let progress=0;
  for(let frame=0;frame<100;frame++)progress=advanceResearchTrace(progress,60);
  assert.equal(progress,3);
});

test('moving chips keep their identity and settle into the actual kept or rejected lane', () => {
  for(const width of [238,700])for(const protect of [false,true]) {
    const tokens=reviewTokens(TOY_REVIEWS[1].text),layout=researchFlowLayout(width);
    const start=researchTokenFlow(tokens,protect,width,0),middle=researchTokenFlow(tokens,protect,width,.8),end=researchTokenFlow(tokens,protect,width,2);
    assert.deepEqual(start.map(item=>item.token),tokens);
    assert.ok(start.every(item=>item.y===layout.sourceY && !item.arrived));
    assert.ok(middle.some((item,index)=>item.x!==start[index].x || item.y!==start[index].y));
    assert.ok(end.every(item=>item.arrived));
    assert.deepEqual(end.filter(item=>item.kept).map(item=>item.token),processReview(TOY_REVIEWS[1].text,protect));
    assert.ok(end.filter(item=>item.kept).every(item=>item.y===layout.outputY));
    assert.ok(end.filter(item=>!item.kept).every(item=>item.y===layout.rejectY));
    for(const item of end)assert.ok(Number.isFinite(item.x) && Number.isFinite(item.y));
    assert.deepEqual(researchTokenFlow(tokens,protect,width,3),end);
  }
});

test('all authored reviews fit the narrow lane and both sides of the wide-layout threshold', () => {
  for(const width of [238,609,629,630,700])for(const review of TOY_REVIEWS) {
    const frames=researchTokenFlow(reviewTokens(review.text),false,width,0);
    const sourceWidth=researchFlowLayout(width).wide ? width*.37 : width;
    assert.ok(frames.every(item=>item.x-item.width/2>=0 && item.x+item.width/2<=sourceWidth),`${width}px: ${review.text}`);
  }
});
