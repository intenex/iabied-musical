import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SHUTDOWN_SETTINGS, evaluateShutdownGame} from './shutdown-incentive-model.ts';
import {wateringBranches, wateringFrame} from './shutdown-watering-model.ts';

test('garden branches preserve the existing score, including zero-chance worlds', () => {
  for (const p of [0, .05, .5, .95, 1]) for (const q of [.5, .8, 1]) for (const [benefit, cost] of [[10, 10], [3, 25]]) {
    const settings = {benefitChance: p, humanAccuracy: q, benefit, cost};
    const result = evaluateShutdownGame(settings);
    for (const move of ['act', 'ask', 'stop'] as const) {
      const branches = wateringBranches(move, settings);
      assert.ok(Math.abs(branches.reduce((sum, branch) => sum + branch.chance, 0) - 1) < 1e-12);
      assert.ok(Math.abs(branches.reduce((sum, branch) => sum + branch.chance * branch.payoff, 0) - result.scores[move]) < 1e-12);
      for (const branch of branches) {
        assert.ok(Math.abs(branch.chance - branch.worldChance * branch.conditionalChance) < 1e-12);
        assert.equal(branch.payoff, branch.waters ? branch.world === 'benefit' ? benefit : -cost : 0);
        if (move === 'stop') assert.equal(branch.waters, false);
      }
    }
  }
});

test('imperfect review preserves both mistaken calls', () => {
  const branches = wateringBranches('ask', {...DEFAULT_SHUTDOWN_SETTINGS, humanAccuracy: .8});
  assert.deepEqual(branches.map(branch => [branch.world, branch.waters, branch.conditionalChance, branch.payoff]), [
    ['benefit', true, .8, 10], ['benefit', false, 1 - .8, 0],
    ['harm', true, 1 - .8, -10], ['harm', false, .8, 0],
  ]);
  assert.deepEqual(wateringBranches('stop', DEFAULT_SHUTDOWN_SETTINGS).map(branch => branch.payoff), [0, 0]);
});

test('finite scene closes its valve before finishing and maps water and reaction separately', () => {
  assert.deepEqual(wateringFrame(-1), wateringFrame(0));
  assert.deepEqual(wateringFrame(2), wateringFrame(1));
  assert.equal(wateringFrame(0).decisionVisible, false);
  assert.equal(wateringFrame(.3).decisionVisible, true);
  assert.equal(wateringFrame(.42).valveOpen, true);
  assert.equal(wateringFrame(.84).valveOpen, false);
  assert.equal(wateringFrame(1).water, 1);
  assert.equal(wateringFrame(1).outcome, 1);
  assert.ok(Math.abs(wateringFrame(.61).water - .5) < 1e-12);
  assert.equal(wateringFrame(.61).outcome, 0);
  assert.ok(Math.abs(wateringFrame(.88).outcome - .5) < 1e-12);
  assert.throws(() => wateringFrame(NaN), RangeError);
});
