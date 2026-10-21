/** One local, fully specified regression example. No training service or hidden state. */
import { forward, type Network } from './model.ts';

export const BP_PARAMETERS = [
  { id: 'w11', name: 'w₁₁', route: 'Input 1 → hidden 1', kind: 'weight', hidden: 0, input: 0 },
  { id: 'w12', name: 'w₁₂', route: 'Input 2 → hidden 1', kind: 'weight', hidden: 0, input: 1 },
  { id: 'b1', name: 'b₁', route: 'Hidden 1 bias', kind: 'bias', hidden: 0 },
  { id: 'w21', name: 'w₂₁', route: 'Input 1 → hidden 2', kind: 'weight', hidden: 1, input: 0 },
  { id: 'w22', name: 'w₂₂', route: 'Input 2 → hidden 2', kind: 'weight', hidden: 1, input: 1 },
  { id: 'b2', name: 'b₂', route: 'Hidden 2 bias', kind: 'bias', hidden: 1 },
  { id: 'v1', name: 'v₁', route: 'Hidden 1 → output', kind: 'output', hidden: 0 },
  { id: 'v2', name: 'v₂', route: 'Hidden 2 → output', kind: 'output', hidden: 1 },
  { id: 'c', name: 'c', route: 'Output bias', kind: 'output-bias' },
] as const;
export type BackpropParameter = typeof BP_PARAMETERS[number]['id'];
export type BackpropExample = { x: [number, number]; target: number };
export const BP_EXAMPLE: BackpropExample = { x: [.8, -.6], target: .5 };

export function initialBackpropNetwork(): Network {
  return { w: [[.7, -.4], [-.5, .8]], b: [.1, -.2], v: [-1.6, .6], c: .6, linear: false };
}

export function parameterValue(network: Network, parameter: BackpropParameter): number {
  if (parameter === 'c') return network.c;
  const descriptor = BP_PARAMETERS.find(item => item.id === parameter)!;
  if (descriptor.kind === 'output') return network.v[descriptor.hidden];
  if (descriptor.kind === 'bias') return network.b[descriptor.hidden];
  if (descriptor.kind === 'weight') return network.w[descriptor.hidden][descriptor.input];
  throw new RangeError('Unknown parameter');
}

export function withParameter(network: Network, parameter: BackpropParameter, value: number): Network {
  if (!Number.isFinite(value)) throw new RangeError('Parameter must be finite');
  const next: Network = { ...network, w: network.w.map(row => [...row]), b: [...network.b], v: [...network.v] };
  const descriptor = BP_PARAMETERS.find(item => item.id === parameter)!;
  if (descriptor.kind === 'output-bias') next.c = value;
  if (descriptor.kind === 'output') next.v[descriptor.hidden] = value;
  if (descriptor.kind === 'bias') next.b[descriptor.hidden] = value;
  if (descriptor.kind === 'weight') next.w[descriptor.hidden][descriptor.input] = value;
  return next;
}

export function backpropTrace(network: Network, example = BP_EXAMPLE) {
  const run = forward(network, example.x[0], example.x[1]);
  const error = run.p - example.target;
  const outputSlope = run.p * (1 - run.p);
  const dScore = error * outputSlope;
  const hiddenSlope = run.h.map(value => 1 - value * value);
  const dHidden = network.v.map(value => dScore * value);
  const dSum = hiddenSlope.map((value, j) => dHidden[j] * value);
  const gradients: Record<BackpropParameter, number> = {
    w11: dSum[0] * example.x[0], w12: dSum[0] * example.x[1], b1: dSum[0],
    w21: dSum[1] * example.x[0], w22: dSum[1] * example.x[1], b2: dSum[1],
    v1: dScore * run.h[0], v2: dScore * run.h[1], c: dScore,
  };
  return { ...run, error, outputSlope, dScore, hiddenSlope, dHidden, dSum, loss: .5 * error * error, gradients };
}
export type BackpropTrace = ReturnType<typeof backpropTrace>;

/** The factors actually multiplied for the chosen parameter's one path to this loss. */
export function gradientFactors(network: Network, parameter: BackpropParameter, example = BP_EXAMPLE) {
  const trace = backpropTrace(network, example);
  const descriptor = BP_PARAMETERS.find(item => item.id === parameter)!;
  const factors = [
    { name: 'Mismatch', formula: 'output − target', value: trace.error },
    { name: 'Output bend', formula: 'p(1 − p)', value: trace.outputSlope },
  ];
  if (descriptor.kind === 'output') factors.push({ name: `Hidden ${descriptor.hidden + 1} value`, formula: `h${descriptor.hidden + 1}`, value: trace.h[descriptor.hidden] });
  if (descriptor.kind === 'weight' || descriptor.kind === 'bias') {
    factors.push({ name: 'Outgoing weight', formula: `v${descriptor.hidden + 1}`, value: network.v[descriptor.hidden] });
    factors.push({ name: 'Hidden bend', formula: `1 − h${descriptor.hidden + 1}²`, value: trace.hiddenSlope[descriptor.hidden] });
    if (descriptor.kind === 'weight') factors.push({ name: 'Input value', formula: `x${descriptor.input + 1}`, value: example.x[descriptor.input] });
  }
  return factors;
}

export function finiteDifference(network: Network, parameter: BackpropParameter, epsilon = .001, example = BP_EXAMPLE) {
  if (!Number.isFinite(epsilon) || epsilon <= 0) throw new RangeError('Difference size must be positive and finite');
  const value = parameterValue(network, parameter);
  const lower = backpropTrace(withParameter(network, parameter, value - epsilon), example).loss;
  const upper = backpropTrace(withParameter(network, parameter, value + epsilon), example).loss;
  return { lower, upper, epsilon, slope: (upper - lower) / (2 * epsilon) };
}

/** One coordinate update: every other parameter and the example stay fixed. */
export function backpropUpdate(network: Network, parameter: BackpropParameter, rate: number, example = BP_EXAMPLE) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 128) throw new RangeError('Step size must be between 0 and 128');
  return withParameter(network, parameter, parameterValue(network, parameter) - rate * backpropTrace(network, example).gradients[parameter]);
}

/** Bounded graph sampling, with both endpoints and some surrounding context. */
export function backpropLossSlice(network: Network, parameter: BackpropParameter, rate: number, example = BP_EXAMPLE) {
  const before = parameterValue(network, parameter);
  const after = parameterValue(backpropUpdate(network, parameter, rate, example), parameter);
  const padding = Math.max(1.2, Math.abs(after - before) * .3);
  const min = Math.min(before, after) - padding, max = Math.max(before, after) + padding;
  const points = Array.from({ length: 161 }, (_, i) => {
    const value = min + (max - min) * i / 160;
    return { value, loss: backpropTrace(withParameter(network, parameter, value), example).loss };
  });
  return { min, max, before, after, points };
}
