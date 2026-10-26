import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTENTION_HELD_OUT_EXAMPLES, ATTENTION_SHAPES, RETRIEVAL_EXAMPLES, createAttentionTraining, learnedAttentionForward, trainAttentionUpdates } from './learned-attention-model.ts';
import { attentionShapePercent, attentionShapePoint, attentionShapeRoutes } from './attention-shape-flow-model.ts';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≈ ${b}`);

test('every visible shape route delivers its real weighted value to the matching output tray', () => {
  const initial = createAttentionTraining(), trained = trainAttentionUpdates(initial, 40);
  for (const model of [initial.model, trained.model]) for (const scene of RETRIEVAL_EXAMPLES) for (const blockedSlot of [undefined, 0, 1, 2]) {
    const trace = learnedAttentionForward(model, scene, { blockedSlot });
    const routes = attentionShapeRoutes(scene, trace);
    assert.equal(routes.length, 3);
    for (const route of routes) {
      assert.equal(route.key, scene.tokens[route.slot].key);
      assert.equal(route.shape, scene.tokens[route.slot].value);
      close(route.amount, trace.weights[route.slot] * trace.values[route.slot][route.shape]);
      assert.deepEqual(route.from, { x: 100 + route.slot * 200, y: 0 });
      assert.deepEqual(route.to, { x: 100 + route.shape * 200, y: 150 });
      assert.deepEqual(attentionShapePoint(route, 0), route.from);
      assert.deepEqual(attentionShapePoint(route, 1), route.to);
      if (route.slot === blockedSlot) assert.equal(route.amount, 0);
    }
    ATTENTION_SHAPES.forEach((_, shape) => close(routes.filter(route => route.shape === shape).reduce((sum, route) => sum + route.amount, 0), trace.probabilities[shape]));
    close(routes.reduce((sum, route) => sum + route.amount, 0), 1);
  }
});

test('a value swap changes cargo and destinations while keeping exact attention amounts and model unchanged', () => {
  const model = trainAttentionUpdates(createAttentionTraining(), 40).model;
  const scene = structuredClone(ATTENTION_HELD_OUT_EXAMPLES[1]);
  const snapshot = JSON.stringify(model), beforeTrace = learnedAttentionForward(model, scene);
  const before = attentionShapeRoutes(scene, beforeTrace), a = beforeTrace.targetSlot, b = (a + 1) % 3;
  [scene.tokens[a].value, scene.tokens[b].value] = [scene.tokens[b].value, scene.tokens[a].value];
  const after = attentionShapeRoutes(scene, learnedAttentionForward(model, scene));
  assert.deepEqual(after.map(route => route.amount), before.map(route => route.amount));
  assert.notDeepEqual(after.map(route => route.shape), before.map(route => route.shape));
  assert.deepEqual(after[a].to, before[b].to);
  assert.deepEqual(after[b].to, before[a].to);
  assert.equal(JSON.stringify(model), snapshot);
  for (const route of after) for (const t of [-1, 0, .25, .5, .75, 1, 2]) {
    const point = attentionShapePoint(route, t);
    assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y));
    assert.ok(point.x >= Math.min(route.from.x, route.to.x) && point.x <= Math.max(route.from.x, route.to.x));
    assert.ok(point.y >= 0 && point.y <= 150);
  }
});

test('rounded labels distinguish tiny nonzero amounts, actual zero and near-certainty', () => {
  assert.equal(attentionShapePercent(0), '0.0%');
  assert.equal(attentionShapePercent(Number.MIN_VALUE), '<0.1%');
  assert.equal(attentionShapePercent(.00049), '<0.1%');
  assert.equal(attentionShapePercent(.0005), '0.1%');
  assert.equal(attentionShapePercent(.9913738555826881), '99.1%');
  assert.equal(attentionShapePercent(.9995), '>99.9%');
  assert.equal(attentionShapePercent(.99999), '>99.9%');
  assert.equal(attentionShapePercent(1), '100.0%');
});
