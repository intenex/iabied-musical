/** A separate four-coordinate LayerNorm teaching calculation, never the transformer's state. */
export const NORMALIZATION_PATTERN = [-3, -1, 1, 3] as const;
export const NORMALIZATION_EPSILON = 1e-5;
export const NORMALIZATION_GAIN = [1, .5, 1.5, -1] as const;
export const NORMALIZATION_BIAS = [0, .5, -.5, 0] as const;
export type NormalizationEdit = 'one' | 'all';

/** The shared moments are recomputed for each complete input, not edited coordinate by coordinate. */
export function normalizeCoordinates(values: readonly number[], affine = false) {
  const input = [...values];
  const mean = input.reduce((sum, value) => sum + value, 0) / input.length;
  const centered = input.map(value => value - mean);
  const variance = centered.reduce((sum, value) => sum + value * value, 0) / input.length;
  const divisor = Math.sqrt(variance + NORMALIZATION_EPSILON);
  const normalized = centered.map(value => value / divisor);
  const output = normalized.map((value, i) => affine ? value * NORMALIZATION_GAIN[i] + NORMALIZATION_BIAS[i] : value);
  return { input, mean, centered, variance, divisor, normalized, output };
}

export function normalizationTrace(offset = 2, spread = 1, affine = false) {
  return normalizeCoordinates(NORMALIZATION_PATTERN.map(value => offset + spread * value), affine);
}

/** An authored input edit. Both cases use exactly the same operation and gain/bias. */
export function normalizationComparison(offset = 2, spread = 1, affine = false, delta = 2, edit: NormalizationEdit = 'one') {
  const original = normalizationTrace(offset, spread, affine);
  const edited = normalizeCoordinates(original.input.map((value, i) => value + (edit === 'all' || i === 0 ? delta : 0)), affine);
  return {
    original, edited,
    inputDelta: edited.input.map((value, i) => value - original.input[i]),
    normalizedDelta: edited.normalized.map((value, i) => value - original.normalized[i]),
    outputDelta: edited.output.map((value, i) => value - original.output[i]),
  };
}
