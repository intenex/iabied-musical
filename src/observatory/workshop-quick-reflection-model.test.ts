import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKSHOP_REFLECTIONS,workshopReflectionFeedback} from './workshop-quick-reflection-model.ts';

test('unanswered, stale, and unknown selections reveal no authored answer',()=>{
  assert.equal(workshopReflectionFeedback('neuron',''),undefined);
  assert.equal(workshopReflectionFeedback('neuron','route'),undefined);
  assert.equal(workshopReflectionFeedback('unknown','same'),undefined);
  assert.equal(workshopReflectionFeedback('__proto__','same'),undefined);
  assert.equal(workshopReflectionFeedback('toString','same'),undefined);
});

test('switching predictions and visiting another chapter do not consume or change a question',()=>{
  const before=JSON.stringify(WORKSHOP_REFLECTIONS);
  const first=workshopReflectionFeedback('neuron','same');
  const reconsidered=workshopReflectionFeedback('neuron','change');
  const other=workshopReflectionFeedback('attention','route');
  const returned=workshopReflectionFeedback('neuron','same');
  assert.ok(first?.supported);
  assert.equal(reconsidered?.supported,false);
  assert.equal(reconsidered?.choice.id,'change');
  assert.equal(other?.choice.id,'route');
  assert.deepEqual(returned,first);
  assert.equal(JSON.stringify(WORKSHOP_REFLECTIONS),before);
});

test('every exposed choice has its own explanation and a single supported distinction',()=>{
  for(const [chapter,reflection] of Object.entries(WORKSHOP_REFLECTIONS)){
    const results=reflection.choices.map(choice=>workshopReflectionFeedback(chapter,choice.id));
    assert.equal(results.filter(result=>result?.supported).length,1,chapter);
    assert.equal(new Set(results.map(result=>result?.choice.explanation)).size,results.length,chapter);
    assert.ok(results.every(result=>result?.choice.explanation.trim()&&result.trace.every(step=>step.trim())),chapter);
  }
});
