/** The same two-neuron, hand-assigned MLP used by the transformer teaching block. */
export const TRANSFORMER_MLP_READ = [[1, -.3], [-.5, 1]] as const;
export const TRANSFORMER_MLP_WRITE = [[.35, -.2], [-.1, .6]] as const;

export function transformerMlpTrace(input: number[], gain = 1) {
  if (input.length !== 2 || !input.every(Number.isFinite) || !Number.isFinite(gain)) throw new RangeError('Two finite input coordinates and a finite gain are required.');
  const products = TRANSFORMER_MLP_READ.map(row => row.map((weight, coordinate) => weight * input[coordinate]));
  // Keep the arithmetic order of the original teaching model.
  const preactivations = [products[0][0] + products[0][1], products[1][1] + products[1][0]];
  const hidden = preactivations.map(value => Math.max(0, value));
  const writeProducts = TRANSFORMER_MLP_WRITE.map(row => row.map((weight, unit) => weight * hidden[unit]));
  const write = writeProducts.map(row => (row[0] + row[1]) * gain);
  return { input: [...input], gain, products, preactivations, hidden, writeProducts, write };
}
