import test from 'node:test';
import assert from 'node:assert/strict';
import { createSequenceModel, cloneSequenceModel, createSequenceTraining, SEQUENCE_CONFIG, SEQUENCE_DATA, SEQUENCE_LIMITS, sequenceExample, sequenceForward, sequenceGradient, sequenceLoss, sequenceMetrics, sequenceRouteWrite, sequenceSplit, trainSequenceChunk, type SequenceExample } from './sequence-model.ts';

const close = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≈ ${b}`);
const trained = (seed = 73, updates = 400) => { const state = createSequenceTraining(seed); while (state.steps < updates) trainSequenceChunk(state, Math.min(20, updates - state.steps)); return state; };
const signature = (example: SequenceExample) => example.tokens.join(',');

test('fixed task enumerates all 720 strings; payloads and both queries stay together across the split', () => {
  assert.equal(createSequenceModel().weights.length, 1380);
  assert.equal(SEQUENCE_DATA.train.length, 596); assert.equal(SEQUENCE_DATA.heldout.length, 124);
  const all = [...SEQUENCE_DATA.train, ...SEQUENCE_DATA.heldout], training = new Set(SEQUENCE_DATA.train.map(signature));
  assert.equal(new Set(all.map(signature)).size, 720);
  for (const e of all) {
    assert.equal(new Set(e.tokens.slice(0, 4)).size, 4);
    const key = e.tokens[4] === e.tokens[0] ? 0 : 2;
    assert.equal(e.target, e.tokens[key + 1]); assert.equal(e.source, key + 1);
    assert.equal(sequenceSplit(e), training.has(signature(e)) ? 'training' : 'held-out');
    const other = { ...e, tokens: [...e.tokens.slice(0, 4), e.tokens[key === 0 ? 2 : 0]] };
    assert.equal(sequenceSplit(other), sequenceSplit(e));
  }
  assert.ok(SEQUENCE_DATA.heldout.every(e => !training.has(signature(e))));
  // A final-two-symbol lookup cannot solve the balanced task; an independent suffix oracle.
  const suffixes = new Map<string, Map<number, number>>();
  for (const e of all) { const key = e.tokens.slice(-2).join(','); if (!suffixes.has(key)) suffixes.set(key, new Map()); const counts = suffixes.get(key)!; counts.set(e.target, (counts.get(e.target) ?? 0) + 1); }
  close([...suffixes.values()].reduce((sum, counts) => sum + Math.max(...counts.values()), 0) / all.length, .5);
});

test('all 1380 analytic derivatives agree with independent central differences, including a repeated token ID', () => {
  const model = createSequenceModel(73), examples = [SEQUENCE_DATA.heldout[7], SEQUENCE_DATA.repeatedValues[9]], epsilon = 1e-5;
  const analytic = sequenceGradient(model, examples);
  const evaluate = () => examples.reduce((sum, e) => sum + sequenceLoss(model, e), 0) / examples.length;
  close(analytic.loss, evaluate());
  for (let p = 0; p < model.weights.length; p++) {
    const initial = model.weights[p]; model.weights[p] = initial + epsilon; const plus = evaluate(); model.weights[p] = initial - epsilon; const minus = evaluate(); model.weights[p] = initial;
    close(analytic.gradient[p], (plus - minus) / (2 * epsilon), 2e-8);
  }
  // Training only uses five positions; rows 5–6 have no gradient.
  const position = model.index.position;
  assert.ok(analytic.gradient.slice(position.offset + 5 * 12, position.offset + 7 * 12).every(value => value === 0));
});

test('future token edits and future extensions leave all earlier residuals and logits bit-identical', () => {
  const model = createSequenceModel(21), first = sequenceForward(model, [0, 1, 2, 3, 0]), changed = sequenceForward(model, [0, 1, 2, 5, 4]), extended = sequenceForward(model, [0, 1, 2, 3, 0, 4, 5]);
  assert.deepEqual(first.logits.slice(0, 3 * 6), changed.logits.slice(0, 3 * 6));
  assert.deepEqual(first.logits, extended.logits.slice(0, 5 * 6));
  for (const block of first.blocks) for (let row = 0; row < 5; row++) {
    let sum = 0; for (let source = 0; source < 5; source++) { const a = block.attention[row * 5 + source]; if (source > row) assert.equal(a, 0); sum += a; }
    close(sum, 1);
  }
  for (let row = 0; row < 5; row++) close(first.probabilities.slice(row * 6, row * 6 + 6).reduce((sum, value) => sum + value, 0), 1);
  assert.ok(first.logits.every(Number.isFinite)); assert.ok(first.logProbabilities.every(Number.isFinite));
});

test('real optimization learns held-out permutations from random weights; gap performance is measured separately', () => {
  for (const seed of [21, 73, 137]) {
    const initial = createSequenceModel(seed), state = trained(seed, 400);
    assert.notDeepEqual(state.model.weights, initial.weights);
    assert.equal(sequenceMetrics(state.model, SEQUENCE_DATA.train).accuracy, 1);
    assert.equal(sequenceMetrics(state.model, SEQUENCE_DATA.heldout).accuracy, 1);
    assert.ok(sequenceMetrics(state.model, SEQUENCE_DATA.heldout).loss < .01);
    assert.ok(sequenceMetrics(initial, SEQUENCE_DATA.heldout).loss > 1);
    assert.ok(sequenceMetrics(state.model, SEQUENCE_DATA.gap).accuracy < .95);
    // The two unused absolute-position rows retain their random initialization.
    const start = initial.index.position.offset + 5 * SEQUENCE_CONFIG.dim;
    assert.deepEqual(state.model.weights.slice(start, start + 24), initial.weights.slice(start, start + 24));
  }
});

test('bounded updates, freeze/cancellation and deterministic reset preserve state without hidden training', () => {
  const state = createSequenceTraining(), initial = state.model.weights.slice();
  for (const request of [0, -5, NaN, Infinity]) assert.equal(trainSequenceChunk(state, request).ran, 0);
  assert.deepEqual(state.model.weights, initial);
  state.frozen = true; assert.equal(trainSequenceChunk(state, 20).ran, 0); state.frozen = false;
  assert.equal(trainSequenceChunk(state, 20, () => true).ran, 0);
  assert.equal(trainSequenceChunk(state, 1e8).ran, 20);
  const reset = createSequenceTraining(), replay = createSequenceTraining(); trainSequenceChunk(replay, 20);
  assert.deepEqual(replay.model.weights, state.model.weights); assert.deepEqual(reset.model.weights, initial);
  const datasetSnapshot = JSON.stringify(SEQUENCE_DATA), weights = state.model.weights.slice();
  sequenceMetrics(state.model, SEQUENCE_DATA.heldout); sequenceMetrics(state.model, SEQUENCE_DATA.gap);
  assert.deepEqual(weights, state.model.weights); assert.equal(JSON.stringify(SEQUENCE_DATA), datasetSnapshot);
  // An independent stop predicate checked at every update boundary.
  let calls = 0; const before = state.steps; assert.equal(trainSequenceChunk(state, 20, () => ++calls > 3).ran, 3); assert.equal(state.steps, before + 3);
  while (state.steps < SEQUENCE_LIMITS.steps) trainSequenceChunk(state, 20);
  const capped = state.model.weights.slice(); assert.equal(trainSequenceChunk(state, 20).ran, 0); assert.equal(state.steps, 1600); assert.deepEqual(state.model.weights, capped);
  assert.ok(state.model.weights.every(Number.isFinite));
  const clone = cloneSequenceModel(state.model); clone.weights[0] += 1; assert.notDeepEqual(clone.weights, state.model.weights);
});

test('erase and block act on the real computation; a final-layer route has an exact additive logit identity', () => {
  const model = trained().model, example = SEQUENCE_DATA.heldout[0], n = example.tokens.length, route = { layer: 1, row: 4, source: example.source };
  const snapshot = model.weights.slice(), clean = sequenceForward(model, example.tokens), erased = sequenceForward(model, example.tokens, { eraseRoute: route }), blocked = sequenceForward(model, example.tokens, { blockRoute: route });
  assert.deepEqual(clean.blocks[1].attention, erased.blocks[1].attention, 'erase keeps coefficients');
  assert.equal(blocked.blocks[1].attention[route.row * n + route.source], 0, 'block removes a coefficient');
  close(blocked.blocks[1].attention.slice(4 * 5, 5 * 5).reduce((a, b) => a + b, 0), 1);
  const write = sequenceRouteWrite(model, clean, route);
  for (let d = 0; d < 12; d++) close(clean.residual[4 * 12 + d] - erased.residual[4 * 12 + d], write[d]);
  for (let symbol = 0; symbol < 6; symbol++) {
    let contribution = 0; for (let d = 0; d < 12; d++) contribution += write[d] * model.weights[model.index.readout.offset + d * 6 + symbol];
    close(clean.logits[4 * 6 + symbol] - erased.logits[4 * 6 + symbol], contribution);
  }
  assert.ok(erased.final[example.target] < clean.final[example.target]);
  const unrelatedRow = sequenceForward(model, example.tokens, { eraseWrite: { layer: 1, row: 1 } });
  assert.deepEqual(unrelatedRow.final, clean.final, 'no later block can carry an earlier final-layer write to the last row');
  assert.deepEqual(model.weights, snapshot);
});

test('a full post-block row patch can restore old output after changing an earlier value; control row does not', () => {
  const model = trained().model, example = SEQUENCE_DATA.heldout.find(e => e.keySource === 0)!, original = sequenceForward(model, example.tokens);
  const changed = [...example.tokens], spare = [0, 1, 2, 3, 4, 5].find(token => !changed.includes(token))!; changed[1] = spare;
  assert.deepEqual(changed.slice(-2), example.tokens.slice(-2));
  const corrupted = sequenceForward(model, changed); assert.equal(corrupted.prediction, spare);
  const restored = sequenceForward(model, changed, { patchResidual: { layer: 0, row: 1, vector: original.blocks[0].y.slice(12, 24) } });
  const control = sequenceForward(model, changed, { patchResidual: { layer: 0, row: 3, vector: original.blocks[0].y.slice(36, 48) } });
  assert.equal(restored.prediction, example.target); assert.equal(control.prediction, spare);
});

test('invalid inputs and impossible interventions fail explicitly', () => {
  const model = createSequenceModel(), tokens = [0, 1, 2, 3, 0];
  for (const invalid of [[], [6], [-1], [0.5], Array(8).fill(0)]) assert.throws(() => sequenceForward(model, invalid), /known symbol/);
  assert.throws(() => sequenceForward(model, tokens, { blockRoute: { layer: 0, row: 0, source: 0 } }), /every causal/);
  assert.throws(() => sequenceForward(model, tokens, { eraseRoute: { layer: 1, row: 2, source: 3 } }), /causal route/);
  assert.throws(() => sequenceForward(model, tokens, { patchResidual: { layer: 0, row: 1, vector: [1, 2] } }), /twelve finite/);
  assert.throws(() => sequenceForward(model, tokens, { eraseWrite: { layer: 4, row: 1 } }), /residual row/);
  assert.throws(() => sequenceExample([0, 0, 1, 2], 0), /distinct/);
});
