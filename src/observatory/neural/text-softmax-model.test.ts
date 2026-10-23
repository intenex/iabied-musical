import test from 'node:test';
import assert from 'node:assert/strict';
import { createTextTraining, textContext, textEncode, textForward, trainTextUpdates, TEXT_VOCAB } from './text-loop-model.ts';
import { softmaxDeltaLabel, softmaxScoreExperiment, SOFTMAX_MAX_BOOST } from './text-softmax-model.ts';

const close = (a: number, b: number, tolerance = 2e-14) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);
const initial = createTextTraining();
const checkpoints = [initial, trainTextUpdates(initial, 80), trainTextUpdates(initial, 800)];

test('the original probabilities reproduce the actual model at three checkpoints', () => {
  for (const checkpoint of checkpoints) for (const prompt of ['the red', 'the blue', 'the bird', 'the key', 'opens the']) {
    const trace = textForward(checkpoint.model, textContext(textEncode(prompt)));
    const result = softmaxScoreExperiment(trace.logits, 5);
    assert.equal(result.rows.length, 12);
    assert.ok(!result.rows.some(row => row.token === 0));
    for (const row of result.rows) close(row.beforeProbability, trace.probabilities[row.token]);
    assert.deepEqual(result.rows.map(row => row.beforeProbability), result.rows.map(row => row.afterProbability));
  }
});

test('raising a score preserves all other raw scores and absolute weights; all probabilities share one new denominator', () => {
  for (const checkpoint of checkpoints) for (let a = 0; a < TEXT_VOCAB.length; a++) for (let b = 0; b < TEXT_VOCAB.length; b++) {
    const trace = textForward(checkpoint.model, [a, b]);
    for (let selected = 1; selected < TEXT_VOCAB.length; selected++) {
      for (const boost of [0, .05, .5, 1, 2]) {
        const result = softmaxScoreExperiment(trace.logits, selected, boost);
        const edited = trace.logits.map((value, token) => value + (token === selected ? boost : 0));
        // Independent stable oracle normalizes using the EDITED maximum.
        const maximum = Math.max(...edited), weights = edited.map(value => Math.exp(value - maximum));
        const total = weights.reduce((sum, value) => sum + value, 0);
        close(result.rows.reduce((sum, row) => sum + row.afterProbability, 0), 1);
        assert.ok(result.afterTotal <= result.weightAxisMax + 1e-13);
        for (const row of result.rows) {
          close(row.afterProbability, weights[row.token] / total);
          if (row.token !== selected) {
            assert.equal(row.beforeScore, row.afterScore);
            assert.equal(row.beforeWeight, row.afterWeight);
            close(row.afterProbability, row.beforeProbability * result.otherProbabilityFactor);
            assert.ok(row.afterProbability <= row.beforeProbability);
          } else {
            close(row.afterWeight / row.beforeWeight, Math.exp(boost));
            assert.ok(row.afterProbability >= row.beforeProbability);
          }
        }
      }
    }
  }
});

test('the reference and weight axis remain fixed across token choice and boost', () => {
  const logits = [-Infinity, -3, -2, 1, .5];
  const original = softmaxScoreExperiment(logits, 1);
  for (let selected = 1; selected < logits.length; selected++) for (const boost of [0, .1, 1, 2]) {
    const result = softmaxScoreExperiment(logits, selected, boost);
    assert.equal(result.reference, original.reference);
    assert.equal(result.weightAxisMax, original.weightAxisMax);
    assert.equal(result.beforeTotal, original.beforeTotal);
  }
});

test('a +1 boost multiplies the numerator by e and each other probability by one common factor', () => {
  const result = softmaxScoreExperiment([-Infinity, 0, 0, 0], 1, 1);
  close(result.beforeTotal, 3);
  close(result.afterTotal, 2 + Math.E);
  close(result.rows[0].afterProbability, Math.E / (2 + Math.E));
  close(result.rows[1].afterProbability, 1 / (2 + Math.E));
  close(result.rows[1].afterProbability / result.rows[2].afterProbability, 1);
});

test('a shared score shift leaves every probability and visible weight unchanged', () => {
  const logits = [-Infinity, -7, -3, 2, 1];
  const original = softmaxScoreExperiment(logits, 2, 1);
  const shifted = softmaxScoreExperiment(logits.map(value => value + 200), 2, 1);
  assert.deepEqual(original.rows.map(row => [row.beforeWeight, row.afterWeight, row.afterProbability]), shifted.rows.map(row => [row.beforeWeight, row.afterWeight, row.afterProbability]));
});

test('an experiment never mutates source scores; source changes cannot alter its saved result', () => {
  const logits = [-Infinity, -1, 0, 1], original = [...logits];
  const result = softmaxScoreExperiment(logits, 2, 1);
  assert.deepEqual(logits, original);
  logits[2] = 99;
  assert.equal(result.rows[1].beforeScore, 0);
  assert.equal(result.rows[1].afterScore, 1);
});

test('bounded boosts and invalid candidates remain explicit', () => {
  assert.equal(softmaxScoreExperiment([-Infinity, 0, 1], 1, 99).boost, SOFTMAX_MAX_BOOST);
  assert.equal(softmaxScoreExperiment([-Infinity, 0, 1], 1, -5).boost, 0);
  for (const args of [[[-Infinity, 0], 0, 0], [[0, NaN], 0, 0], [[0, Infinity], 0, 0], [[0, 1], 3, 0], [[0, 1], 1, Infinity]] as const) {
    assert.throws(() => softmaxScoreExperiment(args[0], args[1], args[2]));
  }
});

test('the rare-token intervention retains visible nonzero changes when rounded totals and chances coincide', () => {
  const checkpoint = checkpoints[2];
  const trace = textForward(checkpoint.model, textContext(textEncode('the red')));
  const result = softmaxScoreExperiment(trace.logits, 2, 1);
  const rare = result.rows.find(row => row.token === 2)!;
  const key = result.rows.find(row => row.token === 5)!;
  assert.equal(result.beforeTotal.toFixed(3), result.afterTotal.toFixed(3));
  assert.equal((rare.beforeProbability * 100).toFixed(2), (rare.afterProbability * 100).toFixed(2));
  assert.equal((key.beforeProbability * 100).toFixed(2), (key.afterProbability * 100).toFixed(2));
  for (const [change, sign] of [
    [result.afterTotal - result.beforeTotal, '+'],
    [(rare.afterProbability - rare.beforeProbability) * 100, '+'],
    [(key.afterProbability - key.beforeProbability) * 100, '−'],
  ] as const) {
    const label = softmaxDeltaLabel(change);
    assert.ok(label.startsWith(sign));
    assert.ok(label.includes('e−'));
    const reported = Number(label.replaceAll('−', '-'));
    assert.notEqual(reported, 0);
    assert.ok(Math.abs(reported - change) / Math.abs(change) < .00005);
  }
  assert.equal(softmaxDeltaLabel(0), '0');
  assert.equal(softmaxDeltaLabel(.25), '+0.25');
});
