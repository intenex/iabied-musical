/** A separate four-coordinate LayerNorm teaching calculation, never the transformer's state. */
export const NORMALIZATION_PATTERN = [-3, -1, 1, 3] as const;
export const NORMALIZATION_EPSILON = 1e-5;
export const NORMALIZATION_GAIN = [1, .5, 1.5, -1] as const;
export const NORMALIZATION_BIAS = [0, .5, -.5, 0] as const;
export function normalizationTrace(offset = 2, spread = 1, affine = false) {
  const input = NORMALIZATION_PATTERN.map(value => offset + spread * value);
  const mean = input.reduce((sum, value) => sum + value, 0) / input.length;
  const centered = input.map(value => value - mean);
  const variance = centered.reduce((sum, value) => sum + value * value, 0) / input.length;
  const divisor = Math.sqrt(variance + NORMALIZATION_EPSILON);
  const normalized = centered.map(value => value / divisor);
  const output = normalized.map((value, i) => affine ? value * NORMALIZATION_GAIN[i] + NORMALIZATION_BIAS[i] : value);
  return { input, mean, centered, variance, divisor, normalized, output };
}
