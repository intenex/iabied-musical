import test from 'node:test';
import assert from 'node:assert/strict';
import { transformerMlpTrace } from './transformer-mlp-model.ts';
import { attention, transformerTrace } from './model.ts';

test('signed products, positive gate and both write directions agree with independent arithmetic', () => {
  for (const input of [[1, -1], [-1, 1], [0, 0], [.8, .2], [.2, .8], [-1, -1]]) for (const gain of [0, .35, 1, 2]) {
    const [x, y] = input, h = [Math.max(0, x - .3 * y), Math.max(0, y - .5 * x)];
    const t = transformerMlpTrace(input, gain);
    assert.deepEqual(t.products, [[x, -.3 * y], [-.5 * x, y]]);
    assert.deepEqual(t.preactivations, [x - .3 * y, y - .5 * x]);
    assert.deepEqual(t.hidden, h);
    assert.deepEqual(t.writeProducts, [[.35 * h[0], -.2 * h[1]], [-.1 * h[0], .6 * h[1]]]);
    assert.deepEqual(t.write, [(.35 * h[0] - .2 * h[1]) * gain, (-.1 * h[0] + .6 * h[1]) * gain]);
  }
});
test('every live transformer control keeps the original full-block calculation exactly', () => {
  for (const q of [[4, 0], [0, 4]]) for (const a of [0, .05, 1, 2]) for (const m of [0, .05, 1, 2]) for (const residual of [true, false]) {
    const context = attention(q).output.map(v => v * a), mixed = [.7, -.3].map((v, i) => (residual ? v : 0) + context[i]);
    const h = [Math.max(0, mixed[0] - .3 * mixed[1]), Math.max(0, mixed[1] - .5 * mixed[0])];
    const write = [.35 * h[0] - .2 * h[1], -.1 * h[0] + .6 * h[1]].map(v => v * m);
    const run = transformerTrace(q, a, m, residual), opened = transformerMlpTrace(run.mixed, m);
    assert.deepEqual(run.hidden, h); assert.deepEqual(run.mlp, write);
    assert.deepEqual(run.hidden, opened.hidden); assert.deepEqual(run.mlp, opened.write);
    assert.deepEqual(run.final, mixed.map((v, i) => v + write[i]));
    const logits = [run.final[0] - .2 * run.final[1], -.7 * run.final[0], run.final[1], .6 * run.final[0] + .3 * run.final[1]];
    assert.deepEqual(run.logits, logits);
    assert.ok(Math.abs(run.probs.reduce((sum, v) => sum + v, 0) - 1) < 1e-12);
  }
});
test('changing routing can open h2, whereas zero MLP gain leaves its activation intact', () => {
  const object = transformerTrace([4, 0]), color = transformerTrace([0, 4]), muted = transformerTrace([0, 4], 1, 0);
  assert.equal(object.hidden[1], 0); assert.ok(color.hidden[1] > 0);
  assert.deepEqual(color.hidden, muted.hidden); assert.ok(muted.mlp.every(v => v === 0));
});
test('invalid input is rejected and inspection does not mutate the stream', () => {
  const x = [.4, -.2], before = [...x]; transformerMlpTrace(x); assert.deepEqual(x, before);
  for (const invalid of [[], [0], [0, 1, 2], [0, Infinity], [NaN, 0]]) assert.throws(() => transformerMlpTrace(invalid), RangeError);
  assert.throws(() => transformerMlpTrace([0, 0], NaN), RangeError);
});
