import { TEXT_HIDDEN_SIZE, TEXT_START, TEXT_VOCAB, textForward, type TextContext, type TextModel } from './text-loop-model.ts';

export type ActivationPatchMode = 'replace' | 'erase';
export type HiddenReadout = { hidden: number[]; logits: number[]; logProbabilities: number[]; probabilities: number[] };

/** Resume this exact trained model after its tanh layer; no weight changes or training. */
export function readTextHidden(model: TextModel, hidden: readonly number[]): HiddenReadout {
  if (hidden.length !== TEXT_HIDDEN_SIZE || hidden.some(value => !Number.isFinite(value))) throw new Error('Supply eight finite hidden activations.');
  // Match textForward's summation and softmax order, including the context-only start ID.
  const logits = model.output.map((weights, id) => id === TEXT_START ? -Infinity : weights.reduce((sum, weight, j) => sum + weight * hidden[j], model.outputBias[id]));
  const maximum = Math.max(...logits);
  const logDenominator = maximum + Math.log(logits.reduce((sum, logit) => sum + Math.exp(logit - maximum), 0));
  const logProbabilities = logits.map(logit => logit - logDenominator);
  return { hidden: [...hidden], logits, logProbabilities, probabilities: logProbabilities.map(Math.exp) };
}

/** Selected post-tanh coordinates are replaced from another run, or blended toward zero. */
export function patchTextActivations(model: TextModel, donorContext: TextContext, recipientContext: TextContext, units: readonly number[], strength = 1, mode: ActivationPatchMode = 'replace') {
  for (const context of [donorContext, recipientContext]) {
    if (context.length !== 2 || context.some(id => !Number.isInteger(id) || id < 0 || id >= TEXT_VOCAB.length)) throw new Error('Choose exactly two valid context IDs.');
  }
  if (!Number.isFinite(strength) || strength < 0 || strength > 1) throw new Error('Patch strength must be between zero and one.');
  if (mode !== 'replace' && mode !== 'erase') throw new Error('Unknown activation intervention.');
  if (units.some(unit => !Number.isInteger(unit) || unit < 0 || unit >= TEXT_HIDDEN_SIZE)) throw new Error('Choose hidden units h1 through h8.');
  const selected = [...new Set(units)].sort((a, b) => a - b);
  const donor = textForward(model, [...donorContext]), recipient = textForward(model, [...recipientContext]);
  const hidden = recipient.hidden.map((value, j) => {
    if (!selected.includes(j) || strength === 0) return value;
    const target = mode === 'replace' ? donor.hidden[j] : 0;
    if (target === value) return value;
    // Preserve exact endpoints, rather than depending on cancellation rounding.
    return strength === 1 ? target : (1 - strength) * value + strength * target;
  });
  const intervened = readTextHidden(model, hidden);
  const delta = hidden.map((value, j) => value - recipient.hidden[j]);
  const distanceToDonor = (probabilities: readonly number[]) => probabilities.reduce((sum, value, id) => sum + Math.abs(value - donor.probabilities[id]), 0) / 2;
  return { donor, recipient, intervened, selected, delta, beforeDistance: distanceToDonor(recipient.probabilities), afterDistance: distanceToDonor(intervened.probabilities) };
}

/** Exact additive changes in one output score. Probability also depends on every other score. */
export function patchLogitContributions(model: TextModel, delta: readonly number[], candidate: number) {
  if (!Number.isInteger(candidate) || candidate <= TEXT_START || candidate >= TEXT_VOCAB.length) throw new Error('Choose one of the twelve output candidates.');
  if (delta.length !== TEXT_HIDDEN_SIZE || delta.some(value => !Number.isFinite(value))) throw new Error('Supply eight finite activation changes.');
  const products = delta.map((value, j) => value * model.output[candidate][j]);
  return { products, total: products.reduce((sum, value) => sum + value, 0) };
}
