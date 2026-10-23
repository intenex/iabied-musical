import test from 'node:test';
import assert from 'node:assert/strict';
import {transformerTrace} from './model.ts';
import {formatResidualNumber, RESIDUAL_AXIS, RESIDUAL_FULL_AXES, residualAdditionTrace, residualFocusAxes, residualMarkerPoint, residualPlotPoint} from './residual-vector-model.ts';

test('addition keeps the old vector, handles opposing signs and a zero write', () => {
  assert.deepEqual(residualAdditionTrace([.7, -.3], [.1, .2]), {before: [.7, -.3], update: [.1, .2], after: [.7999999999999999, -.09999999999999998]});
  assert.deepEqual(residualAdditionTrace([1, -2], [-1, 2]).after, [0, 0]);
  assert.deepEqual(residualAdditionTrace([-1, 2], [0, 0]).after, [-1, 2]);
  const input = [.7, -.3], write = [.2, -.1];
  residualAdditionTrace(input, write); assert.deepEqual(input, [.7, -.3]); assert.deepEqual(write, [.2, -.1]);
});
test('the same update translates from the old tip, and playback does not change the answer', () => {
  for (const before of [[.7, -.3], [-.2, .4], [0, 0]]) for (const update of [[.1, .6], [-.3, -.4], [0, 0]]) {
    const t = residualAdditionTrace(before, update), start = residualPlotPoint(t.before), end = residualPlotPoint(t.after), zero = residualPlotPoint([0, 0]), ghost = residualPlotPoint(t.update);
    for (let i = 0; i < 2; i++) assert.ok(Math.abs((end[i] - start[i]) - (ghost[i] - zero[i])) < 1e-12);
    assert.deepEqual(residualMarkerPoint(before, update, 0), t.before);
    assert.deepEqual(residualMarkerPoint(before, update, 1), t.after);
    for (const f of [.1, .5, .9]) {
      assert.deepEqual(residualMarkerPoint(before, update, f), before.map((value, i) => value + f * update[i]));
      assert.deepEqual(residualAdditionTrace(before, update).after, t.after);
    }
  }
});
test('every reachable control setting and both additions fit the same fixed axes without clipping', () => {
  let min = Infinity, max = -Infinity, cases = 0;
  for (const q of [[4, 0], [0, 4]]) for (let a = 0; a <= 40; a++) for (let m = 0; m <= 40; m++) for (const keep of [true, false]) {
    const t = transformerTrace(q, a / 20, m / 20, keep);
    const additions = [residualAdditionTrace(keep ? t.embedding : [0, 0], t.context), residualAdditionTrace(t.mixed, t.mlp)];
    assert.deepEqual(additions[0].after, t.mixed); assert.deepEqual(additions[1].after, t.final);
    for (const addition of additions) for (const vector of [addition.before, addition.update, addition.after]) for (const value of vector) {
      min = Math.min(min, value); max = Math.max(max, value);
      assert.ok(value >= RESIDUAL_AXIS.min && value <= RESIDUAL_AXIS.max, `coordinate ${value} exceeds fixed axes`);
    }
    cases++;
  }
  assert.equal(cases, 6724); assert.ok(min > -1 && max < 4);
});
test('opposing-y preset is a real partial cancellation using unchanged transformer math', () => {
  const t = transformerTrace([0, 4], .25, 1, true);
  assert.equal(t.embedding[1], -.3); assert.ok(t.context[1] > 0 && t.context[1] < .3);
  assert.ok(t.mixed[1] < 0 && t.mixed[1] > t.embedding[1]);
  assert.equal(t.context[1].toFixed(3), '0.190');
  assert.equal(t.mixed[1].toFixed(3), '-0.110');
});
test('plot uses equal units and rejects invalid numeric inputs', () => {
  assert.deepEqual(residualPlotPoint([-1, -1]), [72, 362]); assert.deepEqual(residualPlotPoint([4, 4]), [392, 42]);
  assert.deepEqual(residualPlotPoint([1, 1]), [200, 234]);
  for (const value of [[], [1], [1, 2, 3], [0, NaN], [Infinity, 1]]) {
    assert.throws(() => residualAdditionTrace(value, [0, 0]), RangeError);
    assert.throws(() => residualAdditionTrace([0, 0], value), RangeError);
    assert.throws(() => residualPlotPoint(value), RangeError);
  }
  for (const f of [NaN, Infinity, -.1, 1.1]) assert.throws(() => residualMarkerPoint([0, 0], [1, 1], f), RangeError);
});

test('focus includes all four endpoints with equal-unit axes for every reachable addition', () => {
  for (const q of [[4, 0], [0, 4]]) for (let a = 0; a <= 40; a++) for (let m = 0; m <= 40; m++) for (const keep of [true, false]) {
    const t = transformerTrace(q, a / 20, m / 20, keep);
    for (const [before, update] of [[keep ? t.embedding : [0, 0], t.context], [t.mixed, t.mlp]]) {
      const trace = residualAdditionTrace(before, update), view = residualFocusAxes(before, update);
      const xSpan = view.xMax - view.xMin, ySpan = view.yMax - view.yMin;
      assert.ok(Math.abs(xSpan - ySpan) < 1e-10); assert.ok(xSpan >= 1.2 - 1e-10);
      for (const p of [[0, 0], trace.before, trace.update, trace.after]) {
        assert.ok(p[0] > view.xMin && p[0] < view.xMax); assert.ok(p[1] > view.yMin && p[1] < view.yMax);
        const pixel = residualPlotPoint(p, view); assert.ok(pixel[0] > 72 && pixel[0] < 392); assert.ok(pixel[1] > 42 && pixel[1] < 362);
      }
      const origin = residualPlotPoint([0, 0], view), unitX = residualPlotPoint([1, 0], view), unitY = residualPlotPoint([0, 1], view);
      assert.ok(Math.abs((unitX[0] - origin[0]) - (origin[1] - unitY[1])) < 1e-9);
      assert.ok(view.xTicks.every(value => value >= view.xMin && value <= view.xMax));
      assert.ok(view.yTicks.every(value => value >= view.yMin && value <= view.yMax));
      for (const values of [view.xTicks, view.yTicks]) for (let i = 1; i < values.length; i++) assert.ok(Math.abs(values[i] - values[i - 1] - view.tickStep) < 1e-10);
    }
  }
});
test('focus visibly enlarges the default and cancellation cases without changing values', () => {
  for (const t of [transformerTrace([4, 0]), transformerTrace([0, 4], .25)]) {
    const before = t.embedding, update = t.context, after = [...t.mixed], focus = residualFocusAxes(before, update);
    assert.ok(focus.xMax - focus.xMin < 2.5);
    const fullStart = residualPlotPoint(before), fullEnd = residualPlotPoint(after);
    const focusedStart = residualPlotPoint(before, focus), focusedEnd = residualPlotPoint(after, focus);
    assert.ok(Math.hypot(focusedEnd[0] - focusedStart[0], focusedEnd[1] - focusedStart[1]) > 2 * Math.hypot(fullEnd[0] - fullStart[0], fullEnd[1] - fullStart[1]));
    for (const fraction of [0, .3, .9, 1]) {
      residualMarkerPoint(before, update, fraction);
      assert.deepEqual(residualFocusAxes(before, update), focus);
      assert.deepEqual(t.mixed, after);
    }
  }
  assert.deepEqual(RESIDUAL_FULL_AXES, {xMin: -1, xMax: 4, yMin: -1, yMax: 4, tickStep: 1, xTicks: [-1, 0, 1, 2, 3, 4], yTicks: [-1, 0, 1, 2, 3, 4]});
});
test('tiny nonzero numbers retain their sign instead of becoming zero', () => {
  assert.equal(formatResidualNumber(0), '0.000'); assert.equal(formatResidualNumber(-0), '0.000');
  assert.equal(formatResidualNumber(.00001), '1.0e−5'); assert.equal(formatResidualNumber(-.00001), '−1.0e−5');
  assert.equal(formatResidualNumber(.1), '0.100');
});
