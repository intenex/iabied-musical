import test from 'node:test';
import assert from 'node:assert/strict';
import { BP_EXAMPLE, BP_PARAMETERS, backpropLossSlice, backpropTrace, backpropUpdate, finiteDifference, gradientFactors, initialBackpropNetwork, parameterValue, withParameter } from './backprop-model.ts';

function close(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
}

test('the displayed forward graph is the stated two-input, two-hidden nonlinear network', () => {
  const n = initialBackpropNetwork(), trace = backpropTrace(n);
  close(trace.z[0], .9); close(trace.z[1], -1.08);
  close(trace.h[0], Math.tanh(.9)); close(trace.h[1], Math.tanh(-1.08));
  const score = -1.6 * Math.tanh(.9) + .6 * Math.tanh(-1.08) + .6;
  close(trace.logit, score); close(trace.p, 1 / (1 + Math.exp(-score)));
  close(trace.loss, .5 * (trace.p - .5) ** 2);
});

test('every displayed derivative matches a central difference across different inputs and targets', () => {
  for (const example of [BP_EXAMPLE, { x: [-.4, .3] as [number, number], target: .2 }, { x: [0, 1] as [number, number], target: .9 }]) {
    let network = initialBackpropNetwork();
    for (const { id } of BP_PARAMETERS) network = withParameter(network, id, parameterValue(network, id) * .7 + .13);
    const trace = backpropTrace(network, example);
    for (const { id } of BP_PARAMETERS) {
      close(trace.gradients[id], finiteDifference(network, id, 1e-5, example).slope);
      close(gradientFactors(network, id, example).reduce((product, factor) => product * factor.value, 1), trace.gradients[id]);
    }
  }
});

test('backward node derivatives accumulate both outgoing routes into each input', () => {
  const network = initialBackpropNetwork(), trace = backpropTrace(network), epsilon = 1e-5;
  for (const k of [0, 1]) {
    const lower = { ...BP_EXAMPLE, x: [...BP_EXAMPLE.x] as [number, number] };
    const upper = { ...BP_EXAMPLE, x: [...BP_EXAMPLE.x] as [number, number] };
    lower.x[k] -= epsilon; upper.x[k] += epsilon;
    const numerical = (backpropTrace(network, upper).loss - backpropTrace(network, lower).loss) / (2 * epsilon);
    close(numerical, trace.dSum.reduce((sum, derivative, j) => sum + derivative * network.w[j][k], 0));
  }
});

test('one coordinate update changes exactly one parameter and does not mutate the reference', () => {
  const original = initialBackpropNetwork(), serialized = JSON.stringify(original);
  for (const { id } of BP_PARAMETERS) {
    const updated = backpropUpdate(original, id, 16);
    for (const candidate of BP_PARAMETERS) close(parameterValue(updated, candidate.id), parameterValue(original, candidate.id) - (candidate.id === id ? 16 * backpropTrace(original).gradients[id] : 0));
    assert.equal(JSON.stringify(original), serialized);
    close(backpropTrace(backpropUpdate(original, id, 0)).loss, backpropTrace(original).loss);
  }
});

test('the default small step helps, while the available large step really overshoots', () => {
  const network = initialBackpropNetwork(), before = backpropTrace(network);
  const small = backpropTrace(backpropUpdate(network, 'w11', 16));
  const large = backpropTrace(backpropUpdate(network, 'w11', 128));
  assert.ok(before.gradients.w11 > 0);
  assert.ok(small.loss < before.loss && small.p > before.p && small.p < BP_EXAMPLE.target);
  assert.ok(large.p > BP_EXAMPLE.target && large.loss > before.loss);
  assert.ok(backpropTrace(network).gradients.w12 < 0, 'negative input reverses the parameter gradient');
});

test('the plotted loss slice includes the actual before/after values and remains finite', () => {
  const network = initialBackpropNetwork();
  for (const { id } of BP_PARAMETERS) for (const rate of [0, 16, 128]) {
    const slice = backpropLossSlice(network, id, rate);
    assert.equal(slice.points.length, 161);
    assert.ok(slice.min < slice.before && slice.max > slice.before && slice.min < slice.after && slice.max > slice.after);
    for (const point of slice.points) close(point.loss, backpropTrace(withParameter(network, id, point.value)).loss);
    assert.ok(slice.points.every(point => Number.isFinite(point.loss) && point.loss >= 0));
  }
  for (const rate of [-1, 129, NaN, Infinity]) assert.throws(() => backpropUpdate(network, 'w11', rate), RangeError);
  for (const epsilon of [0, -1, NaN, Infinity]) assert.throws(() => finiteDifference(network, 'w11', epsilon), RangeError);
});
