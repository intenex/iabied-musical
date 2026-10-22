import assert from 'node:assert/strict';
import {test} from 'node:test';
import {evaluateClusterPass} from './cluster-authority-model.ts';

test('editing a copied pass cannot manufacture a valid signature, under either trust setting', () => {
  for (const trust of [true, false]) {
    const result = evaluateClusterPass('edit-pass', trust);
    assert.equal(result.accepted, false);
    assert.equal(result.signedWithKey, false);
    assert.equal(result.outcome, 'changed-claim');
  }
});

test('stopping trust blocks fresh passes without pretending the exposed key stops signing', () => {
  const accepted = evaluateClusterPass('sign-pass', true), refused = evaluateClusterPass('sign-pass', false);
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.outcome, 'accepted');
  assert.equal(refused.accepted, false);
  assert.equal(refused.signedWithKey, true);
  assert.equal(refused.outcome, 'untrusted-key');
  assert.match(refused.reason, /fresh signature is still possible/i);
});
