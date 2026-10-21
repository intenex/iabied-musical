import test from 'node:test';
import assert from 'node:assert/strict';
import { N, D, LIMITS, rng, initialize, importances, makeData, forward, lossAndGradient, createRun, trainChunk, dropBaseline, metrics, geometry, probes, probeDecomposition, mostOpposingPair, summarize } from './representation-model.ts';

function close(actual: number, expected: number, tolerance = 1e-11) { assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`); }
/** Independent objective forms the entire Gram matrix before multiplying inputs. */
function independentLoss(theta: ArrayLike<number>, data: ArrayLike<number>, importance: ArrayLike<number>): number {
  const gram = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => {
    let dot = 0; for (let k = 0; k < D; k++) dot += theta[k * N + i] * theta[k * N + j]; return dot;
  }));
  let sum = 0;
  for (let r = 0; r < data.length / N; r++) for (let i = 0; i < N; i++) {
    let z = theta[D * N + i]; for (let j = 0; j < N; j++) z += gram[i][j] * data[r * N + j];
    sum += importance[i] * (Math.max(0, z) - data[r * N + i]) ** 2;
  }
  return sum / (data.length / N);
}

test('all 15 tied-weight and bias derivatives match an independent objective across 12 models', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const random = rng(seed * 1831), theta = initialize(seed), data = makeData(.6, 11, seed * 101), importance = importances(.7);
    for (let i = 0; i < N; i++) theta[D * N + i] = (random() - .5) * .3;
    const result = lossAndGradient(theta, data, importance); close(result.loss, independentLoss(theta, data, importance), 1e-14);
    for (let row = 0; row < data.length / N; row++) for (const pre of forward(theta, data.subarray(row * N, (row + 1) * N)).pre) assert.ok(Math.abs(pre) > 1e-5, 'finite differences must avoid ReLU kinks');
    for (let j = 0; j < theta.length; j++) {
      const before = theta[j], epsilon = 1e-6;
      theta[j] = before + epsilon; const plus = independentLoss(theta, data, importance);
      theta[j] = before - epsilon; const minus = independentLoss(theta, data, importance); theta[j] = before;
      const numerical = (plus - minus) / (2 * epsilon); close(result.gradient[j], numerical, 1e-8 + 1e-6 * Math.abs(numerical));
    }
  }
});

test('hidden rotation preserves predictions, losses, Gram matrix, and probe decomposition', () => {
  const theta = initialize(7), rotated = theta.slice(), angle = .713, c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < N; i++) { rotated[i] = c * theta[i] - s * theta[N + i]; rotated[N + i] = s * theta[i] + c * theta[N + i]; }
  const data = makeData(.4, 32, 909), importance = importances(.25);
  close(independentLoss(theta, data, importance), independentLoss(rotated, data, importance));
  for (let r = 0; r < 32; r++) {
    const x = data.subarray(r * N, (r + 1) * N), a = forward(theta, x), b = forward(rotated, x);
    for (let i = 0; i < N; i++) { close(a.pre[i], b.pre[i]); close(a.output[i], b.output[i]); }
  }
  const input = [1, .2, 0, .8, 0], decomposition = probeDecomposition(theta, input, importance);
  for (const row of decomposition.rows) close(row.pre, row.self + row.interference + row.bias);
  close(decomposition.weightedLoss, independentLoss(theta, input, importance));
  const g = geometry(theta), rg = geometry(rotated);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) close(g.gram[i][j], rg.gram[i][j]);
});

test('drop reference exactly keeps A/B and uses p/2 for C–E on the same data', () => {
  for (const p of [1, .4, .05]) {
    const theta = dropBaseline(p), importance = importances(.7), data = makeData(p, LIMITS.heldout, 1709);
    const result = metrics(theta, data, importance); let manual = 0;
    for (let r = 0; r < data.length / N; r++) {
      const x = data.subarray(r * N, (r + 1) * N), output = forward(theta, x).output;
      close(output[0], x[0]); close(output[1], x[1]);
      for (let i = D; i < N; i++) { close(output[i], p / 2); manual += importance[i] * (p / 2 - x[i]) ** 2; }
    }
    close(result.loss, manual / (data.length / N));
    const populationLoss = (p / 3 - p ** 2 / 4) * Array.from(importance).slice(D).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(result.loss - populationLoss) < .004);
  }
});

test('paired data use identical amplitude and presence streams; heldout is distinct', () => {
  const dense = makeData(1, 4096, 503), sparse = makeData(.05, 4096, 503), random = rng(503);
  let active = 0, zeroRows = 0, multiRows = 0;
  for (let q = 0; q < dense.length; q++) { const u = random(), amplitude = random(); assert.equal(dense[q], amplitude); assert.equal(sparse[q], u < .05 ? amplitude : 0); if (sparse[q] > 0) active++; }
  for (let r = 0; r < 4096; r++) { let count = 0; for (let i = 0; i < N; i++) if (sparse[r * N + i] > 0) count++; if (count === 0) zeroRows++; if (count >= 2) multiRows++; }
  assert.ok(Math.abs(active / sparse.length - .05) < .005);
  assert.ok(Math.abs(zeroRows / 4096 - .95 ** 5) < .02);
  assert.ok(Math.abs(multiRows / 4096 - (1 - .95 ** 5 - 5 * .05 * .95 ** 4)) < .01);
  assert.notDeepEqual(makeData(.05, 128, 503), makeData(.05, 128, 1709));
  const a = createRun({ p: 1, seed: 12 }), b = createRun({ p: .05, seed: 12 }); assert.deepEqual(a.theta, b.theta); assert.deepEqual(a.importance, b.importance);
});

test('metrics expose all-zero dominance, conditional errors, leakage, and null empty strata', () => {
  const theta = dropBaseline(.05), importance = importances(), data = new Float64Array([0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
  const result = metrics(theta, data, importance);
  assert.equal(result.byCount[0].count, 1); assert.equal(result.byCount[1].count, 1); assert.equal(result.byCount[2].loss, null);
  assert.equal(result.per[1].activeMse, null); assert.equal(result.per[0].activeMse, 0); close(result.per[2].inactiveLeakage!, .025 ** 2);
  close(result.loss, independentLoss(theta, data, importance));
  close(result.byCount[0].loss!, result.byCount[1].loss!);
});

test('Adam chunking and reset reproduce every state value, with no normalization or checkpoint', () => {
  const a = createRun({ seed: 21 }), b = createRun({ seed: 21 });
  trainChunk(a, 64); trainChunk(b, 32); trainChunk(b, 32);
  assert.deepEqual(a.theta, b.theta); assert.deepEqual(a.m, b.m); assert.deepEqual(a.v, b.v); assert.equal(a.updates, 64);
  const reset = createRun({ seed: 21 }); assert.deepEqual(reset.theta, initialize(21)); assert.equal(reset.updates, 0); assert.ok(reset.m.every(v => v === 0)); assert.ok(reset.v.every(v => v === 0));
  assert.deepEqual(reset.train, a.train); assert.deepEqual(reset.heldout, a.heldout);
  assert.ok(geometry(a.theta).norms.some(norm => Math.abs(norm - 1) > 1e-3));
});

test('first Adam update independently matches gradient and bias corrections', () => {
  const run = createRun(), initial = run.theta.slice(), { gradient } = lossAndGradient(initial, run.train, run.importance, 0, LIMITS.batch);
  trainChunk(run, 1);
  for (let i = 0; i < initial.length; i++) {
    close(run.m[i], .1 * gradient[i]); close(run.v[i], .001 * gradient[i] ** 2);
    close(run.theta[i], initial[i] - .02 * gradient[i] / (Math.abs(gradient[i]) + 1e-8));
  }
});

test('hard total/chunk caps and zero-step frozen calls preserve state', () => {
  const run = createRun({ maxUpdates: 3 }); assert.deepEqual(trainChunk(run, 100000), { steps: 3, updates: 3, capped: true });
  const snapshot = structuredClone(run); assert.equal(trainChunk(run, 1).steps, 0); assert.deepEqual(run, snapshot); assert.equal(trainChunk(run, 0).steps, 0);
  assert.equal(trainChunk(createRun(), 100000).steps, LIMITS.maxChunk);
});

test('actual most-opposing pair is minimum dot product without changing model', () => {
  const theta = initialize(1), before = theta.slice(), g = geometry(theta), pair = mostOpposingPair(theta);
  assert.ok(pair.features[0] < pair.features[1]);
  close(pair.dot, Math.min(...g.gram.flatMap((row, i) => row.slice(i + 1)))); assert.deepEqual(theta, before);
  assert.equal(probes(theta).length, N); assert.equal(probeDecomposition(theta, [1, 0, 0, 0, 0]).hidden.length, D);
  const zero = mostOpposingPair(new Float64Array(15)); assert.deepEqual(zero.features, [0, 1]); assert.equal(zero.cosine, null);
});

test('full training is bounded and reports finite heldout results without guaranteeing recovery', () => {
  const run = createRun({ seed: 1, p: .05 }); while (run.updates < run.maxUpdates) trainChunk(run, 64);
  const result = summarize(run); assert.equal(result.updates, 6000);
  close(result.heldout.loss, .004380587450701326, 1e-10); // declared seed regression, not a recovery threshold
  assert.ok(result.relativeToDrop! > 0 && result.relativeToDrop! < 1);
  assert.ok(result.geometry.norms[4] < .05, 'declared seed 1 retains its visible failure to encode E');
  const theta = run.theta.slice(); summarize(run); assert.deepEqual(theta, run.theta);
});

test('public boundaries reject invalid finite/shape/config/batch/optimizer state', () => {
  for (const config of [{ p: 0 }, { p: NaN }, { ratio: Infinity }, { ratio: .09 }, { seed: -1 }, { seed: 1.5 }, { seed: 2 ** 32 }, { trainSeed: NaN }, { maxUpdates: 0 }, { maxUpdates: 6001 }]) assert.throws(() => createRun(config));
  for (const count of [0, .5, LIMITS.heldout + 1]) assert.throws(() => makeData(.05, count, 1));
  const theta = initialize(), data = makeData(.05, 8, 1), importance = importances();
  assert.throws(() => forward(theta.slice(1), [0, 0, 0, 0, 0])); assert.throws(() => forward(theta, [NaN, 0, 0, 0, 0]));
  assert.throws(() => forward(new Float64Array(15).fill(1e308), [1, 1, 1, 1, 1]));
  assert.throws(() => lossAndGradient(theta, data.slice(1), importance)); assert.throws(() => lossAndGradient(theta, data, [-1, 1, 1, 1, 1]));
  for (const offset of [-1, .2, NaN]) assert.throws(() => lossAndGradient(theta, data, importance, offset, 2));
  for (const count of [0, 1.2, 9]) assert.throws(() => lossAndGradient(theta, data, importance, 0, count));
  assert.throws(() => metrics(theta, new Float64Array([-1, 0, 0, 0, 0]), importance));
  assert.throws(() => dropBaseline(NaN)); assert.throws(() => geometry(new Float64Array(15).fill(NaN)));
  for (const requested of [-1, .5, NaN, Infinity]) assert.throws(() => trainChunk(createRun(), requested));
  const run = createRun(); run.v[0] = -1; assert.throws(() => trainChunk(run)); run.v[0] = 0; run.train[0] = NaN; assert.throws(() => trainChunk(run));
  const invalidUpdates = createRun(); invalidUpdates.updates = -1; assert.throws(() => summarize(invalidUpdates));
});
