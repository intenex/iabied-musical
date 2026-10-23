/** A one-parameter linear model, trained with squared-error gradient descent.
 * This is deliberately small enough to inspect; it is not a model of an entire AI.
 */
export const ENTRY_EXAMPLE = { input: 2, target: 6 } as const;
export const ENTRY_LEARNING_RATE = 1 / 8;
export const ENTRY_UPDATE_LIMIT = 8;
export type EntryLearner = { weight: number; updates: number };
export type EntryLearningStep = {
  before: EntryLearner; after: EntryLearner;
  beforePrediction: number; afterPrediction: number;
  error: number; adjustment: number;
};
export function newEntryLearner(): EntryLearner { return { weight: .5, updates: 0 }; }
export function entryPrediction(model: EntryLearner, input: number): number { return model.weight * input; }
export function learnEntryExample(model: EntryLearner): EntryLearningStep | null {
  if (model.updates >= ENTRY_UPDATE_LIMIT) return null;
  const beforePrediction = entryPrediction(model, ENTRY_EXAMPLE.input);
  const error = ENTRY_EXAMPLE.target - beforePrediction;
  // For loss 1/2 (target - prediction)^2, the negative weight gradient is input * error.
  const adjustment = ENTRY_LEARNING_RATE * ENTRY_EXAMPLE.input * error;
  const after = { weight: model.weight + adjustment, updates: model.updates + 1 };
  return { before: model, after, beforePrediction, afterPrediction: entryPrediction(after, ENTRY_EXAMPLE.input), error, adjustment };
}
