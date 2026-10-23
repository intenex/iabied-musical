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

/** Two authored hypotheses, not learned models or targets for the test input.
 * Both explain the one teaching example; they disagree everywhere else.
 */
export function entryPossibleRules(input: number) {
  return { timesThree: input * 3, addFour: input + 4 };
}

/** A visual path between the endpoints of ONE update, never extra training steps. */
export function entryUpdateWeight(step: EntryLearningStep, progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * t * (3 - 2 * t);
  return step.before.weight + step.adjustment * eased;
}

/** Half-squared error for the one teaching example, not error on unseen inputs. */
export function entryLoss(weight: number): number {
  return (ENTRY_EXAMPLE.target - ENTRY_EXAMPLE.input * weight) ** 2 / 2;
}

/** Local derivative of that loss with respect to the multiplier. */
export function entryLossGradient(weight: number): number {
  return ENTRY_EXAMPLE.input * (ENTRY_EXAMPLE.input * weight - ENTRY_EXAMPLE.target);
}

/** A second fixed scale: multiplier 0..4, teaching loss 0..18. */
export function entryLossPoint(weight: number, loss = entryLoss(weight)) {
  return { x: 30 + weight * 76, y: 156 - loss * 7.5 };
}

/** Fixed graph scale: input 0..4 and answer 0..12, shared by every displayed rule. */
export function entryRulePoint(input: number, answer: number) {
  return { x: 30 + input * 76, y: 222 - answer * 17 };
}
export function learnEntryExample(model: EntryLearner): EntryLearningStep | null {
  if (model.updates >= ENTRY_UPDATE_LIMIT) return null;
  const beforePrediction = entryPrediction(model, ENTRY_EXAMPLE.input);
  const error = ENTRY_EXAMPLE.target - beforePrediction;
  // For loss 1/2 (target - prediction)^2, the negative weight gradient is input * error.
  const adjustment = -ENTRY_LEARNING_RATE * entryLossGradient(model.weight);
  const after = { weight: model.weight + adjustment, updates: model.updates + 1 };
  return { before: model, after, beforePrediction, afterPrediction: entryPrediction(after, ENTRY_EXAMPLE.input), error, adjustment };
}
