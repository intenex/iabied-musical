import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectParcel, type CheckSource } from './doubt-starter-model.ts';

test('a copied check repeats a shared mistake; a separate correct record catches it', () => {
  const shared = inspectParcel({ wrongSlip: true, wrongRecord: false, secondSource: 'packing-slip' });
  assert.equal(shared.sent, true);
  assert.equal(shared.correct, false);
  assert.equal(shared.first.expected, shared.second.expected);
  const separate = inspectParcel({ wrongSlip: true, wrongRecord: false, secondSource: 'order-record' });
  assert.equal(separate.sent, false);
  assert.equal(separate.first.pass, true);
  assert.equal(separate.second.pass, false);
  assert.equal(separate.second.expected, separate.requested);
});

test('separately sourced checks can still fail together or reject a correct parcel', () => {
  const combined = inspectParcel({ wrongSlip: true, wrongRecord: true, secondSource: 'order-record' });
  assert.equal(combined.sent, true);
  assert.equal(combined.correct, false);
  const falseBlock = inspectParcel({ wrongSlip: false, wrongRecord: true, secondSource: 'order-record' });
  assert.equal(falseBlock.sent, false);
  assert.equal(falseBlock.correct, true);
});

test('all settings preserve the customer request and compute decisions from visible quantities', () => {
  for (const wrongSlip of [false, true]) for (const wrongRecord of [false, true]) for (const secondSource of ['packing-slip', 'order-record'] as CheckSource[]) {
    const settings = { wrongSlip, wrongRecord, secondSource };
    const prior = { ...settings };
    const result = inspectParcel(settings);
    assert.deepEqual(settings, prior);
    assert.equal(result.requested, 1);
    assert.equal(result.first.pass, result.packed === result.slip);
    assert.equal(result.second.pass, result.packed === (secondSource === 'packing-slip' ? result.slip : result.record));
    assert.equal(result.sent, result.first.pass && result.second.pass);
    assert.equal(result.correct, result.packed === result.requested);
  }
});
