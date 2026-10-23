import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEYS } from './journey-model.ts';
import { applyAttempt, blankLearning, isRegisteredChallenge, LEARNING_TOPICS } from './learning-model.ts';
import { chooseFinderStop, chooseFinderTrail, createFinderSelection, finderPreview } from './journey-finder-model.ts';
import { parseRoute } from './routing.ts';

test('all five explicit choices expose every real stop and launch with its own trail context', () => {
  const data = blankLearning();
  let selection = createFinderSelection('first-steps', data, []);
  for (const journey of JOURNEYS) {
    selection = chooseFinderTrail(selection, journey.id, data, []);
    assert.equal(finderPreview(selection, data, []).journey.id, journey.id);
    for (const stop of journey.stops) {
      selection = chooseFinderStop(selection, stop.id);
      const preview = finderPreview(selection, data, []);
      assert.equal(preview.stop.id, stop.id);
      assert.deepEqual(parseRoute(preview.href), { ...parseRoute(stop.href), journey: journey.id, stop: stop.id });
      assert.equal(preview.evidence.status, 'unrecorded');
    }
  }
  assert.deepEqual(data, blankLearning(), 'previewing and navigation do not write learning activity');
});

test('activity chooses the first unrecorded stop only inside the explicitly chosen trail', () => {
  const data = applyAttempt(blankLearning(), { challengeId: 'experiment-wish-proxy', topic: 'incentives', correct: true }, 0);
  const snapshot = JSON.stringify(data);
  const selection = createFinderSelection('first-steps', data, []);
  const preview = finderPreview(selection, data, []);
  assert.equal(preview.stop.id, 'neuron');
  assert.equal(preview.activity.recorded, 1);
  assert.equal(preview.evidence.status, 'unrecorded');
  const skeptical = chooseFinderTrail(selection, 'evidence-and-doubt', data, []);
  assert.equal(skeptical.trailId, 'evidence-and-doubt');
  assert.equal(finderPreview(skeptical, data, []).index, 0);
  assert.equal(JSON.stringify(data), snapshot);
  assert.equal(createFinderSelection('first-steps', blankLearning(), ['wish']).stopIds['first-steps'], 'neuron', 'notebook exploration is descriptive existing activity');
});

test('switching trails remembers each deliberate stop choice, including a previously answered stop', () => {
  const data = applyAttempt(blankLearning(), { challengeId: 'experiment-wish-proxy', topic: 'incentives', correct: true }, 0);
  let selection = chooseFinderStop(createFinderSelection('first-steps', data, []), 'wish');
  selection = chooseFinderTrail(selection, 'inside-networks', data, []);
  selection = chooseFinderStop(selection, 'interventions');
  selection = chooseFinderTrail(selection, 'first-steps', data, []);
  assert.equal(finderPreview(selection, data, []).stop.id, 'wish');
  assert.equal(finderPreview(selection, data, []).evidence.status, 'answered');
  selection = chooseFinderTrail(selection, 'inside-networks', data, []);
  assert.equal(finderPreview(selection, data, []).stop.id, 'interventions');
  assert.equal(chooseFinderTrail(selection, 'invented', data, []), selection);
  assert.equal(chooseFinderStop(selection, 'not-a-stop'), selection);
  assert.equal(chooseFinderStop(selection, 'wish'), selection, 'a stop from another trail cannot replace the chosen trail');
});

test('all-recorded trails remain revisitable without inventing a next stop or mastery claim', () => {
  for (const journey of JOURNEYS) {
    let data = blankLearning();
    for (const stop of journey.stops) {
      const challengeId = stop.attemptIds[0];
      const topic = LEARNING_TOPICS.find(item => isRegisteredChallenge(challengeId, item.id))!;
      data = applyAttempt(data, { challengeId, topic: topic.id, correct: true }, 1);
    }
    const preview = finderPreview(createFinderSelection(journey.id, data, []), data, []);
    assert.equal(preview.activity.nextIndex, -1);
    assert.equal(preview.activity.recorded, 5);
    assert.equal(preview.stop.id, journey.stops[0].id);
    assert.equal(preview.evidence.label, 'Related question answered correctly');
    assert.equal(parseRoute(preview.href).stop, journey.stops[0].id);
  }
});
