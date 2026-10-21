import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTextGradient, cloneTextModel, createTextModel, createTextTraining, generateTextToken, MAX_TEXT_UPDATES, TEXT_HELD_OUT_EXAMPLES, TEXT_HELD_OUT_SENTENCES, TEXT_START, TEXT_TRAINING_EXAMPLES, TEXT_TRAINING_SENTENCES, TEXT_VOCAB, textContext, textEmbeddingContribution, textEncode, textForward, textGradient, textMetrics, textObservedCounts, textTokenize, trainTextUpdates, type TextContext, type TextModel } from './text-loop-model.ts';

test('the fixed word tokenizer has explicit IDs, punctuation and honest limits', () => {
  assert.deepEqual(textTokenize('the red key.'), ['the', 'red', 'key', '.']);
  assert.deepEqual(textEncode('the red'), [2, 3]);
  assert.throws(() => textEncode('the green key'), /outside/);
  assert.throws(() => textTokenize('The key'), /lower-case/);
  assert.throws(() => textTokenize('鍵'), /classroom/);
  assert.equal(TEXT_VOCAB.length, 13);
  assert.equal(TEXT_TRAINING_EXAMPLES.length, 84);
  assert.equal(TEXT_HELD_OUT_EXAMPLES.length, 14);
  const trainingSentences = new Set<string>(TEXT_TRAINING_SENTENCES);
  assert.ok(TEXT_HELD_OUT_SENTENCES.every(sentence => !trainingSentences.has(sentence)));
});

test('every embedding, hidden and output derivative agrees with a central finite difference, including repeated context IDs', () => {
  const model = createTextModel();
  const examples = TEXT_TRAINING_EXAMPLES;
  assert.deepEqual(examples[0].context, [TEXT_START, TEXT_START]);
  const gradient = textGradient(model, examples);
  const epsilon = 1e-5;
  const check = (values: number[], derivatives: number[]) => values.forEach((value, index) => {
    values[index] = value + epsilon; const plus = textMetrics(model, examples).loss;
    values[index] = value - epsilon; const minus = textMetrics(model, examples).loss;
    values[index] = value;
    assert.ok(Math.abs((plus - minus) / (2 * epsilon) - derivatives[index]) < 2e-8, `gradient ${index}: numeric ${(plus - minus) / (2 * epsilon)}, analytic ${derivatives[index]}`);
  });
  for (const key of ['embedding', 'hidden', 'output'] as const) model[key].forEach((row, index) => check(row, gradient[key][index]));
  check(model.hiddenBias, gradient.hiddenBias); check(model.outputBias, gradient.outputBias);
});

test('softmax is normalized and stable, the start token is context-only, and lookup contributions sum to the real hidden input', () => {
  const model = createTextModel();
  const context: TextContext = [2, 3];
  for (const bias of [0, 10000, -10000]) {
    model.outputBias[5] = bias;
    const trace = textForward(model, context);
    assert.equal(trace.probabilities[TEXT_START], 0);
    assert.ok(trace.probabilities.every(Number.isFinite));
    assert.ok(Math.abs(trace.probabilities.reduce((sum, p) => sum + p, 0) - 1) < 2e-12);
    for (let unit = 0; unit < trace.hidden.length; unit++) {
      const a = textEmbeddingContribution(model, context, 0, unit), b = textEmbeddingContribution(model, context, 1, unit);
      assert.ok(Math.abs(a.total + b.total + model.hiddenBias[unit] - trace.preactivation[unit]) < 1e-12);
    }
  }
});

test('real bounded training reduces loss and learns the authored context-frequency difference', () => {
  const start = createTextTraining();
  const before = JSON.stringify(start);
  const trained = trainTextUpdates(start, 300);
  assert.equal(JSON.stringify(start), before, 'updates do not mutate earlier model snapshots');
  assert.ok(trained.history.at(-1)!.training < start.history[0].training * .2);
  const red = textForward(trained.model, [2, 3]), blue = textForward(trained.model, [2, 4]);
  assert.ok(red.probabilities[5] > red.probabilities[6]);
  assert.ok(blue.probabilities[6] > blue.probabilities[5]);
  const counts = textObservedCounts([2, 3]);
  assert.equal(counts.total, 4); assert.equal(counts.counts[5], 3); assert.equal(counts.counts[6], 1);
  const capped = trainTextUpdates(trained, 100000);
  assert.equal(capped.updates, MAX_TEXT_UPDATES);
  assert.equal(trainTextUpdates(capped, 1), capped);
  for (const count of [0, -1, NaN, Infinity]) assert.equal(trainTextUpdates(start, count), start);
});

test('the training path uses exactly the training gradient; held-out evaluation changes no weights', () => {
  const state = createTextTraining();
  const heldOutBefore = JSON.stringify(TEXT_HELD_OUT_EXAMPLES);
  const expected = applyTextGradient(state.model, textGradient(state.model, TEXT_TRAINING_EXAMPLES));
  const wrong = applyTextGradient(state.model, textGradient(state.model, TEXT_HELD_OUT_EXAMPLES));
  const actual = trainTextUpdates(state, 1);
  assert.deepEqual(actual.model, expected);
  assert.notDeepEqual(actual.model, wrong);
  const snapshot = JSON.stringify(actual.model);
  textMetrics(actual.model, TEXT_HELD_OUT_EXAMPLES);
  assert.equal(JSON.stringify(actual.model), snapshot);
  assert.equal(JSON.stringify(TEXT_HELD_OUT_EXAMPLES), heldOutBefore);
  assert.ok(TEXT_TRAINING_EXAMPLES.every(example => example.split === 'training'));
});

test('generation feeds only the last two IDs back while preserving every weight and caller token', () => {
  const state = trainTextUpdates(createTextTraining(), 300);
  const frozen = cloneTextModel(state.model);
  const before = JSON.stringify(frozen);
  const prompt = textEncode('the red'); const promptBefore = [...prompt];
  const first = generateTextToken(frozen, prompt);
  assert.equal(first.token, 5);
  const second = generateTextToken(frozen, [...prompt, first.token]);
  assert.deepEqual(second.context, [3, 5]);
  assert.deepEqual(textContext([8, 9, 10, 11]), [10, 11]);
  assert.deepEqual(textContext([]), [0, 0]);
  for (const draw of [0, .25, .9, 1]) assert.notEqual(generateTextToken(frozen, prompt, 'sample', draw).token, TEXT_START);
  assert.equal(JSON.stringify(frozen), before);
  assert.deepEqual(prompt, promptBefore);
  assert.deepEqual(frozen, state.model);
  frozen.embedding[2][0] += 1;
  assert.notDeepEqual(frozen, state.model, 'the generation snapshot is independent of later mutable references');
});
