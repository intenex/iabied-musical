import test from 'node:test';
import assert from 'node:assert/strict';
import { changedDeploymentSettings, compareDeploymentRuns, createDeploymentReceipt, deploymentPlaybackEligible, inspectDeploymentStep } from './deployment-comparison-model.ts';
import type { DeploymentSettings } from './experiment-model.ts';

const base: DeploymentSettings = { capability: 'adaptive', scenario: 'hidden', staged: true, adversarial: false, containment: false, rollback: true };

test('saved settings and inspected steps survive later draft edits without claiming unseen steps', () => {
  const draft = { ...base }, before = createDeploymentReceipt(draft);
  draft.containment = true;
  assert.equal(before.settings.containment, false);
  const jumped = inspectDeploymentStep(before, before.result.trace.length - 1);
  assert.deepEqual(before.inspected, [0]);
  assert.deepEqual(jumped.inspected, [0, before.result.trace.length - 1]);
  assert.equal(inspectDeploymentStep(jumped, 200), jumped);
  assert.equal(inspectDeploymentStep(jumped, 0), jumped);
});

test('one action gate changes the actual post-fault step, even when both outcomes are bounded', () => {
  const before = createDeploymentReceipt(base), after = createDeploymentReceipt({ ...base, containment: true });
  const comparison = compareDeploymentRuns(before, after)!;
  assert.equal(comparison.key, 'containment');
  assert.equal(comparison.firstDifference, 4);
  assert.equal(comparison.before?.label, 'Restore the pilot');
  assert.equal(comparison.after?.label, 'The permission boundary holds');
  assert.equal(before.result.status, after.result.status);
  assert.notEqual(before.result.title, after.result.title);
});

test('comparison refuses multiple changes and reports no divergence when a control is irrelevant in this world', () => {
  const before = createDeploymentReceipt(base);
  assert.equal(compareDeploymentRuns(before, createDeploymentReceipt(base)), null);
  assert.equal(compareDeploymentRuns(before, createDeploymentReceipt({ ...base, containment: true, staged: false })), null);
  const clean = createDeploymentReceipt({ ...base, scenario: 'clean' });
  const cleanGate = createDeploymentReceipt({ ...base, scenario: 'clean', containment: true });
  assert.equal(compareDeploymentRuns(clean, cleanGate)?.firstDifference, null);
  assert.deepEqual(changedDeploymentSettings(base, { ...base, rollback: false }), ['rollback']);
});

test('automatic playback requires visible eligible motion and remains finite and explicitly pausable', () => {
  const eligible = { playing: true, visible: true, hidden: false, reduced: false, step: 0, length: 5 };
  assert.equal(deploymentPlaybackEligible(eligible), true);
  for (const patch of [{ playing: false }, { visible: false }, { hidden: true }, { reduced: true }, { step: 4 }, { length: 0 }]) {
    assert.equal(deploymentPlaybackEligible({ ...eligible, ...patch }), false);
  }
});
