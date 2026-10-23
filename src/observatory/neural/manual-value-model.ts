import type { manualAttentionTrace } from './manual-attention-model.ts';

type Trace = ReturnType<typeof manualAttentionTrace>;
export type ValueCoordinate = 0 | 1;

/** A separate authored V experiment: the existing Q/K scores, mask and shares are never edited. */
export function manualValueIntervention(trace: Trace, source: number, coordinate: ValueCoordinate, replacement: number) {
  if (!Number.isInteger(source) || !trace.routes[source]) throw new RangeError('Choose an existing source.');
  if (coordinate !== 0 && coordinate !== 1) throw new RangeError('Choose one of the two value coordinates.');
  if (!Number.isFinite(replacement) || replacement < -1 || replacement > 1) throw new RangeError('Assigned values must be between −1 and +1.');
  const route = trace.routes[source];
  const beforeValue = [...route.value];
  const afterValue = beforeValue.map((value, dimension) => dimension === coordinate ? replacement : value);
  const beforeContribution = beforeValue.map(value => route.weight * value);
  const afterContribution = afterValue.map(value => route.weight * value);
  const others = [0, 1].map(dimension => trace.routes.reduce((sum, row, index) => sum + (index === source ? 0 : row.weight * row.value[dimension]), 0));
  const beforeOutput = others.map((value, dimension) => value + beforeContribution[dimension]);
  const afterOutput = others.map((value, dimension) => value + afterContribution[dimension]);
  const deltaValue = afterValue.map((value, dimension) => value - beforeValue[dimension]);
  const deltaOutput = deltaValue.map(value => route.weight * value);
  return { source, coordinate, weight: route.weight, beforeValue, afterValue, beforeContribution, afterContribution, others, beforeOutput, afterOutput, deltaValue, deltaOutput };
}
