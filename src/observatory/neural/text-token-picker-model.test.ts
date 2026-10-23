import test from 'node:test';
import assert from 'node:assert/strict';
import { createTextTraining, generateTextToken, textEncode, trainTextUpdates } from './text-loop-model.ts';
import { nextTextDraw, textTokenPick } from './text-token-picker-model.ts';

test('picker intervals expose the existing generator at every boundary, without changing weights', () => {
  for (const updates of [0, 80, 800]) {
    const { model } = trainTextUpdates(createTextTraining(), updates), frozen = JSON.stringify(model);
    for (const input of ['the red', 'the blue', 'bird visits', 'key opens']) {
      const tokens = textEncode(input), pick = textTokenPick(model, tokens, 'sample', .5);
      assert.equal(pick.intervals.length, 12);
      assert.equal(pick.intervals[0].lower, 0);
      assert.ok(Math.abs(pick.intervals.at(-1)!.upper - 1) < 1e-14);
      for (const [index, row] of pick.intervals.entries()) {
        assert.ok(row.upper > row.lower);
        assert.ok(Math.abs((row.upper - row.lower) - row.probability) < 1e-15);
        if (index > 0) assert.equal(row.lower, pick.intervals[index - 1].upper);
        const midpoint = (row.lower + row.upper) / 2;
        assert.equal(textTokenPick(model, tokens, 'sample', midpoint).token, row.token);
        assert.equal(textTokenPick(model, tokens, 'sample', row.lower).token, row.token, 'left endpoint is included');
        if (index < 11) assert.equal(textTokenPick(model, tokens, 'sample', row.upper).token, row.token + 1, 'right endpoint belongs to the next interval');
      }
      for (const draw of [-1, 0, .1, .5, .999999999, 1, NaN, Infinity]) {
        for (const mode of ['sample', 'likely'] as const) {
          const actual = textTokenPick(model, tokens, mode, draw), oracle = generateTextToken(model, tokens, mode, draw);
          assert.equal(actual.token, oracle.token);
          assert.equal(actual.probability, oracle.probability);
          assert.deepEqual(actual.context, oracle.context);
          assert.ok(actual.draw >= 0 && actual.draw < 1);
        }
      }
    }
    assert.equal(JSON.stringify(model), frozen);
  }
});

test('same model and input can branch by draw, and selected token becomes the next context', () => {
  const { model } = trainTextUpdates(createTextTraining(), 80), tokens = textEncode('the red');
  const base = textTokenPick(model, tokens, 'sample', .5);
  const key = base.intervals.find(row => row.token === 5)!, bird = base.intervals.find(row => row.token === 6)!;
  const a = textTokenPick(model, tokens, 'sample', (key.lower + key.upper) / 2);
  const b = textTokenPick(model, tokens, 'sample', (bird.lower + bird.upper) / 2);
  assert.deepEqual(a.probabilities, b.probabilities);
  assert.equal(a.token, 5); assert.equal(b.token, 6);
  const nextA = textTokenPick(model, [...tokens, a.token], 'likely', .5), nextB = textTokenPick(model, [...tokens, b.token], 'likely', .5);
  assert.deepEqual(nextA.context, [3, 5]); assert.deepEqual(nextB.context, [3, 6]);
  assert.notDeepEqual(nextA.probabilities, nextB.probabilities);
  assert.deepEqual(nextTextDraw(991), { seed: 2663448498, draw: 2663448498 / 4294967296 });
  assert.notEqual(nextTextDraw(nextTextDraw(991).seed).draw, nextTextDraw(991).draw);
});
