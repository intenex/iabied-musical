import assert from 'node:assert/strict';
import test from 'node:test';
import { CHALLENGE_METADATA, getChallengeMetadata, practiceReceipts } from './challenge-metadata.ts';
import { RECEIPT_QUESTION_IDS, isReceiptQuestionId } from './receipt-question-ids.ts';
import { applyAttempt, blankLearning, isRegisteredChallenge, LEARNING_DRILLS, LEARNING_TOPICS, parseLearning, RESEARCH_CHALLENGES, RETEST_DELAY_MS, type LearningRecord } from './learning-model.ts';
import { NEURAL_CONCEPT_CHECKS } from './neural-concept-checks.ts';
import { parseRoute } from './routing.ts';

test('every authored receipt has one lightweight routing ID, a registered topic and a safe matching destination', () => {
  assert.equal(new Set(CHALLENGE_METADATA.map(item => item.id)).size, CHALLENGE_METADATA.length);
  assert.equal(new Set(RECEIPT_QUESTION_IDS).size, RECEIPT_QUESTION_IDS.length);
  assert.deepEqual([...RECEIPT_QUESTION_IDS].sort(), CHALLENGE_METADATA.map(item => item.id).sort());
  for (const item of CHALLENGE_METADATA) {
    assert.ok(isRegisteredChallenge(item.id, item.topic), `${item.id}: registered topic`);
    assert.ok(item.title.length > 6 && item.distinction.length > 25);
    assert.match(item.href, /^#\/(progress|research|learn|wish|deployment|mirror|treaty|court|future|map)(\/|\?)/);
    const route = parseRoute(item.href);
    assert.notEqual(route.section, 'home');
    assert.equal(item.href.startsWith('#/progress/') ? route.id : new URLSearchParams(item.href.split('?')[1]).get('question'), item.id);
    assert.ok(isReceiptQuestionId(item.id));
    assert.equal(getChallengeMetadata(item.id, item.topic)?.id, item.id);
    const otherTopic = LEARNING_TOPICS.find(topic => topic.id !== item.topic)!.id;
    assert.equal(getChallengeMetadata(item.id, otherTopic), undefined);
  }
});

test('all current drills, research and introductory workshop questions have authored metadata', () => {
  for (const challenge of [...LEARNING_DRILLS, ...RESEARCH_CHALLENGES, ...Object.values(NEURAL_CONCEPT_CHECKS)]) {
    assert.ok(getChallengeMetadata(challenge.id, challenge.topic), challenge.id);
  }
  assert.equal(getChallengeMetadata('experiment-wish-proxy')?.title, 'Delivery: did the parcel arrive?');
});

test('receipt sorting and retries preserve first outcome/confidence and the v1 storage fields', () => {
  let data = applyAttempt(blankLearning(), {challengeId:'experiment-wish-proxy', topic:'incentives', correct:false, confidence:'unsure'}, 100);
  data = applyAttempt(data, {challengeId:'experiment-wish-proxy', topic:'incentives', correct:true, confidence:'confident', practice:true}, 200);
  data = applyAttempt(data, {challengeId:'drill-gradient', topic:'learning', correct:true, confidence:'guess'}, 300);
  data = applyAttempt(data, {challengeId:'experiment-wish-proxy', topic:'incentives', correct:true, confidence:'confident'}, RETEST_DELAY_MS + 201);
  const before = JSON.stringify(data);
  const receipts = practiceReceipts(data.records);
  assert.equal(JSON.stringify(data), before, 'rendering does not reorder or change the log');
  const recent = receipts[0];
  assert.equal(recent.record.id, 'experiment-wish-proxy');
  assert.equal(recent.record.firstCorrect, false);
  assert.equal(recent.record.firstConfidence, 'unsure');
  assert.equal(recent.record.attempts, 3);
  assert.equal(recent.record.solvedAt, 200);
  assert.equal(recent.record.retestedAt, RETEST_DELAY_MS + 201);
  assert.deepEqual(JSON.parse(JSON.stringify(parseLearning(before))), JSON.parse(before), 'existing stored data needs no migration');
  assert.equal('answer' in recent.record, false);
  assert.equal('configuration' in recent.record, false);
  assert.equal('lastCorrect' in recent.record, false);
});

test('unknown or topic-mismatched records remain plain evidence with no constructed URL', () => {
  const future: LearningRecord = {id:'future-question', topic:'signals', attempts:1, firstCorrect:false, lastAttemptAt:10};
  const mismatch: LearningRecord = {...future, id:'experiment-wish-proxy'};
  for (const item of practiceReceipts([future, mismatch])) assert.equal(item.metadata, undefined);
  for (const id of [undefined, '', 'future-question', 'javascript:alert(1)', '../../wish', 'neural-concept-made-up', '__proto__']) {
    assert.equal(isReceiptQuestionId(id), false);
    if (id !== undefined) assert.equal(getChallengeMetadata(id), undefined);
  }
});
