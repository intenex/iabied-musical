import { attention, TOKENS, transformerTrace } from './model.ts';

export const WORD_PATH_CHOICES = ['opens', 'closes', 'blue', 'key'] as const;
export const WORD_PATH_STAGE_MS = 2600;
export const WORD_PATH_STAGE_COUNT = 6;

/** A view of the existing fixed toy calculation, never a second model. */
export function transformerWordPath(query: number[], attentionGain = 1, mlpGain = 1, residual = true) {
  const routes = attention(query);
  const trace = transformerTrace(query, attentionGain, mlpGain, residual);
  const original = residual ? [...trace.embedding] : [0, 0];
  const start = [0, 0];
  const afterOriginal = [...original];
  const afterAttention = [...trace.mixed];
  const afterMlp = [...trace.final];
  return {
    routes, trace, original,
    contributions: [
      { name: 'door', kind: 'original', from: start, to: afterOriginal, value: original },
      { name: 'context', kind: 'attention', from: afterOriginal, to: afterAttention, value: trace.context },
      { name: 'MLP', kind: 'mlp', from: afterAttention, to: afterMlp, value: trace.mlp },
    ],
    largestSource: routes.weights.indexOf(Math.max(...routes.weights)),
    choices: WORD_PATH_CHOICES.map((word, i) => ({ word, probability: trace.probs[i], logit: trace.logits[i] })),
    words: TOKENS,
  };
}

/** One finite run. Elapsed time is retained when the user pauses. */
export function wordPathPlayback(elapsedMs: number) {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const complete = elapsed >= WORD_PATH_STAGE_MS * WORD_PATH_STAGE_COUNT;
  return {
    stage: complete ? WORD_PATH_STAGE_COUNT - 1 : Math.floor(elapsed / WORD_PATH_STAGE_MS),
    progress: complete ? 1 : elapsed % WORD_PATH_STAGE_MS / WORD_PATH_STAGE_MS,
    complete,
  };
}

/** The travelling label follows the same quadratic curve drawn on the exhibit. */
export function wordPathPoint(from: number[], bend: number[], to: number[], progress: number) {
  const t = Math.max(0, Math.min(1, progress)), rest = 1 - t;
  return [0, 1].map(i => rest * rest * from[i] + 2 * rest * t * bend[i] + t * t * to[i]);
}
