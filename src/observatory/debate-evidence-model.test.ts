import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MUSEUM_LOG,DEBATE_ADVOCATES,debateComparison} from './debate-evidence-model.ts';

test('both fictional quotes exist, while only the amber quote records arrival',()=>{
  for(const advocate of DEBATE_ADVOCATES)assert.ok(MUSEUM_LOG.includes(advocate.quote));
  assert.match(DEBATE_ADVOCATES[0].limit,/does not establish arrival/);
  assert.match(DEBATE_ADVOCATES[1].quote,/delivered.*signed/);
});
test('the same reading task changes conclusion when the baseline receives the article',()=>{
  assert.equal(debateComparison('article','direct').direction,'advantage');
  assert.equal(debateComparison('article','full').direction,'no-advantage');
  assert.equal(debateComparison('closed','direct').direction,'mixed');
  for(const task of ['article','closed'] as const)assert.equal(debateComparison(task,'consultant').direction,'advantage');
});
test('closed tasks never claim to contain a full-article comparator',()=>{
  assert.deepEqual(debateComparison('closed','full'),debateComparison('closed','direct'));
});
