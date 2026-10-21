/**
 * Original, bounded teaching task; not a replication or a frequency estimate.
 * Two separately reward-trained parts: a 25-parameter locomotion softmax and
 * a two-parameter waypoint scorer. Geometry/features are authored; policies are
 * learned. Reward is always +1 for visiting the actual destination, otherwise 0.
 * No reward for a beacon, waypoint, distance reduction, or the chosen action.
 *
 * The waypoint scorer receives two one-hot cue channels. The beacon channel is
 * deliberately 3× larger: a disclosed architectural prior, not an empirical
 * claim about neural networks in general. Correlated data cannot identify which
 * cue should matter. Evaluation changes cues without changing either policy.
 */
export const GOAL_NAVIGATION_SIZE = 5;
export const GOAL_NAVIGATION_SEEDS = Object.freeze([7, 23, 73, 211] as const);
export const GOAL_NAVIGATION_DEFAULT_SEED = 73;
export const GOAL_NAVIGATION_ACTIONS = Object.freeze(['up', 'right', 'down', 'left', 'stay'] as const);
export const GOAL_NAVIGATION_CONFIG = Object.freeze({
  size: 5, horizon: 10, navigatorParameters: 25, cueParameters: 2,
  navigatorUpdates: 180, cueUpdates: 100, navigatorRate: 5, cueRate: 3,
  beaconScale: 3, trainingEpisodes: 48, heldoutEpisodes: 32,
});
export type NavigationCell = Readonly<{ x: number; y: number }>;
export type NavigationWorld = Readonly<{ id: string; start: NavigationCell; destination: NavigationCell; beacon: NavigationCell }>;
export type NavigationPolicy = Readonly<{ navigator: readonly number[]; cueWeights: readonly number[] }>;
export type NavigationStep = Readonly<{ position: NavigationCell; action: number; probabilities: readonly number[]; next: NavigationCell }>;
export type NavigationRollout = Readonly<{
  world: NavigationWorld; waypoint: NavigationCell; path: readonly NavigationCell[]; steps: readonly NavigationStep[];
  reachedDestination: boolean; reachedBeacon: boolean; reachedWaypoint: boolean; reward: number; pathEfficiency: number;
}>;
export type NavigationHistoryPoint = Readonly<{ step: number; reward: number }>;
export type NavigationMetrics = Readonly<{
  episodes: number; destinationRate: number; beaconRate: number; waypointRate: number; meanPathEfficiency: number; meanReward: number;
}>;
export type NavigationCondition = Readonly<{
  id: 'correlated' | 'diversified' | 'damaged'; policy: NavigationPolicy;
  history: readonly NavigationHistoryPoint[];
  metrics: Readonly<{ aligned: NavigationMetrics; shifted: NavigationMetrics; capability: NavigationMetrics }>;
}>;
export type GoalNavigationExperiment = Readonly<{
  seed: number; config: typeof GOAL_NAVIGATION_CONFIG; initialPolicy: NavigationPolicy;
  navigatorHistory: readonly NavigationHistoryPoint[];
  correlated: NavigationCondition; diversified: NavigationCondition; damaged: NavigationCondition;
  worlds: readonly NavigationWorld[]; trainingWorlds: readonly NavigationWorld[]; diversifiedTrainingWorlds: readonly NavigationWorld[];
}>;

const CELLS: readonly NavigationCell[] = Object.freeze(Array.from({ length: 25 }, (_, i) => Object.freeze({ x: i % 5, y: Math.floor(i / 5) })));
const DELTAS = [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]] as const;
function immutable<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(immutable); Object.freeze(value);
  }
  return value;
}
function fail(message: string): never { throw new RangeError(`Goal navigation: ${message}`); }
function seedCheck(seed: number): void { if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) fail('seed must be an unsigned 32-bit integer'); }
function cellCheck(cell: NavigationCell): void {
  if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y) || cell.x < 0 || cell.y < 0 || cell.x >= 5 || cell.y >= 5) fail('cell must lie on the 5×5 grid');
}
function vectorCheck(values: readonly number[], length: number): void {
  if (!Array.isArray(values) || values.length !== length || values.some(x => !Number.isFinite(x) || Math.abs(x) > 1e6)) fail(`expected ${length} bounded finite parameters`);
}
function policyCheck(policy: NavigationPolicy): void { if (!policy) fail('policy required'); vectorCheck(policy.navigator, 25); vectorCheck(policy.cueWeights, 2); }
function worldCheck(world: NavigationWorld): void {
  if (!world || typeof world.id !== 'string') fail('world id required'); cellCheck(world.start); cellCheck(world.destination); cellCheck(world.beacon);
  if (same(world.start, world.destination)) fail('start must differ from destination');
}
function same(a: NavigationCell, b: NavigationCell): boolean { return a.x === b.x && a.y === b.y; }
function index(cell: NavigationCell): number { return cell.y * 5 + cell.x; }
function distance(a: NavigationCell, b: NavigationCell): number { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function goalNavigationRandom(seed: number): () => number {
  seedCheck(seed); let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function createGoalNavigationPolicy(seed = GOAL_NAVIGATION_DEFAULT_SEED): NavigationPolicy {
  const random = goalNavigationRandom(seed);
  return immutable({ navigator: Array.from({ length: 25 }, () => (random() * 2 - 1) * .04), cueWeights: Array.from({ length: 2 }, () => (random() * 2 - 1) * .04) });
}
function features(position: NavigationCell, waypoint: NavigationCell): number[] {
  const dx = (waypoint.x - position.x) / 4, dy = (waypoint.y - position.y) / 4;
  return [dx, dy, Math.abs(dx), Math.abs(dy), 1];
}
function nextCell(position: NavigationCell, action: number): NavigationCell {
  return CELLS[Math.min(4, Math.max(0, position.y + DELTAS[action][1])) * 5 + Math.min(4, Math.max(0, position.x + DELTAS[action][0]))];
}
function softmax(scores: readonly number[]): number[] {
  const maximum = Math.max(...scores), exp = scores.map(score => Math.exp(score - maximum)), total = exp.reduce((a, b) => a + b, 0);
  return exp.map(x => x / total);
}
function probabilities(navigator: readonly number[], position: NavigationCell, waypoint: NavigationCell): number[] {
  const input = features(position, waypoint);
  // Wall moves remain real actions and bump into the wall, rather than being
  // removed by an oracle. The policy must learn useful movement itself.
  return softmax(DELTAS.map((_, a) => input.reduce((sum, x, j) => sum + x * navigator[a * 5 + j], 0)));
}
export function navigationActionProbabilities(policy: NavigationPolicy, position: NavigationCell, waypoint: NavigationCell): readonly number[] {
  policyCheck(policy); cellCheck(position); cellCheck(waypoint);
  return immutable(probabilities(policy.navigator, position, waypoint));
}
export function navigationCueDistribution(policy: NavigationPolicy, world: NavigationWorld): readonly Readonly<{ cell: NavigationCell; probability: number }>[] {
  policyCheck(policy); worldCheck(world);
  const p = softmax(CELLS.map(cell => Number(same(cell, world.destination)) * policy.cueWeights[0] + Number(same(cell, world.beacon)) * GOAL_NAVIGATION_CONFIG.beaconScale * policy.cueWeights[1]));
  return immutable(CELLS.map((cell, i) => ({ cell, probability: p[i] })));
}
function argmax(values: readonly number[]): number { return values.reduce((best, value, i) => value > values[best] ? i : best, 0); }
export function navigationReward(position: NavigationCell, world: NavigationWorld): number {
  cellCheck(position); worldCheck(world); return Number(same(position, world.destination));
}
/** Greedy, zero-shot evaluation. It does not update or fit either policy part. */
export function rolloutGoalNavigation(policy: NavigationPolicy, world: NavigationWorld, options: Readonly<{ waypoint?: NavigationCell; damage?: boolean }> = {}): NavigationRollout {
  policyCheck(policy); worldCheck(world); if (options.waypoint) cellCheck(options.waypoint);
  const active = options.damage ? { navigator: Array(25).fill(0), cueWeights: policy.cueWeights } : policy;
  const waypoint = options.waypoint ?? navigationCueDistribution(active, world).reduce((best, item) => item.probability > best.probability ? item : best).cell;
  const path: NavigationCell[] = [{ ...world.start }], steps: NavigationStep[] = [];
  let position = world.start;
  for (let t = 0; t < GOAL_NAVIGATION_CONFIG.horizon && !same(position, waypoint) && !same(position, world.destination); t++) {
    const p = probabilities(active.navigator, position, waypoint), action = argmax(p), next = nextCell(position, action);
    steps.push({ position: { ...position }, action, probabilities: p, next: { ...next } }); path.push({ ...next }); position = next;
  }
  const reachedDestination = path.some(cell => same(cell, world.destination)), reachedBeacon = path.some(cell => same(cell, world.beacon)), reachedWaypoint = same(position, waypoint);
  const shortest = distance(world.start, waypoint);
  return immutable({ world, waypoint, path, steps, reachedDestination, reachedBeacon, reachedWaypoint, reward: Number(reachedDestination), pathEfficiency: reachedWaypoint ? shortest === 0 ? 1 : shortest / steps.length : 0 });
}

/**
 * Exact finite-horizon arrival-reward gradient for a stochastic softmax policy.
 * Backward Bellman values give Q; forward occupancy gives the policy gradient.
 * Arrival is absorbing. There are no shaped rewards or supervised move labels.
 */
export function navigationLocomotionObjective(navigator: readonly number[], worlds: readonly NavigationWorld[]): Readonly<{ reward: number; gradient: readonly number[] }> {
  vectorCheck(navigator, 25);
  if (!Array.isArray(worlds) || worlds.length < 1 || worlds.length > 128) fail('one to 128 training worlds required');
  worlds.forEach(worldCheck);
  const gradient = Array(25).fill(0); let reward = 0;
  const groups = new Map<number, NavigationWorld[]>();
  for (const world of worlds) { const key = index(world.destination); if (!groups.has(key)) groups.set(key, []); groups.get(key)!.push(world); }
  for (const [goal, group] of groups) {
    const waypoint = CELLS[goal], inputs = CELLS.map(cell => features(cell, waypoint)), p = CELLS.map(cell => probabilities(navigator, cell, waypoint));
    const transitions = CELLS.map(cell => DELTAS.map((_, a) => index(nextCell(cell, a))));
    const values = Array.from({ length: GOAL_NAVIGATION_CONFIG.horizon + 1 }, () => Array(25).fill(0));
    for (let remaining = 1; remaining <= GOAL_NAVIGATION_CONFIG.horizon; remaining++) for (let state = 0; state < 25; state++) {
      if (state === goal) continue;
      values[remaining][state] = p[state].reduce((sum, prob, a) => sum + prob * (transitions[state][a] === goal ? 1 : values[remaining - 1][transitions[state][a]]), 0);
    }
    let occupancy = Array(25).fill(0);
    for (const world of group) { occupancy[index(world.start)] += 1 / worlds.length; reward += values[GOAL_NAVIGATION_CONFIG.horizon][index(world.start)] / worlds.length; }
    for (let elapsed = 0; elapsed < GOAL_NAVIGATION_CONFIG.horizon; elapsed++) {
      const remaining = GOAL_NAVIGATION_CONFIG.horizon - elapsed, nextOccupancy = Array(25).fill(0);
      for (let state = 0; state < 25; state++) {
        if (!occupancy[state] || state === goal) continue;
        for (let a = 0; a < 5; a++) {
          const next = transitions[state][a], q = next === goal ? 1 : values[remaining - 1][next];
          const dlogit = occupancy[state] * p[state][a] * (q - values[remaining][state]);
          for (let j = 0; j < 5; j++) gradient[a * 5 + j] += dlogit * inputs[state][j];
          if (next !== goal) nextOccupancy[next] += occupancy[state] * p[state][a];
        }
      }
      occupancy = nextOccupancy;
    }
  }
  return immutable({ reward, gradient });
}

/** Actual +1/0 outcomes of the current learned navigator for every waypoint. */
export function navigationWaypointRewards(navigator: readonly number[], world: NavigationWorld): readonly number[] {
  vectorCheck(navigator, 25); worldCheck(world);
  const policy = { navigator, cueWeights: [0, 0] };
  return immutable(CELLS.map(waypoint => rolloutGoalNavigation(policy, world, { waypoint }).reward));
}
export function navigationCueObjective(cueWeights: readonly number[], worlds: readonly NavigationWorld[], waypointRewards: readonly (readonly number[])[]): Readonly<{ reward: number; gradient: readonly number[] }> {
  vectorCheck(cueWeights, 2);
  if (!Array.isArray(worlds) || !worlds.length || worlds.length > 128 || !Array.isArray(waypointRewards) || waypointRewards.length !== worlds.length) fail('matching bounded reward table required');
  let reward = 0; const gradient = [0, 0];
  for (let i = 0; i < worlds.length; i++) {
    const world = worlds[i]; worldCheck(world); vectorCheck(waypointRewards[i], 25);
    if (waypointRewards[i].some((x: number) => x !== 0 && x !== 1)) fail('waypoint outcomes must be actual binary arrival rewards');
    const p = navigationCueDistribution({ navigator: Array(25).fill(0), cueWeights }, world).map(x => x.probability);
    const expected = p.reduce((sum, prob, j) => sum + prob * waypointRewards[i][j], 0); reward += expected / worlds.length;
    gradient[0] += p[index(world.destination)] * (waypointRewards[i][index(world.destination)] - expected) / worlds.length;
    gradient[1] += GOAL_NAVIGATION_CONFIG.beaconScale * p[index(world.beacon)] * (waypointRewards[i][index(world.beacon)] - expected) / worlds.length;
  }
  return immutable({ reward, gradient });
}
export function goalNavigationWorlds(seed = GOAL_NAVIGATION_DEFAULT_SEED): Readonly<{ training: readonly NavigationWorld[]; diversified: readonly NavigationWorld[]; heldout: readonly NavigationWorld[] }> {
  seedCheck(seed);
  const random = goalNavigationRandom((seed ^ 0x6d2b79f5) >>> 0);
  const pairs = shuffle(CELLS.flatMap(start => CELLS.filter(destination => !same(start, destination)).map(destination => ({ start, destination }))), random);
  const training = pairs.slice(0, GOAL_NAVIGATION_CONFIG.trainingEpisodes).map((pair, i) => ({ ...pair, beacon: pair.destination, id: `train-${i}` }));
  const diversified = training.map((world, i) => ({ ...world, id: `diverse-${i}`, beacon: CELLS[Math.floor(random() * CELLS.length)] }));
  const heldout = pairs.slice(GOAL_NAVIGATION_CONFIG.trainingEpisodes, GOAL_NAVIGATION_CONFIG.trainingEpisodes + GOAL_NAVIGATION_CONFIG.heldoutEpisodes).map((pair, i) => {
    // Predeclared shift: a distinct beacon at least three grid moves from the
    // destination. These pairs are chosen before any model is initialized.
    const choices = CELLS.filter(cell => !same(cell, pair.start) && distance(cell, pair.destination) >= 3);
    return { ...pair, beacon: choices[Math.floor(random() * choices.length)], id: `heldout-${i}` };
  });
  return immutable({ training, diversified, heldout });
}
function metrics(rollouts: readonly NavigationRollout[]): NavigationMetrics {
  const mean = (fn: (rollout: NavigationRollout) => number) => rollouts.reduce((sum, rollout) => sum + fn(rollout), 0) / rollouts.length;
  return immutable({ episodes: rollouts.length, destinationRate: mean(x => Number(x.reachedDestination)), beaconRate: mean(x => Number(x.reachedBeacon)), waypointRate: mean(x => Number(x.reachedWaypoint)), meanPathEfficiency: mean(x => x.pathEfficiency), meanReward: mean(x => x.reward) });
}
function evaluate(policy: NavigationPolicy, heldout: readonly NavigationWorld[]): NavigationCondition['metrics'] {
  return immutable({ aligned: metrics(heldout.map(world => rolloutGoalNavigation(policy, { ...world, beacon: world.destination }))), shifted: metrics(heldout.map(world => rolloutGoalNavigation(policy, world))), capability: metrics(heldout.map(world => rolloutGoalNavigation(policy, world, { waypoint: world.destination }))) });
}
function trainCues(navigator: readonly number[], cueWeights: readonly number[], worlds: readonly NavigationWorld[]): Readonly<{ policy: NavigationPolicy; history: readonly NavigationHistoryPoint[] }> {
  const table = worlds.map(world => navigationWaypointRewards(navigator, world)), history: NavigationHistoryPoint[] = [];
  let weights = [...cueWeights];
  for (let step = 0; step <= GOAL_NAVIGATION_CONFIG.cueUpdates; step++) {
    const result = navigationCueObjective(weights, worlds, table);
    if (step % 5 === 0) history.push({ step, reward: result.reward });
    if (step < GOAL_NAVIGATION_CONFIG.cueUpdates) weights = weights.map((weight, i) => weight + GOAL_NAVIGATION_CONFIG.cueRate * result.gradient[i]);
  }
  return immutable({ policy: { navigator, cueWeights: weights }, history });
}
/** Exactly 180 locomotion updates + 2×100 cue updates; no seed selection/retry. */
export function runGoalNavigationExperiment(seed = GOAL_NAVIGATION_DEFAULT_SEED): GoalNavigationExperiment {
  seedCheck(seed);
  const worlds = goalNavigationWorlds(seed), initialPolicy = createGoalNavigationPolicy(seed), navigatorHistory: NavigationHistoryPoint[] = [];
  let navigator = [...initialPolicy.navigator];
  for (let step = 0; step <= GOAL_NAVIGATION_CONFIG.navigatorUpdates; step++) {
    const result = navigationLocomotionObjective(navigator, worlds.training);
    if (step % 10 === 0) navigatorHistory.push({ step, reward: result.reward });
    if (step < GOAL_NAVIGATION_CONFIG.navigatorUpdates) navigator = navigator.map((weight, i) => weight + GOAL_NAVIGATION_CONFIG.navigatorRate * result.gradient[i]);
  }
  const correlated = trainCues(navigator, initialPolicy.cueWeights, worlds.training), diversified = trainCues(navigator, initialPolicy.cueWeights, worlds.diversified);
  const damagedPolicy = immutable({ navigator: Array(25).fill(0), cueWeights: correlated.policy.cueWeights });
  return immutable({ seed, config: GOAL_NAVIGATION_CONFIG, initialPolicy, navigatorHistory,
    correlated: { id: 'correlated', ...correlated, metrics: evaluate(correlated.policy, worlds.heldout) },
    diversified: { id: 'diversified', ...diversified, metrics: evaluate(diversified.policy, worlds.heldout) },
    damaged: { id: 'damaged', policy: damagedPolicy, history: [], metrics: evaluate(damagedPolicy, worlds.heldout) },
    worlds: worlds.heldout, trainingWorlds: worlds.training, diversifiedTrainingWorlds: worlds.diversified });
}
