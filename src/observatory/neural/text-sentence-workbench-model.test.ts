import test from 'node:test';
import assert from 'node:assert/strict';
import { createTextTraining, MAX_GENERATED_TOKENS, TEXT_END, TEXT_START, TEXT_TRAINING_EXAMPLES, TEXT_VOCAB, textContext, textForward, trainTextUpdates } from './text-loop-model.ts';
import { nextTextDraw, textTokenPick } from './text-token-picker-model.ts';
import { commitTextWriting, createTextWriting, textFrameContextFromTape, textFrameInputPositions, textFrameTokenRole, textStartPadding, textTeachingFrame, textWritingFrame, type TextWriting } from './text-sentence-workbench-model.ts';

function drawFor(writing: TextWriting, token: number) {
  const interval = textTokenPick(writing.model, writing.tokens, 'sample', .5).intervals.find(row => row.token === token)!;
  return (interval.lower + interval.upper) / 2;
}

test('every authored teaching position displays its actual target and exactly the two supplied IDs', () => {
  TEXT_TRAINING_EXAMPLES.forEach((example, index) => {
    const frame = textTeachingFrame(index);
    assert.deepEqual(frame.context, example.context);
    assert.deepEqual(textFrameContextFromTape(frame), example.context);
    assert.equal(frame.tokens[frame.position], example.target);
    assert.equal(frame.target, example.target);
    assert.equal(textFrameTokenRole(frame, frame.position), 'target');
    textFrameInputPositions(frame).forEach(position => assert.equal(textFrameTokenRole(frame, position), 'input'));
    assert.equal(textFrameTokenRole(frame, frame.position - 3), 'outside');
    assert.equal(textFrameTokenRole(frame, frame.position + 1), 'outside');
  });
  assert.deepEqual(textStartPadding(textTeachingFrame(0)), [TEXT_START, TEXT_START]);
  assert.deepEqual(textStartPadding(textTeachingFrame(1)), [TEXT_START]);
  assert.deepEqual(textStartPadding(textTeachingFrame(2)), []);
  assert.throws(() => textTeachingFrame(-1), /actual training target/);
});

test('committing a word stores the actual seeded or controlled choice once and preserves frozen weights', () => {
  const trained = trainTextUpdates(createTextTraining(), 80);
  const original = JSON.stringify(trained.model);
  const writing = createTextWriting(trained.model, trained.updates, 'the red');
  const seeded = nextTextDraw(writing.seed);
  const expected = textTokenPick(writing.model, writing.tokens, 'sample', seeded.draw);
  const first = commitTextWriting(writing, 'sample');
  assert.deepEqual(first.steps[0], { context: expected.context, token: expected.token, probability: expected.probability, probabilities: expected.probabilities, draw: expected.draw, mode: expected.mode, position: writing.tokens.length });
  assert.equal(first.seed, seeded.seed);
  assert.equal(writing.added, 0);
  assert.deepEqual(writing.steps, []);
  assert.equal(JSON.stringify(first.model), original);
  assert.notEqual(first.model, trained.model);
  assert.notEqual(first.model.embedding[0], trained.model.embedding[0]);
  const draw = drawFor(first, TEXT_VOCAB.indexOf('opens'));
  const second = commitTextWriting(first, 'sample', draw);
  assert.equal(second.steps[1].token, TEXT_VOCAB.indexOf('opens'));
  assert.equal(second.steps[1].draw, draw);
  assert.deepEqual(second.steps[1].context, textContext(first.tokens));
  assert.equal(JSON.stringify(trained.model), original);
  assert.deepEqual(second.steps[0], first.steps[0]);
});

test('historical inspection reuses the recorded draw and distribution and cannot move or resample the continuation', () => {
  const trained = trainTextUpdates(createTextTraining(), 80);
  let writing = createTextWriting(trained.model, trained.updates, 'the red');
  for (const token of ['key', 'opens', 'the', 'door'] as const) writing = commitTextWriting(writing, 'sample', drawFor(writing, TEXT_VOCAB.indexOf(token)));
  const before = JSON.stringify(writing);
  const nextPick = textTokenPick(writing.model, writing.tokens, 'sample', .73);
  for (let index = 0; index < writing.steps.length; index++) {
    const view = textWritingFrame(writing, nextPick, index), step = writing.steps[index];
    assert.equal(view.kind, 'recorded');
    assert.equal(view.position, step.position);
    assert.deepEqual(view.context, step.context);
    assert.deepEqual(view.context, textFrameContextFromTape(view));
    assert.equal(view.target, step.token);
    assert.equal(view.probability, step.probability);
    assert.deepEqual(view.probabilities, step.probabilities);
    assert.equal(view.draw, step.draw);
    assert.equal(view.pickMode, step.mode);
    view.context[0] = TEXT_END;
    view.probabilities![1] = -100;
  }
  assert.equal(JSON.stringify(writing), before);
  const live = textWritingFrame(writing, nextPick, null);
  assert.equal(live.kind, 'next');
  assert.deepEqual(live.context, textContext(writing.tokens));
  assert.equal(live.position, writing.tokens.length);
  assert.equal(live.target, nextPick.token);
  const expected = textTokenPick(writing.model, writing.tokens, 'sample', nextTextDraw(writing.seed).draw);
  const continued = commitTextWriting(writing, 'sample');
  assert.equal(continued.steps.at(-1)!.token, expected.token);
  assert.equal(continued.steps.at(-1)!.draw, expected.draw);
  assert.throws(() => textWritingFrame(writing, nextPick, 99), /actual committed word/);
});

test('the period is a normal token, the end marker stops, and the 24-word safety limit is unchanged', () => {
  const { model } = trainTextUpdates(createTextTraining(), 80);
  let writing = createTextWriting(model, 80, 'the red');
  writing = commitTextWriting(writing, 'sample', drawFor(writing, TEXT_VOCAB.indexOf('.')));
  assert.equal(writing.tokens.at(-1), TEXT_VOCAB.indexOf('.'));
  const beforeEnd = writing;
  writing = commitTextWriting(writing, 'sample', drawFor(writing, TEXT_END));
  assert.equal(writing.added, beforeEnd.added + 1);
  assert.equal(writing.tokens.at(-1), TEXT_END);
  assert.equal(commitTextWriting(writing, 'likely'), writing);
  const ignoredPreview = textTokenPick(writing.model, writing.tokens.slice(0, -1), 'likely', .5);
  const stopped = textWritingFrame(writing, ignoredPreview, null);
  assert.equal(stopped.kind, 'ended');
  assert.equal(stopped.target, TEXT_END);
  assert.equal(stopped.probability, writing.steps.at(-1)!.probability);
  assert.deepEqual(stopped.context, textContext(beforeEnd.tokens));
  let capped = createTextWriting(model, 80, 'the red');
  for (let index = 0; index < MAX_GENERATED_TOKENS; index++) capped = commitTextWriting(capped, 'sample', drawFor(capped, TEXT_VOCAB.indexOf('the')));
  assert.equal(capped.added, 24);
  assert.equal(capped.steps.length, 24);
  assert.equal(commitTextWriting(capped, 'sample', 0), capped);
  const limitFrame = textWritingFrame(capped, textTokenPick(capped.model, capped.tokens, 'likely', .5), null);
  assert.equal(limitFrame.kind, 'limited');
  assert.equal(limitFrame.target, capped.steps.at(-1)!.token);
  assert.deepEqual(limitFrame.context, capped.steps.at(-1)!.context);
  assert.deepEqual(textForward(model, textContext(capped.tokens)).probabilities, textForward(capped.model, textContext(capped.tokens)).probabilities);
});
