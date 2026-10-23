import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceMaterialLab, initialSamples } from './objection-scene-model.ts';
import { BASELINE_LAB, materialComparison, materialLabAt, materialLabTrace, materialStation } from './material-lab-trace.ts';

test('all four comparison traces exactly preserve the original physical workflow', () => {
  for (const quickDesign of [false, true]) for (const benches of [1, 2] as const) {
    const settings = { quickDesign, benches };
    const trace = materialLabTrace(settings);
    let expected = initialSamples();
    for (const actual of trace.states) {
      assert.deepEqual(actual, expected);
      expected = advanceMaterialLab(expected, settings);
    }
    assert.equal(trace.finishStep, benches === 1 ? 9 : 7);
    assert.ok(trace.states.at(-1)!.every(sample => sample.stage === 'result'));
    assert.ok(trace.states.at(-2)!.some(sample => sample.stage !== 'result'));
  }
});

test('the visible counterexample separates earlier readiness from earlier completion', () => {
  const baseline = materialLabTrace(BASELINE_LAB);
  const designs = materialLabTrace({ quickDesign: true, benches: 1 });
  const capacity = materialLabTrace({ quickDesign: false, benches: 2 });
  assert.equal(materialLabAt(baseline, 1).filter(sample => sample.stage === 'design').length, 1);
  assert.equal(materialLabAt(designs, 1).filter(sample => sample.stage === 'design').length, 3);
  assert.equal(materialLabAt(designs, 4).find(sample => sample.id === 'B')!.stage, 'waiting');
  assert.equal(materialLabAt(capacity, 4).find(sample => sample.id === 'B')!.stage, 'setup');
  assert.equal(materialLabAt(baseline, 7).filter(sample => sample.stage === 'result').length, 2);
  assert.equal(materialLabAt(capacity, 7).filter(sample => sample.stage === 'result').length, 3);
  assert.equal(materialLabAt(baseline, 7).find(sample => sample.id === 'C')!.stage, 'setup');
  assert.match(materialComparison(designs).title, /same finishing step/);
  assert.match(materialComparison(capacity).explanation, /step 7 instead of step 9/);
});

test('completed comparisons stay visible on the shared clock without inventing extra work', () => {
  const trace = materialLabTrace({ quickDesign: true, benches: 2 });
  assert.equal(materialLabAt(trace, -1), trace.states[0]);
  assert.equal(materialLabAt(trace, 9), trace.states[7]);
  assert.equal(materialLabAt(trace, 2.9), trace.states[2]);
  assert.deepEqual(['idea', 'design', 'making', 'waiting', 'setup', 'observing', 'result'].map(stage => materialStation(stage as Parameters<typeof materialStation>[0])), [0, 0, 1, 2, 2, 2, 3]);
});
