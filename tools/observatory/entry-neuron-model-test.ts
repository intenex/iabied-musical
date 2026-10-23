import assert from 'node:assert/strict';
import test from 'node:test';
import { ENTRY_UPDATE_LIMIT, entryPrediction, learnEntryExample, newEntryLearner } from '../../src/observatory/entry-neuron-model.ts';

test('a real gradient update changes the weight, not the teaching target', () => {
  const before = newEntryLearner();
  const step = learnEntryExample(before)!;
  assert.deepEqual(before, { weight: .5, updates: 0 });
  assert.deepEqual(step, { before, after: { weight: 1.75, updates: 1 }, beforePrediction: 1, afterPrediction: 3.5, error: 5, adjustment: 1.25 });
});
test('eight independent closed-form predictions verify learning and strictly falling squared error', () => {
  let model = newEntryLearner();
  let previousLoss = 25 / 2;
  for (let n = 1; n <= ENTRY_UPDATE_LIMIT; n++) {
    const step = learnEntryExample(model)!;
    model = step.after;
    const expectedWeight = 3 - 2.5 / 2 ** n;
    assert.equal(model.weight, expectedWeight);
    assert.equal(entryPrediction(model, 2), 6 - 5 / 2 ** n);
    const loss = (6 - entryPrediction(model, 2)) ** 2 / 2;
    assert.equal(loss, previousLoss / 4);
    assert.ok(loss < previousLoss);
    assert.ok(model.weight < 3, 'finite steps do not claim exact convergence');
    previousLoss = loss;
  }
  assert.equal(learnEntryExample(model), null, 'bounded updates');
});
test('testing novel inputs uses the current learned multiplier without updating it', () => {
  const model = learnEntryExample(newEntryLearner())!.after;
  const snapshot = { ...model };
  for (const input of [0, 1, 2, 3, 4]) assert.equal(entryPrediction(model, input), input * 1.75);
  assert.deepEqual(model, snapshot);
  assert.equal(entryPrediction(newEntryLearner(), 3), 1.5, 'a fresh model has no retained learning');
});
