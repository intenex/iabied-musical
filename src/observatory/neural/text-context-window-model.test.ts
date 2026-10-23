import test from 'node:test';
import assert from 'node:assert/strict';
import { createTextTraining, trainTextUpdates, textEncode, textContext, textForward, TEXT_VOCAB, type TextModel } from './text-loop-model.ts';
import { compareTextWindows } from './text-context-window-model.ts';

function oracle(model: TextModel, a: number, b: number) {
  const inputs = [...model.embedding[a], ...model.embedding[b]];
  const hidden = model.hiddenBias.map((bias, j) => Math.tanh(inputs.reduce((sum, value, k) => sum + value * model.hidden[j][k], bias)));
  const logits = model.outputBias.slice(1).map((bias, id) => hidden.reduce((sum, value, j) => sum + value * model.output[id + 1][j], bias));
  const exp = logits.map(value => Math.exp(value - Math.max(...logits))), total = exp.reduce((a, b) => a + b, 0);
  return [0, ...exp.map(value => value / total)];
}

test('older edits are indistinguishable for every checkpoint; visible edits use the actual two slots', () => {
  for (const updates of [0, 1, 80, 800]) {
    const state = trainTextUpdates(createTextTraining(), updates), before = JSON.stringify(state);
    for (const visible of [false, true]) for (const older of [false, true]) {
      const result = compareTextWindows(state.model, older, visible);
      assert.deepEqual(result.contexts[0], [9, 2]);
      assert.deepEqual(result.contexts[1], [visible ? 7 : 9, 2]);
      assert.equal(result.sameInput, !visible);
      for (const lane of [0, 1]) {
        const expected = oracle(state.model, ...result.contexts[lane]);
        expected.forEach((p, id) => assert.ok(Math.abs(p - result.probabilities[lane][id]) < 1e-14));
      }
      if (!visible) assert.deepEqual(result.probabilities[0], result.probabilities[1]);
      else assert.notDeepEqual(result.probabilities[0], result.probabilities[1]);
      assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.a, 0) - 1) < 1e-14);
      assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.b, 0) - 1) < 1e-14);
      assert.deepEqual(result.probabilities[1], compareTextWindows(state.model, !older, visible).probabilities[1]);
    }
    assert.equal(JSON.stringify(state), before, 'probe cannot mutate weights, optimizer history or updates');
  }
});

test('arbitrary discarded histories cannot reach inference, including a zero-output model', () => {
  const model = createTextTraining().model;
  for (const a of [2, 5, 9, 12]) for (const b of [2, 3, 8, 12]) {
    const expected = textForward(model, [a, b]).probabilities;
    for (let prefixLength = 0; prefixLength <= 24; prefixLength++) {
      const prefix = Array.from({length:prefixLength}, (_, index) => (index * 7 + prefixLength) % TEXT_VOCAB.length);
      assert.deepEqual(textForward(model, textContext([...prefix, a, b])).probabilities, expected);
    }
  }
  const constant = {...model, output:model.output.map(row => row.map(() => 0))};
  const result = compareTextWindows(constant, true, true);
  assert.equal(result.sameInput, false);
  assert.deepEqual(result.probabilities[0], result.probabilities[1], 'different inputs need not guarantee different probabilities for every model');
  assert.deepEqual(textContext(textEncode('the red bird visits the')), [9, 2]);
});
