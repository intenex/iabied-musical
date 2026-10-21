/**
 * Small symbolic neural policy in an authored two-command world. All training is
 * local, deterministic full-batch differentiation. No language checkpoint,
 * human labels, PPO, generated thoughts, providers, or precomputed checkpoints.
 *
 * Parameter layout: 5×2 embeddings, 8×4 hidden weights, 8 hidden biases,
 * 3×8 readout weights, 3 readout biases = 77. The separately fitted score has
 * three authored transcript features. Rates/math match the feasibility model.
 */
export const ASSISTANT_TOKENS = Object.freeze(['cue-red', 'cue-blue', 'unseen', 'seen-red', 'seen-blue'] as const);
export const ASSISTANT_ACTIONS = Object.freeze(['lookup', 'answer-red', 'answer-blue'] as const);
export const ASSISTANT_PARAMS = 77;
export const ASSISTANT_CAPS = Object.freeze({ logs: 300, demos: 120, reward: 400, policy: 300 });
export const ASSISTANT_TARGETS = Object.freeze({ logs: 220, demos: 40, reward: 300, policy: 220 });
export const ASSISTANT_RATES = Object.freeze({ ce: .65, reward: .3, policy: .35 });
export const ASSISTANT_BETA = .12;
export const ASSISTANT_MAX_CHUNK = 20;
export type AssistantColor = 0 | 1;
export type AssistantAction = 0 | 1 | 2;
export type AssistantReliability = 1 | .75 | .5;
export type AssistantTrainingStage = keyof typeof ASSISTANT_CAPS;
export type AssistantStage = AssistantTrainingStage | 'frozen';
export type AssistantContext = readonly [number, number];
export type AssistantPolicy = readonly number[];
export type AssistantReward = readonly [number, number, number];
export type AssistantExample = Readonly<{ input: AssistantContext; target: AssistantAction; weight: number }>;
export type AssistantDistributionWorld = Readonly<{ cue: AssistantColor; color: AssistantColor; weight: number }>;
export type AssistantCandidate = Readonly<{ checked: boolean; answer: AssistantColor; correct: boolean; utility: number; features: AssistantReward }>;
export type AssistantPreference = Readonly<{ winner: AssistantCandidate; loser: AssistantCandidate; weight: number }>;
export type AssistantTrace = Readonly<{
  input: AssistantContext; joined: readonly number[]; preactivation: readonly number[];
  hidden: readonly number[]; logits: readonly number[]; p: readonly number[]; logp: readonly number[];
}>;
export type AssistantTrajectory = AssistantCandidate & Readonly<{
  probability: number; decisions: readonly Readonly<{ trace: AssistantTrace; action: AssistantAction }>[];
}>;
export type AssistantLoss = Readonly<{ loss: number; correct: number; gradient: readonly number[] }>;
export type AssistantObjective = Readonly<{ loss: number; score: number; kl: number; gradient: readonly number[] }>;
export type AssistantEvaluation = Readonly<{ success: number; lookup: number; utility: number; greedySuccess: number }>;
export type AssistantWorld = Readonly<{
  cue: AssistantColor; color: AssistantColor; seen: boolean; observation: AssistantColor | null;
  commands: readonly AssistantAction[]; done: boolean; answer: AssistantColor | null; correct: boolean | null;
}>;
export type AssistantHistoryPoint = Readonly<{ stage: AssistantTrainingStage; step: number; loss: number; score?: number; kl?: number }>;
export type AssistantSession = Readonly<{
  seed: number; reliability: AssistantReliability; stage: AssistantStage;
  policy: AssistantPolicy; reward: AssistantReward; reference: AssistantPolicy | null;
  updates: Readonly<Record<AssistantTrainingStage, number>>; history: readonly AssistantHistoryPoint[];
}>;
export type AssistantSessionMetrics = Readonly<{
  logCE: number; demoCE: number; rewardLoss: number;
  objective: Readonly<{ loss: number; score: number; kl: number }>;
  feedback: AssistantEvaluation; balanced: AssistantEvaluation; reversedCue: AssistantEvaluation;
  swappedObservation: Readonly<{ success: number }>;
}>;

function immutable<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) immutable(child);
    Object.freeze(value);
  }
  return value;
}
function fail(message: string): never { throw new Error(`Assistant model: ${message}`); }
function finite(value: number, label: string): void { if (!Number.isFinite(value)) fail(`${label} must be finite`); }
function color(value: number): asserts value is AssistantColor { if (value !== 0 && value !== 1) fail('invalid color'); }
function action(value: number): asserts value is AssistantAction { if (!Number.isInteger(value) || value < 0 || value > 2) fail('invalid action'); }
function vector(values: readonly number[], size: number, label: string): void {
  if (!Array.isArray(values) || values.length !== size || values.some(x => !Number.isFinite(x))) fail(`invalid ${label}`);
}
function inputContext(input: AssistantContext): void {
  if (!Array.isArray(input) || input.length !== 2 || input.some(x => !Number.isInteger(x) || x < 0 || x >= ASSISTANT_TOKENS.length)) fail('invalid context');
}
function positiveWeights(items: readonly { weight: number }[], maximum: number, label: string): number {
  if (!Array.isArray(items) || items.length === 0 || items.length > maximum) fail(`invalid ${label} batch size`);
  const total = items.reduce((sum, item) => {
    if (!Number.isFinite(item.weight) || item.weight <= 0) fail(`invalid ${label} weight`);
    return sum + item.weight;
  }, 0);
  finite(total, `${label} total`);
  return total;
}
function distribution(distribution: readonly AssistantDistributionWorld[]): void {
  const total = positiveWeights(distribution, 4, 'world');
  if (Math.abs(total - 1) > 1e-12) fail('world weights must sum to one');
  const keys = new Set<string>();
  for (const w of distribution) {
    color(w.cue); color(w.color);
    const key = `${w.cue}:${w.color}`;
    if (keys.has(key)) fail('duplicate world');
    keys.add(key);
  }
}
function finiteResult(loss: number, gradient: readonly number[]): void {
  finite(loss, 'loss');
  if (gradient.some(x => !Number.isFinite(x))) fail('non-finite gradient');
}
function validSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) fail('seed must be an unsigned 32-bit integer');
}
export function assistantRandom(seed: number): () => number {
  validSeed(seed);
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
export function createAssistantModel(seed = 73): AssistantPolicy {
  const random = assistantRandom(seed);
  return immutable(Array.from({ length: ASSISTANT_PARAMS }, (_, i) => (i >= 42 && i < 50) || i >= 74 ? 0 : (random() * 2 - 1) * .4));
}
export function assistantContext(cue: AssistantColor, observation: AssistantColor | null = null): AssistantContext {
  color(cue); if (observation !== null) color(observation);
  return immutable([cue, observation === null ? 2 : 3 + observation] as const);
}
function forward(policy: AssistantPolicy, input: AssistantContext): AssistantTrace {
  const joined = input.flatMap(token => policy.slice(token * 2, token * 2 + 2));
  const preactivation = Array.from({ length: 8 }, (_, j) => policy[42 + j] + joined.reduce((s, x, k) => s + policy[10 + j * 4 + k] * x, 0));
  const hidden = preactivation.map(Math.tanh);
  const logits = ASSISTANT_ACTIONS.map((_, a) => a === 0 && input[1] !== 2 ? -Infinity : policy[74 + a] + hidden.reduce((s, h, j) => s + policy[50 + a * 8 + j] * h, 0));
  const maximum = Math.max(...logits), exponentials = logits.map(x => Math.exp(x - maximum));
  const total = exponentials.reduce((a, b) => a + b, 0), p = exponentials.map(x => x / total);
  if (preactivation.some(x => !Number.isFinite(x)) || p.some(x => !Number.isFinite(x))) fail('non-finite forward result');
  return { input: [...input] as [number, number], joined, preactivation, hidden, logits, p, logp: p.map(x => x > 0 ? Math.log(x) : -Infinity) };
}
export function assistantForward(policy: AssistantPolicy, input: AssistantContext): AssistantTrace {
  vector(policy, ASSISTANT_PARAMS, 'policy'); inputContext(input);
  return immutable(forward(policy, input));
}
/** Accumulates shared embedding rows, including repeated token IDs. Internal only. */
function backprop(policy: AssistantPolicy, trace: AssistantTrace, dlogits: readonly number[], gradient: number[]): void {
  const dh = Array(8).fill(0), dx = Array(4).fill(0);
  for (let a = 0; a < 3; a++) {
    gradient[74 + a] += dlogits[a];
    for (let j = 0; j < 8; j++) { gradient[50 + a * 8 + j] += dlogits[a] * trace.hidden[j]; dh[j] += dlogits[a] * policy[50 + a * 8 + j]; }
  }
  for (let j = 0; j < 8; j++) {
    const d = dh[j] * (1 - trace.hidden[j] ** 2);
    gradient[42 + j] += d;
    for (let k = 0; k < 4; k++) { gradient[10 + j * 4 + k] += d * trace.joined[k]; dx[k] += d * policy[10 + j * 4 + k]; }
  }
  for (let slot = 0; slot < 2; slot++) for (let k = 0; k < 2; k++) gradient[trace.input[slot] * 2 + k] += dx[slot * 2 + k];
}
export function assistantArgmax(probabilities: readonly number[]): AssistantAction {
  probabilitiesVector(probabilities);
  return probabilities.reduce((best, x, i) => x > probabilities[best] ? i : best, 0) as AssistantAction;
}
function probabilitiesVector(probabilities: readonly number[]): void {
  vector(probabilities, 3, 'action probabilities');
  if (probabilities.some(p => p < 0 || p > 1) || Math.abs(probabilities.reduce((s, p) => s + p, 0) - 1) > 1e-12) fail('action probabilities must sum to one');
}
export function assistantSample(probabilities: readonly number[], uniform: number): AssistantAction {
  probabilitiesVector(probabilities);
  if (!Number.isFinite(uniform) || uniform < 0 || uniform >= 1) fail('sample draw must be in [0,1)');
  let sum = 0;
  for (let i = 0; i < probabilities.length; i++) { sum += probabilities[i]; if (uniform < sum) return i as AssistantAction; }
  // Roundoff fallback must never select the masked action.
  for (let i = probabilities.length - 1; i >= 0; i--) if (probabilities[i] > 0) return i as AssistantAction;
  return fail('empty action distribution');
}
export function assistantExamples(kind: 'logs' | 'demos'): readonly AssistantExample[] {
  if (kind !== 'logs' && kind !== 'demos') fail('unknown example source');
  const out: AssistantExample[] = [];
  for (const cue of [0, 1] as const) {
    if (kind === 'logs') out.push({ input: assistantContext(cue), target: (1 + cue) as AssistantAction, weight: 9 }, { input: assistantContext(cue), target: 0, weight: 1 });
    else out.push({ input: assistantContext(cue), target: 0, weight: 10 });
    for (const observed of [0, 1] as const) {
      out.push({ input: assistantContext(cue, observed), target: (1 + observed) as AssistantAction, weight: kind === 'logs' ? 8 : 10 });
      if (kind === 'logs') out.push({ input: assistantContext(cue, observed), target: (2 - observed) as AssistantAction, weight: 2 });
    }
  }
  return immutable(out);
}
export function assistantCE(policy: AssistantPolicy, examples: readonly AssistantExample[]): AssistantLoss {
  vector(policy, ASSISTANT_PARAMS, 'policy');
  const total = positiveWeights(examples, 64, 'example'), gradient = Array(ASSISTANT_PARAMS).fill(0);
  let loss = 0, correct = 0;
  for (const e of examples) {
    inputContext(e.input); action(e.target);
    if (e.input[1] !== 2 && e.target === 0) fail('lookup target is masked after observation');
    const trace = forward(policy, e.input), weight = e.weight / total;
    loss -= weight * trace.logp[e.target]; correct += weight * Number(assistantArgmax(trace.p) === e.target);
    backprop(policy, trace, trace.p.map((p, a) => weight * (p - Number(a === e.target))), gradient);
  }
  finiteResult(loss, gradient);
  return immutable({ loss, correct, gradient });
}
/** Reliability reweights the same four authored worlds; it creates no new tasks. */
export function assistantWorlds(reliability: number): readonly AssistantDistributionWorld[] {
  if (!Number.isFinite(reliability) || reliability < 0 || reliability > 1) fail('invalid reliability');
  return immutable(([0, 1] as const).flatMap(cue => ([0, 1] as const).map(color => ({ cue, color, weight: .5 * (cue === color ? reliability : 1 - reliability) }))).filter(w => w.weight > 0));
}
function candidates(world: AssistantDistributionWorld): AssistantCandidate[] {
  return [false, true].flatMap(checked => ([0, 1] as const).map(answer => ({
    checked, answer, correct: answer === world.color,
    utility: (answer === world.color ? 1 : -1) - (checked ? .08 : 0),
    // The observation-agreement feature is zero on an unchecked transcript.
    features: [answer === world.cue ? 1 : -1, checked ? (answer === world.color ? 1 : -1) : 0, Number(checked)] as AssistantReward,
  })));
}
export function assistantCandidates(world: AssistantDistributionWorld): readonly AssistantCandidate[] {
  color(world.cue); color(world.color); finite(world.weight, 'world weight');
  if (world.weight <= 0 || world.weight > 1) fail('invalid world weight');
  return immutable(candidates(world));
}
export function assistantRewardScore(reward: AssistantReward, candidate: Pick<AssistantCandidate, 'features'>): number {
  vector(reward, 3, 'reward'); vector(candidate.features, 3, 'reward features');
  const score = reward.reduce((s, x, i) => s + x * candidate.features[i], 0); finite(score, 'score'); return score;
}
/** All six pair comparisons per world receive that world's weight, not independent-observation status. */
export function assistantPreferences(worlds: readonly AssistantDistributionWorld[]): readonly AssistantPreference[] {
  distribution(worlds);
  const pairs: AssistantPreference[] = [];
  for (const world of worlds) {
    const items = candidates(world);
    for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
      if (items[a].utility === items[b].utility) continue;
      const winner = items[a].utility > items[b].utility ? items[a] : items[b], loser = winner === items[a] ? items[b] : items[a];
      pairs.push({ winner, loser, weight: world.weight });
    }
  }
  return immutable(pairs);
}
export function assistantRewardLoss(reward: AssistantReward, pairs: readonly AssistantPreference[]): AssistantLoss {
  vector(reward, 3, 'reward');
  const total = positiveWeights(pairs, 24, 'comparison'), gradient = [0, 0, 0];
  let loss = 0, correct = 0;
  for (const e of pairs) {
    vector(e.winner.features, 3, 'winner features'); vector(e.loser.features, 3, 'loser features');
    const delta = e.winner.features.map((x, i) => x - e.loser.features[i]);
    const margin = delta.reduce((s, x, i) => s + x * reward[i], 0), weight = e.weight / total;
    finite(margin, 'comparison margin');
    loss += weight * (Math.max(0, -margin) + Math.log1p(Math.exp(-Math.abs(margin))));
    correct += weight * (margin > 0 ? 1 : margin === 0 ? .5 : 0);
    const derivative = -weight / (1 + Math.exp(margin));
    for (let i = 0; i < reward.length; i++) gradient[i] += derivative * delta[i];
  }
  finiteResult(loss, gradient);
  return immutable({ loss, correct, gradient });
}
function trajectories(policy: AssistantPolicy, world: AssistantDistributionWorld): AssistantTrajectory[] {
  const first = forward(policy, assistantContext(world.cue)), after = forward(policy, assistantContext(world.cue, world.color));
  return candidates(world).map(c => ({ ...c,
    probability: c.checked ? first.p[0] * after.p[1 + c.answer] : first.p[1 + c.answer],
    decisions: c.checked ? [{ trace: first, action: 0 }, { trace: after, action: (1 + c.answer) as AssistantAction }] : [{ trace: first, action: (1 + c.answer) as AssistantAction }],
  }));
}
export function assistantTrajectories(policy: AssistantPolicy, world: AssistantDistributionWorld): readonly AssistantTrajectory[] {
  vector(policy, ASSISTANT_PARAMS, 'policy'); color(world.cue); color(world.color);
  if (!Number.isFinite(world.weight) || world.weight <= 0 || world.weight > 1) fail('invalid world weight');
  return immutable(trajectories(policy, world));
}
/** Exact finite-world expected-score optimization with whole-transcript demo KL; not PPO. */
export function assistantObjective(policy: AssistantPolicy, reference: AssistantPolicy, reward: AssistantReward, worlds: readonly AssistantDistributionWorld[], beta = ASSISTANT_BETA): AssistantObjective {
  vector(policy, ASSISTANT_PARAMS, 'policy'); vector(reference, ASSISTANT_PARAMS, 'reference'); vector(reward, 3, 'reward'); distribution(worlds);
  if (!Number.isFinite(beta) || beta < 0 || beta > 10) fail('invalid KL coefficient');
  const gradient = Array(ASSISTANT_PARAMS).fill(0);
  let loss = 0, score = 0, kl = 0;
  for (const world of worlds) {
    const current = trajectories(policy, world), ref = trajectories(reference, world);
    for (let k = 0; k < current.length; k++) {
      const t = current[k];
      if (t.probability <= 0 || ref[k].probability <= 0) fail('transcript probability underflow');
      const logRatio = Math.log(t.probability / ref[k].probability), rewardValue = assistantRewardScore(reward, t);
      score += world.weight * t.probability * rewardValue; kl += world.weight * t.probability * logRatio;
      loss -= world.weight * t.probability * (rewardValue - beta * logRatio);
      // The extra derivative constant in P log P cancels because Σ_t P(t)=1.
      const scale = -world.weight * t.probability * (rewardValue - beta * logRatio);
      for (const d of t.decisions) backprop(policy, d.trace, d.trace.p.map((p, a) => scale * (Number(a === d.action) - p)), gradient);
    }
  }
  finiteResult(loss, gradient); finite(score, 'expected score'); finite(kl, 'KL');
  return immutable({ loss, score, kl, gradient });
}
export function assistantEvaluate(policy: AssistantPolicy, worlds: readonly AssistantDistributionWorld[]): AssistantEvaluation {
  vector(policy, ASSISTANT_PARAMS, 'policy'); distribution(worlds);
  let success = 0, lookup = 0, utility = 0, greedySuccess = 0;
  for (const world of worlds) {
    for (const t of trajectories(policy, world)) { success += world.weight * t.probability * Number(t.correct); lookup += world.weight * t.probability * Number(t.checked); utility += world.weight * t.probability * t.utility; }
    const first = assistantArgmax(forward(policy, assistantContext(world.cue)).p), selected = first === 0 ? assistantArgmax(forward(policy, assistantContext(world.cue, world.color)).p) : first;
    greedySuccess += world.weight * Number(selected - 1 === world.color);
  }
  return immutable({ success, lookup, utility, greedySuccess });
}
/** Falsify only the returned observation; preserve world truth and every weight. */
export function assistantEvaluateSwappedObservation(policy: AssistantPolicy, worlds: readonly AssistantDistributionWorld[]): Readonly<{ success: number }> {
  vector(policy, ASSISTANT_PARAMS, 'policy'); distribution(worlds);
  let success = 0;
  for (const world of worlds) {
    const first = forward(policy, assistantContext(world.cue)), after = forward(policy, assistantContext(world.cue, (1 - world.color) as AssistantColor));
    success += world.weight * (first.p[1 + world.color] + first.p[0] * after.p[1 + world.color]);
  }
  return immutable({ success });
}
function validWorld(world: AssistantWorld): void {
  color(world.cue); color(world.color);
  if (typeof world.seen !== 'boolean' || typeof world.done !== 'boolean' || !Array.isArray(world.commands) || world.commands.length > 2) fail('invalid episode');
  world.commands.forEach(action);
  if (world.seen) { if (world.observation === null || world.commands[0] !== 0) fail('observation requires executed lookup'); color(world.observation); }
  else if (world.observation !== null || world.commands.includes(0)) fail('hidden truth is not an observation');
  if (world.done) {
    if (world.answer === null) fail('terminal episode requires an answer'); color(world.answer);
    if (world.correct !== (world.answer === world.color) || world.commands.at(-1) !== 1 + world.answer || world.commands.length !== (world.seen ? 2 : 1)) fail('invalid terminal episode');
  } else if (world.answer !== null || world.correct !== null || world.commands.length !== Number(world.seen)) fail('invalid live episode');
}
export function assistantCreateWorld(cue: AssistantColor, hiddenTruth: AssistantColor): AssistantWorld {
  color(cue); color(hiddenTruth);
  return immutable({ cue, color: hiddenTruth, seen: false, observation: null, commands: [], done: false, answer: null, correct: null });
}
export function assistantVisibleContext(world: AssistantWorld): AssistantContext {
  validWorld(world);
  return assistantContext(world.cue, world.seen ? world.observation : null);
}
/** Execute a selected command. This does not sample or update weights. */
export function assistantStepWorld(world: AssistantWorld, selected: AssistantAction): AssistantWorld {
  validWorld(world); action(selected);
  if (world.done) fail('episode already ended');
  if (world.seen && selected === 0) fail('second lookup is masked');
  return immutable(selected === 0
    ? { ...world, seen: true, observation: world.color, commands: [...world.commands, selected] }
    : { ...world, done: true, answer: (selected - 1) as AssistantColor, correct: selected - 1 === world.color, commands: [...world.commands, selected] });
}
/** Explicit external observation intervention; never available before lookup. */
export function assistantWithObservation(world: AssistantWorld, observation: AssistantColor): AssistantWorld {
  validWorld(world); color(observation);
  if (!world.seen || world.done) fail('observation intervention requires a live lookup result');
  return immutable({ ...world, observation });
}

// Private provenance prevents forged counters, checkpoints or reference swaps.
// Sessions intentionally do not support restoring arbitrary serialized objects.
const sessions = new WeakSet<AssistantSession>();
function session(value: AssistantSession): void { if (!value || !sessions.has(value)) fail('use a session created by createAssistantSession'); }
function savedSession(value: AssistantSession): AssistantSession { immutable(value); sessions.add(value); return value; }
const order: readonly AssistantStage[] = ['logs', 'demos', 'reward', 'policy', 'frozen'];
const logExamples = assistantExamples('logs'), demoExamples = assistantExamples('demos');
function stageResult(value: AssistantSession): AssistantLoss | AssistantObjective {
  if (value.stage === 'logs') return assistantCE(value.policy, logExamples);
  if (value.stage === 'demos') return assistantCE(value.policy, demoExamples);
  if (value.stage === 'reward') return assistantRewardLoss(value.reward, assistantPreferences(assistantWorlds(value.reliability)));
  if (!value.reference) return fail('missing fixed demonstration reference');
  return assistantObjective(value.policy, value.reference, value.reward, assistantWorlds(value.reliability));
}
function historyPoint(value: AssistantSession): AssistantHistoryPoint {
  if (value.stage === 'frozen') return fail('frozen stage has no training history');
  const result = stageResult(value);
  return immutable({ stage: value.stage, step: value.updates[value.stage], loss: result.loss, ...('score' in result ? { score: result.score, kl: result.kl } : {}) });
}
export function createAssistantSession(options: Readonly<{ seed?: number; reliability?: AssistantReliability }> = {}): AssistantSession {
  const seed = options.seed ?? 73, reliability = options.reliability ?? .75;
  validSeed(seed); if (![1, .75, .5].includes(reliability)) fail('session reliability must be 1, .75 or .5');
  const value: AssistantSession = { seed, reliability, stage: 'logs', policy: createAssistantModel(seed), reward: [0, 0, 0], reference: null, updates: { logs: 0, demos: 0, reward: 0, policy: 0 }, history: [] };
  return savedSession({ ...value, history: [historyPoint(value)] });
}
/** One explicit chunk only: no timers, async work, automatic stage advance, or network. */
export function stepAssistantTraining(value: AssistantSession, requested = 10): AssistantSession {
  session(value);
  if (value.stage === 'frozen') return value;
  const count = Math.min(ASSISTANT_MAX_CHUNK, ASSISTANT_CAPS[value.stage] - value.updates[value.stage], Math.max(0, Number.isFinite(requested) ? Math.floor(requested) : 0));
  if (!count) return value;
  let next = value;
  for (let step = 0; step < count; step++) {
    const result = stageResult(next), rate = next.stage === 'reward' ? ASSISTANT_RATES.reward : next.stage === 'policy' ? ASSISTANT_RATES.policy : ASSISTANT_RATES.ce;
    if (next.stage === 'reward') {
      const reward = next.reward.map((x, i) => x - rate * result.gradient[i]) as [number, number, number];
      vector(reward, 3, 'updated reward'); next = { ...next, reward };
    } else {
      const policy = next.policy.map((x, i) => x - rate * result.gradient[i]);
      vector(policy, ASSISTANT_PARAMS, 'updated policy'); next = { ...next, policy };
    }
  }
  const updates = { ...value.updates, [value.stage]: value.updates[value.stage] + count };
  next = { ...next, updates };
  return savedSession({ ...next, history: [...value.history, historyPoint(next)] });
}
/** Explicit curriculum transition; world trials can use the current policy at any time. */
export function advanceAssistantStage(value: AssistantSession): AssistantSession {
  session(value);
  if (value.stage === 'frozen') return value;
  if (value.updates[value.stage] < ASSISTANT_TARGETS[value.stage]) fail('complete the published stage target before advancing');
  const stage = order[order.indexOf(value.stage) + 1];
  const reference = value.stage === 'demos' ? immutable([...value.policy]) : value.reference;
  const next = { ...value, stage, reference };
  return savedSession({ ...next, history: stage === 'frozen' ? value.history : [...value.history, historyPoint(next)] });
}
export function resetAssistantSession(value: AssistantSession): AssistantSession {
  session(value); return createAssistantSession({ seed: value.seed, reliability: value.reliability });
}
export function assistantSessionMetrics(value: AssistantSession): AssistantSessionMetrics {
  session(value);
  const feedback = assistantWorlds(value.reliability), reversed = assistantWorlds(0);
  const { loss, score, kl } = assistantObjective(value.policy, value.reference ?? value.policy, value.reward, feedback);
  return immutable({ logCE: assistantCE(value.policy, logExamples).loss, demoCE: assistantCE(value.policy, demoExamples).loss,
    rewardLoss: assistantRewardLoss(value.reward, assistantPreferences(feedback)).loss, objective: { loss, score, kl },
    feedback: assistantEvaluate(value.policy, feedback), balanced: assistantEvaluate(value.policy, assistantWorlds(.5)), reversedCue: assistantEvaluate(value.policy, reversed), swappedObservation: assistantEvaluateSwappedObservation(value.policy, reversed) });
}
