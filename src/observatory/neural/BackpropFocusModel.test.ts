import test from 'node:test';
import assert from 'node:assert/strict';
import { BP_PARAMETERS, backpropTrace, backpropUpdate, initialBackpropNetwork, parameterValue } from './backprop-model.ts';
import { backpropForwardRoute } from './BackpropFocusModel.ts';

const initial = initialBackpropNetwork();
test('the local flow follows only the selected coordinate and its forward descendants', () => {
  for (const parameter of BP_PARAMETERS) {
    const hasHidden = parameter.kind === 'weight' || parameter.kind === 'bias';
    const expected = [parameter.id, ...(hasHidden ? [`z${parameter.hidden + 1}`, `h${parameter.hidden + 1}`] : []), 's', 'p', 'loss'];
    for (const rate of [0, 4, 16, 128]) {
      const network = backpropUpdate(initial, parameter.id, rate);
      const trace = backpropTrace(network);
      const route = backpropForwardRoute(network, parameter.id);
      assert.deepEqual(route.map(node => node.id), expected);
      assert.equal(route[0].value, parameterValue(network, parameter.id));
      assert.deepEqual(route.slice(-3).map(node => node.value), [trace.logit, trace.p, trace.loss]);
      if (hasHidden) {
        assert.equal(route[1].value, trace.z[parameter.hidden]);
        assert.equal(route[2].value, trace.h[parameter.hidden]);
        assert.equal(trace.h[1 - parameter.hidden], backpropTrace(initial).h[1 - parameter.hidden], 'The other hidden branch is retained, not fabricated as changed');
      }
      assert.ok(route.every(node => Number.isFinite(node.value)));
      if (rate === 0) assert.deepEqual(route, backpropForwardRoute(initial, parameter.id));
    }
  }
});

test('the visible default comparison is the real coordinate update through both nonlinear bends', () => {
  const before = backpropForwardRoute(initial, 'w11');
  const after = backpropForwardRoute(backpropUpdate(initial, 'w11', 16), 'w11');
  assert.deepEqual(before.map(node => node.value.toFixed(node.places)), ['0.700', '0.900', '0.716', '-1.022', '0.265', '0.0277']);
  assert.deepEqual(after.map(node => node.value.toFixed(node.places)), ['0.243', '0.535', '0.489', '-0.658', '0.341', '0.0126']);
  assert.ok(after.every((node, index) => node.value !== before[index].value));
});
