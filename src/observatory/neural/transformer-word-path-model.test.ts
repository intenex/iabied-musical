import test from 'node:test';
import assert from 'node:assert/strict';
import { attention, transformerTrace, VALUES } from './model.ts';
import { transformerWordPath, wordPathPlayback, wordPathPoint, WORD_PATH_STAGE_COUNT, WORD_PATH_STAGE_MS } from './transformer-word-path-model.ts';

test('the illustrated addends retain and combine the unchanged toy model values', () => {
  for (const query of [[4, 0], [0, 4]]) for (const gain of [0, .25, 1, 2]) for (const mlp of [0, 1, 2]) for (const residual of [false, true]) {
    const path = transformerWordPath(query, gain, mlp, residual), actual = transformerTrace(query, gain, mlp, residual);
    assert.deepEqual(path.trace, actual);
    for (let i = 0; i < 2; i++) {
      assert.ok(Math.abs(path.contributions.reduce((sum, part) => sum + part.value[i], 0) - actual.final[i]) < 1e-12);
      path.contributions.forEach(part => assert.ok(Math.abs(part.to[i] - part.from[i] - part.value[i]) < 1e-12));
    }
    assert.deepEqual(path.contributions[1].to, actual.mixed);
    assert.deepEqual(path.contributions[2].to, actual.final);
    assert.deepEqual(path.choices.map(choice => choice.probability), actual.probs);
  }
});

test('attention copying includes all six true weighted values and query contrast changes the largest share', () => {
  const key = transformerWordPath([4, 0]), blue = transformerWordPath([0, 4]);
  assert.equal(key.words[key.largestSource], 'key');
  assert.equal(blue.words[blue.largestSource], 'blue');
  for (const query of [[4, 0], [0, 4]]) {
    const a = attention(query);
    for (let coordinate = 0; coordinate < 2; coordinate++) assert.equal(a.output[coordinate], a.weights.reduce((sum, weight, token) => sum + weight * VALUES[token][coordinate], 0));
    assert.ok(Math.abs(a.weights.reduce((sum, share) => sum + share, 0) - 1) < 1e-12);
  }
});

test('playback is bounded, supports every station and has a deterministic pause/resume position', () => {
  for (let stage = 0; stage < WORD_PATH_STAGE_COUNT; stage++) {
    const elapsed = WORD_PATH_STAGE_MS * (stage + .4);
    const paused = wordPathPlayback(elapsed);
    assert.equal(paused.stage, stage);
    assert.ok(Math.abs(paused.progress - .4) < 1e-12);
    assert.deepEqual(wordPathPlayback(elapsed), paused);
    assert.equal(paused.complete, false);
  }
  assert.deepEqual(wordPathPlayback(WORD_PATH_STAGE_COUNT * WORD_PATH_STAGE_MS), { stage: 5, progress: 1, complete: true });
  assert.deepEqual(wordPathPlayback(Infinity), { stage: 0, progress: 0, complete: false });
  assert.deepEqual(wordPathPlayback(-10), { stage: 0, progress: 0, complete: false });
});

test('a travelling word stays on the drawn route and clamps to its endpoints', () => {
  assert.deepEqual(wordPathPoint([10, 20], [30, 40], [50, 20], 0), [10, 20]);
  assert.deepEqual(wordPathPoint([10, 20], [30, 40], [50, 20], .5), [30, 30]);
  assert.deepEqual(wordPathPoint([10, 20], [30, 40], [50, 20], 1), [50, 20]);
  assert.deepEqual(wordPathPoint([10, 20], [30, 40], [50, 20], 2), [50, 20]);
});
