import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENTION_COLORS, ATTENTION_TRAINING_EXAMPLES, cloneLearnedAttentionModel, createAttentionTraining, learnedAttentionForward, learnedAttentionGradient, learnedAttentionMetrics, trainAttentionUpdates } from './learned-attention-model.ts';
import { attentionBatchUpdate, attentionExampleUpdate, attentionParameterValue, INITIAL_ATTENTION_PARAMETER, type AttentionParameter } from './attention-update-model.ts';

const close = (actual: number, expected: number, tolerance = 2e-11) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);
const parameters: AttentionParameter[] = (['query', 'key'] as const).flatMap(matrix => ATTENTION_COLORS.flatMap((_, color) => [0, 1].map(coordinate => ({ matrix, color, coordinate }))));

test('every card decomposes its actual parameter derivative into score slopes and local factors', () => {
  for (const updates of [0, 40]) {
    const { model } = trainAttentionUpdates(createAttentionTraining(), updates);
    ATTENTION_TRAINING_EXAMPLES.forEach((example, index) => {
      const expected = learnedAttentionGradient(model, [example]);
      for (const parameter of parameters) {
        const story = attentionExampleUpdate(model, index, parameter);
        close(story.gradient, attentionParameterValue(expected, parameter));
        close(story.routes.reduce((sum, route) => sum + route.scoreSlope, 0), 0);
        assert.equal(story.routes.filter(route => route.desired === 1).length, 1);
        close(story.loss, learnedAttentionMetrics(model, [example]).loss);
        story.routes.forEach(route => close(route.contribution, route.scoreSlope * route.localFactor));
      }
    });
  }
});

test('the visible single-card score slopes and all selected parameter gradients pass finite differences', () => {
  const epsilon = 1e-5;
  for (const updates of [0, 40]) {
    const { model } = trainAttentionUpdates(createAttentionTraining(), updates);
    for (const index of [0, 37, 100, 287]) {
      const card = ATTENTION_TRAINING_EXAMPLES[index], trace = learnedAttentionForward(model, card);
      const scoreLoss = (scores: number[]) => {
        const maximum = Math.max(...scores);
        return maximum + Math.log(scores.reduce((sum, score) => sum + Math.exp(score - maximum), 0)) - scores[trace.targetSlot];
      };
      attentionExampleUpdate(model, index, INITIAL_ATTENTION_PARAMETER).routes.forEach(route => {
        const plus = [...trace.scores], minus = [...trace.scores];
        plus[route.slot] += epsilon; minus[route.slot] -= epsilon;
        close((scoreLoss(plus) - scoreLoss(minus)) / (2 * epsilon), route.scoreSlope, 2e-9);
      });
      for (const parameter of parameters) {
        const plus = cloneLearnedAttentionModel(model), minus = cloneLearnedAttentionModel(model);
        plus[parameter.matrix][parameter.color][parameter.coordinate] += epsilon;
        minus[parameter.matrix][parameter.color][parameter.coordinate] -= epsilon;
        const numerical = (learnedAttentionMetrics(plus, [card]).loss - learnedAttentionMetrics(minus, [card]).loss) / (2 * epsilon);
        close(attentionExampleUpdate(model, index, parameter).gradient, numerical, 2e-9);
      }
    }
  }
});

test('all 288 card contributions and four question groups reproduce the trainer average', () => {
  const { model } = trainAttentionUpdates(createAttentionTraining(), 17), batch = attentionBatchUpdate(model);
  assert.equal(batch.count, 288);
  assert.deepEqual(batch.groups.map(group => group.count), [72, 72, 72, 72]);
  for (const parameter of parameters) {
    const cards = ATTENTION_TRAINING_EXAMPLES.reduce((sum, _, index) => sum + attentionExampleUpdate(model, index, parameter).gradient, 0) / 288;
    const groups = batch.groups.reduce((sum, group) => sum + attentionParameterValue(group.contribution, parameter), 0);
    close(cards, attentionParameterValue(batch.gradient, parameter));
    close(groups, attentionParameterValue(batch.gradient, parameter));
    const epsilon = 1e-5, plus = cloneLearnedAttentionModel(model), minus = cloneLearnedAttentionModel(model);
    plus[parameter.matrix][parameter.color][parameter.coordinate] += epsilon;
    minus[parameter.matrix][parameter.color][parameter.coordinate] -= epsilon;
    close((learnedAttentionMetrics(plus, ATTENTION_TRAINING_EXAMPLES).loss - learnedAttentionMetrics(minus, ATTENTION_TRAINING_EXAMPLES).loss) / (2 * epsilon), attentionParameterValue(batch.gradient, parameter), 2e-9);
  }
});

test('the proposed next state equals a real training update at initial, middle and final checkpoints', () => {
  for (const updates of [0, 1, 40, 399]) {
    const state = trainAttentionUpdates(createAttentionTraining(), updates), snapshot = JSON.stringify(state);
    const batch = attentionBatchUpdate(state.model), actual = trainAttentionUpdates(state, 1);
    assert.deepEqual(batch.next, actual.model);
    close(batch.beforeLoss, state.history.at(-1)!.training);
    close(batch.afterLoss, actual.history.at(-1)!.training);
    for (const parameter of parameters) close(attentionParameterValue(batch.next, parameter), attentionParameterValue(state.model, parameter) - batch.rate * attentionParameterValue(batch.gradient, parameter));
    assert.equal(JSON.stringify(state), snapshot);
  }
});

test('inspection preserves the model, cards and split; absent/shared parameter branches have zero contribution', () => {
  const state = createAttentionTraining(), snapshots = [JSON.stringify(state), JSON.stringify(ATTENTION_TRAINING_EXAMPLES)];
  for (const parameter of parameters) attentionExampleUpdate(state.model, 0, parameter);
  attentionBatchUpdate(state.model);
  assert.deepEqual([JSON.stringify(state), JSON.stringify(ATTENTION_TRAINING_EXAMPLES)], snapshots);
  assert.equal(attentionExampleUpdate(state.model, 0, { matrix: 'query', color: 1, coordinate: 0 }).gradient, 0);
  assert.equal(attentionExampleUpdate(state.model, 0, { matrix: 'key', color: 3, coordinate: 0 }).gradient, 0);
  for (const index of [-1, .5, 288, NaN]) assert.throws(() => attentionExampleUpdate(state.model, index, INITIAL_ATTENTION_PARAMETER), /training cards/);
  assert.throws(() => attentionExampleUpdate(state.model, 0, { matrix: 'key', color: 4, coordinate: 0 }), /coordinates/);
  assert.throws(() => attentionParameterValue(state.model, { matrix: 'query', color: 0, coordinate: 2 }), /coordinates/);
});
