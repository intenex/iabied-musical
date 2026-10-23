import assert from 'node:assert/strict';
import test from 'node:test';
import { ENTRY_EXAMPLE, ENTRY_UPDATE_LIMIT, entryPrediction, entryPossibleRules, entryRulePoint, entryUpdateWeight, learnEntryExample, newEntryLearner } from './entry-neuron-model.ts';

test('the moving rule illustrates each real gradient update on a fixed graph scale', () => {
  let model = newEntryLearner();
  for (let update = 0; update < ENTRY_UPDATE_LIMIT; update++) {
    const before = { ...model };
    const step = learnEntryExample(model)!;
    const expected = 3 - 2.5 / 2 ** (update + 1);
    assert.equal(step.after.weight, expected);
    assert.equal(entryUpdateWeight(step, 0), model.weight);
    assert.equal(entryUpdateWeight(step, 1), expected);
    let previousY = entryRulePoint(2, entryPrediction(model, 2)).y;
    for (let frame = 0; frame <= 100; frame++) {
      const weight = entryUpdateWeight(step, frame / 100);
      const point = entryRulePoint(2, 2 * weight);
      assert.ok(point.y <= previousY, 'the teaching answer moves toward the fixed target');
      assert.ok(point.y > entryRulePoint(2, 6).y, 'finite updates never reach or cross the target');
      assert.equal(point.x, 182, 'the training input stays fixed');
      assert.ok(weight >= before.weight && weight <= expected, 'the illustration does not overshoot');
      previousY = point.y;
    }
    assert.deepEqual(model, before, 'animation frames never mutate or train the model');
    assert.equal(entryUpdateWeight(step, -1), model.weight);
    assert.equal(entryUpdateWeight(step, 2), expected);
    model = step.after;
  }
  assert.equal(learnEntryExample(model), null);
});

test('two explicitly authored possible rules meet the only known target and disagree elsewhere', () => {
  assert.deepEqual(entryPossibleRules(ENTRY_EXAMPLE.input), { timesThree: ENTRY_EXAMPLE.target, addFour: ENTRY_EXAMPLE.target });
  for (const input of [0, 1, 3, 4]) {
    const rules = entryPossibleRules(input);
    assert.notEqual(rules.timesThree, rules.addFour);
    assert.deepEqual(rules, { timesThree: 3 * input, addFour: input + 4 });
  }
  assert.deepEqual(entryRulePoint(0, 0), { x: 30, y: 222 });
  assert.deepEqual(entryRulePoint(4, 12), { x: 334, y: 18 });
  assert.deepEqual(entryRulePoint(2, 6), { x: 182, y: 120 });
});

test('the input probe and possible-rule comparison cannot update a learned multiplier', () => {
  let model = newEntryLearner();
  for (let update = 0; update < 3; update++) model = learnEntryExample(model)!.after;
  const snapshot = { ...model };
  for (const input of [0, 1, 2, 3, 4, 3, 1]) {
    assert.equal(entryPrediction(model, input), input * (3 - 2.5 / 8));
    entryRulePoint(input, entryPrediction(model, input));
    entryPossibleRules(input);
  }
  assert.deepEqual(model, snapshot);
});
