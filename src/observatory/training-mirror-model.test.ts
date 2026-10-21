import test from 'node:test';
import assert from 'node:assert/strict';
import { survivingRules } from './frontier-model.ts';
import { freshMirrorSession, predictMirrorSeed, recordMirrorObservation, revealMirrorPaths } from './training-mirror-model.ts';

test('guessing and revealing the most discriminating scene never add evidence', () => {
  let session = predictMirrorSeed(freshMirrorSession(), 'combined', 'blue', 'B');
  session = revealMirrorPaths(session, 'combined');
  assert.deepEqual(session.revealed.combined, { blue: 'B' });
  assert.deepEqual(session.recorded, []);
  assert.equal(survivingRules(session.recorded).length, 4);
});

test('recording requires a reveal and uses the supplied blue observation, independent of guesses', () => {
  let session = freshMirrorSession();
  assert.equal(recordMirrorObservation(session, 'combined'), session);
  session = predictMirrorSeed(session, 'combined', 'blue', 'C');
  session = revealMirrorPaths(session, 'combined');
  session = recordMirrorObservation(session, 'combined');
  assert.deepEqual(survivingRules(session.recorded), ['blue']);
  assert.equal(recordMirrorObservation(session, 'combined'), session);
});

test('reveal freezes guesses per scene and skipping has an explicit empty comparison', () => {
  let session = predictMirrorSeed(freshMirrorSession(), 'shape', 'triangle', 'A');
  session = predictMirrorSeed(session, 'beacon', 'near', 'B');
  session = revealMirrorPaths(session, 'shape');
  assert.equal(predictMirrorSeed(session, 'shape', 'triangle', 'C'), session);
  session = revealMirrorPaths(session, 'beacon', true);
  assert.deepEqual(session.revealed.shape, { triangle: 'A' });
  assert.deepEqual(session.revealed.beacon, {});
  assert.deepEqual(session.recorded, []);
});

test('familiar observations do not discriminate, and invalid scene or seed IDs cannot count', () => {
  const empty = freshMirrorSession();
  assert.equal(revealMirrorPaths(empty, 'missing'), empty);
  assert.equal(predictMirrorSeed(empty, 'shape', 'blue', 'missing'), empty);
  const session = recordMirrorObservation(revealMirrorPaths(empty, 'familiar', true), 'familiar');
  assert.deepEqual(survivingRules(session.recorded), ['blue', 'left', 'triangle', 'near']);
});
