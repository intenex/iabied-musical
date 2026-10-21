import test from 'node:test';
import assert from 'node:assert/strict';
import { applyLearnedAttentionGradient, ATTENTION_HELD_OUT_EXAMPLES, ATTENTION_TRAINING_EXAMPLES, cloneLearnedAttentionModel, createAttentionTraining, createLearnedAttentionModel, learnedAttentionForward, learnedAttentionGradient, learnedAttentionMetrics, MAX_ATTENTION_UPDATES, RETRIEVAL_EXAMPLES, trainAttentionUpdates, type RetrievalExample } from './learned-attention-model.ts';

const close = (actual: number, expected: number, tolerance = 1e-11) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);
const example = () => structuredClone(ATTENTION_HELD_OUT_EXAMPLES[1]);

test('the authored binding split is exhaustive and exact examples are disjoint', () => {
  assert.equal(RETRIEVAL_EXAMPLES.length, 432);
  assert.equal(ATTENTION_TRAINING_EXAMPLES.length, 288);
  assert.equal(ATTENTION_HELD_OUT_EXAMPLES.length, 144);
  const signature = (item: RetrievalExample) => JSON.stringify([item.tokens, item.query]);
  const training = new Set(ATTENTION_TRAINING_EXAMPLES.map(signature));
  assert.equal(training.size, 288);
  assert.ok(ATTENTION_HELD_OUT_EXAMPLES.every(item => !training.has(signature(item))));
  assert.ok(ATTENTION_TRAINING_EXAMPLES.every(item => item.split === 'training'));
  assert.ok(ATTENTION_HELD_OUT_EXAMPLES.every(item => item.split === 'held-out'));
});

test('all 16 learned query/key derivatives agree with central finite differences', () => {
  const model = createLearnedAttentionModel(), gradient = learnedAttentionGradient(model, ATTENTION_TRAINING_EXAMPLES);
  const epsilon = 1e-5;
  for (const matrix of ['query', 'key'] as const) model[matrix].forEach((row, i) => row.forEach((value, d) => {
    row[d] = value + epsilon; const plus = learnedAttentionMetrics(model, ATTENTION_TRAINING_EXAMPLES).loss;
    row[d] = value - epsilon; const minus = learnedAttentionMetrics(model, ATTENTION_TRAINING_EXAMPLES).loss;
    row[d] = value;
    close((plus - minus) / (2 * epsilon), gradient[matrix][i][d], 2e-9);
  }));
});

test('the head really learns routing and withheld bindings with immutable bounded updates', () => {
  const start = createAttentionTraining(), snapshot = JSON.stringify(start);
  const learned = trainAttentionUpdates(start, 40);
  assert.equal(JSON.stringify(start), snapshot);
  assert.equal(learned.updates, 40);
  assert.ok(learned.history.at(-1)!.training < start.history[0].training * .1);
  assert.equal(learnedAttentionMetrics(learned.model, ATTENTION_TRAINING_EXAMPLES).accuracy, 1);
  assert.equal(learnedAttentionMetrics(learned.model, ATTENTION_HELD_OUT_EXAMPLES).accuracy, 1);
  close(learned.history.at(-1)!.training, learned.history.at(-1)!.heldOut);
  const capped = trainAttentionUpdates(learned, 10000);
  assert.equal(capped.updates, MAX_ATTENTION_UPDATES);
  assert.equal(trainAttentionUpdates(capped, 40), capped);
  for (const count of [0, -5, NaN, Infinity]) assert.equal(trainAttentionUpdates(start, count), start);
  assert.deepEqual(trainAttentionUpdates(start, 1).model, applyLearnedAttentionGradient(start.model, learnedAttentionGradient(start.model, ATTENTION_TRAINING_EXAMPLES)));
});

test('stable attention is normalized and the displayed mixture is the actual output', () => {
  const model = createLearnedAttentionModel(), item = example();
  model.query[item.query] = [10000, -10000];
  const trace = learnedAttentionForward(model, item);
  assert.ok(trace.weights.every(Number.isFinite));
  assert.ok(trace.logProbabilities.every(Number.isFinite));
  close(trace.weights.reduce((sum, x) => sum + x, 0), 1);
  close(trace.probabilities.reduce((sum, x) => sum + x, 0), 1);
  trace.probabilities.forEach((value, shape) => close(value, trace.weights.reduce((sum, weight, slot) => sum + weight * trace.values[slot][shape], 0)));
  close(learnedAttentionMetrics(model, [item]).loss, -trace.logProbabilities[trace.target]);
});

test('value rebinding preserves routes and changes the learned output; token order is equivariant by construction', () => {
  const model = trainAttentionUpdates(createAttentionTraining(), 80).model, item = example();
  const before = learnedAttentionForward(model, item), changed = example();
  [changed.tokens[before.targetSlot].value, changed.tokens[(before.targetSlot + 1) % 3].value] = [changed.tokens[(before.targetSlot + 1) % 3].value, changed.tokens[before.targetSlot].value];
  const after = learnedAttentionForward(model, changed);
  assert.deepEqual(before.weights, after.weights);
  assert.notEqual(before.prediction, after.prediction);
  assert.equal(after.prediction, after.target);
  const reordered = { ...item, tokens: [item.tokens[2], item.tokens[0], item.tokens[1]] as RetrievalExample['tokens'] };
  const permuted = learnedAttentionForward(model, reordered);
  before.probabilities.forEach((value, i) => close(value, permuted.probabilities[i]));
});

test('route removal and the competitor control produce measured effects without changing weights or examples', () => {
  const model = trainAttentionUpdates(createAttentionTraining(), 80).model, item = example();
  const snapshots = [JSON.stringify(model), JSON.stringify(item), JSON.stringify(ATTENTION_HELD_OUT_EXAMPLES)];
  const clean = learnedAttentionForward(model, item);
  const removed = learnedAttentionForward(model, item, { blockedSlot: clean.targetSlot });
  const control = learnedAttentionForward(model, item, { blockedSlot: (clean.targetSlot + 1) % 3 });
  assert.equal(removed.weights[clean.targetSlot], 0);
  assert.equal(removed.probabilities[clean.target], 0);
  close(removed.weights.reduce((sum, value) => sum + value, 0), 1);
  assert.ok(control.probabilities[clean.target] > clean.probabilities[clean.target]);
  learnedAttentionMetrics(model, ATTENTION_HELD_OUT_EXAMPLES);
  assert.deepEqual([JSON.stringify(model), JSON.stringify(item), JSON.stringify(ATTENTION_HELD_OUT_EXAMPLES)], snapshots);
  const clone = cloneLearnedAttentionModel(model); clone.query[0][0] += 1;
  assert.notDeepEqual(clone, model);
  assert.throws(() => learnedAttentionForward(model, item, { blockedSlot: 3 }), /slot/);
  assert.throws(() => learnedAttentionForward(model, { ...item, query: 20 }), /distinct/);
  assert.throws(() => learnedAttentionForward(model, { ...item, tokens: [item.tokens[0], item.tokens[0], item.tokens[2]] }), /distinct/);
});
