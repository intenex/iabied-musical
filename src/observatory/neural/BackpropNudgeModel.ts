import { BP_EXAMPLE, BP_PARAMETERS, backpropTrace, parameterValue, withParameter, type BackpropParameter } from './backprop-model.ts';
import { sigmoid, type Network } from './model.ts';

/** Preserve a real nonzero change even when it is below the requested decimal resolution. */
export function formatNudgeValue(value: number, places = 6) {
  const rounded = value.toFixed(places);
  return value !== 0 && Number(rounded) === 0 ? value.toExponential(2) : rounded;
}

export type NudgeStage = {
  id: string; inputLabel: string; outputLabel: string; operation: string;
  beforeInput: number; afterInput: number; before: number; after: number;
  localSlope: number; domain: [number, number];
  points: { x: number; y: number }[];
  evaluate: (x: number) => number;
};

/** Perturb one real parameter; every stage evaluates the actual operation on its descendants. */
export function backpropNudge(network: Network, parameter: BackpropParameter, delta: number) {
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > .05) throw new RangeError('Use a nonzero nudge no larger than 0.05');
  const selected = BP_PARAMETERS.find(item => item.id === parameter)!;
  const changed = withParameter(network, parameter, parameterValue(network, parameter) + delta);
  const before = backpropTrace(network), after = backpropTrace(changed);
  const stages: NudgeStage[] = [];
  let inputLabel: string = selected.name;
  let beforeInput = parameterValue(network, parameter), afterInput = parameterValue(changed, parameter);
  function add(id: string, outputLabel: string, operation: string, fn: (x: number) => number, localSlope: number) {
    const padding = Math.max(.02, Math.abs(afterInput - beforeInput) * 2);
    const domain: [number, number] = [Math.min(beforeInput, afterInput) - padding, Math.max(beforeInput, afterInput) + padding];
    const stage: NudgeStage = {
      id, inputLabel, outputLabel, operation, beforeInput, afterInput,
      before: fn(beforeInput), after: fn(afterInput), localSlope, domain, evaluate: fn,
      points: Array.from({ length: 81 }, (_, i) => { const x = domain[0] + (domain[1] - domain[0]) * i / 80; return { x, y: fn(x) }; }),
    };
    stages.push(stage);
    inputLabel = outputLabel; beforeInput = stage.before; afterInput = stage.after;
  }
  if (selected.kind === 'weight' || selected.kind === 'bias') {
    const j = selected.hidden;
    if (selected.kind === 'weight') {
      const k = selected.input, multiplier = BP_EXAMPLE.x[k];
      const rest = network.w[j][1 - k] * BP_EXAMPLE.x[1 - k] + network.b[j];
      add(`z${j + 1}`, `Hidden sum z${j + 1}`, `Multiply by input ${k + 1} (${multiplier.toFixed(1)}), then add the fixed terms.`, value => value * multiplier + rest, multiplier);
    } else {
      const rest = network.w[j][0] * BP_EXAMPLE.x[0] + network.w[j][1] * BP_EXAMPLE.x[1];
      add(`z${j + 1}`, `Hidden sum z${j + 1}`, 'Add this bias to the fixed weighted inputs.', value => rest + value, 1);
    }
    add(`h${j + 1}`, `Hidden value h${j + 1}`, 'The tanh bend compresses the change in the sum.', Math.tanh, before.hiddenSlope[j]);
    const rest = before.h[1 - j] * network.v[1 - j] + network.c;
    add('s', 'Output sum s', `Multiply by outgoing weight ${network.v[j].toFixed(1)}, then add the other branch and bias.`, value => value * network.v[j] + rest, network.v[j]);
  } else if (selected.kind === 'output') {
    const j = selected.hidden, rest = before.h[1 - j] * network.v[1 - j] + network.c;
    add('s', 'Output sum s', `Multiply by hidden value h${j + 1}, then add the fixed terms.`, value => value * before.h[j] + rest, before.h[j]);
  } else {
    const rest = before.h[0] * network.v[0] + before.h[1] * network.v[1];
    add('s', 'Output sum s', 'Add this bias to the two fixed hidden contributions.', value => rest + value, 1);
  }
  add('p', 'Output p', 'The sigmoid bend turns the output sum into a signal from 0 to 1.', sigmoid, before.outputSlope);
  add('loss', 'Loss', 'Compare with 0.50: square the gap, then halve it.', value => .5 * (value - BP_EXAMPLE.target) ** 2, before.error);
  return {
    parameter, delta, beforeParameter: parameterValue(network, parameter), afterParameter: parameterValue(changed, parameter),
    before, after, stages, gradient: before.gradients[parameter],
    measuredSlope: (after.loss - before.loss) / delta,
  };
}
