/** An inference-only intervention on one captured next-token score.
 * The original maximum is a fixed numerical reference for both conditions.
 * Subtracting it cancels in each ratio; unchanged scores retain exactly the
 * same positive weights, exposing the changing shared denominator.
 */
export const SOFTMAX_MAX_BOOST = 2;

/** Keep a nonzero measured change visible even when rounded endpoints match. */
export function softmaxDeltaLabel(change: number) {
  if (change === 0) return '0';
  const magnitude = Math.abs(change);
  return `${change < 0 ? '−' : '+'}${magnitude < .01 ? magnitude.toExponential(4).replace('e-', 'e−') : magnitude.toFixed(2)}`;
}

export function softmaxScoreExperiment(logits: readonly number[], selected: number, boost = 0) {
  if (logits.some(value => Number.isNaN(value) || value === Infinity) ||
      !Number.isInteger(selected) || !Number.isFinite(logits[selected]) || !Number.isFinite(boost)) {
    throw new Error('Choose a finite output score and boost.');
  }
  const amount = Math.max(0, Math.min(SOFTMAX_MAX_BOOST, boost));
  const reference = Math.max(...logits);
  const beforeWeights = logits.map(score => Math.exp(score - reference));
  const afterWeights = beforeWeights.map((weight, token) => token === selected ? weight * Math.exp(amount) : weight);
  const beforeTotal = beforeWeights.reduce((sum, value) => sum + value, 0);
  const afterTotal = afterWeights.reduce((sum, value) => sum + value, 0);
  const rows = logits.flatMap((score, token) => Number.isFinite(score) ? [{
    token, beforeScore: score, afterScore: score + (token === selected ? amount : 0),
    beforeWeight: beforeWeights[token], afterWeight: afterWeights[token],
    beforeProbability: beforeWeights[token] / beforeTotal, afterProbability: afterWeights[token] / afterTotal,
  }] : []);
  return {
    selected, boost: amount, reference, beforeTotal, afterTotal, rows,
    // Fixed across every allowed score choice and boost in this snapshot.
    // The largest original weight is exactly 1.
    weightAxisMax: beforeTotal + Math.expm1(SOFTMAX_MAX_BOOST),
    otherProbabilityFactor: beforeTotal / afterTotal,
  };
}
