import test from 'node:test';
import assert from 'node:assert/strict';
import { traceClaims } from './argument-model.ts';
import { ARGUMENT_CLAIMS } from './content.ts';
test('argument support traversal does not invent reverse dependencies', () => {
  const support=traceClaims('feedback','support');
  assert.deepEqual([...support.keys()],['feedback','beyond-human']);
  assert.ok(!support.has('conclusion'));
});
test('withholding an upstream premise reaches indirect dependents without marking independent starting points', () => {
  const consequences=traceClaims('agency','consequences');
  assert.equal(consequences.get('generalization'),1);
  assert.ok(consequences.has('conclusion'));
  assert.ok(!consequences.has('opacity'));
  assert.ok(!consequences.has('beyond-human'));
});
test('every reachability path has reciprocal support and only authored claims', () => {
  const ids=new Set(ARGUMENT_CLAIMS.map(c=>c.id));
  for(const c of ARGUMENT_CLAIMS)for(const [target,distance] of traceClaims(c.id,'consequences')){
    assert.ok(ids.has(target));assert.ok(traceClaims(target,'support').has(c.id));
    assert.ok(distance<ARGUMENT_CLAIMS.length);
  }
});
