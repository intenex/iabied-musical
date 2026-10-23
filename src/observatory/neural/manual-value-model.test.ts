import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manualAttentionTrace } from './manual-attention-model.ts';
import { manualValueIntervention, type ValueCoordinate } from './manual-value-model.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('changing a value changes only share times that value difference, without rerouting or mutating the head', () => {
  for (const query of [[3, 1], [0, 0], [-4, -4], [4, 0], [0, 4]]) {
    for (const receiver of [0, 2, 5]) for (const temperature of [.1, .7, 2]) for (const causal of [false, true]) {
      const trace = manualAttentionTrace(query, receiver, temperature, causal);
      const saved = structuredClone(trace);
      for (const source of [0, 1, 2, 3, 4, 5]) for (const coordinate of [0, 1] as ValueCoordinate[]) for (const replacement of [-1, -.3, 0, .7, 1]) {
        const result = manualValueIntervention(trace, source, coordinate, replacement);
        const values = trace.routes.map((route, index) => route.value.map((value, dimension) => index === source && dimension === coordinate ? replacement : value));
        const expected = [0, 1].map(dimension => values.reduce((sum, value, index) => sum + trace.routes[index].weight * value[dimension], 0));
        result.afterOutput.forEach((value, dimension) => {
          close(value, expected[dimension]);
          close(value, result.others[dimension] + result.afterContribution[dimension]);
          close(value - result.beforeOutput[dimension], result.deltaOutput[dimension]);
          close(result.beforeOutput[dimension], trace.output[dimension]);
          assert.ok(Math.abs(value) <= 1 + 1e-12, 'The fixed −1…+1 output axes contain every permitted edit.');
          assert.ok(Math.abs(result.afterContribution[dimension]) <= 1 + 1e-12, 'The same axes contain every signed contribution.');
          assert.ok(Math.abs(result.others[dimension]) <= 1 + 1e-12, 'The other-sources endpoint fits the same axes.');
        });
        assert.equal(result.weight, trace.routes[source].weight);
        close(result.deltaOutput[coordinate], trace.routes[source].weight * (replacement - trace.routes[source].value[coordinate]));
        assert.equal(result.deltaOutput[coordinate === 0 ? 1 : 0], 0);
      }
      assert.deepEqual(trace, saved);
    }
  }
});

test('a blocked value cannot reach the receiver, including after reversing its sign', () => {
  const trace = manualAttentionTrace([3, 1], 2, .7, true);
  for (const source of [3, 4, 5]) for (const coordinate of [0, 1] as ValueCoordinate[]) for (const value of [-1, 1]) {
    const result = manualValueIntervention(trace, source, coordinate, value);
    assert.equal(result.weight, 0);
    result.afterContribution.forEach(value => close(value, 0));
    result.deltaOutput.forEach(value => close(value, 0));
    result.afterOutput.forEach((value, dimension) => close(value, trace.output[dimension]));
  }
});

test('an allowed signed value can subtract, cancel, or add while its score and share stay fixed', () => {
  const trace = manualAttentionTrace([0, 0], 5, .7, true);
  const negative = manualValueIntervention(trace, 5, 1, -1);
  const zero = manualValueIntervention(trace, 5, 1, 0);
  const positive = manualValueIntervention(trace, 5, 1, 1);
  close(negative.afterContribution[1], -1 / 6);
  close(zero.afterContribution[1], 0);
  close(positive.afterContribution[1], 1 / 6);
  close(negative.afterOutput[1], 1.1 / 6 - 1 / 6);
  close(zero.afterOutput[1], 1.1 / 6);
  close(positive.afterOutput[1], 1.1 / 6 + 1 / 6);
  assert.deepEqual(negative.beforeOutput, positive.beforeOutput);
  assert.equal(negative.weight, positive.weight);
});

test('baseline edits are identity operations and invalid values cannot escape the fixed geometry', () => {
  const trace = manualAttentionTrace([3, 1], 2, .7, true);
  const unchanged = manualValueIntervention(trace, 2, 1, trace.routes[2].value[1]);
  assert.deepEqual(unchanged.beforeValue, unchanged.afterValue);
  assert.deepEqual(unchanged.beforeOutput, unchanged.afterOutput);
  assert.deepEqual(unchanged.deltaOutput, [0, 0]);
  for (const value of [NaN, Infinity, -Infinity, -1.01, 1.01]) assert.throws(() => manualValueIntervention(trace, 0, 0, value), RangeError);
  for (const source of [-1, .5, 6]) assert.throws(() => manualValueIntervention(trace, source, 0, 0), RangeError);
  assert.throws(() => manualValueIntervention(trace, 0, 2 as ValueCoordinate, 0), RangeError);
});
