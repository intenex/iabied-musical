import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceMaterialLab, canContinueTask, initialSamples, toolRouteAt, type LabSettings } from './objection-scene-model.ts';

test('ongoing memory never opens the external action route', () => {
  for (const ongoingTask of [false, true]) {
    assert.equal(toolRouteAt(3, { ongoingTask, automaticAction: false }), 'review');
    assert.equal(toolRouteAt(3, { ongoingTask, automaticAction: true }), 'acted');
  }
  assert.equal(canContinueTask(3, { ongoingTask: false, automaticAction: true }), false);
  assert.equal(canContinueTask(3, { ongoingTask: true, automaticAction: false }), true);
});

test('every candidate needs a sample, setup and observation under every configuration', () => {
  for (const quickDesign of [false, true]) for (const benches of [1, 2] as const) {
    let samples = initialSamples();
    const histories = new Map(samples.map(sample => [sample.id, [sample.stage]]));
    for (let step = 0; step < 15; step++) {
      const input = samples;
      const prior = structuredClone(input);
      samples = advanceMaterialLab(input, { quickDesign, benches });
      assert.deepEqual(input, prior, 'advancing does not mutate the previous state');
      assert.equal(samples.filter(sample => sample.stage === 'making').length <= 1, true);
      assert.equal(samples.filter(sample => sample.stage === 'setup' || sample.stage === 'observing').length <= benches, true);
      for (const sample of samples) {
        const history = histories.get(sample.id)!;
        if (history.at(-1) !== sample.stage) history.push(sample.stage);
      }
    }
    for (const sample of samples) {
      assert.equal(sample.stage, 'result');
      assert.deepEqual(histories.get(sample.id)!.filter(stage => stage !== 'waiting'), ['idea', 'design', 'making', 'setup', 'observing', 'result']);
    }
  }
});

test('early design readiness does not bypass the physical queue; another bench can reduce it', () => {
  function run(settings: LabSettings, turns: number) {
    let samples = initialSamples();
    for (let n = 0; n < turns; n++) samples = advanceMaterialLab(samples, settings);
    return samples;
  }
  assert.equal(run({ quickDesign: true, benches: 1 }, 1).filter(sample => sample.stage === 'design').length, 3);
  assert.equal(run({ quickDesign: false, benches: 1 }, 1).filter(sample => sample.stage === 'design').length, 1);
  assert.equal(run({ quickDesign: true, benches: 1 }, 4).filter(sample => sample.stage === 'waiting').length, 1);
  assert.equal(run({ quickDesign: true, benches: 2 }, 4).filter(sample => sample.stage === 'waiting').length, 0);
});

test('a specimen stays on its own bench from setup through observation', () => {
  for (const quickDesign of [false, true]) for (const benches of [1, 2] as const) {
    let samples = initialSamples();
    for (let step = 0; step < 15; step++) {
      const previous = samples;
      samples = advanceMaterialLab(previous, { quickDesign, benches });
      const active = samples.filter(sample => sample.stage === 'setup' || sample.stage === 'observing');
      assert.equal(new Set(active.map(sample => sample.bench)).size, active.length, 'each occupied bench holds one specimen');
      for (const sample of samples) {
        if (sample.stage === 'observing') assert.equal(sample.bench, previous.find(item => item.id === sample.id)!.bench);
        if (active.includes(sample)) assert.ok(sample.bench !== undefined && sample.bench >= 1 && sample.bench <= benches);
        else assert.equal(sample.bench, undefined, 'a bench is released when observation finishes');
      }
    }
  }
});
