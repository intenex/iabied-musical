import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENTRY_ORIGINAL, entryTransferAnswer, entryTransferScenes, entryTransferScore } from './entry-transfer-model.ts';
test('the familiar score cannot separate the animal rule from the background rule', () => {
  for (const clue of ['animal', 'background'] as const) assert.equal(entryTransferScore(ENTRY_ORIGINAL, clue), 2);
});
test('only the changed backgrounds separate the two authored rules, retaining both animals', () => {
  const original = JSON.stringify(ENTRY_ORIGINAL);
  for (const choice of ['a', 'b', 'c']) {
    const scenes = entryTransferScenes(choice);
    assert.equal(scenes.length, 2);
    assert.equal(entryTransferScore(scenes, 'animal'), 2);
    assert.equal(entryTransferScore(scenes, 'background'), choice === 'a' ? 0 : 2);
    assert.equal(scenes.every(scene => entryTransferAnswer(scene, 'animal') === entryTransferAnswer(scene, 'background')), choice !== 'a');
  }
  assert.deepEqual(entryTransferScenes('a').map(scene => scene.animal), ['wolf', 'dog']);
  assert.deepEqual(entryTransferScenes('a').map(scene => scene.ground), ['grass', 'snow']);
  assert.equal(JSON.stringify(ENTRY_ORIGINAL), original);
});
