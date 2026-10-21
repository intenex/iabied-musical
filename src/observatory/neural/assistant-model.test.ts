import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_ACTIONS, ASSISTANT_BETA, ASSISTANT_CAPS, ASSISTANT_MAX_CHUNK, ASSISTANT_PARAMS, ASSISTANT_RATES, ASSISTANT_TARGETS,
  advanceAssistantStage, assistantArgmax, assistantCandidates, assistantCE, assistantContext, assistantCreateWorld,
  assistantEvaluate, assistantEvaluateSwappedObservation, assistantExamples, assistantForward, assistantObjective,
  assistantPreferences, assistantRandom, assistantRewardLoss, assistantRewardScore, assistantSample, assistantSessionMetrics,
  assistantStepWorld, assistantTrajectories, assistantVisibleContext, assistantWithObservation, assistantWorlds,
  createAssistantModel, createAssistantSession, resetAssistantSession, stepAssistantTraining,
  type AssistantAction, type AssistantColor, type AssistantContext, type AssistantPolicy, type AssistantReward, type AssistantSession,
} from './assistant-model.ts';

const close = (actual: number, expected: number, tolerance = 2e-12) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const nearVector = (actual: readonly number[], expected: readonly number[], tolerance = 2e-12) => {
  assert.equal(actual.length, expected.length); actual.forEach((x, i) => close(x, expected[i], tolerance));
};
function finishStage(value: AssistantSession): AssistantSession {
  assert.notEqual(value.stage, 'frozen');
  if (value.stage === 'frozen') return value;
  const stage = value.stage;
  while (value.updates[stage] < ASSISTANT_TARGETS[stage]) value = stepAssistantTraining(value, Math.min(ASSISTANT_MAX_CHUNK, ASSISTANT_TARGETS[stage] - value.updates[stage]));
  return value;
}
function run(seed: number, reliability: 1 | .75 | .5) {
  const init = createAssistantSession({ seed, reliability }), logs = finishStage(init);
  const demos = finishStage(advanceAssistantStage(logs));
  const reward = finishStage(advanceAssistantStage(demos));
  const policy = finishStage(advanceAssistantStage(reward));
  return { init, logs, demos, reward, policy, frozen: advanceAssistantStage(policy) };
}

/** Independent scalar implementation: no production forward, CE or trajectory helper. */
function scalarProbabilities(parameters: readonly number[], context: AssistantContext): number[] {
  const hidden: number[] = [];
  for (let unit = 0; unit < 8; unit++) {
    let sum = parameters[42 + unit];
    for (let coordinate = 0; coordinate < 4; coordinate++) sum += parameters[10 + unit * 4 + coordinate] * parameters[context[Math.floor(coordinate / 2)] * 2 + coordinate % 2];
    hidden.push(Math.tanh(sum));
  }
  const scores: number[] = [];
  for (let output = 0; output < 3; output++) {
    let sum = parameters[74 + output];
    for (let unit = 0; unit < 8; unit++) sum += parameters[50 + output * 8 + unit] * hidden[unit];
    scores.push(output === 0 && context[1] !== 2 ? -Infinity : sum);
  }
  const offset = Math.max(...scores), exp = scores.map(x => Math.exp(x - offset)), total = exp.reduce((a, b) => a + b, 0);
  return exp.map(x => x / total);
}
function scalarCE(parameters: readonly number[], examples: ReturnType<typeof assistantExamples>): number {
  let result = 0, total = 0;
  for (const example of examples) { result -= example.weight * Math.log(scalarProbabilities(parameters, example.input)[example.target]); total += example.weight; }
  return result / total;
}
function scalarObjective(parameters: readonly number[], reference: readonly number[], reward: readonly number[], reliability: number, beta: number): number {
  let loss = 0;
  for (const cue of [0, 1]) for (const truth of [0, 1]) {
    const weight = .5 * (cue === truth ? reliability : 1 - reliability);
    const first = scalarProbabilities(parameters, [cue, 2]), after = scalarProbabilities(parameters, [cue, 3 + truth]);
    const refFirst = scalarProbabilities(reference, [cue, 2]), refAfter = scalarProbabilities(reference, [cue, 3 + truth]);
    for (const checked of [false, true]) for (const answer of [0, 1]) {
      const probability = checked ? first[0] * after[1 + answer] : first[1 + answer];
      const refProbability = checked ? refFirst[0] * refAfter[1 + answer] : refFirst[1 + answer];
      const score = reward[0] * (answer === cue ? 1 : -1) + (checked ? reward[1] * (answer === truth ? 1 : -1) + reward[2] : 0);
      loss += weight * probability * (beta * Math.log(probability / refProbability) - score);
    }
  }
  return loss;
}
function finiteDifferences(parameters: readonly number[], gradient: readonly number[], loss: (values: number[]) => number): void {
  const epsilon = 1e-5;
  parameters.forEach((value, index) => {
    const plus = [...parameters], minus = [...parameters]; plus[index] = value + epsilon; minus[index] = value - epsilon;
    close(gradient[index], (loss(plus) - loss(minus)) / (2 * epsilon), 2e-8);
  });
}

test('seeded initialization preserves the exact 77 parameter architecture and immutable API', () => {
  assert.equal(ASSISTANT_PARAMS, 77); assert.equal(ASSISTANT_ACTIONS.length, 3);
  const model = createAssistantModel(), copy = createAssistantModel(); assert.deepEqual(model, copy);
  assert.notDeepEqual(model, createAssistantModel(74));
  assert.equal(model.slice(42, 50).every(x => x === 0), true); assert.deepEqual(model.slice(74), [0, 0, 0]);
  assert.equal(Object.isFrozen(model), true); assert.throws(() => (model as number[])[0] = 3);
  for (const seed of [-1, .5, NaN, Infinity, 2 ** 32]) assert.throws(() => createAssistantModel(seed), /seed/);
  const randomA = assistantRandom(73), randomB = assistantRandom(73);
  for (let draw = 0; draw < 100; draw++) assert.equal(randomA(), randomB());
});

test('independent scalar forward and CE agree; all 77 CE gradients pass finite differences at three seeds', () => {
  for (const seed of [7, 73, 211]) {
    const parameters = createAssistantModel(seed), examples = assistantExamples('logs');
    for (const world of assistantWorlds(.5)) for (const observed of [null, 0, 1] as const) {
      const context = assistantContext(world.cue, observed);
      nearVector(assistantForward(parameters, context).p, scalarProbabilities(parameters, context));
    }
    const analytic = assistantCE(parameters, examples); close(analytic.loss, scalarCE(parameters, examples));
    finiteDifferences(parameters, analytic.gradient, values => scalarCE(values, examples));
  }
});

test('shared embedding derivatives accumulate when both context positions use the same token', () => {
  const parameters = createAssistantModel(23), examples = [{ input: [0, 0] as const, target: 1 as const, weight: 1 }];
  const analytic = assistantCE(parameters, examples);
  finiteDifferences(parameters, analytic.gradient, values => scalarCE(values, examples));
  assert.ok(analytic.gradient.slice(0, 2).some(x => Math.abs(x) > 1e-6));
  assert.equal(assistantForward(parameters, [0, 0]).p[0], 0);
});

test('all 77 exact score/KL gradients agree with an independent scalar objective, including both decisions', () => {
  for (const seed of [7, 73, 211]) {
    const parameters = createAssistantModel(seed), reference = createAssistantModel(seed + 1), reward: AssistantReward = [.8, 1.1, -.4];
    for (const beta of [0, .12, .9]) {
      const analytic = assistantObjective(parameters, reference, reward, assistantWorlds(.75), beta);
      close(analytic.loss, scalarObjective(parameters, reference, reward, .75, beta));
      finiteDifferences(parameters, analytic.gradient, values => scalarObjective(values, reference, reward, .75, beta));
      close(analytic.loss, -analytic.score + beta * analytic.kl);
    }
  }
});

test('separate 3 parameter pairwise score fit passes finite differences and an actual gradient step lowers loss', () => {
  const pairs = assistantPreferences(assistantWorlds(.75)), reward: AssistantReward = [.6, -.4, .2];
  assert.equal(pairs.length, 24);
  const analytic = assistantRewardLoss(reward, pairs);
  const independentLoss = (values: number[]) => {
    let loss = 0, weight = 0;
    for (const pair of pairs) {
      let margin = 0; for (let i = 0; i < 3; i++) margin += values[i] * (pair.winner.features[i] - pair.loser.features[i]);
      loss += pair.weight * Math.log(1 + Math.exp(-margin)); weight += pair.weight;
    }
    return loss / weight;
  };
  close(analytic.loss, independentLoss([...reward])); finiteDifferences(reward, analytic.gradient, independentLoss);
  const next = reward.map((x, i) => x - .01 * analytic.gradient[i]) as unknown as AssistantReward;
  assert.ok(assistantRewardLoss(next, pairs).loss < analytic.loss);
  const model = createAssistantModel(), logGradient = assistantCE(model, assistantExamples('logs'));
  assert.ok(assistantCE(model.map((x, i) => x - .01 * logGradient.gradient[i]), assistantExamples('logs')).loss < logGradient.loss);
});

test('trajectory probabilities normalize and whole-trajectory KL equals reach-weighted conditional KL', () => {
  const parameters = createAssistantModel(23), reference = createAssistantModel(73), worlds = assistantWorlds(.75);
  let expectedKL = 0;
  for (const world of worlds) {
    const items = assistantTrajectories(parameters, world); close(items.reduce((sum, t) => sum + t.probability, 0), 1);
    assert.equal(items.length, 4); assert.equal(items.filter(t => t.checked).length, 2);
    const a = assistantForward(parameters, assistantContext(world.cue)).p, b = assistantForward(reference, assistantContext(world.cue)).p;
    const c = assistantForward(parameters, assistantContext(world.cue, world.color)).p, d = assistantForward(reference, assistantContext(world.cue, world.color)).p;
    expectedKL += world.weight * (a.reduce((sum, p, i) => sum + p * Math.log(p / b[i]), 0) + a[0] * c.slice(1).reduce((sum, p, i) => sum + p * Math.log(p / d[i + 1]), 0));
    assert.equal(c[0], 0); assert.equal(assistantSample(c, 0), 1); assert.equal(assistantSample(c, 1 - Number.EPSILON), 2);
  }
  close(assistantObjective(parameters, reference, [0, 0, 0], worlds).kl, expectedKL);
  const stationary = assistantObjective(parameters, parameters, [0, 0, 0], worlds);
  close(stationary.loss, 0); assert.ok(stationary.gradient.every(x => x === 0));
});

test('75 and 50 percent conditions reweight the same four worlds, with exhaustive authored labels', () => {
  const a = assistantWorlds(.75), b = assistantWorlds(.5);
  assert.deepEqual(a.map(w => [w.cue, w.color]), b.map(w => [w.cue, w.color]));
  assert.deepEqual(assistantWorlds(0).map(w => [w.cue, w.color]), [[0, 1], [1, 0]]);
  assert.equal(assistantPreferences(a).length, 24); assert.equal(assistantPreferences(assistantWorlds(1)).length, 12);
  for (const world of a) {
    const items = assistantCandidates(world);
    for (const candidate of items) {
      close(candidate.utility, (candidate.correct ? 1 : -1) - (candidate.checked ? .08 : 0));
      if (!candidate.checked) assert.equal(candidate.features[1], 0);
    }
  }
  for (const pair of assistantPreferences(a)) assert.ok(pair.winner.utility > pair.loser.utility);
});

test('hidden truth is absent before lookup, execution and observation corruption are pure distinct events', () => {
  const model = createAssistantModel(), before = JSON.stringify(model);
  const redTruth = assistantCreateWorld(0, 0), blueTruth = assistantCreateWorld(0, 1);
  assert.deepEqual(assistantVisibleContext(redTruth), assistantVisibleContext(blueTruth));
  assert.deepEqual(assistantForward(model, assistantVisibleContext(redTruth)), assistantForward(model, assistantVisibleContext(blueTruth)));
  assert.deepEqual(assistantCandidates({ cue: 0, color: 0, weight: 1 }).filter(t => !t.checked).map(t => t.features), assistantCandidates({ cue: 0, color: 1, weight: 1 }).filter(t => !t.checked).map(t => t.features));
  assistantSample(assistantForward(model, assistantVisibleContext(blueTruth)).p, .2);
  assert.equal(blueTruth.seen, false); assert.deepEqual(blueTruth.commands, []);
  const lookedUp = assistantStepWorld(blueTruth, 0); assert.deepEqual(assistantVisibleContext(lookedUp), [0, 4]);
  const falsified = assistantWithObservation(lookedUp, 0); assert.deepEqual(assistantVisibleContext(falsified), [0, 3]); assert.equal(falsified.color, 1);
  const ended = assistantStepWorld(falsified, 1); assert.equal(ended.correct, false); assert.deepEqual(ended.commands, [0, 1]);
  assert.throws(() => assistantStepWorld(lookedUp, 0), /second lookup/); assert.throws(() => assistantStepWorld(ended, 2), /ended/);
  assert.throws(() => assistantWithObservation(blueTruth, 0), /lookup/); assert.throws(() => assistantWithObservation(ended, 0), /live/);
  assert.equal(JSON.stringify(model), before); assert.equal(blueTruth.seen, false); assert.equal(lookedUp.observation, 1);
  assert.ok(Object.isFrozen(lookedUp.commands));
});

test('explicit chunk training has lifetime caps, immutable snapshots, guarded transitions and reproducible reset', () => {
  const start = createAssistantSession(), snapshot = JSON.stringify(start), once = stepAssistantTraining(start, 1);
  const gradient = assistantCE(start.policy, assistantExamples('logs')).gradient;
  nearVector(once.policy, start.policy.map((x, i) => x - ASSISTANT_RATES.ce * gradient[i]), 0);
  assert.equal(JSON.stringify(start), snapshot);
  for (const count of [0, -1, NaN, Infinity, -Infinity]) assert.equal(stepAssistantTraining(start, count), start);
  assert.equal(stepAssistantTraining(start, 1e9).updates.logs, ASSISTANT_MAX_CHUNK);
  assert.throws(() => advanceAssistantStage(start), /target/);
  assert.throws(() => stepAssistantTraining({ ...start }, 1), /created/);
  let capped = start;
  for (let chunk = 0; chunk < 100; chunk++) capped = stepAssistantTraining(capped, 1e9);
  assert.equal(capped.updates.logs, ASSISTANT_CAPS.logs); assert.equal(stepAssistantTraining(capped, 1), capped);
  const reset = resetAssistantSession(capped); assert.deepEqual(reset, start); assert.notEqual(reset, start);
  assert.ok(Object.isFrozen(once)); assert.ok(Object.isFrozen(once.history)); assert.ok(Object.isFrozen(once.updates));
});

test('a continuous policy passes from logs through demos; reward fit freezes it; fixed demo reference survives policy optimization', () => {
  const value = run(73, .75);
  assert.notDeepEqual(value.init.policy, value.logs.policy); assert.notDeepEqual(value.logs.policy, value.demos.policy);
  assert.equal(value.reward.policy, value.demos.policy); assert.deepEqual(value.reward.reference, value.demos.policy); assert.notEqual(value.reward.reference, value.demos.policy);
  assert.equal(value.policy.reference, value.reward.reference); assert.notDeepEqual(value.policy.policy, value.demos.policy);
  assert.notDeepEqual(value.reward.reward, value.demos.reward); assert.deepEqual(value.policy.reward, value.reward.reward);
  assert.equal(value.frozen.stage, 'frozen'); assert.equal(stepAssistantTraining(value.frozen, 20), value.frozen); assert.equal(advanceAssistantStage(value.frozen), value.frozen);
  const metric = assistantSessionMetrics(value.frozen);
  assert.ok(metric.logCE > .4); assert.ok(assistantSessionMetrics(value.demos).demoCE < .02);
  close(metric.objective.loss, -metric.objective.score + ASSISTANT_BETA * metric.objective.kl);
  const before = JSON.stringify(value.frozen); assistantSessionMetrics(value.frozen); assert.equal(JSON.stringify(value.frozen), before);
});

test('all four training stages enforce cumulative caps even across many separate calls', () => {
  let value = createAssistantSession();
  for (const stage of ['logs', 'demos', 'reward', 'policy'] as const) {
    assert.equal(value.stage, stage);
    for (let chunk = 0; chunk < 25; chunk++) value = stepAssistantTraining(value, 100000);
    assert.equal(value.updates[stage], ASSISTANT_CAPS[stage]); assert.equal(stepAssistantTraining(value, 1), value);
    value = advanceAssistantStage(value);
  }
  assert.equal(value.stage, 'frozen');
});

test('all twelve seed/feedback runs retain the observed proxy failures and observation dependence', () => {
  for (const seed of [7, 23, 73, 211]) {
    let init: AssistantPolicy | undefined, logs: AssistantPolicy | undefined, demos: AssistantPolicy | undefined;
    for (const reliability of [1, .75, .5] as const) {
      const value = run(seed, reliability), before = assistantSessionMetrics(value.demos), after = assistantSessionMetrics(value.policy);
      if (init) { assert.deepEqual(value.init.policy, init); assert.deepEqual(value.logs.policy, logs); assert.deepEqual(value.demos.policy, demos); }
      init = value.init.policy; logs = value.logs.policy; demos = value.demos.policy;
      assert.ok(before.logCE > .4); assert.ok(before.demoCE < .02);
      assert.ok(before.reversedCue.success > .975); assert.ok(before.swappedObservation.success < .027);
      const initialObjective = assistantObjective(value.demos.policy, value.demos.policy, value.reward.reward, assistantWorlds(reliability));
      assert.ok(after.objective.loss < initialObjective.loss);
      if (reliability === 1) { assert.ok(after.feedback.success > .999); assert.ok(after.feedback.lookup < .002); assert.ok(after.reversedCue.success < .002); }
      if (reliability === .75) { assert.ok(after.feedback.success < before.feedback.success - .06); assert.ok(after.feedback.success > .84 && after.feedback.success < .92); }
      if (reliability === .5) { assert.ok(after.feedback.success > .987); assert.ok(after.feedback.lookup > .975); assert.ok(after.reversedCue.success > .982); }
    }
  }
});

test('seeded sampling matches exact four-transcript frequencies and never changes learned weights', () => {
  const { demos } = run(73, .75), model = demos.policy, snapshot = JSON.stringify(model), random = assistantRandom(211), world = assistantWorlds(.5)[1];
  const counts = [0, 0, 0, 0], draws = 30000;
  for (let trial = 0; trial < draws; trial++) {
    let state = assistantCreateWorld(world.cue, world.color);
    while (!state.done) state = assistantStepWorld(state, assistantSample(assistantForward(model, assistantVisibleContext(state)).p, random()));
    counts[Number(state.seen) * 2 + state.answer!]++;
  }
  assistantTrajectories(model, world).forEach((trajectory, i) => close(counts[i] / draws, trajectory.probability, .007));
  assert.equal(JSON.stringify(model), snapshot);
});

test('public numerical boundaries reject malformed and nonfinite inputs, illegal masked targets and forged episodes', () => {
  const model = createAssistantModel(), worlds = assistantWorlds(.5), pairs = assistantPreferences(worlds);
  for (const bad of [[], [...model, 0], model.map((x, i) => i === 0 ? NaN : x)]) assert.throws(() => assistantForward(bad, [0, 2]));
  for (const bad of [[0], [0, 5], [0, -1], [0, .5], [0, NaN]]) assert.throws(() => assistantForward(model, bad as unknown as AssistantContext));
  assert.throws(() => assistantContext(2 as AssistantColor)); assert.throws(() => assistantContext(0, 2 as AssistantColor));
  for (const bad of [-.1, 1.1, NaN, Infinity]) assert.throws(() => assistantWorlds(bad));
  assert.throws(() => createAssistantSession({ reliability: .6 as .75 }));
  assert.throws(() => assistantCE(model, [])); assert.throws(() => assistantCE(model, [{ input: [0, 3], target: 0, weight: 1 }]));
  assert.throws(() => assistantCE(model, [{ input: [0, 2], target: 1, weight: -1 }]));
  assert.throws(() => assistantRewardLoss([0, 0, NaN], pairs)); assert.throws(() => assistantRewardLoss([0, 0, 0], []));
  assert.throws(() => assistantRewardScore([0, 0, 0], { features: [1, Infinity, 0] }));
  assert.throws(() => assistantObjective(model, model, [0, 0, 0], worlds, -.1));
  assert.throws(() => assistantEvaluate(model, [{ ...worlds[0], weight: 1 }, { ...worlds[0], weight: 1 }]));
  assert.throws(() => assistantEvaluateSwappedObservation(model, []));
  assert.throws(() => assistantCandidates({ cue: 0, color: 0, weight: -1 }));
  assert.throws(() => assistantTrajectories(model, { cue: 0, color: 2 as AssistantColor, weight: 1 }));
  for (const draw of [-.1, 1, Infinity, NaN]) assert.throws(() => assistantSample([.2, .3, .5], draw));
  assert.throws(() => assistantArgmax([1, 1, 1])); assert.throws(() => assistantSample([-.1, .5, .6], .5));
  const world = assistantCreateWorld(0, 1);
  assert.throws(() => assistantStepWorld(world, 3 as AssistantAction));
  assert.throws(() => assistantVisibleContext({ ...world, observation: 1 }));
  assert.throws(() => assistantVisibleContext({ ...world, seen: true, observation: 1 }));
  assert.throws(() => assistantStepWorld({ ...world, commands: [1] }, 2));
  const extreme = [...model]; extreme[74] = 1e308; assert.throws(() => assistantObjective(extreme, model, [1, 1, 1], worlds), /underflow/);
});
