import { MAX_ATTENTION_UPDATES, trainAttentionUpdates, type AttentionTraining, type LearnedAttentionModel } from './learned-attention-model.ts';

export const ATTENTION_RECORDED_BATCH_LIMIT = 40;
export type AttentionLearningFrame = { update: number; model: LearnedAttentionModel };
export type AttentionLearningBatch = { from: number; to: number; frames: AttentionLearningFrame[] };

/** Every recorded frame is a complete real gradient update, never interpolated weights. */
export function captureAttentionLearningBatch(training: AttentionTraining, requested: number): { training: AttentionTraining; batch?: AttentionLearningBatch } {
  const count = Math.min(ATTENTION_RECORDED_BATCH_LIMIT, MAX_ATTENTION_UPDATES - training.updates, Math.max(0, Math.floor(Number.isFinite(requested) ? requested : 0)));
  if (!count) return { training };
  const frames: AttentionLearningFrame[] = [{ update: training.updates, model: training.model }];
  let next = training;
  for (let update = 0; update < count; update++) {
    next = trainAttentionUpdates(next, 1);
    frames.push({ update: next.updates, model: next.model });
  }
  return { training: next, batch: { from: training.updates, to: next.updates, frames } };
}

/** Orthogonal projection of a key onto the query. A zero query has zero score. */
export function attentionKeyProjection(query: readonly number[], key: readonly number[]) {
  const queryLength = Math.hypot(...query);
  const dot = query.reduce((sum, value, index) => sum + value * key[index], 0);
  const length = queryLength ? dot / queryLength : 0;
  return { dot, length, point: query.map(value => queryLength ? value / queryLength * length : 0), score: dot / Math.sqrt(query.length) };
}

/** One equal coordinate scale covers the complete recorded batch, including projections. */
export function attentionLearningExtent(frames: readonly AttentionLearningFrame[], query: number, keys: readonly number[]) {
  const values = frames.flatMap(frame => {
    const q = frame.model.query[query];
    return [q, ...keys.flatMap(key => [frame.model.key[key], attentionKeyProjection(q, frame.model.key[key]).point])].flat().map(Math.abs);
  });
  return Math.ceil(Math.max(.5, ...values) * 1.18 * 10) / 10;
}
