import assert from 'node:assert/strict';
import test from 'node:test';
import { reconstructPatterns, TEACHING_WEIGHTS, TEACHING_BIAS } from './research-superposition-model.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
test('each chosen binary pattern is recovered alone by the tied-weight ReLU calculation', () => {
  for (let index = 0; index < 5; index++) {
    const input = Array.from({ length: 5 }, (_, i) => Number(i === index));
    const result = reconstructPatterns(input, 'shared');
    result.recovered.forEach((value, i) => close(value, input[i]));
    close(result.squaredError, 0);
    close(Math.hypot(...TEACHING_WEIGHTS[index]), Math.sqrt(1.5));
  }
});
test('the suggested A plus C input loses the original pair and spuriously reads B', () => {
  const result = reconstructPatterns([1, 0, 1, 0, 0], 'shared');
  close(result.recovered[0], 0);
  close(result.recovered[1], 3 * Math.cos(72 * Math.PI / 180) - .5);
  close(result.recovered[2], 0);
  close(result.recovered[3], 0);
  close(result.recovered[4], 0);
  assert.ok(result.squaredError > .4);
});
test('all 32 binary inputs follow the declared equation and a fixed 0–2 display scale', () => {
  for (let mask = 0; mask < 32; mask++) {
    const input = Object.freeze(Array.from({ length: 5 }, (_, i) => (mask >> i) & 1));
    const result = reconstructPatterns(input, 'shared');
    for (let i = 0; i < 5; i++) {
      const independentlySummed = input.reduce((sum, value, j) => sum + value * 1.5 * Math.cos((i - j) * 72 * Math.PI / 180), 0) + TEACHING_BIAS;
      close(result.scores[i], independentlySummed);
      close(result.recovered[i], Math.max(0, independentlySummed));
      assert.ok(result.recovered[i] >= 0 && result.recovered[i] <= 2);
    }
    assert.equal(result.stored.length, 2);
    const separate = reconstructPatterns(input, 'separate');
    assert.deepEqual(separate.recovered, input);
    assert.deepEqual(separate.stored, input);
    close(separate.squaredError, 0);
    assert.notEqual(separate.stored, input);
  }
});
test('invalid controls fail instead of silently running a different model', () => {
  for (const input of [[], [1, 0], [1, 0, 0, 0, .5], [NaN, 0, 0, 0, 0], [2, 0, 0, 0, 0]]) assert.throws(() => reconstructPatterns(input, 'shared'), RangeError);
});
