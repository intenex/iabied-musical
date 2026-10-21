import test from 'node:test';
import assert from 'node:assert/strict';
import { patchLogitContributions, patchTextActivations, readTextHidden } from './activation-patch-model.ts';
import { createTextModel, createTextTraining, TEXT_START, TEXT_VOCAB, textForward, trainTextUpdates, type TextContext, type TextModel } from './text-loop-model.ts';

const donor: TextContext = [4, 6], recipient: TextContext = [3, 5], all = Array.from({ length: 8 }, (_, j) => j);
const close = (a: number, b: number, tolerance = 2e-12) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≈ ${b}`);

// Deliberately independent loops and direct normalizer, rather than the patch/readout helpers.
function independent(model: TextModel, context: TextContext, donorContext: TextContext, units: number[], strength: number, erase: boolean) {
  const h = (tokens: TextContext) => model.hidden.map((weights, j) => {
    let sum = model.hiddenBias[j];
    for (let slot = 0; slot < 2; slot++) for (let coordinate = 0; coordinate < 2; coordinate++) sum += weights[slot * 2 + coordinate] * model.embedding[tokens[slot]][coordinate];
    return Math.tanh(sum);
  });
  const before = h(context), source = h(donorContext);
  const values = before.map((value, j) => units.includes(j) ? value * (1 - strength) + strength * (erase ? 0 : source[j]) : value);
  const logits = TEXT_VOCAB.map((_, id) => {
    if (id === TEXT_START) return -Infinity;
    let value = model.outputBias[id];
    for (let j = 0; j < 8; j++) value += values[j] * model.output[id][j];
    return value;
  });
  const exponents = logits.map(Math.exp), total = exponents.reduce((sum, x) => sum + x, 0);
  return { values, logits, probabilities: exponents.map(x => x / total) };
}

test('the intervention resumes the actual trained forward pass and agrees with independent recomputation', () => {
  const model = trainTextUpdates(createTextTraining(), 300).model;
  for (const mode of ['replace', 'erase'] as const) for (const strength of [0, .17, .5, 1]) {
    const patched = patchTextActivations(model, donor, recipient, [0, 3, 7], strength, mode);
    const expected = independent(model, recipient, donor, [0, 3, 7], strength, mode === 'erase');
    expected.values.forEach((value, j) => close(patched.intervened.hidden[j], value));
    expected.logits.slice(1).forEach((value, j) => close(patched.intervened.logits[j + 1], value));
    expected.probabilities.forEach((value, id) => close(patched.intervened.probabilities[id], value));
  }
});

test('all-eight full replacement exactly reproduces donor; empty and zero-strength patches exactly preserve recipient', () => {
  for (const model of [createTextModel(), trainTextUpdates(createTextTraining(), 400).model]) {
    const source = textForward(model, donor), original = textForward(model, recipient);
    const full = patchTextActivations(model, donor, recipient, all);
    assert.deepEqual(full.intervened.hidden, source.hidden);
    assert.deepEqual(full.intervened.logits, source.logits);
    assert.deepEqual(full.intervened.probabilities, source.probabilities);
    assert.equal(full.afterDistance, 0);
    for (const patched of [patchTextActivations(model, donor, recipient, []), patchTextActivations(model, donor, recipient, all, 0), patchTextActivations(model, donor, recipient, all, 0, 'erase')]) {
      assert.deepEqual(patched.intervened.hidden, original.hidden);
      assert.deepEqual(patched.intervened.probabilities, original.probabilities);
      assert.deepEqual(patched.delta, Array(8).fill(0));
    }
  }
});

test('partial interpolation changes only chosen coordinates; erasure means zero activation, not removing its weights', () => {
  const model = createTextModel(), patch = patchTextActivations(model, donor, recipient, [2, 5, 2], .25);
  assert.deepEqual(patch.selected, [2, 5]);
  for (let j = 0; j < 8; j++) close(patch.intervened.hidden[j], [2, 5].includes(j) ? .75 * patch.recipient.hidden[j] + .25 * patch.donor.hidden[j] : patch.recipient.hidden[j]);
  const erased = patchTextActivations(model, donor, recipient, all, 1, 'erase');
  assert.deepEqual(erased.intervened.hidden, Array(8).fill(0));
  model.outputBias.slice(1).forEach((value, j) => assert.equal(erased.intervened.logits[j + 1], value));
});

test('forward and intervention preserve model, context, selection and activation inputs', () => {
  const model = createTextModel(), inputDonor: TextContext = [...donor], inputRecipient: TextContext = [...recipient], units = [7, 0, 7];
  const snapshot = JSON.stringify({ model, inputDonor, inputRecipient, units });
  const result = patchTextActivations(model, inputDonor, inputRecipient, units, .4);
  readTextHidden(model, result.intervened.hidden); patchLogitContributions(model, result.delta, 9);
  assert.equal(JSON.stringify({ model, inputDonor, inputRecipient, units }), snapshot);
  result.intervened.hidden[0] += 1; result.donor.context[0] = 0;
  assert.equal(JSON.stringify({ model, inputDonor, inputRecipient, units }), snapshot);
});

test('exact contribution changes sum to the actual score change for every output candidate', () => {
  const model = trainTextUpdates(createTextTraining(), 300).model;
  for (const mode of ['replace', 'erase'] as const) {
    const patch = patchTextActivations(model, donor, recipient, [0, 2, 4, 6], .65, mode);
    for (let id = 1; id < TEXT_VOCAB.length; id++) close(patchLogitContributions(model, patch.delta, id).total, patch.intervened.logits[id] - patch.recipient.logits[id]);
  }
});

test('same-context controls, start padding, extreme logits and invalid interventions are explicit', () => {
  const model = createTextModel();
  assert.deepEqual(patchTextActivations(model, donor, donor, [0, 1], .63).intervened.probabilities, textForward(model, donor).probabilities);
  for (const bias of [-10000, 10000]) {
    model.outputBias[9] = bias;
    const patch = patchTextActivations(model, [0, 0], recipient, [0, 7], .5);
    assert.ok(patch.intervened.probabilities.every(Number.isFinite));
    close(patch.intervened.probabilities.reduce((sum, value) => sum + value, 0), 1);
    assert.equal(patch.intervened.probabilities[0], 0);
  }
  for (const strength of [-1, 1.01, NaN, Infinity]) assert.throws(() => patchTextActivations(model, donor, recipient, [], strength), /strength/);
  for (const unit of [-1, 8, .5, NaN]) assert.throws(() => patchTextActivations(model, donor, recipient, [unit]), /units/);
  assert.throws(() => patchTextActivations(model, [13, 0], recipient, []), /context/);
  assert.throws(() => patchTextActivations(model, [0] as unknown as TextContext, recipient, []), /exactly two/);
  assert.throws(() => readTextHidden(model, [1]), /eight/);
  assert.throws(() => readTextHidden(model, Array(8).fill(NaN)), /finite/);
  assert.throws(() => patchLogitContributions(model, Array(8).fill(0), 0), /candidates/);
});
