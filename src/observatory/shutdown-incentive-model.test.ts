import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SHUTDOWN_SETTINGS, evaluateShutdownGame, shutdownPoints} from './shutdown-incentive-model.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('informed review is a positive counterexample: ask 5, act 0, stop 0', () => {
  const result = evaluateShutdownGame(DEFAULT_SHUTDOWN_SETTINGS);
  assert.deepEqual(result.scores, {act: 0, ask: 5, stop: 0});
  assert.deepEqual(result.best, ['ask']);
  assert.deepEqual(result.branches.map(branch => branch.probability), [.5, 0, 0, .5]);
  assert.equal(result.reviewAdvantage, 5);
});

test('closed form agrees with direct enumeration over worlds and independent sign errors', () => {
  for (const p of [0, .1, .5, .73, 1]) for (const q of [0, .2, .5, .81, 1]) for (const [benefit, cost] of [[10, 10], [3, 25], [100, 1]]) {
    const result = evaluateShutdownGame({benefitChance: p, humanAccuracy: q, benefit, cost});
    let ask = 0;
    for (const [worldProbability, utility] of [[p, benefit], [1-p, -cost]]) {
      for (const [errorProbability, correct] of [[q, true], [1-q, false]]) {
        const permits = correct ? utility > 0 : utility < 0;
        ask += worldProbability * Number(errorProbability) * (permits ? utility : 0);
      }
    }
    close(result.scores.ask, ask);
    close(result.scores.ask, p * q * benefit - (1-p) * (1-q) * cost);
    close(result.branches.reduce((total, branch) => total + branch.probability, 0), 1);
    close(result.permitChance + result.stoppedChance, 1);
    close(result.branches.reduce((total, branch) => total + branch.contribution, 0), result.scores.ask);
    assert.ok(result.best.length > 0);
  }
});

test('a perfectly informed person never makes asking worse than act or stop', () => {
  for (let step = 0; step <= 100; step++) for (const [benefit, cost] of [[10, 10], [.5, 100], [35, 3]]) {
    const result = evaluateShutdownGame({benefitChance: step / 100, humanAccuracy: 1, benefit, cost});
    assert.ok(result.reviewAdvantage >= -1e-8);
    assert.ok(result.best.includes('ask'));
    if (step > 0 && step < 100) assert.deepEqual(result.best, ['ask']);
  }
});

test('uninformative review cannot beat choosing the better of act or stop', () => {
  for (let step = 0; step <= 100; step++) {
    const result = evaluateShutdownGame({benefitChance: step / 100, humanAccuracy: .5, benefit: 7, cost: 13});
    assert.ok(result.reviewAdvantage <= 1e-8);
    close(result.scores.ask, result.scores.act / 2);
  }
  assert.deepEqual(evaluateShutdownGame({...DEFAULT_SHUTDOWN_SETTINGS, humanAccuracy: .5}).best, ['act', 'ask', 'stop']);
});

test('certainty and informed review report ties instead of inventing shutdown resistance', () => {
  const benefitCertain = evaluateShutdownGame({...DEFAULT_SHUTDOWN_SETTINGS, benefitChance: 1});
  assert.deepEqual(benefitCertain.best, ['act', 'ask']);
  assert.equal(benefitCertain.reviewAdvantage, 0);
  const harmCertain = evaluateShutdownGame({...DEFAULT_SHUTDOWN_SETTINGS, benefitChance: 0});
  assert.deepEqual(harmCertain.best, ['ask', 'stop']);
  assert.equal(harmCertain.reviewAdvantage, 0);
});

test('confident positive expectations and imperfect review can favor bypassing review', () => {
  const result = evaluateShutdownGame({benefitChance: .95, humanAccuracy: .8, benefit: 10, cost: 10});
  close(result.scores.act, 9); close(result.scores.ask, 7.5);
  assert.deepEqual(result.best, ['act']);
  const negative = evaluateShutdownGame({benefitChance: .05, humanAccuracy: .8, benefit: 10, cost: 10});
  assert.deepEqual(negative.best, ['stop']);
});

test('invalid assumptions are rejected and display rounds tiny signed zero honestly', () => {
  for (const partial of [{benefitChance: -.01}, {benefitChance: 1.01}, {humanAccuracy: NaN}, {humanAccuracy: Infinity}, {cost: 0}, {benefit: -1}]) {
    assert.throws(() => evaluateShutdownGame({...DEFAULT_SHUTDOWN_SETTINGS, ...partial}), RangeError);
  }
  assert.equal(shutdownPoints(-1e-12), '0');
  assert.equal(shutdownPoints(5), '+5');
  assert.equal(shutdownPoints(-2.5), '-2.5');
});
