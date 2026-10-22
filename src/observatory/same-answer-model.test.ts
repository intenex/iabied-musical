import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_EXAMPLES, HOME_RULES, homeEvidenceSummary, homeRuleChoice, homeRuleEvidence, type HomeExample } from './same-answer-model.ts';

test('the original example leaves all three explanations possible for each program', () => {
  for (const program of HOME_RULES) assert.deepEqual(homeRuleEvidence(program.id, ['00']).map(item => item.contradiction), [null, null, null]);
  assert.deepEqual(homeEvidenceSummary(['00']), { identified: 0, next: 'places' });
});

test('each new observation has the exact distinguishing effect', () => {
  const surviving = (examples: HomeExample[]) => HOME_RULES.map(program => homeRuleEvidence(program.id, examples).filter(item => !item.contradiction).map(item => item.rule));
  assert.deepEqual(surviving(['00', '01']), [['shape', 'position'], ['color'], ['shape', 'position']]);
  assert.deepEqual(surviving(['00', '10']), [['shape', 'color'], ['shape', 'color'], ['position']]);
  assert.deepEqual(surviving(['00', '11']), [['shape'], ['color', 'position'], ['color', 'position']]);
  for (const pair of [['01', '10'], ['01', '11'], ['10', '11']] as HomeExample[][]) {
    assert.deepEqual(surviving(['00', ...pair]), [['shape'], ['color'], ['position']]);
    assert.deepEqual(homeEvidenceSummary(['00', ...pair]), { identified: 3, next: null });
  }
});

test('every excluded candidate has a real observed contradiction for every subset', () => {
  const keys = Object.keys(HOME_EXAMPLES) as HomeExample[];
  for (let subset = 0; subset < 16; subset++) {
    const examples = keys.filter((_, index) => subset & (1 << index));
    for (const program of HOME_RULES) for (const evidence of homeRuleEvidence(program.id, examples)) {
      const directFit = examples.every(key => {
        const { places, colors } = HOME_EXAMPLES[key];
        return homeRuleChoice(evidence.rule, places, colors) === homeRuleChoice(program.id, places, colors);
      });
      assert.equal(evidence.contradiction === null, directFit);
      if (evidence.contradiction) {
        const { example, expected, observed } = evidence.contradiction;
        assert.ok(examples.includes(example));
        assert.notEqual(expected, observed);
        assert.equal(observed, homeRuleChoice(program.id, HOME_EXAMPLES[example].places, HOME_EXAMPLES[example].colors));
      }
    }
  }
});

test('later repetitions and returning to the original cannot erase earlier distinctions', () => {
  for (const program of HOME_RULES) {
    assert.deepEqual(homeRuleEvidence(program.id, ['00', '01', '11', '00', '01']), homeRuleEvidence(program.id, ['00', '01', '11']));
    assert.deepEqual(homeRuleEvidence(program.id, ['00', '01', '11']).find(item => item.rule === program.id)?.contradiction, null);
  }
  assert.equal(homeEvidenceSummary(['00', '01', '11', '00']).identified, 3);
});

test('the suggested unused test separates an unresolved candidate pair', () => {
  for (const examples of [['00'], ['00', '01'], ['00', '10'], ['00', '11']] as HomeExample[][]) {
    const next = homeEvidenceSummary(examples).next;
    assert.ok(next);
    const key = next === 'places' ? '10' : '01';
    assert.ok(!examples.includes(key));
    assert.equal(homeEvidenceSummary([...examples, key]).identified, examples.length === 1 ? 1 : 3);
  }
});
