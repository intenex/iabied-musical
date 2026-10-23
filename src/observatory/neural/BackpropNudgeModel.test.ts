import test from 'node:test';
import assert from 'node:assert/strict';
import { BP_PARAMETERS, backpropTrace, initialBackpropNetwork, parameterValue } from './backprop-model.ts';
import { backpropNudge, formatNudgeValue } from './BackpropNudgeModel.ts';

const close = (a: number, b: number, tolerance = 1e-12) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);
test('small nonzero changes remain visible instead of rounding to zero', () => {
  assert.equal(formatNudgeValue(0), '0.000000');
  assert.equal(formatNudgeValue(1.2e-9), '1.20e-9');
  assert.equal(formatNudgeValue(-1.2e-9), '-1.20e-9');
  assert.equal(formatNudgeValue(.0000005), '5.00e-7');
  assert.equal(formatNudgeValue(.05, 3), '0.050');
});
test('every relay evaluates exact connected operations for both directions on every parameter', () => {
  const initial = initialBackpropNetwork(), snapshot = JSON.stringify(initial);
  for (const { id } of BP_PARAMETERS) for (const delta of [-.05, -.005, .005, .05]) {
    const nudge = backpropNudge(initial, id, delta);
    close(nudge.stages[0].beforeInput, parameterValue(initial, id));
    close(nudge.stages[0].afterInput, parameterValue(initial, id) + delta);
    for (let i = 1; i < nudge.stages.length; i++) {
      close(nudge.stages[i].beforeInput, nudge.stages[i - 1].before);
      close(nudge.stages[i].afterInput, nudge.stages[i - 1].after);
    }
    for (const stage of nudge.stages) {
      const key = stage.id;
      const value = (trace: typeof nudge.before) => key === 's' ? trace.logit : key === 'p' ? trace.p : key === 'loss' ? trace.loss : key[0] === 'z' ? trace.z[Number(key[1]) - 1] : trace.h[Number(key[1]) - 1];
      close(stage.before, value(nudge.before)); close(stage.after, value(nudge.after));
      assert.ok(stage.domain[0] < Math.min(stage.beforeInput, stage.afterInput));
      assert.ok(stage.domain[1] > Math.max(stage.beforeInput, stage.afterInput));
      assert.ok(stage.points.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
    }
    close(nudge.stages.reduce((product, stage) => product * stage.localSlope, 1), nudge.gradient);
    close(nudge.stages.reduce((product, stage) => product * ((stage.after - stage.before) / (stage.afterInput - stage.beforeInput)), 1), nudge.measuredSlope);
    assert.ok(Math.abs(nudge.after.loss - nudge.before.loss) > 1e-6, 'Visible loss differences remain nonzero at six places');
    close(nudge.before.loss, backpropTrace(initial).loss);
  }
  assert.equal(JSON.stringify(initial), snapshot, 'The real starting model is untouched');
});

test('the relay exposes sign reversal and finite slopes approach the analytic gradient', () => {
  const initial = initialBackpropNetwork();
  const input1 = backpropNudge(initial, 'w11', .05), input2 = backpropNudge(initial, 'w12', .05);
  assert.ok(input1.stages[0].after > input1.stages[0].before);
  assert.ok(input2.stages[0].after < input2.stages[0].before);
  assert.ok(input1.after.loss > input1.before.loss);
  assert.ok(input2.after.loss < input2.before.loss);
  for (const { id } of BP_PARAMETERS) for (const sign of [-1, 1]) {
    const large = backpropNudge(initial, id, sign * .05), small = backpropNudge(initial, id, sign * .005);
    assert.ok(Math.abs(small.measuredSlope - small.gradient) < Math.abs(large.measuredSlope - large.gradient));
    close(backpropNudge(initial, id, sign * .000001).measuredSlope, large.gradient, 1e-7);
  }
  for (const delta of [0, NaN, Infinity, -.051, .051]) assert.throws(() => backpropNudge(initial, 'w11', delta), RangeError);
});
