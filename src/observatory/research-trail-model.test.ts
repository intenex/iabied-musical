import test from 'node:test';
import assert from 'node:assert/strict';
import { READING_TRAILS, getStudy } from './research/index.ts';
import { chooseTrail, chooseTrailStudy, INITIAL_TRAIL_SELECTION, moveTrail, trailContext, TRAIL_LABELS, TRAIL_SIGNPOSTS } from './research-trail-model.ts';

test('Every reading journey preserves canonical order, source links, settings and explicit boundaries', () => {
  assert.deepEqual(READING_TRAILS.map(trail => [trail.id, trail.ids.length]), [['incidents',5],['appearances',5],['control',5],['inside',6],['choices',7]]);
  for (const trail of READING_TRAILS) {
    assert.ok(TRAIL_LABELS[trail.id]);
    const context = trailContext(chooseTrail(INITIAL_TRAIL_SELECTION, trail.id));
    assert.deepEqual(context.studies.map(study => study.id), trail.ids);
    for (const id of trail.ids) {
      const study = getStudy(id)!;
      assert.ok(study, `${trail.id}: missing ${id}`);
      assert.equal(new URL(study.source.url).protocol, 'https:');
      for (const source of study.additionalSources ?? []) assert.equal(new URL(source.url).protocol, 'https:');
      assert.ok(study.method && study.finding && study.limitation && study.source.url.startsWith('https://'));
      assert.ok(TRAIL_SIGNPOSTS[id]?.cue && TRAIL_SIGNPOSTS[id]?.setting && TRAIL_SIGNPOSTS[id]?.boundary && TRAIL_SIGNPOSTS[id]?.summary && TRAIL_SIGNPOSTS[id]?.diagram, id);
    }
  }
  assert.deepEqual(Object.keys(TRAIL_SIGNPOSTS).sort(), [...new Set(READING_TRAILS.flatMap(trail => trail.ids))].sort());
});

test('Changing journey resets its station while preserving the chosen evidence lens', () => {
  const selection = { ...INITIAL_TRAIL_SELECTION, lens: 'limit' as const };
  const next = chooseTrail(selection, 'inside');
  assert.deepEqual(next, { trailId: 'inside', studyId: 'toy-superposition', lens: 'limit' });
  assert.deepEqual(selection, { ...INITIAL_TRAIL_SELECTION, lens: 'limit' });
  assert.equal(chooseTrail(next, 'missing-journey'), next);
});

test('Station navigation is bounded to its journey and does not change the evidence lens', () => {
  let selection = chooseTrail({ ...INITIAL_TRAIL_SELECTION, lens: 'limit' }, 'inside');
  assert.deepEqual(moveTrail(selection, -1), selection);
  selection = chooseTrailStudy(selection, 'scaling-monosemanticity');
  assert.equal(trailContext(selection).index, 2);
  assert.equal(selection.lens, 'limit');
  assert.equal(chooseTrailStudy(selection, 'ai-control'), selection);
  for (let i = 0; i < 10; i++) selection = moveTrail(selection, 1);
  assert.equal(selection.studyId, 'interp-illusions-reply');
  assert.equal(selection.lens, 'limit');
  assert.equal(trailContext(selection).study, getStudy('interp-illusions-reply'));
});

test('Stale selection resolves to an existing station without changing the canonical corpus', () => {
  const before = READING_TRAILS.map(trail => [...trail.ids]);
  assert.equal(trailContext({ trailId: 'inside', studyId: 'missing', lens: 'finding' }).study.id, 'toy-superposition');
  assert.equal(trailContext({ trailId: 'missing', studyId: 'missing', lens: 'finding' }).study.id, INITIAL_TRAIL_SELECTION.studyId);
  assert.deepEqual(READING_TRAILS.map(trail => trail.ids), before);
});
