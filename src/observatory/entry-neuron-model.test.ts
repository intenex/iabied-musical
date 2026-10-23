import assert from 'node:assert/strict';
import test from 'node:test';
import { ENTRY_EXAMPLE, ENTRY_UPDATE_LIMIT, entryLoss, entryLossGradient, entryLossPoint, entryPrediction, entryPossibleRules, entryRulePoint, entryUpdateWeight, learnEntryExample, newEntryLearner } from './entry-neuron-model.ts';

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


test('the inspected local slope is the derivative of the actual teaching loss', () => {
  assert.equal(entryLoss(.5), 12.5);
  assert.equal(entryLossGradient(.5), -10);
  assert.equal(entryLoss(1.75), 3.125);
  assert.equal(entryLoss(3), 0);
  assert.equal(entryLossGradient(3), 0);
  assert.ok(entryLossGradient(4) > 0, 'the slope changes sign on the other side of the minimum');
  for (const weight of [0, .5, 1.75, 2.5, 2.99, 3, 4]) {
    const epsilon = .00001;
    const finiteDifference = (entryLoss(weight + epsilon) - entryLoss(weight - epsilon)) / (2 * epsilon);
    assert.ok(Math.abs(finiteDifference - entryLossGradient(weight)) < 1e-8);
  }
});

test('the optional finite trace samples one update without teaching or changing its snapshot', () => {
  let model = newEntryLearner();
  for (let update = 0; update < ENTRY_UPDATE_LIMIT; update++) {
    const step = learnEntryExample(model)!;
    const snapshot = JSON.stringify(step);
    assert.equal(step.adjustment, -entryLossGradient(model.weight) / 8);
    let previousLoss = entryLoss(step.before.weight);
    for (let percentage = 0; percentage <= 100; percentage++) {
      const weight = entryUpdateWeight(step, percentage / 100);
      const loss = entryLoss(weight);
      assert.ok(loss <= previousLoss);
      assert.ok(loss >= entryLoss(step.after.weight));
      assert.ok(Number.isFinite(entryLossPoint(weight).x));
      assert.ok(Number.isFinite(entryLossPoint(weight).y));
      previousLoss = loss;
    }
    assert.equal(JSON.stringify(step), snapshot, 'scrubbing never mutates the learner or the step');
    assert.equal(step.after.updates, step.before.updates + 1, '100 trace samples still represent exactly one update');
    assert.equal(entryUpdateWeight(step, 0), step.before.weight);
    assert.equal(entryUpdateWeight(step, 1), step.after.weight);
    model = step.after;
  }
});

test('the loss bowl and tangent use the same fixed multiplier and loss axes', () => {
  assert.deepEqual(entryLossPoint(0), { x: 30, y: 21 });
  assert.deepEqual(entryLossPoint(3), { x: 258, y: 156 });
  assert.deepEqual(entryLossPoint(4), { x: 334, y: 141 });
  const weight = .5;
  const displacement = .4;
  const tangentLoss = entryLoss(weight) + displacement * entryLossGradient(weight);
  assert.equal(tangentLoss, 8.5);
  assert.deepEqual(entryLossPoint(weight + displacement, tangentLoss), { x: 98.4, y: 92.25 });
  assert.ok(entryLoss(weight + displacement) > tangentLoss, 'a local tangent is distinguished from the curved loss path');
});
