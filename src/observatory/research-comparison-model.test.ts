import assert from 'node:assert/strict';
import test from 'node:test';
import { RESEARCH_STUDIES } from './research/index.ts';
import { COMPARISON_SETTINGS, comparisonSetting, comparisonTransfer } from './research-comparison-model.ts';

// Cross-study transfer is not automatically false. Nor does source-local support
// license carrying the result to every model and environment.
test('all pairs preserve each source’s own scope and distinguish unestablished transfer from falsity', () => {
  let pairs = 0;
  for (let a = 0; a < RESEARCH_STUDIES.length; a++) for (let b = a + 1; b < RESEARCH_STUDIES.length; b++) {
    pairs++;
    for (const [source, other] of [[RESEARCH_STUDIES[a], RESEARCH_STUDIES[b]], [RESEARCH_STUDIES[b], RESEARCH_STUDIES[a]]]) {
      const own = comparisonTransfer(source, 'own', other);
      assert.equal(own.kind, 'within');
      assert.equal(own.setting, comparisonSetting(source));
      assert.match(own.explanation, /limits still apply/);
      const moved = comparisonTransfer(source, 'other', other);
      assert.equal(moved.kind, 'between');
      assert.equal(moved.setting, comparisonSetting(other));
      assert.match(moved.explanation, /do not establish/);
      assert.match(moved.explanation, /does not make it false/);
      const universal = comparisonTransfer(source, 'everywhere', other);
      assert.equal(universal.kind, 'universal');
      assert.match(universal.explanation, /needs evidence or an argument/);
    }
  }
  assert.equal(pairs, RESEARCH_STUDIES.length * (RESEARCH_STUDIES.length - 1) / 2);
});

test('short settings have real record IDs; future additions keep their authored question', () => {
  for (const [id, setting] of Object.entries(COMPARISON_SETTINGS)) {
    assert.ok(RESEARCH_STUDIES.some(study => study.id === id), id);
    assert.ok(setting.length > 20 && setting.length < 110, id);
  }
  const future = { ...RESEARCH_STUDIES[0], id: 'future-entry', question: 'An authored question for a future source?' };
  assert.equal(comparisonSetting(future), future.question);
});
