import test from 'node:test';
import assert from 'node:assert/strict';
import { REASONING_GARDEN_RECEIPT, measureReasoningGarden, reasoningGardenState, type ReasoningRole } from './reasoning-workbench-model.ts';

test('a changed observation adds a measurement without rewriting the recorded finding', () => {
  assert.deepEqual(REASONING_GARDEN_RECEIPT, { before: { count: 4, living: 4 }, after: { count: 6, living: 4 } });
  assert.equal(reasoningGardenState('observation', true).count, 4);
  assert.equal(reasoningGardenState('observation', true).living, 4);
  assert.deepEqual(REASONING_GARDEN_RECEIPT.after, { count: 6, living: 4 });
});

test('the inference actually chooses the highest allowed candidate', () => {
  const allowed = reasoningGardenState('inference', false);
  const forbidden = reasoningGardenState('inference', true);
  assert.equal(allowed.count, 6);
  assert.ok(allowed.garden.includes('paper'));
  assert.equal(forbidden.count, 4);
  assert.ok(!forbidden.garden.includes('paper'));
  assert.equal(forbidden.living, allowed.living);
});

test('a changed priority changes the recommendation and cost, not the camera measurement rule', () => {
  const lowCost = reasoningGardenState('proposal', false);
  const living = reasoningGardenState('proposal', true);
  assert.equal(lowCost.count, living.count);
  assert.equal(living.living - lowCost.living, 2);
  assert.equal(living.spending - lowCost.spending, 2);
});

test('the analogy changes inspection, never a measurement; every displayed count derives from the visible garden', () => {
  assert.deepEqual(reasoningGardenState('analogy', false).garden, reasoningGardenState('analogy', true).garden);
  assert.equal(reasoningGardenState('analogy', true).inspectRoots, true);
  for (const role of ['observation', 'inference', 'analogy', 'proposal'] as ReasoningRole[]) for (const changed of [false, true]) {
    const state = reasoningGardenState(role, changed);
    assert.equal(state.garden.length, 6);
    assert.deepEqual({ count: state.count, living: state.living }, measureReasoningGarden(state.garden));
  }
});
