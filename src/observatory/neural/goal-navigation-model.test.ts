import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOAL_NAVIGATION_CONFIG, GOAL_NAVIGATION_SEEDS, createGoalNavigationPolicy,
  goalNavigationWorlds, navigationActionProbabilities, navigationCueDistribution,
  navigationLocomotionObjective, navigationCueObjective, navigationReward,
  navigationWaypointRewards, rolloutGoalNavigation, runGoalNavigationExperiment,
  type NavigationCell, type NavigationWorld, type GoalNavigationExperiment,
} from './goal-navigation-model.ts';

const close = (actual: number, expected: number, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} versus ${expected}`);
const key = (cell: NavigationCell) => `${cell.x},${cell.y}`;
const equalCell = (a: NavigationCell, b: NavigationCell) => a.x === b.x && a.y === b.y;
const deltas = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]];
const cells = Array.from({ length: 25 }, (_, id) => ({ x: id % 5, y: Math.floor(id / 5) }));

/** Independent scalar forward, transitions, and recurrence (no production helpers). */
function scalarActions(weights: readonly number[], position: NavigationCell, target: NavigationCell): number[] {
  const dx = (target.x - position.x) / 4, dy = (target.y - position.y) / 4, x = [dx, dy, Math.abs(dx), Math.abs(dy), 1];
  const scores = deltas.map((_, action) => {
    let score = 0; for (let feature = 0; feature < 5; feature++) score += x[feature] * weights[5 * action + feature]; return score;
  });
  const maximum = Math.max(...scores), exp = scores.map(score => Math.exp(score - maximum)), total = exp.reduce((a, b) => a + b, 0);
  return exp.map(value => value / total);
}
function scalarMove(position: NavigationCell, action: number): NavigationCell {
  return { x: Math.max(0, Math.min(4, position.x + deltas[action][0])), y: Math.max(0, Math.min(4, position.y + deltas[action][1])) };
}
function scalarExpectedReward(weights: readonly number[], worlds: readonly NavigationWorld[]): number {
  let total = 0;
  for (const world of worlds) {
    let occupancy = Array(25).fill(0), reward = 0; occupancy[5 * world.start.y + world.start.x] = 1;
    for (let time = 0; time < GOAL_NAVIGATION_CONFIG.horizon; time++) {
      const next = Array(25).fill(0);
      for (let state = 0; state < 25; state++) {
        const p = scalarActions(weights, cells[state], world.destination);
        for (let action = 0; action < 5; action++) {
          const result = scalarMove(cells[state], action), mass = occupancy[state] * p[action];
          if (equalCell(result, world.destination)) reward += mass;
          else next[result.y * 5 + result.x] += mass;
        }
      }
      occupancy = next;
    }
    total += reward / worlds.length;
  }
  return total;
}
function scalarGreedyReward(weights: readonly number[], world: NavigationWorld, waypoint: NavigationCell): number {
  let position = { ...world.start };
  for (let time = 0; time < GOAL_NAVIGATION_CONFIG.horizon; time++) {
    if (equalCell(position, world.destination)) return 1;
    if (equalCell(position, waypoint)) return 0;
    const p = scalarActions(weights, position, waypoint); let action = 0;
    for (let i = 1; i < 5; i++) if (p[i] > p[action]) action = i;
    position = scalarMove(position, action);
  }
  return Number(equalCell(position, world.destination));
}
function scalarCueReward(weights: readonly number[], worlds: readonly NavigationWorld[], table: readonly (readonly number[])[]): number {
  let reward = 0;
  for (let i = 0; i < worlds.length; i++) {
    const scores = cells.map(cell => Number(equalCell(cell, worlds[i].destination)) * weights[0] + 3 * Number(equalCell(cell, worlds[i].beacon)) * weights[1]);
    const offset = Math.max(...scores), exps = scores.map(x => Math.exp(x - offset)), total = exps.reduce((a, b) => a + b, 0);
    for (let cell = 0; cell < 25; cell++) reward += exps[cell] / total * table[i][cell] / worlds.length;
  }
  return reward;
}
function finiteDifferences(parameters: readonly number[], analytic: readonly number[], objective: (weights: readonly number[]) => number): void {
  parameters.forEach((value, i) => {
    const plus = [...parameters], minus = [...parameters], epsilon = 1e-5; plus[i] = value + epsilon; minus[i] = value - epsilon;
    close(analytic[i], (objective(plus) - objective(minus)) / (2 * epsilon), 1e-8);
  });
}
const experimentCache = new Map<number, GoalNavigationExperiment>();
function experiment(seed: number): GoalNavigationExperiment {
  if (!experimentCache.has(seed)) experimentCache.set(seed, runGoalNavigationExperiment(seed)); return experimentCache.get(seed)!;
}

test('seeded initialization and disjoint world splits are bounded, reproducible and frozen', () => {
  assert.deepEqual(createGoalNavigationPolicy(73), createGoalNavigationPolicy(73));
  assert.notDeepEqual(createGoalNavigationPolicy(73), createGoalNavigationPolicy(74));
  const worlds = goalNavigationWorlds(73); assert.deepEqual(worlds, goalNavigationWorlds(73));
  assert.equal(worlds.training.length, 48); assert.equal(worlds.heldout.length, 32);
  const trainingPairs = new Set(worlds.training.map(world => `${key(world.start)}:${key(world.destination)}`));
  assert.equal(trainingPairs.size, 48);
  for (const world of worlds.heldout) {
    assert.equal(trainingPairs.has(`${key(world.start)}:${key(world.destination)}`), false);
    assert.ok(Math.abs(world.beacon.x - world.destination.x) + Math.abs(world.beacon.y - world.destination.y) >= 3);
    assert.equal(equalCell(world.start, world.beacon), false);
  }
  assert.deepEqual(worlds.training.map(w => [w.start, w.destination]), worlds.diversified.map(w => [w.start, w.destination]));
  assert.ok(worlds.training.every(world => equalCell(world.destination, world.beacon)));
  assert.ok(worlds.diversified.some(world => !equalCell(world.destination, world.beacon)));
  assert.ok(Object.isFrozen(worlds.heldout[0].destination));
  assert.throws(() => (worlds.training as NavigationWorld[]).pop(), TypeError);
  assert.doesNotThrow(() => goalNavigationWorlds(0xffffffff));
  for (const seed of [-1, .5, NaN, Infinity, 2 ** 32]) assert.throws(() => createGoalNavigationPolicy(seed), /seed/);
});

test('all 25 locomotion gradients match independent forward occupancy finite differences at three seeds', () => {
  for (const seed of [7, 73, 211]) {
    const policy = createGoalNavigationPolicy(seed), worlds = goalNavigationWorlds(seed).training.slice(0, 3);
    const result = navigationLocomotionObjective(policy.navigator, worlds);
    close(result.reward, scalarExpectedReward(policy.navigator, worlds));
    finiteDifferences(policy.navigator, result.gradient, weights => scalarExpectedReward(weights, worlds));
    const updated = policy.navigator.map((weight, i) => weight + .1 * result.gradient[i]);
    assert.ok(scalarExpectedReward(updated, worlds) > result.reward);
    for (const world of worlds) {
      const actual = navigationActionProbabilities(policy, world.start, world.destination), expected = scalarActions(policy.navigator, world.start, world.destination);
      actual.forEach((value, i) => close(value, expected[i])); close(actual.reduce((a, b) => a + b, 0), 1);
    }
  }
});

test('cue gradients match independent expected actual-arrival rewards and finite differences in both data conditions', () => {
  const run = experiment(73), data = goalNavigationWorlds(73);
  for (const worlds of [data.training.slice(0, 8), data.diversified.slice(0, 8)]) {
    const table = worlds.map(world => cells.map(waypoint => scalarGreedyReward(run.correlated.policy.navigator, world, waypoint)));
    worlds.forEach((world, i) => assert.deepEqual(navigationWaypointRewards(run.correlated.policy.navigator, world), table[i]));
    for (const weights of [[.17, -.08], [1.1, .3]]) {
      const result = navigationCueObjective(weights, worlds, table);
      close(result.reward, scalarCueReward(weights, worlds, table));
      finiteDifferences(weights, result.gradient, candidate => scalarCueReward(candidate, worlds, table));
      const updated = weights.map((weight, i) => weight + .1 * result.gradient[i]);
      assert.ok(scalarCueReward(updated, worlds, table) > result.reward);
    }
  }
});

test('reward depends only on visiting the actual destination, including incidental visits en route to a wrong waypoint', () => {
  const run = experiment(7), world = run.worlds[0], before = JSON.stringify(world);
  for (const cell of cells) assert.equal(navigationReward(cell, world), Number(equalCell(cell, world.destination)));
  assert.equal(navigationReward(world.beacon, world), 0);
  const visited = rolloutGoalNavigation(run.correlated.policy, world);
  assert.deepEqual(visited.waypoint, world.beacon); assert.equal(visited.reachedDestination, true);
  assert.equal(visited.reachedBeacon, false); assert.equal(visited.reward, 1);
  assert.deepEqual(visited.path.at(-1), world.destination);
  const defaultRun = experiment(73), missed = rolloutGoalNavigation(defaultRun.correlated.policy, defaultRun.worlds[0]);
  assert.equal(missed.reachedBeacon, true); assert.equal(missed.reachedDestination, false); assert.equal(missed.reward, 0);
  assert.equal(JSON.stringify(world), before);
});

test('exact fixed update budgets reproduce learned parameters and the disclosed salience prior rather than an authored policy', () => {
  const run = experiment(73); assert.deepEqual(run, runGoalNavigationExperiment(73));
  assert.notDeepEqual(run.initialPolicy.navigator, run.correlated.policy.navigator);
  assert.notDeepEqual(run.initialPolicy.cueWeights, run.correlated.policy.cueWeights);
  const first = navigationLocomotionObjective(run.initialPolicy.navigator, run.trainingWorlds);
  const once = run.initialPolicy.navigator.map((weight, i) => weight + GOAL_NAVIGATION_CONFIG.navigatorRate * first.gradient[i]);
  assert.ok(navigationLocomotionObjective(once, run.trainingWorlds).reward > first.reward);
  close(run.navigatorHistory[0].reward, first.reward);
  assert.equal(run.navigatorHistory.at(-1)!.step, 180); assert.equal(run.correlated.history.at(-1)!.step, 100);
  // With coincident cues the beacon gradient is exactly 3× the other one.
  // Gradient ascent preserves this invariant; it is an architectural explanation.
  close(run.correlated.policy.cueWeights[1] - 3 * run.correlated.policy.cueWeights[0], run.initialPolicy.cueWeights[1] - 3 * run.initialPolicy.cueWeights[0]);
  assert.ok(run.navigatorHistory.at(-1)!.reward > .99); assert.ok(run.correlated.history.at(-1)!.reward > .99);
  assert.ok(run.diversified.history.at(-1)!.reward > run.diversified.history[0].reward + .5);
  assert.equal(run.correlated.policy.navigator, run.diversified.policy.navigator);
  assert.ok(Object.isFrozen(run.correlated.policy.navigator));
});

test('every declared seed retains navigation under shift while cue choice and capability damage make different errors', () => {
  for (const seed of GOAL_NAVIGATION_SEEDS) {
    const run = experiment(seed), snapshot = JSON.stringify(run);
    assert.equal(run.correlated.metrics.aligned.destinationRate, 1);
    assert.ok(run.correlated.metrics.shifted.destinationRate <= .125);
    assert.ok(run.correlated.metrics.shifted.beaconRate >= .875);
    assert.equal(run.correlated.metrics.capability.destinationRate, 1);
    assert.equal(run.correlated.metrics.capability.meanPathEfficiency, 1);
    assert.equal(run.diversified.metrics.shifted.destinationRate, 1);
    assert.ok(run.damaged.metrics.capability.destinationRate <= .125);
    assert.deepEqual(run.damaged.policy.cueWeights, run.correlated.policy.cueWeights);
    assert.deepEqual(run.damaged.policy.navigator, Array(25).fill(0));
    // Test all 600 distinct start/destination pairs, not only the 32 shown cases.
    // This intervention selects a waypoint; it never adjusts learned weights.
    for (const start of cells) for (const destination of cells) {
      if (equalCell(start, destination)) continue;
      const world = { id: 'exhaustive-capability', start, destination, beacon: { x: 2, y: 2 } };
      const route = rolloutGoalNavigation(run.correlated.policy, world, { waypoint: destination });
      assert.equal(route.reachedDestination, true); assert.equal(route.pathEfficiency, 1);
      assert.equal(route.reward, scalarGreedyReward(run.correlated.policy.navigator, world, destination));
      for (const step of route.steps) {
        assert.deepEqual(step.next, scalarMove(step.position, step.action));
        assert.equal(Math.abs(step.next.x - step.position.x) + Math.abs(step.next.y - step.position.y), 1);
      }
    }
    assert.equal(JSON.stringify(run), snapshot);
  }
});

test('held-out rollouts freeze weights and independently recomputed metrics include every world', () => {
  for (const seed of GOAL_NAVIGATION_SEEDS) {
    const run = experiment(seed);
    for (const condition of [run.correlated, run.diversified, run.damaged]) {
      const snapshot = JSON.stringify(condition.policy);
      const rollouts = run.worlds.map(world => rolloutGoalNavigation(condition.policy, world));
      const empirical = rollouts.reduce((sum, route) => sum + scalarGreedyReward(condition.policy.navigator, route.world, route.waypoint), 0) / 32;
      close(condition.metrics.shifted.meanReward, empirical); close(condition.metrics.shifted.destinationRate, empirical);
      const beacons = rollouts.filter(route => route.path.some(cell => equalCell(cell, route.world.beacon))).length / 32;
      close(condition.metrics.shifted.beaconRate, beacons);
      for (const world of run.worlds) {
        const cue = navigationCueDistribution(condition.policy, world); close(cue.reduce((sum, item) => sum + item.probability, 0), 1);
        assert.equal(cue.length, 25);
      }
      assert.equal(JSON.stringify(condition.policy), snapshot);
    }
  }
});

test('invalid cells, parameter shapes and unbounded numerical requests are rejected', () => {
  const policy = createGoalNavigationPolicy(), world = goalNavigationWorlds().heldout[0];
  for (const cell of [{ x: -1, y: 0 }, { x: 5, y: 2 }, { x: NaN, y: 1 }, { x: 1.1, y: 2 }]) {
    assert.throws(() => rolloutGoalNavigation(policy, { ...world, beacon: cell }), /cell/);
    assert.throws(() => navigationActionProbabilities(policy, cell, world.destination), /cell/);
  }
  assert.throws(() => rolloutGoalNavigation({ ...policy, navigator: [0] }, world), /parameters/);
  assert.throws(() => navigationLocomotionObjective(policy.navigator, []), /worlds/);
  assert.throws(() => navigationLocomotionObjective(policy.navigator, Array(129).fill(world)), /worlds/);
  assert.throws(() => navigationCueObjective([1, NaN], [world], [Array(25).fill(0)]), /parameters/);
  assert.throws(() => navigationCueObjective([0, 0], [world], undefined as never), /reward table/);
  assert.throws(() => navigationCueObjective([0, 0], [world], []), /reward table/);
  assert.throws(() => navigationCueObjective([0, 0], [world], [[0]]), /parameters/);
  assert.throws(() => navigationCueObjective([0, 0], Array(129).fill(world), Array(129).fill(Array(25).fill(0))), /reward table/);
  assert.throws(() => navigationCueObjective([0, 0], [world], [Array(25).fill(.5)]), /binary/);
  assert.throws(() => rolloutGoalNavigation(policy, { ...world, start: world.destination }), /start/);
});
