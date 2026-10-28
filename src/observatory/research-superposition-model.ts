/** A hand-built teaching calculation using the paper's tied-weight ReLU form.
 * These pentagon weights are chosen here, not trained or recovered from the paper.
 */
export const PATTERNS = [
  { id: 'A', name: 'Ring', color: '#bed1f6' },
  { id: 'B', name: 'Triangle', color: '#e7c17f' },
  { id: 'C', name: 'Square', color: '#cbc5b6' },
  { id: 'D', name: 'Wave', color: '#c0d3f6' },
  { id: 'E', name: 'Star', color: '#efa4b6' },
] as const;
export type StorageMode = 'shared' | 'separate';
export const TEACHING_BIAS = -.5;
export const TEACHING_WEIGHTS = PATTERNS.map((_, index) => {
  const angle = (-90 + index * 72) * Math.PI / 180;
  return [Math.sqrt(1.5) * Math.cos(angle), Math.sqrt(1.5) * Math.sin(angle)] as const;
});
const tidy = (value: number) => Math.abs(value) < 1e-12 ? 0 : value;
export function reconstructPatterns(input: readonly number[], mode: StorageMode) {
  if (input.length !== 5 || input.some(value => value !== 0 && value !== 1)) throw new RangeError('Choose five on/off inputs.');
  if (mode !== 'shared' && mode !== 'separate') throw new RangeError('Unknown storage mode.');
  const mixed = [0, 1].map(coordinate => tidy(input.reduce((sum, value, index) => sum + value * TEACHING_WEIGHTS[index][coordinate], 0)));
  const scores = mode === 'shared'
    ? TEACHING_WEIGHTS.map(weight => tidy(weight[0] * mixed[0] + weight[1] * mixed[1] + TEACHING_BIAS))
    : [...input];
  const recovered = scores.map(value => tidy(Math.max(0, value)));
  const squaredError = recovered.reduce((sum, value, index) => sum + (value - input[index]) ** 2, 0) / input.length;
  return { mixed, scores, recovered, squaredError, stored: mode === 'shared' ? mixed : [...input] };
}
