import { generateTextToken, textContext, textForward, type TextModel } from './text-loop-model.ts';

export type TextPickMode = 'likely' | 'sample';
export function nextTextDraw(seed: number) {
  const nextSeed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return { seed: nextSeed, draw: nextSeed / 4294967296 };
}

/** The existing generator chooses the token. Intervals only expose its calculation. */
export function textTokenPick(model: TextModel, tokens: readonly number[], mode: TextPickMode, uniform: number) {
  const draw = Math.max(0, Math.min(1 - Number.EPSILON, Number.isFinite(uniform) ? uniform : .5));
  const context = textContext(tokens), trace = textForward(model, context);
  let lower = 0;
  const intervals = trace.probabilities.slice(1).map((probability, index) => {
    const interval = { token: index + 1, probability, lower, upper: lower + probability };
    lower = interval.upper;
    return interval;
  });
  const selected = generateTextToken(model, tokens, mode, draw);
  return { ...selected, draw, mode, probabilities: trace.probabilities, intervals };
}
export type TextTokenPick = ReturnType<typeof textTokenPick>;
