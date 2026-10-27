import assert from 'node:assert/strict';
import {test} from 'node:test';
import {REPLY_H3, REPLY_WEIGHTS, replyDot, replyIntervention, replyNumber, replyToy, replyTrace} from './interpretability-reply-model.ts';
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('reply §3.2 reproduces the published 1-to-5 counterexample with actual hidden values', () => {
 const r = replyToy(1, 5);
 assert.deepEqual(r.original, [1, 0, 1]); assert.deepEqual(r.source, [5, 0, 5]);
 assert.deepEqual(r.rowComponent, [0, .4, .2]); assert.deepEqual(r.nullComponent, [0, -.4, .8]);
 assert.deepEqual(r.full.hidden, [1, 0, 5]); assert.deepEqual(r.full.contributions, [0, 0, 5]);
 close(r.row.hidden[0], 1); close(r.row.hidden[1], .32); close(r.row.hidden[2], 1.16);
 close(r.row.contributions[1], .64); close(r.row.contributions[2], 1.16);
 close(r.full.output, 5); close(r.row.output, 1.8); close(r.gap, 3.2); close(r.crossEffect, 3.2);
 close(r.rowRead, .8); close(r.nullRead, 3.2);
});

test('the decomposition is orthogonal; null writing cancels but null reading need not vanish', () => {
 const r = replyToy(-3, 6);
 for (let i = 0; i < 3; i++) close(r.rowComponent[i] + r.nullComponent[i], REPLY_H3[i]);
 close(replyDot(r.rowComponent, r.nullComponent), 0);
 close(r.rowNormSquared, .2); close(replyDot(r.nullComponent, r.nullComponent), .8);
 close(r.rowWrite, 1); close(r.nullWrite, 0);
 close(r.nullComponent[1] * REPLY_WEIGHTS[1], -.8); close(r.nullComponent[2] * REPLY_WEIGHTS[2], .8);
 close(r.nullOnly.output, -3); close(r.nullRead, 7.2);
});

test('all offered input pairs satisfy direct, row-only, gap, and cross-term identities', () => {
 for (let base = -4; base <= 6; base++) for (let donor = -4; donor <= 6; donor++) {
  const r = replyToy(base, donor), delta = donor - base;
  close(r.full.output, donor); close(r.row.output, base + .2 * delta); close(r.gap, .8 * delta);
  close(r.gap, r.crossEffect); close(r.row.output - base, r.rowRead * r.rowWrite);
  close(r.row.hidden[1], .08 * delta); close(r.row.hidden[2], base + .04 * delta);
  close(r.nullOnly.output, base); close(r.full.amount, r.rowRead + r.nullRead);
  assert.equal(r.full.hidden[0], base); assert.equal(r.row.hidden[0], base);
  for (const patch of [r.full, r.row]) close(patch.output, patch.contributions.reduce((sum, n) => sum + n, 0));
 }
});

test('unit normalization changes the control: its output equals the donor, while hidden routes still differ', () => {
 for (let base = -4; base <= 6; base++) for (let donor = -4; donor <= 6; donor++) {
  const r = replyToy(base, donor, 'normalized');
  close(replyDot(r.row.direction, r.row.direction), 1); close(r.row.output, donor); close(r.gap, 0);
  close(r.row.hidden[1], .4 * (donor - base)); close(r.row.hidden[2], base + .2 * (donor - base));
  close(r.publishedRow.output, base + .2 * (donor - base));
  close(replyDot(r.row.hidden, r.row.direction), replyDot(r.source, r.row.direction));
 }
 const r = replyToy(1, 5, 'normalized'); close(r.row.contributions[1], 3.2); close(r.row.contributions[2], 1.8);
});

test('reverse, identical, zero-crossing, and negative inputs retain signed effects', () => {
 const reversed = replyToy(5, 1); close(reversed.row.output, 4.2); close(reversed.gap, -3.2);
 const crossing = replyToy(2, -3); close(crossing.row.output, 1); close(crossing.gap, -4);
 for (const convention of ['published', 'normalized'] as const) for (const n of [-4, 0, 6]) {
  const r = replyToy(n, n, convention); close(r.gap, 0); close(r.full.output, n); close(r.row.output, n);
  assert.deepEqual(r.row.hidden, [n, 0, n]);
 }
});

test('trace has five bounded arithmetic legs with an explicit complete state', () => {
 assert.deepEqual(replyTrace(-5), {progress: 0, leg: 0, fraction: 0, complete: false});
 for (let i = 0; i < 5; i++) { const r = replyTrace((i + .5) / 5); assert.equal(r.leg, i); close(r.fraction, .5); }
 assert.deepEqual(replyTrace(2), {progress: 1, leg: 4, fraction: 1, complete: true});
});

test('invalid and overflowing arithmetic is rejected, and number labels preserve integer zeros', () => {
 for (const n of [NaN, Infinity, -Infinity]) {
  assert.throws(() => replyToy(n, 1), RangeError); assert.throws(() => replyToy(1, n), RangeError);
  assert.throws(() => replyTrace(n), RangeError); assert.throws(() => replyNumber(n), RangeError);
 }
 assert.throws(() => replyToy(-Number.MAX_VALUE, Number.MAX_VALUE), RangeError);
 assert.throws(() => replyIntervention([1, 0, 1], [5, 0, 5], [NaN, 0, 1]), RangeError);
 for (const [n, label] of [[10, '10'], [0, '0'], [-0, '0'], [.32, '0.32'], [1.8, '1.8'], [-.00001, '0']] as const) assert.equal(replyNumber(n), label);
});
