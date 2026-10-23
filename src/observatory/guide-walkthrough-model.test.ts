import test from 'node:test';
import assert from 'node:assert/strict';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';
import { LEARNING_QUESTIONS } from './learning-questions.ts';
import { getStudy } from './research/index.ts';
import { preparedLearningQuestion, NEURAL_WALKTHROUGH_CONTEXTS, WALKTHROUGH_APPROACHES, WALKTHROUGH_DESTINATIONS, WALKTHROUGH_STARTERS, walkthroughContext, walkthroughIndex, walkthroughSteps, walkthroughLiveClaim } from './guide-walkthrough-model.ts';

test('every incoming argument retains its actual authored content and has a real next destination', () => {
  assert.deepEqual(Object.keys(WALKTHROUGH_DESTINATIONS).sort(), ARGUMENT_CLAIMS.map(claim => claim.id).sort());
  const rooms = new Set(['wish', 'deployment', 'mirror', 'treaty', 'court']);
  const chapters = new Set(Object.values(NEURAL_WALKTHROUGH_CONTEXTS).map(context => context.chapter));
  for (const claim of ARGUMENT_CLAIMS) {
    assert.equal(walkthroughContext(claim.id).claim, claim, 'the walkthrough reads the original shared record');
    assert.ok(claim.premises.length > 0);
    assert.ok(claim.challenge && claim.uncertainty && claim.evidenceWouldChange);
    for (const source of claim.sources) assert.equal(new URL(source.url).protocol, 'https:');
    const href = WALKTHROUGH_DESTINATIONS[claim.id].href;
    const [section, id] = href.slice(2).split('/');
    if (section === 'research') assert.ok(!id || getStudy(id), href);
    else if (section === 'objections') assert.ok(OBJECTIONS.some(objection => objection.id === id), href);
    else if (section === 'learn') assert.ok(chapters.has(id), href);
    else assert.ok(rooms.has(section), href);
  }
  for (const starter of WALKTHROUGH_STARTERS) assert.ok(walkthroughContext(starter.id).claim);
});

test('every prepared workshop question has an explicit related argument and exact chapter return', () => {
  assert.deepEqual(Object.keys(NEURAL_WALKTHROUGH_CONTEXTS).sort(), Object.keys(LEARNING_QUESTIONS).sort());
  for (const [id, context] of Object.entries(NEURAL_WALKTHROUGH_CONTEXTS)) {
    assert.equal(context.chapter, id.slice('neural-'.length));
    assert.ok(context.label);
    const resolved = walkthroughContext(id);
    assert.equal(resolved.neural, context);
    assert.equal(resolved.claim?.id, id === 'neural-generalization' ? 'generalization' : 'opacity');
    assert.equal(resolved.unknown, false);
    assert.ok(LEARNING_QUESTIONS[id], 'the original question remains available for the live branch');
  }
});

test('generic and unsupported entries do not silently select an irrelevant claim', () => {
  assert.equal(walkthroughContext().claim, undefined);
  assert.equal(walkthroughContext().unknown, false);
  for (const id of ['invented', 'neural-invented', 'toString', '__proto__', 'constructor']) {
    const context = walkthroughContext(id);
    assert.equal(context.claim, undefined, id);
    assert.equal(context.neural, undefined, id);
    assert.equal(context.unknown, true, id);
  }
});

test('each deliberate approach visits all four distinctions once and stops at both ends', () => {
  for (const approach of WALKTHROUGH_APPROACHES) {
    const steps = walkthroughSteps(approach.id);
    assert.equal(steps[0], approach.id === 'explain' ? 'claim' : approach.id);
    assert.deepEqual([...steps].sort(), ['challenge', 'claim', 'evidence', 'premise']);
    let index = 0;
    assert.equal(walkthroughIndex(index, -1), 0);
    const seen = [steps[index]];
    for (let move = 0; move < 3; move++) { index = walkthroughIndex(index, 1); seen.push(steps[index]); }
    assert.equal(index, 3);
    assert.equal(walkthroughIndex(index, 1), 3, 'no automatic restart or completion credit');
    assert.deepEqual(seen, steps);
  }
});


test('explicit live handoff carries an authored choice only while the live draft and context are untouched', () => {
  const untouched = { currentClaim: 'opacity', selectedClaim: 'values', hasConversation: false, draftEdited: false, contextEdited: false };
  assert.equal(walkthroughLiveClaim(untouched), 'values');
  assert.equal(walkthroughLiveClaim({ ...untouched, currentClaim: '' }), 'values', 'a chosen generic starter is carried too');
  for (const guard of ['hasConversation', 'draftEdited', 'contextEdited'] as const) {
    assert.equal(walkthroughLiveClaim({ ...untouched, [guard]: true }), 'opacity', guard);
    assert.equal(walkthroughLiveClaim({ ...untouched, currentClaim: '', [guard]: true }), '', 'keep an intentional let-my-question-lead context');
  }
  assert.equal(walkthroughLiveClaim({ ...untouched, selectedClaim: undefined }), 'opacity');
  assert.equal(walkthroughLiveClaim({ ...untouched, selectedClaim: 'invented' }), 'opacity');
  assert.equal(walkthroughLiveClaim({ ...untouched, currentClaim: '', selectedClaim: undefined }), '', 'a neural bridge is not silently treated as a selected argument');
  assert.equal(walkthroughLiveClaim({ ...untouched, selectedClaim: 'generalization' }), 'generalization');
});


test('prepared questions accept only authored own keys and always return text', () => {
  for (const id of ['toString', 'constructor', '__proto__', 'missing', '', undefined]) assert.equal(preparedLearningQuestion(id), '');
  for (const [id, question] of Object.entries(LEARNING_QUESTIONS)) assert.equal(preparedLearningQuestion(id), question);
});
