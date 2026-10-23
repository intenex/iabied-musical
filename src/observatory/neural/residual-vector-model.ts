/** Geometry of the existing toy block's addition; no weights or stream values change. */
export const RESIDUAL_AXIS = {min: -1, max: 4} as const;
export type ResidualVector = [number, number];
export type ResidualAxes = {xMin: number; xMax: number; yMin: number; yMax: number; tickStep: number; xTicks: number[]; yTicks: number[]};

const rounded = (value: number) => Number(value.toFixed(10));
function ticks(min: number, max: number, step: number) {
  const values: number[] = [];
  for (let index = Math.ceil(min / step); index * step <= max + 1e-10; index++) values.push(rounded(index * step));
  return values;
}
function axes(xMin: number, yMin: number, span: number, tickStep: number): ResidualAxes {
  const xMax = rounded(xMin + span), yMax = rounded(yMin + span);
  return {xMin, xMax, yMin, yMax, tickStep, xTicks: ticks(xMin, xMax, tickStep), yTicks: ticks(yMin, yMax, tickStep)};
}
export const RESIDUAL_FULL_AXES = axes(-1, -1, 5, 1);

/** The focus follows actual endpoints, never playback phase. Both windows have
 * the same span. Bounds are padded and snapped to .05; nothing is rescaled alone. */
export function residualFocusAxes(before: readonly number[], update: readonly number[]): ResidualAxes {
  const t = residualAdditionTrace(before, update), points = [[0, 0], t.before, t.update, t.after];
  const mins = [0, 1].map(i => Math.min(...points.map(point => point[i])));
  const maxes = [0, 1].map(i => Math.max(...points.map(point => point[i])));
  const span = rounded(Math.ceil(Math.max(1, maxes[0] - mins[0], maxes[1] - mins[1]) * 1.2 * 20) / 20);
  const starts = mins.map((min, i) => rounded(Math.floor(((min + maxes[i]) / 2 - span / 2) * 20) / 20));
  const target = span / 4, power = 10 ** Math.floor(Math.log10(target)), normalized = target / power;
  const step = [1, 2, 2.5, 5, 10].find(value => value >= normalized)! * power;
  return axes(starts[0], starts[1], span, rounded(step));
}

/** Small nonzero coordinates must not turn into a displayed zero. */
export function formatResidualNumber(value: number) {
  const result = value !== 0 && Math.abs(value) < .0005 ? value.toExponential(1) : value.toFixed(3);
  return result.replace(/-/g, '−');
}

export function residualAdditionTrace(before: readonly number[], update: readonly number[]) {
  if ([before, update].some(vector => vector.length !== 2 || !vector.every(Number.isFinite))) {
    throw new RangeError('Residual addition needs two finite coordinates per vector.');
  }
  const incoming: ResidualVector = [before[0], before[1]];
  const write: ResidualVector = [update[0], update[1]];
  const after: ResidualVector = [incoming[0] + write[0], incoming[1] + write[1]];
  return {before: incoming, update: write, after};
}

/** One coordinate unit has the same length on both axes. No coordinate clipping. */
export function residualPlotPoint(vector: readonly number[], view: ResidualAxes = RESIDUAL_FULL_AXES): ResidualVector {
  if (vector.length !== 2 || !vector.every(Number.isFinite)) throw new RangeError('Expected a finite two-coordinate point.');
  return [72 + (vector[0] - view.xMin) / (view.xMax - view.xMin) * 320, 362 - (vector[1] - view.yMin) / (view.yMax - view.yMin) * 320];
}

/** Only a drawing marker moves. The computed vectors and answer remain constant. */
export function residualMarkerPoint(before: readonly number[], update: readonly number[], fraction: number): ResidualVector {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Marker fraction must be between zero and one.');
  const trace = residualAdditionTrace(before, update);
  return trace.before.map((value, i) => value + fraction * trace.update[i]) as ResidualVector;
}
