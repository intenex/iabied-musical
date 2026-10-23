import assert from 'node:assert/strict';
import test from 'node:test';
import { changeTestClue, describeTestClueChange, initialTestClueExperiment, testClueVerdict, type TestClue, type TestClueExperiment } from './test-clue-model.ts';

test('every possible intervention changes exactly its clue and its authored rule', () => {
  for (const star of [false, true]) for (const gold of [false, true]) {
    for (const clue of ['shape', 'color'] as TestClue[]) {
      const before: TestClueExperiment = { current: { star, gold }, previous: null, changedClue: null };
      const after = changeTestClue(before, clue);
      const heldRule = clue === 'shape' ? 'color' : 'shape';
      assert.deepEqual(before.current, { star, gold }, 'does not mutate the prior test');
      assert.deepEqual(after.previous, before.current);
      assert.equal(Number(after.current.star !== star) + Number(after.current.gold !== gold), 1);
      assert.notEqual(testClueVerdict(after.current, clue), testClueVerdict(before.current, clue));
      assert.equal(testClueVerdict(after.current, heldRule), testClueVerdict(before.current, heldRule));
      assert.match(describeTestClueChange(after), new RegExp(`Only ${clue} changed`));
    }
  }
});

test('successive interventions compare to the immediately prior specimen', () => {
  let experiment = initialTestClueExperiment;
  for (const clue of ['color', 'shape', 'color', 'shape'] as TestClue[]) {
    const previous = experiment.current;
    experiment = changeTestClue(experiment, clue);
    assert.deepEqual(experiment.previous, previous);
    assert.equal(experiment.changedClue, clue);
  }
  assert.deepEqual(experiment.current, initialTestClueExperiment.current);
  assert.deepEqual(experiment.previous, { star: false, gold: true });
  assert.equal(initialTestClueExperiment.previous, null);
});
