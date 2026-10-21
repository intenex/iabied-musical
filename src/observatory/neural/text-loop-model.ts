/** A small word-level neural language model. No pretrained weights, network or hidden training data. */
export const TEXT_VOCAB = ['<start>', '<end>', 'the', 'red', 'blue', 'key', 'bird', 'opens', 'door', 'visits', 'garden', 'sings', '.'] as const;
export const TEXT_START = 0;
export const TEXT_END = 1;
export const TEXT_EMBEDDING_SIZE = 2;
export const TEXT_HIDDEN_SIZE = 8;
export const MAX_TEXT_UPDATES = 800;
export const MAX_GENERATED_TOKENS = 24;
export const TEXT_LEARNING_RATE = .65;
export type TextContext = [number, number];
export type TextExample = { context: TextContext; target: number; sentence: number; position: number; split: 'training' | 'held-out' };
export type TextModel = { embedding: number[][]; hidden: number[][]; hiddenBias: number[]; output: number[][]; outputBias: number[] };
export type TextMetrics = { loss: number; accuracy: number; examples: number };
export type TextTrainingState = { model: TextModel; updates: number; history: { step: number; training: number; heldOut: number }[] };

// Repetitions are intentional observed frequencies, not distinct independent observations.
export const TEXT_TRAINING_SENTENCES = [
  'the red key opens the door .', 'the red key opens the door .', 'the red key opens the door .',
  'the red bird visits the garden .',
  'the blue key opens the door .',
  'the blue bird visits the garden .', 'the blue bird visits the garden .', 'the blue bird visits the garden .',
  'the bird sings .', 'the bird sings .', 'the key opens .', 'the key opens .',
] as const;
export const TEXT_HELD_OUT_SENTENCES = ['the red bird sings .', 'the blue key opens the garden .'] as const;

/** Deliberately simple: fixed lower-case words and a full stop, not a production subword tokenizer. */
export function textTokenize(text: string): string[] {
  if (!/^[a-z .]*$/.test(text)) throw new Error('This classroom tokenizer accepts only lower-case vocabulary words, spaces and full stops.');
  return text.match(/[a-z]+|\./g) ?? [];
}
export function textEncode(text: string): number[] {
  return textTokenize(text).map(word => {
    const id = TEXT_VOCAB.indexOf(word as typeof TEXT_VOCAB[number]);
    if (id < 0) throw new Error(`“${word}” is outside the fixed classroom vocabulary.`);
    return id;
  });
}
export function textExamples(sentences: readonly string[], split: TextExample['split']): TextExample[] {
  return sentences.flatMap((sentence, index) => {
    const ids = [TEXT_START, TEXT_START, ...textEncode(sentence), TEXT_END];
    return ids.slice(2).map((target, position) => ({ context: [ids[position], ids[position + 1]] as TextContext, target, sentence: index, position, split }));
  });
}
export const TEXT_TRAINING_EXAMPLES = textExamples(TEXT_TRAINING_SENTENCES, 'training');
export const TEXT_HELD_OUT_EXAMPLES = textExamples(TEXT_HELD_OUT_SENTENCES, 'held-out');

export function textRandom(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}
export function createTextModel(seed = 73): TextModel {
  const random = textRandom(seed);
  const row = (size: number, scale: number) => Array.from({ length: size }, () => (random() * 2 - 1) * scale);
  return {
    embedding: TEXT_VOCAB.map(() => row(TEXT_EMBEDDING_SIZE, .4)),
    hidden: Array.from({ length: TEXT_HIDDEN_SIZE }, () => row(TEXT_EMBEDDING_SIZE * 2, .5)),
    hiddenBias: Array(TEXT_HIDDEN_SIZE).fill(0),
    output: TEXT_VOCAB.map(() => row(TEXT_HIDDEN_SIZE, .35)),
    outputBias: Array(TEXT_VOCAB.length).fill(0),
  };
}
export function cloneTextModel(model: TextModel): TextModel {
  return { embedding: model.embedding.map(row => [...row]), hidden: model.hidden.map(row => [...row]), hiddenBias: [...model.hiddenBias], output: model.output.map(row => [...row]), outputBias: [...model.outputBias] };
}
export function textContext(tokens: readonly number[]): TextContext {
  const last = [TEXT_START, TEXT_START, ...tokens].slice(-2);
  if (last.some(id => !Number.isInteger(id) || id < 0 || id >= TEXT_VOCAB.length)) throw new Error('Invalid classroom token ID.');
  return last as TextContext;
}
export function textForward(model: TextModel, context: TextContext) {
  if (context.some(id => !Number.isInteger(id) || id < 0 || id >= TEXT_VOCAB.length)) throw new Error('Invalid classroom token ID.');
  const joined = context.flatMap(id => model.embedding[id]);
  const preactivation = model.hidden.map((weights, j) => weights.reduce((sum, weight, k) => sum + weight * joined[k], model.hiddenBias[j]));
  const hidden = preactivation.map(Math.tanh);
  // <start> pads context only. It is never an output candidate.
  const logits = model.output.map((weights, id) => id === TEXT_START ? -Infinity : weights.reduce((sum, weight, j) => sum + weight * hidden[j], model.outputBias[id]));
  const maximum = Math.max(...logits);
  const logDenominator = maximum + Math.log(logits.reduce((sum, logit) => sum + Math.exp(logit - maximum), 0));
  const logProbabilities = logits.map(logit => logit - logDenominator);
  const probabilities = logProbabilities.map(Math.exp);
  return { context, joined, preactivation, hidden, logits, logProbabilities, probabilities };
}
export function textMetrics(model: TextModel, examples: readonly TextExample[]): TextMetrics {
  if (!examples.length) return { loss: 0, accuracy: 0, examples: 0 };
  let loss = 0, correct = 0;
  for (const example of examples) {
    const trace = textForward(model, example.context);
    loss -= trace.logProbabilities[example.target];
    correct += Number(textArgmax(trace.probabilities) === example.target);
  }
  return { loss: loss / examples.length, accuracy: correct / examples.length, examples: examples.length };
}
export function textGradient(model: TextModel, examples: readonly TextExample[]): TextModel {
  const gradient: TextModel = { embedding: model.embedding.map(row => row.map(() => 0)), hidden: model.hidden.map(row => row.map(() => 0)), hiddenBias: model.hiddenBias.map(() => 0), output: model.output.map(row => row.map(() => 0)), outputBias: model.outputBias.map(() => 0) };
  if (!examples.length) return gradient;
  for (const example of examples) {
    const trace = textForward(model, example.context);
    const dHidden = Array(TEXT_HIDDEN_SIZE).fill(0);
    for (let id = 1; id < TEXT_VOCAB.length; id++) {
      const dLogit = (trace.probabilities[id] - Number(id === example.target)) / examples.length;
      gradient.outputBias[id] += dLogit;
      for (let j = 0; j < TEXT_HIDDEN_SIZE; j++) {
        gradient.output[id][j] += dLogit * trace.hidden[j];
        dHidden[j] += dLogit * model.output[id][j];
      }
    }
    const dJoined = Array(TEXT_EMBEDDING_SIZE * 2).fill(0);
    for (let j = 0; j < TEXT_HIDDEN_SIZE; j++) {
      const dPreactivation = dHidden[j] * (1 - trace.hidden[j] ** 2);
      gradient.hiddenBias[j] += dPreactivation;
      for (let k = 0; k < dJoined.length; k++) {
        gradient.hidden[j][k] += dPreactivation * trace.joined[k];
        dJoined[k] += dPreactivation * model.hidden[j][k];
      }
    }
    // Both positions can use the same embedding row; their derivatives must accumulate.
    for (let slot = 0; slot < 2; slot++) for (let k = 0; k < TEXT_EMBEDDING_SIZE; k++) gradient.embedding[example.context[slot]][k] += dJoined[slot * TEXT_EMBEDDING_SIZE + k];
  }
  return gradient;
}
export function applyTextGradient(model: TextModel, gradient: TextModel, rate = TEXT_LEARNING_RATE): TextModel {
  const matrix = (values: number[][], derivatives: number[][]) => values.map((row, j) => row.map((value, k) => value - rate * derivatives[j][k]));
  return { embedding: matrix(model.embedding, gradient.embedding), hidden: matrix(model.hidden, gradient.hidden), hiddenBias: model.hiddenBias.map((value, j) => value - rate * gradient.hiddenBias[j]), output: matrix(model.output, gradient.output), outputBias: model.outputBias.map((value, id) => value - rate * gradient.outputBias[id]) };
}
export function createTextTraining(seed = 73): TextTrainingState {
  const model = createTextModel(seed);
  return { model, updates: 0, history: [{ step: 0, training: textMetrics(model, TEXT_TRAINING_EXAMPLES).loss, heldOut: textMetrics(model, TEXT_HELD_OUT_EXAMPLES).loss }] };
}
/** Training has one fixed provenance. Held-out sentences cannot be supplied through the UI training path. */
export function trainTextUpdates(state: TextTrainingState, requested: number): TextTrainingState {
  const count = Math.min(Math.max(0, Math.floor(Number.isFinite(requested) ? requested : 0)), MAX_TEXT_UPDATES - state.updates);
  if (!count) return state;
  let model = state.model;
  for (let step = 0; step < count; step++) model = applyTextGradient(model, textGradient(model, TEXT_TRAINING_EXAMPLES));
  const updates = state.updates + count;
  return { model, updates, history: [...state.history, { step: updates, training: textMetrics(model, TEXT_TRAINING_EXAMPLES).loss, heldOut: textMetrics(model, TEXT_HELD_OUT_EXAMPLES).loss }] };
}
export function textArgmax(probabilities: readonly number[]): number {
  let best = 1;
  for (let id = 2; id < probabilities.length; id++) if (probabilities[id] > probabilities[best]) best = id;
  return best;
}
/** Pure generation: computes and selects from fixed weights; never takes a gradient step. */
export function generateTextToken(model: TextModel, tokens: readonly number[], mode: 'likely' | 'sample' = 'likely', uniform = .5) {
  const context = textContext(tokens);
  const trace = textForward(model, context);
  let token = textArgmax(trace.probabilities);
  if (mode === 'sample') {
    const draw = Math.max(0, Math.min(1 - Number.EPSILON, Number.isFinite(uniform) ? uniform : .5));
    let cumulative = 0;
    for (let id = 1; id < trace.probabilities.length; id++) { cumulative += trace.probabilities[id]; if (draw < cumulative) { token = id; break; } }
  }
  return { token, context, probability: trace.probabilities[token], logProbability: trace.logProbabilities[token] };
}
export function textObservedCounts(context: TextContext) {
  const counts = TEXT_VOCAB.map(() => 0);
  for (const example of TEXT_TRAINING_EXAMPLES) if (example.context[0] === context[0] && example.context[1] === context[1]) counts[example.target]++;
  return { counts, total: counts.reduce((sum, count) => sum + count, 0) };
}
export function textEmbeddingContribution(model: TextModel, context: TextContext, slot: 0 | 1, unit: number) {
  const token = context[slot];
  const coordinates = [...model.embedding[token]];
  const weights = model.hidden[unit].slice(slot * TEXT_EMBEDDING_SIZE, (slot + 1) * TEXT_EMBEDDING_SIZE);
  const products = coordinates.map((value, index) => value * weights[index]);
  return { token, coordinates, weights, products, total: products.reduce((sum, product) => sum + product, 0) };
}
