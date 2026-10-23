import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAttempt, blankLearning, isRegisteredChallenge, LEARNING_TOPICS } from './learning-model.ts';
import { JOURNEYS } from './journey-model.ts';
import { practiceTrailSuggestions } from './practice-trail-model.ts';

test('a real correct proxy answer suggests the next calculation without creating a record', () => {
  const data = applyAttempt(blankLearning(), { challengeId:'drill-proxy', topic:'incentives', correct:true }, 10);
  const before = JSON.stringify(data);
  const suggestions = practiceTrailSuggestions(data, []);
  assert.equal(suggestions[0].journey.id, 'first-steps');
  assert.equal(suggestions[0].target.id, 'neuron');
  assert.equal(suggestions[0].retry, false);
  assert.ok(suggestions.some(item => item.journey.id === 'decisions'));
  assert.equal(JSON.stringify(data), before);
});

test('an unsolved recent prediction offers its own example, even if another question at that stop is correct', () => {
  let data = applyAttempt(blankLearning(), { challengeId:'experiment-wish-proxy', topic:'incentives', correct:true }, 10);
  data = applyAttempt(data, { challengeId:'drill-proxy', topic:'incentives', correct:false }, 20);
  for (const suggestion of practiceTrailSuggestions(data, ['wish'])) {
    assert.equal(suggestion.target.id, 'wish');
    assert.equal(suggestion.retry, true);
    assert.equal(suggestion.allAnswered, false);
  }
});

test('a later attempted question is offered for another try rather than silently skipped', () => {
  let data = applyAttempt(blankLearning(), { challengeId:'neural-concept-neuron', topic:'signals', correct:false }, 10);
  data = applyAttempt(data, { challengeId:'drill-proxy', topic:'incentives', correct:true }, 20);
  const suggestion = practiceTrailSuggestions(data, [])[0];
  assert.equal(suggestion.target.id, 'neuron');
  assert.equal(suggestion.retry, true);
});

test('empty, unrelated latest, unknown and mismatched records do not infer a path from older activity', () => {
  assert.deepEqual(practiceTrailSuggestions(blankLearning(), []), []);
  let data = applyAttempt(blankLearning(), { challengeId:'drill-proxy', topic:'incentives', correct:true }, 10);
  data = applyAttempt(data, { challengeId:'drill-data', topic:'learning', correct:true }, 20);
  assert.deepEqual(practiceTrailSuggestions(data, []), []);
  for (const record of [{id:'unknown',topic:'incentives' as const}, {id:'drill-proxy',topic:'signals' as const}]) {
    assert.deepEqual(practiceTrailSuggestions({version:1,records:[{...record,attempts:1,firstCorrect:true,solvedAt:20,lastAttemptAt:20}]}, []), []);
  }
});

test('every answered stop offers an honest revisit; explored or unsolved stops still have work to try', () => {
  let data = blankLearning();
  const journey = JOURNEYS[0];
  for (const [index, stop] of journey.stops.entries()) {
    const id = stop.attemptIds[0];
    const topic = LEARNING_TOPICS.find(topic => isRegisteredChallenge(id, topic.id))!.id;
    data = applyAttempt(data, {challengeId:id,topic,correct:true}, index);
  }
  const suggestion = practiceTrailSuggestions(data, []).find(item => item.journey.id === journey.id)!;
  assert.equal(suggestion.allAnswered, true);
  assert.equal(suggestion.target.id, 'generalization');
  assert.equal(suggestion.retry, false);
});
