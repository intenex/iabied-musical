import test from 'node:test';
import assert from 'node:assert/strict';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';
import { LEARNING_DRILLS, RESEARCH_CHALLENGES, LEARNING_TOPICS, applyAttempt, blankLearning, isRegisteredChallenge, type LearningData } from './learning-model.ts';
import { getStudy } from './research/index.ts';
import { NEURAL_CONCEPT_CHECKS } from './neural-concept-checks.ts';
import { getJourney, JOURNEYS, journeyActivity, journeyArrival, stopEvidence } from './journey-model.ts';

test('five focused trails link all ten neural chapters and keep every destination real', () => {
  assert.equal(JOURNEYS.length, 5);
  assert.equal(new Set(JOURNEYS.map(path => path.id)).size, JOURNEYS.length);
  const neural = new Set<string>();
  const knownRooms = new Set(['wish', 'deployment', 'mirror', 'treaty', 'court', 'future']);
  for (const path of JOURNEYS) {
    assert.equal(path.stops.length, 5);
    assert.equal(new Set(path.stops.map(stop => stop.id)).size, path.stops.length);
    assert.equal(new Set(path.stops.flatMap(stop => stop.attemptIds)).size, path.stops.flatMap(stop => stop.attemptIds).length, `${path.id}: one attempt does not create several markers in the same trail`);
    for (const stop of path.stops) {
      assert.ok(stop.explanation.length > 60);
      assert.ok(stop.boundary.length > 50);
      for (const id of stop.sourceIds) assert.ok(getStudy(id), `${stop.id}: source ${id}`);
      for (const id of stop.attemptIds) assert.ok(LEARNING_TOPICS.some(topic => isRegisteredChallenge(id, topic.id)), `${stop.id}: real attempt ${id}`);
      if (stop.challengeId) {
        assert.ok([...LEARNING_DRILLS, ...RESEARCH_CHALLENGES].some(item => item.id === stop.challengeId), `${stop.id}: available checkpoint`);
        assert.ok(stop.attemptIds.includes(stop.challengeId), `${stop.id}: inline checkpoint updates this stop`);
      }
      for (const href of [stop.href, stop.objection.href, stop.prerequisite?.href].filter((value): value is string => !!value)) {
        const [section, id] = href.slice(2).split('/');
        if (section === 'learn') neural.add(id);
        else if (section === 'map') assert.ok(ARGUMENT_CLAIMS.some(claim => claim.id === id), href);
        else if (section === 'objections') assert.ok(OBJECTIONS.some(objection => objection.id === id), href);
        else if (section === 'research') assert.ok(getStudy(id), href);
        else if (section === 'journey') assert.ok(JOURNEYS.some(journey => journey.id === id), href);
        else assert.ok(knownRooms.has(section), href);
      }
    }
  }
  assert.deepEqual([...neural].sort(), ['neuron', 'network', 'training', 'generalization', 'text-loop', 'attention', 'transformer', 'superposition', 'dictionary', 'interventions'].sort());
});

test('visits, unrelated answers, unknown IDs and unrelated room completions add no marker', () => {
  const journey = JOURNEYS[0];
  const unknown: LearningData = { version: 1, records: [{ id: 'invented', topic: 'incentives', attempts: 1, firstCorrect: true, solvedAt: 1, lastAttemptAt: 1 }] };
  assert.equal(journeyActivity(journey, unknown, ['invented', 'treaty']).recorded, 0);
  const unrelated = applyAttempt(blankLearning(), { challengeId: 'drill-monitor', topic: 'control', correct: true }, 1);
  assert.equal(journeyActivity(journey, unrelated, []).recorded, 0);
  assert.equal(journeyActivity(journey, blankLearning(), []).nextIndex, 0);
});

test('exploration, attempts and a correct answer remain different descriptive states', () => {
  const journey = JOURNEYS[0];
  const stop = journey.stops[0];
  assert.equal(stopEvidence(stop, blankLearning(), []).status, 'unrecorded');
  assert.equal(stopEvidence(stop, blankLearning(), ['wish']).status, 'explored');
  const attempt = applyAttempt(blankLearning(), { challengeId: 'experiment-wish-proxy', topic: 'incentives', correct: false }, 0);
  assert.equal(stopEvidence(stop, attempt, ['wish']).status, 'attempted');
  const answered = applyAttempt(attempt, { challengeId: 'experiment-wish-proxy', topic: 'incentives', correct: true, practice: true }, 1);
  assert.equal(stopEvidence(stop, answered, []).status, 'answered');
  assert.equal(journeyActivity(journey, answered, []).recorded, 1);
  assert.equal(journeyActivity(journey, answered, []).nextIndex, 1);
  const zero = applyAttempt(blankLearning(), { challengeId: 'experiment-wish-proxy', topic: 'incentives', correct: true }, 0);
  assert.equal(stopEvidence(stop, zero, []).status, 'answered', 'a success at timestamp zero remains real evidence');
});

test('mismatched imported topics do not create apparent progress, and all-recorded trails have no invented next stop', () => {
  const journey = JOURNEYS[0];
  const mismatched: LearningData = { version: 1, records: [{ id: 'experiment-wish-proxy', topic: 'signals', attempts: 1, firstCorrect: true, solvedAt: 1, lastAttemptAt: 1 }] };
  assert.equal(journeyActivity(journey, mismatched, []).recorded, 0);
  let data = blankLearning();
  for (const stop of journey.stops) {
    const id = stop.attemptIds[0];
    const topic = LEARNING_TOPICS.find(item => isRegisteredChallenge(id, item.id))!;
    data = applyAttempt(data, { challengeId: id, topic: topic.id, correct: true }, 1);
  }
  assert.equal(journeyActivity(journey, data, []).recorded, 5);
  assert.equal(journeyActivity(journey, data, []).nextIndex, -1);
  assert.equal(getJourney('missing').id, 'first-steps');
});


test('beginner and original neural checks each mark only their matching trail stop', () => {
  for (const journey of JOURNEYS) {
    for (const stop of journey.stops.filter(item => item.href.startsWith('#/learn/'))) {
      const chapter = stop.href.slice('#/learn/'.length);
      const concept = NEURAL_CONCEPT_CHECKS[chapter];
      assert.ok(concept, `${chapter}: real beginner question`);
      for (const id of [concept.id, `neural-${chapter}`]) {
        const attempted = applyAttempt(blankLearning(), {challengeId:id, topic:concept.topic, correct:false}, 1);
        assert.equal(stopEvidence(stop, attempted, []).status, 'attempted', `${id}: attempt is visible`);
        const answered = applyAttempt(attempted, {challengeId:id, topic:concept.topic, correct:true, practice:true}, 2);
        assert.equal(stopEvidence(stop, answered, []).status, 'answered', `${id}: corrected answer is visible`);
        assert.equal(journeyActivity(journey, answered, []).recorded, 1, `${id}: no other stop gains a marker`);
      }
      const both = [concept.id, `neural-${chapter}`].reduce((data, id) =>
        applyAttempt(data, {challengeId:id, topic:concept.topic, correct:true}, 1), blankLearning());
      assert.equal(journeyActivity(journey, both, []).recorded, 1, `${chapter}: two questions remain one stop`);
    }
  }
});


test('one arrival selection follows the first unrecorded question and preserves explicit unfinished returns', () => {
  const journey = JOURNEYS[0];
  const activity = journeyActivity(journey, blankLearning(), []);
  assert.deepEqual(journeyArrival(journey, activity), { index: 0, advancedFrom: undefined });
  assert.deepEqual(journeyArrival(journey, activity, 'training'), { index: 3, advancedFrom: undefined });
  assert.deepEqual(journeyArrival(journey, activity, 'unknown'), { index: 0, advancedFrom: undefined });
  const attempted = applyAttempt(blankLearning(), {challengeId:'experiment-wish-proxy',topic:'incentives',correct:false}, 1);
  const triedActivity = journeyActivity(journey, attempted, []);
  assert.equal(journeyArrival(journey, triedActivity, 'wish').index, 0, 'an attempted answer stays available to revisit');
  assert.equal(journeyArrival(journey, triedActivity).index, 1, 'a fresh trail entry finds the first question with no activity');
  assert.equal(journeyArrival(journey, journeyActivity(journey, blankLearning(), ['wish']), 'wish').index, 0, 'room activity alone never announces a correct answer');
});

test('an answered return advances the question and its primary action together, without manufacturing completion', () => {
  const journey = JOURNEYS[0];
  const data = applyAttempt(blankLearning(), {challengeId:'experiment-wish-proxy',topic:'incentives',correct:true}, 1);
  const activity = journeyActivity(journey, data, []);
  const arrival = journeyArrival(journey, activity, 'wish');
  assert.equal(arrival.index, 1);
  assert.equal(arrival.advancedFrom?.id, 'wish');
  assert.equal(journey.stops[arrival.index].question, 'What is inside a neuron?');
  assert.equal(journey.stops[arrival.index].href, '#/learn/neuron');
  assert.equal(activity.recorded, 1, 'the next stop gets no visit credit');
  let all = blankLearning();
  for (const stop of journey.stops) {
    const id = stop.attemptIds[0];
    const topic = LEARNING_TOPICS.find(item => isRegisteredChallenge(id, item.id))!;
    all = applyAttempt(all, {challengeId:id,topic:topic.id,correct:true}, 1);
  }
  const completeActivity = journeyActivity(journey, all, []);
  assert.deepEqual(journeyArrival(journey, completeActivity, 'training'), {index:3,advancedFrom:undefined}, 'all recorded questions remain open, with no invented next question');
});
