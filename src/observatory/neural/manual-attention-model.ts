import { attention, KEYS, VALUES } from './model.ts';

/** One assigned head. Masking edits eligibility before softmax; it never edits Q, K or V. */
export function manualAttentionTrace(query: number[], receiver: number, temperature: number, causal: boolean) {
  const unmasked = attention(query, receiver, temperature, false);
  const masked = attention(query, receiver, temperature, true);
  const active = causal ? masked : unmasked;
  const routes = KEYS.map((key, source) => ({
    source, allowed: !causal || source <= receiver,
    score: (query[0] * key[0] + query[1] * key[1]) / Math.sqrt(2),
    weight: active.weights[source], before: unmasked.weights[source], after: masked.weights[source],
    value: [...VALUES[source]], contribution: VALUES[source].map(value => value * active.weights[source]),
  }));
  const removedMass = unmasked.weights.reduce((sum, weight, source) => sum + (source > receiver ? weight : 0), 0);
  const removedContribution = [0, 1].map(dimension => routes.reduce((sum, route) => sum + (route.source > receiver ? route.before * route.value[dimension] : 0), 0));
  return { routes, output: active.output, unmasked: unmasked.output, masked: masked.output, removedMass, removedContribution };
}

/** Animation is an ordered addition of actual value contributions, never a second model. */
export function deliveredAttention(trace: ReturnType<typeof manualAttentionTrace>, count: number) {
  return [0, 1].map(dimension => trace.routes.slice(0, Math.max(0, Math.min(6, Math.floor(count)))).reduce((sum, route) => sum + route.contribution[dimension], 0));
}
