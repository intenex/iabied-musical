import { ATTENTION_COLORS, ATTENTION_DIMENSIONS, ATTENTION_LEARNING_RATE, ATTENTION_TRAINING_EXAMPLES, applyLearnedAttentionGradient, learnedAttentionForward, learnedAttentionGradient, learnedAttentionMetrics, type LearnedAttentionModel } from './learned-attention-model.ts';

export type AttentionParameter = { matrix: 'query' | 'key'; color: number; coordinate: number };
export const INITIAL_ATTENTION_PARAMETER: AttentionParameter = { matrix: 'query', color: 0, coordinate: 0 };

function validateParameter(parameter: AttentionParameter) {
  if (!['query', 'key'].includes(parameter.matrix) || !Number.isInteger(parameter.color) || parameter.color < 0 || parameter.color >= ATTENTION_COLORS.length || !Number.isInteger(parameter.coordinate) || parameter.coordinate < 0 || parameter.coordinate >= ATTENTION_DIMENSIONS) throw new Error('Choose a query/key color and one of its two coordinates.');
}
export function attentionParameterValue(model: LearnedAttentionModel, parameter: AttentionParameter) {
  validateParameter(parameter);
  return model[parameter.matrix][parameter.color][parameter.coordinate];
}

/** Inspect a training card without taking an update. Score slopes are for this
 * card's loss, before division by the full batch size. */
export function attentionExampleUpdate(model: LearnedAttentionModel, index: number, parameter: AttentionParameter) {
  validateParameter(parameter);
  if (!Number.isInteger(index) || index < 0 || index >= ATTENTION_TRAINING_EXAMPLES.length) throw new Error('Choose one of the 288 training cards.');
  const example = ATTENTION_TRAINING_EXAMPLES[index];
  const trace = learnedAttentionForward(model, example);
  const routes = example.tokens.map((token, slot) => {
    const desired = Number(slot === trace.targetSlot);
    const scoreSlope = trace.weights[slot] - desired;
    const localFactor = parameter.matrix === 'query'
      ? example.query === parameter.color ? trace.keys[slot][parameter.coordinate] / Math.sqrt(ATTENTION_DIMENSIONS) : 0
      : token.key === parameter.color ? trace.query[parameter.coordinate] / Math.sqrt(ATTENTION_DIMENSIONS) : 0;
    return { slot, key: token.key, share: trace.weights[slot], desired, scoreSlope, localFactor, contribution: scoreSlope * localFactor };
  });
  return { example, trace, routes, loss: -trace.logProbabilities[trace.target], gradient: routes.reduce((sum, route) => sum + route.contribution, 0) };
}

/** The same fixed full batch and update rule as the live trainer. The groups
 * explain its average; no card, held-out probe or selection can alter it. */
export function attentionBatchUpdate(model: LearnedAttentionModel) {
  const gradient = learnedAttentionGradient(model, ATTENTION_TRAINING_EXAMPLES);
  const next = applyLearnedAttentionGradient(model, gradient);
  const groups = ATTENTION_COLORS.map((_, query) => {
    const examples = ATTENTION_TRAINING_EXAMPLES.filter(example => example.query === query);
    const mean = learnedAttentionGradient(model, examples);
    const fraction = examples.length / ATTENTION_TRAINING_EXAMPLES.length;
    const weighted = (matrix: number[][]) => matrix.map(row => row.map(value => value * fraction));
    return { query, count: examples.length, contribution: { query: weighted(mean.query), key: weighted(mean.key) } };
  });
  return { gradient, next, groups, beforeLoss: learnedAttentionMetrics(model, ATTENTION_TRAINING_EXAMPLES).loss, afterLoss: learnedAttentionMetrics(next, ATTENTION_TRAINING_EXAMPLES).loss, count: ATTENTION_TRAINING_EXAMPLES.length, rate: ATTENTION_LEARNING_RATE };
}
