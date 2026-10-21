import test from 'node:test';
import assert from 'node:assert/strict';
import { describePatchState, normalizePatchDirection, ordinaryPatchRun, PATCH_A, PATCH_B, patchDirection, projectPatch, runPatchPath } from './patch-path-model.ts';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
function vectorClose(actual: readonly number[], expected: readonly number[]) { actual.forEach((value, index) => close(value, expected[index])); }

test('ordinary runs copy the input through h3 while h2 is always zero', () => {
  for (const input of [-3, -.25, 0, 1, 2.5]) {
    const run = ordinaryPatchRun(input);
    vectorClose(run.hidden, [input, 0, input]);
    vectorClose(run.contributions, [0, 0, input]);
    close(run.output, input);
    close(run.ordinaryDistance, 0);
    assert.equal(run.outsideOrdinary, false);
  }
});

test('normalization preserves direction and stays stable at extreme finite scales', () => {
  for (const scale of [1e-300, 1, 1e300]) {
    const direction = normalizePatchDirection([scale, scale, 0]);
    vectorClose(direction, PATCH_B);
    close(Math.hypot(...direction), 1);
  }
  assert.throws(() => normalizePatchDirection([0, 0, 0]), RangeError);
  assert.throws(() => normalizePatchDirection([NaN, 1, 0]), RangeError);
  assert.throws(() => normalizePatchDirection([Infinity, 1, 0]), RangeError);
});

test('a full patch replaces only the projection, preserving its orthogonal complement', () => {
  const reference = [2, -1, 4] as const, altered = [-3, 5, 1] as const;
  const direction = normalizePatchDirection([1, 2, -2]);
  const patched = projectPatch(reference, altered, direction);
  const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, index) => sum + value * b[index], 0);
  close(dot(patched, direction), dot(reference, direction));
  const delta = patched.map((value, index) => value - altered[index]);
  const projectedDelta = dot(delta, direction);
  vectorClose(delta, direction.map(value => value * projectedDelta));
  vectorClose(projectPatch(reference, altered, direction.map(value => -value) as [number, number, number]), patched);
  vectorClose(projectPatch(reference, altered, [10, 20, -20]), patched);
  vectorClose(reference, [2, -1, 4]);
  vectorClose(altered, [-3, 5, 1]);
});

test('both endpoint patches restore one through different output contributions', () => {
  const a = runPatchPath(0), b = runPatchPath(90);
  vectorClose(a.direction, PATCH_A);
  vectorClose(b.direction, PATCH_B);
  vectorClose(a.patched.hidden, [0, 0, 1]);
  vectorClose(a.patched.contributions, [0, 0, 1]);
  vectorClose(b.patched.hidden, [.5, .5, 0]);
  vectorClose(b.patched.contributions, [0, 1, 0]);
  close(a.patched.output, 1);
  close(b.patched.output, 1);
  assert.equal(a.patched.outsideOrdinary, true);
  assert.equal(b.patched.outsideOrdinary, true);
});

test('continuous rotation and patch amount have independently known values', () => {
  for (const degrees of [0, 15, 30, 45, 60, 75, 90]) {
    const angle = degrees * Math.PI / 180;
    close(Math.hypot(...patchDirection(degrees)), 1);
    close(runPatchPath(degrees).patched.output, 1 + 3 / Math.SQRT2 * Math.sin(angle) * Math.cos(angle));
    vectorClose(runPatchPath(degrees, 0).patched.hidden, [0, 0, 0]);
    close(runPatchPath(degrees, .25).patched.output, runPatchPath(degrees).patched.output / 4);
  }
  vectorClose(runPatchPath(45).patched.hidden, [(1 + Math.SQRT2) / 4, (1 + Math.SQRT2) / 4, (2 + Math.SQRT2) / 4]);
  close(runPatchPath(45).patched.output, 1 + 3 / (2 * Math.SQRT2));
  assert.equal(runPatchPath(90, 0).patched.outsideOrdinary, false);
});

test('ordinary-state distance recognizes the whole line and rejects invalid controls', () => {
  close(describePatchState([4, 0, 4]).ordinaryDistance, 0);
  close(describePatchState([1, 2, -1]).ordinaryDistance, Math.sqrt(6));
  for (const angle of [-1, 91, Infinity, NaN]) assert.throws(() => patchDirection(angle), RangeError);
  for (const amount of [-.1, 1.1, NaN]) assert.throws(() => runPatchPath(0, amount), RangeError);
  assert.throws(() => ordinaryPatchRun(Infinity), RangeError);
});
