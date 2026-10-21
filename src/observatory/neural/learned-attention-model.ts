/** A local retrieval head: learned queries/keys, fixed one-hot values, no pretrained weights. */
export const ATTENTION_COLORS = ['coral', 'mint', 'lilac', 'gold'] as const;
export const ATTENTION_SHAPES = ['circle', 'triangle', 'square'] as const;
export const ATTENTION_DIMENSIONS = 2;
export const ATTENTION_LEARNING_RATE = 1.2;
export const MAX_ATTENTION_UPDATES = 400;
export type RetrievalToken = { key: number; value: number };
export type RetrievalExample = { tokens: [RetrievalToken, RetrievalToken, RetrievalToken]; query: number; split: 'training' | 'held-out' };
export type LearnedAttentionModel = { query: number[][]; key: number[][] };
export type AttentionIntervention = { blockedSlot?: number };
export type AttentionTraining = { model: LearnedAttentionModel; updates: number; history: { step: number; training: number; heldOut: number }[] };

function permutations<T>(values: T[]): T[][] {
  if (!values.length) return [[]];
  return values.flatMap((value, index) => permutations(values.filter((_, i) => i !== index)).map(rest => [value, ...rest]));
}
const valueOrders = permutations([0, 1, 2]);
const keyOrders = permutations([0, 1, 2, 3]).map(order => order.slice(0, 3));
/** Withhold two of six shape permutations. All key identities and shapes are familiar. */
export const RETRIEVAL_EXAMPLES: RetrievalExample[] = keyOrders.flatMap(keys => valueOrders.flatMap((values, order) => keys.map(query => ({
  tokens: keys.map((key, slot) => ({ key, value: values[slot] })) as RetrievalExample['tokens'],
  query, split: order < 4 ? 'training' as const : 'held-out' as const,
}))));
export const ATTENTION_TRAINING_EXAMPLES = RETRIEVAL_EXAMPLES.filter(example => example.split === 'training');
export const ATTENTION_HELD_OUT_EXAMPLES = RETRIEVAL_EXAMPLES.filter(example => example.split === 'held-out');

export function createLearnedAttentionModel(seed = 73): LearnedAttentionModel {
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
  const matrix = () => ATTENTION_COLORS.map(() => Array.from({ length: ATTENTION_DIMENSIONS }, () => (random() * 2 - 1) * .4));
  return { query: matrix(), key: matrix() };
}
export function cloneLearnedAttentionModel(model: LearnedAttentionModel): LearnedAttentionModel {
  return { query: model.query.map(row => [...row]), key: model.key.map(row => [...row]) };
}
function validExample(example: RetrievalExample) {
  if (example.tokens.length !== 3 || new Set(example.tokens.map(token => token.key)).size !== 3 || new Set(example.tokens.map(token => token.value)).size !== 3 || !example.tokens.some(token => token.key === example.query)
    || example.tokens.some(token => !Number.isInteger(token.key) || token.key < 0 || token.key >= ATTENTION_COLORS.length || !Number.isInteger(token.value) || token.value < 0 || token.value >= ATTENTION_SHAPES.length)) throw new Error('Retrieval requires three distinct known keys/values and a query that is present.');
}
export function attentionArgmax(values: readonly number[]): number {
  return values.reduce((best, value, index) => value > values[best] ? index : best, 0);
}
/** Blocking removes a single score before softmax; surviving routes renormalize. No weights change. */
export function learnedAttentionForward(model: LearnedAttentionModel, example: RetrievalExample, intervention: AttentionIntervention = {}) {
  validExample(example);
  const blocked = intervention.blockedSlot;
  if (blocked !== undefined && (!Number.isInteger(blocked) || blocked < 0 || blocked > 2)) throw new Error('A blocked route must be slot 0, 1 or 2.');
  const query = [...model.query[example.query]];
  const keys = example.tokens.map(token => [...model.key[token.key]]);
  const scores = keys.map(key => key.reduce((sum, value, d) => sum + value * query[d], 0) / Math.sqrt(ATTENTION_DIMENSIONS));
  const maskedScores = scores.map((score, slot) => slot === blocked ? -Infinity : score);
  const maximum = Math.max(...maskedScores);
  const logDenominator = maximum + Math.log(maskedScores.reduce((sum, score) => sum + Math.exp(score - maximum), 0));
  const logWeights = maskedScores.map(score => score - logDenominator);
  const weights = logWeights.map(Math.exp);
  const values = example.tokens.map(token => ATTENTION_SHAPES.map((_, value) => Number(token.value === value)));
  const probabilities = ATTENTION_SHAPES.map((_, value) => weights.reduce((sum, weight, slot) => sum + weight * values[slot][value], 0));
  // Distinct one-hot values mean each output has exactly one corresponding source route.
  const logProbabilities = ATTENTION_SHAPES.map((_, value) => logWeights[example.tokens.findIndex(token => token.value === value)]);
  const targetSlot = example.tokens.findIndex(token => token.key === example.query);
  const target = example.tokens[targetSlot].value;
  return { query, keys, scores, weights, values, probabilities, logProbabilities, targetSlot, target, prediction: attentionArgmax(probabilities) };
}
export function learnedAttentionMetrics(model: LearnedAttentionModel, examples: readonly RetrievalExample[]) {
  let loss = 0, correct = 0;
  for (const example of examples) {
    const trace = learnedAttentionForward(model, example);
    loss -= trace.logProbabilities[trace.target];
    correct += Number(trace.prediction === trace.target);
  }
  return { loss: examples.length ? loss / examples.length : 0, accuracy: examples.length ? correct / examples.length : 0, examples: examples.length };
}
export function learnedAttentionGradient(model: LearnedAttentionModel, examples: readonly RetrievalExample[]): LearnedAttentionModel {
  const gradient = { query: model.query.map(row => row.map(() => 0)), key: model.key.map(row => row.map(() => 0)) };
  for (const example of examples) {
    const trace = learnedAttentionForward(model, example);
    for (let slot = 0; slot < example.tokens.length; slot++) {
      const dScore = (trace.weights[slot] - Number(slot === trace.targetSlot)) / examples.length / Math.sqrt(ATTENTION_DIMENSIONS);
      for (let d = 0; d < ATTENTION_DIMENSIONS; d++) {
        gradient.query[example.query][d] += dScore * trace.keys[slot][d];
        gradient.key[example.tokens[slot].key][d] += dScore * trace.query[d];
      }
    }
  }
  return gradient;
}
export function applyLearnedAttentionGradient(model: LearnedAttentionModel, gradient: LearnedAttentionModel, rate = ATTENTION_LEARNING_RATE): LearnedAttentionModel {
  const matrix = (values: number[][], derivatives: number[][]) => values.map((row, i) => row.map((value, d) => value - rate * derivatives[i][d]));
  return { query: matrix(model.query, gradient.query), key: matrix(model.key, gradient.key) };
}
export function createAttentionTraining(seed = 73): AttentionTraining {
  const model = createLearnedAttentionModel(seed);
  return { model, updates: 0, history: [{ step: 0, training: learnedAttentionMetrics(model, ATTENTION_TRAINING_EXAMPLES).loss, heldOut: learnedAttentionMetrics(model, ATTENTION_HELD_OUT_EXAMPLES).loss }] };
}
/** Fixed full-batch training provenance: the measured-only split is never used in an update. */
export function trainAttentionUpdates(state: AttentionTraining, requested: number): AttentionTraining {
  const count = Math.min(Math.max(0, Math.floor(Number.isFinite(requested) ? requested : 0)), MAX_ATTENTION_UPDATES - state.updates);
  if (!count) return state;
  let model = state.model;
  for (let update = 0; update < count; update++) model = applyLearnedAttentionGradient(model, learnedAttentionGradient(model, ATTENTION_TRAINING_EXAMPLES));
  const updates = state.updates + count;
  return { model, updates, history: [...state.history, { step: updates, training: learnedAttentionMetrics(model, ATTENTION_TRAINING_EXAMPLES).loss, heldOut: learnedAttentionMetrics(model, ATTENTION_HELD_OUT_EXAMPLES).loss }] };
}
