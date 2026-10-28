import test from 'node:test';
import assert from 'node:assert/strict';
import { argumentConnections, questionArgumentConnection, traceClaims } from './argument-model.ts';
import { ARGUMENT_CLAIMS } from './content.ts';
test('argument support traversal does not invent reverse dependencies', () => {
  const support=traceClaims('feedback','support');
  assert.deepEqual([...support.keys()],['feedback','beyond-human']);
  assert.ok(!support.has('conclusion'));
});

test('a connection into the conclusion reopens only that arrow and conclusion', () => {
  const test = questionArgumentConnection('power', 'conclusion');
  assert.equal(test.connection?.key, 'power:conclusion');
  assert.deepEqual([...test.claims.keys()], ['conclusion']);
  assert.deepEqual([...test.laterConnections], []);
  assert.ok(!test.claims.has('power'));
  assert.equal(argumentConnections('conclusion', 'support').filter(link => link.key !== test.connection?.key).length, 6);
});

test('questioning an upstream arrow follows later routes while preserving parallel support', () => {
  const test = questionArgumentConnection('beyond-human', 'power');
  assert.ok(test.claims.has('testing-gap'));
  assert.ok(test.claims.has('conclusion'));
  assert.ok(!test.claims.has('beyond-human'));
  assert.ok(!test.claims.has('agency'));
  assert.ok(!test.claims.has('feedback'));
  assert.ok(test.laterConnections.has('power:testing-gap'));
  assert.ok(test.laterConnections.has('testing-gap:conclusion'));
  assert.ok(!test.laterConnections.has('beyond-human:agency'));
  assert.ok(!test.laterConnections.has('agency:power'));
  assert.ok(!test.laterConnections.has('values:conclusion'));
});

test('only authored arrows can reopen a route; reverse or unknown arrows do nothing', () => {
  for (const [from, to] of [['conclusion', 'power'], ['missing', 'power'], ['power', 'missing']]) {
    const result = questionArgumentConnection(from, to);
    assert.equal(result.connection, undefined);
    assert.equal(result.claims.size, 0);
    assert.equal(result.laterConnections.size, 0);
  }
});

test('every selectable arrow is authored and questioning it leaves its starting premise untouched', () => {
  for (const claim of ARGUMENT_CLAIMS) {
    for (const link of argumentConnections(claim.id, 'support')) {
      assert.ok(claim.dependsOn.includes(link.from));
      assert.ok(argumentConnections(link.from, 'consequences').some(other => other.key === link.key));
      const result = questionArgumentConnection(link.from, link.to);
      assert.equal(result.claims.get(link.to), 0);
      assert.ok(!result.claims.has(link.from));
      for (const key of result.laterConnections) {
        const [parent, child] = key.split(':');
        assert.ok(result.claims.has(parent));
        assert.ok(result.claims.has(child));
      }
    }
  }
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
