import test from 'node:test';
import assert from 'node:assert/strict';
import {cloneTextModel, createTextModel, createTextTraining, TEXT_TRAINING_EXAMPLES, TEXT_VOCAB, trainTextUpdates, type TextContext, type TextModel} from './text-loop-model.ts';
import {EMBEDDING_EDIT_MAX_RATE, EMBEDDING_SHARING_EXAMPLES, embeddingPositionGradients, embeddingSharingPreview} from './text-embedding-sharing-model.ts';

/** Independent scalar forward oracle: no production forward/gradient/metrics helpers. */
function oracle(model: TextModel, context: TextContext) {
  const inputs = [...model.embedding[context[0]], ...model.embedding[context[1]]];
  const hidden = model.hidden.map((row, unit) => Math.tanh(model.hiddenBias[unit] + row.map((weight, coordinate) => weight * inputs[coordinate]).reduce((a, b) => a + b, 0)));
  const logits = model.output.slice(1).map((row, token) => model.outputBias[token + 1] + row.map((weight, unit) => weight * hidden[unit]).reduce((a, b) => a + b, 0));
  const maximum = Math.max(...logits), denominator = logits.map(value => Math.exp(value - maximum)).reduce((a, b) => a + b, 0);
  return {probabilities: [0, ...logits.map(value => Math.exp(value - maximum) / denominator)], loss: (target: number) => maximum + Math.log(denominator) - logits[target - 1]};
}
const close = (actual: number, expected: number, tolerance = 1e-11) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} versus ${expected}`);

test('one partial gradient edit changes only the selected embedding row and cannot mutate or alias its source', () => {
  const model = trainTextUpdates(createTextTraining(), 80).model, saved = structuredClone(model);
  const example = EMBEDDING_SHARING_EXAMPLES[0], token = example.context[1];
  const result = embeddingSharingPreview(model, example, token);
  assert.deepEqual(model, saved);
  for (const key of ['hidden', 'hiddenBias', 'output', 'outputBias'] as const) assert.deepEqual(result.edited[key], model[key]);
  model.embedding.forEach((row, index) => {if (index !== token) assert.deepEqual(result.edited.embedding[index], row);});
  result.gradient.forEach((gradient, coordinate) => close(result.after[coordinate], result.before[coordinate] - .65 * gradient));
  result.edited.hidden[0][0] += 100;
  result.edited.embedding[0][0] += 100;
  assert.deepEqual(model, saved);
});

test('selected-row derivatives match an independent finite difference before and after training, at both context slots', () => {
  const epsilon = 1e-5;
  for (const updates of [0, 80, 320]) {
    const model = trainTextUpdates(createTextTraining(), updates).model;
    for (const example of EMBEDDING_SHARING_EXAMPLES) for (const token of example.context) {
      const result = embeddingSharingPreview(model, example, token);
      for (let coordinate = 0; coordinate < 2; coordinate++) {
        const plus = cloneTextModel(model), minus = cloneTextModel(model);
        plus.embedding[token][coordinate] += epsilon; minus.embedding[token][coordinate] -= epsilon;
        const numeric = (oracle(plus, example.context).loss(example.target) - oracle(minus, example.context).loss(example.target)) / (2 * epsilon);
        close(result.gradient[coordinate], numeric, 2e-8);
      }
    }
  }
});

test('a repeated token accumulates both position routes rather than replacing one derivative', () => {
  const model = createTextModel(), example = TEXT_TRAINING_EXAMPLES[0];
  assert.deepEqual(example.context, [0, 0]);
  const routes = embeddingPositionGradients(model, example), result = embeddingSharingPreview(model, example, 0);
  routes[0].forEach((value, coordinate) => close(value + routes[1][coordinate], result.gradient[coordinate]));
  assert.ok(routes[0].some((value, coordinate) => Math.abs(value - routes[1][coordinate]) > 1e-4));
});

test('all displayed complete distributions agree with the independent scalar oracle; no-word controls are exactly unchanged', () => {
  for (const updates of [0, 80, 320]) {
    const model = trainTextUpdates(createTextTraining(), updates).model;
    for (const example of EMBEDDING_SHARING_EXAMPLES) for (const token of example.context) for (const rate of [0, .65, EMBEDDING_EDIT_MAX_RATE]) {
      const result = embeddingSharingPreview(model, example, token, rate);
      close(result.beforeLoss, oracle(model, example.context).loss(example.target));
      close(result.afterLoss, oracle(result.edited, example.context).loss(example.target));
      assert.ok(result.probes.length >= 3);
      assert.equal(result.probes.filter(probe => probe.kind === 'control').length, 1);
      for (const probe of result.probes) {
        const before = oracle(model, probe.context).probabilities, after = oracle(result.edited, probe.context).probabilities;
        before.forEach((value, id) => close(probe.before[id], value));
        after.forEach((value, id) => close(probe.after[id], value));
        close(probe.movement, before.reduce((sum, value, id) => sum + Math.abs(after[id] - value), 0) / 2);
        assert.ok(probe.target > 0 && probe.target < TEXT_VOCAB.length);
        assert.ok(TEXT_TRAINING_EXAMPLES.some(item => item.context.every((id, slot) => id === probe.context[slot])));
        if (probe.kind === 'control') {
          assert.equal(probe.context.includes(token), false);
          assert.equal(probe.unchanged, true);
          assert.equal(probe.movement, 0);
          assert.deepEqual(probe.before, probe.after);
        }
        if (rate === 0) assert.deepEqual(probe.before, probe.after);
      }
    }
  }
});

test('default real target demonstrates beneficial and harmful coupled effects at 80 updates without hand-authored outcomes', () => {
  const model = trainTextUpdates(createTextTraining(), 80).model, example = EMBEDDING_SHARING_EXAMPLES[0];
  const result = embeddingSharingPreview(model, example, example.context[1]);
  assert.equal(result.probes.length, 4);
  close(result.probes[0].before[example.target], .59721102844958);
  close(result.probes[0].after[example.target], .6303443224000587);
  close(result.probes[1].before[example.target], .8144407622356142);
  close(result.probes[1].after[example.target], .7938528021470531);
  assert.ok(result.afterLoss < result.beforeLoss);
  assert.ok(result.probes[1].delta < -.02);
  assert.ok(result.probes[2].movement > 0);
  assert.equal(result.probes[3].movement, 0);
});

test('rates are finite and bounded; unrelated rows and impossible targets are rejected', () => {
  const model = createTextModel(), example = EMBEDDING_SHARING_EXAMPLES[0], token = example.context[1];
  for (const rate of [NaN, Infinity, -Infinity, -1]) assert.equal(embeddingSharingPreview(model, example, token, rate).rate, 0);
  assert.equal(embeddingSharingPreview(model, example, token, 100).rate, EMBEDDING_EDIT_MAX_RATE);
  assert.throws(() => embeddingSharingPreview(model, example, 11), /must occur/);
  assert.throws(() => embeddingSharingPreview(model, {...example, target: 0}, token), /Invalid/);
});
