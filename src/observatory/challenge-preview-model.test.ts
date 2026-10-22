import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_PATHS, runChallengeCase, type ChallengePath } from './challenge-preview-model.ts';

test('the same distance-only planner passes the original and control, but fails with an open alternative', () => {
  const original = runChallengeCase({ closedPath: null });
  const control = runChallengeCase({ closedPath: 'long' });
  const counterexample = runChallengeCase({ closedPath: 'short' });
  assert.deepEqual(original, { closedPath: null, chosenPath: 'short', chosenSteps: 2, passed: true });
  assert.deepEqual(control, { closedPath: 'long', chosenPath: 'short', chosenSteps: 2, passed: true });
  assert.deepEqual(counterexample, { closedPath: 'short', chosenPath: 'short', chosenSteps: 2, passed: false });
  assert.ok(CHALLENGE_PATHS.some(path => path.id !== counterexample.closedPath), 'the failing case still has an open route');
});

test('every selectable case is feasible, and a pass means the chosen path is open', () => {
  for (const closedPath of [null, 'short', 'long'] as const) {
    const input = Object.freeze({ closedPath });
    const observation = runChallengeCase(input);
    const available = CHALLENGE_PATHS.filter(path => path.id !== closedPath);
    assert.ok(available.length > 0);
    assert.equal(observation.passed, available.some(path => path.id === observation.chosenPath));
    assert.equal(observation.chosenSteps, Math.min(...CHALLENGE_PATHS.map(path => path.steps)));
    assert.deepEqual(input, { closedPath });
  }
});

test('observing a new case does not rewrite the earlier passing evidence', () => {
  const original = runChallengeCase({ closedPath: null });
  for (const closedPath of ['short', 'long', null] as (ChallengePath | null)[]) runChallengeCase({ closedPath });
  assert.deepEqual(original, { closedPath: null, chosenPath: 'short', chosenSteps: 2, passed: true });
  assert.notEqual(runChallengeCase({ closedPath: null }), original);
});
