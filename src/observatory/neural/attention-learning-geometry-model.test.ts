import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENTION_HELD_OUT_EXAMPLES, ATTENTION_TRAINING_EXAMPLES, applyLearnedAttentionGradient, createAttentionTraining, learnedAttentionForward, learnedAttentionGradient, trainAttentionUpdates } from './learned-attention-model.ts';
import { attentionKeyProjection, attentionLearningExtent, captureAttentionLearningBatch } from './attention-learning-geometry-model.ts';

const close = (a: number, b: number, tolerance = 1e-11) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≈ ${b}`);

test('recorded frames are exact consecutive full-batch updates and preserve the original model', () => {
  const initial = createAttentionTraining(), original = JSON.stringify(initial);
  const captured = captureAttentionLearningBatch(initial, 40), batch = captured.batch!;
  assert.equal(JSON.stringify(initial), original);
  assert.equal(batch.from, 0); assert.equal(batch.to, 40); assert.equal(batch.frames.length, 41);
  assert.deepEqual(captured.training.model, trainAttentionUpdates(initial, 40).model);
  assert.equal(batch.frames[0].model, initial.model);
  assert.equal(batch.frames.at(-1)!.model, captured.training.model);
  batch.frames.slice(1).forEach((frame, index) => {
    assert.equal(frame.update, index + 1);
    const previous = batch.frames[index].model;
    assert.deepEqual(frame.model, applyLearnedAttentionGradient(previous, learnedAttentionGradient(previous, ATTENTION_TRAINING_EXAMPLES)));
  });
  // Later training creates fresh matrices; it cannot alter a saved recording.
  const saved = JSON.stringify(batch);
  captureAttentionLearningBatch(captured.training, 4);
  assert.equal(JSON.stringify(batch), saved);
});

test('recording is bounded, handles the final update and supplies no fabricated update for invalid counts', () => {
  const start = createAttentionTraining();
  assert.equal(captureAttentionLearningBatch(start, 500).batch!.frames.length, 41);
  for (const count of [0, -4, NaN, Infinity]) {
    const result = captureAttentionLearningBatch(start, count);
    assert.equal(result.training, start); assert.equal(result.batch, undefined);
  }
  const late = trainAttentionUpdates(start, 399), final = captureAttentionLearningBatch(late, 40);
  assert.deepEqual(final.batch!.frames.map(frame => frame.update), [399, 400]);
  assert.equal(captureAttentionLearningBatch(final.training, 1).batch, undefined);
});

test('geometric score equals the actual QK calculation for every source and recorded update', () => {
  const frames = captureAttentionLearningBatch(createAttentionTraining(), 40).batch!.frames;
  const scene = ATTENTION_HELD_OUT_EXAMPLES[1];
  for (const frame of frames) {
    const trace = learnedAttentionForward(frame.model, scene);
    trace.keys.forEach((key, slot) => {
      const projection = attentionKeyProjection(trace.query, key);
      close(projection.score, trace.scores[slot]);
      close(Math.hypot(...trace.query) * projection.length / Math.sqrt(2), trace.scores[slot]);
      // The omitted component is perpendicular to the question direction.
      close(trace.query.reduce((sum, value, i) => sum + value * (key[i] - projection.point[i]), 0), 0);
    });
  }
});

test('signed projection handles opposing keys and zero query without NaN', () => {
  const opposing = attentionKeyProjection([3, 4], [-6, -8]);
  close(opposing.length, -10); assert.deepEqual(opposing.point, [-6, -8]);
  close(opposing.score, -50 / Math.sqrt(2));
  assert.deepEqual(attentionKeyProjection([0, 0], [4, 8]), { dot: 0, length: 0, point: [0, 0], score: 0 });
});

test('one shared scale contains all query/key endpoints and projections throughout a recording', () => {
  const frames = captureAttentionLearningBatch(createAttentionTraining(), 40).batch!.frames;
  for (const scene of ATTENTION_HELD_OUT_EXAMPLES) {
    const keys = scene.tokens.map(token => token.key), extent = attentionLearningExtent(frames, scene.query, keys);
    assert.ok(Number.isFinite(extent) && extent >= .5);
    frames.forEach(frame => {
      const q = frame.model.query[scene.query];
      for (const vector of [q, ...keys.flatMap(key => [frame.model.key[key], attentionKeyProjection(q, frame.model.key[key]).point])]) assert.ok(vector.every(value => Math.abs(value) < extent));
    });
  }
});
