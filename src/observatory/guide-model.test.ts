import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareGuideRequest } from './guide-model.ts';
import { buildGuideContext } from '../../server/observatory/context.ts';

test('CJK and emoji histories fit the server byte budget while retaining the newest question', () => {
  for (const text of ['問'.repeat(2000), '💭'.repeat(1000), 'a'.repeat(2000)]) {
    const messages = Array.from({length: 13}, (_, i) => ({role: i % 2 ? 'assistant' as const : 'user' as const, content:text}));
    messages[messages.length-1].content = '最新の質問';
    const request = prepareGuideRequest(messages, 'explain','generalization');
    assert.ok(new TextEncoder().encode(JSON.stringify(request)).byteLength <= 22 * 1024);
    assert.equal(request.messages[0].role,'user');
    assert.equal(request.messages.at(-1)?.content,'最新の質問');
    assert.ok(request.messages.length <= 7);
    assert.ok(request.messages.every(m=>m.content.length<=2000));
  }
});

test('request explicitly excludes additional message metadata and unrelated private data', () => {
  const richMessages = [{role:'user' as const, content:'Hello', notebook:'private', provider:'fixture'}];
  const request = prepareGuideRequest(richMessages, 'challenge');
  assert.deepEqual(request,{messages:[{role:'user',content:'Hello'}],mode:'challenge'});
});

test('every guide objection reference links back to its actual prepared objection', () => {
  const context=buildGuideContext({messages:[{role:'user',content:'Could learned goals be more human than the authors assume?'}],mode:'challenge',claimId:'generalization'});
  const objections=context.sources.filter(s=>s.id.startsWith('O:'));
  assert.ok(objections.length>0);
  for(const s of objections) {
    assert.equal(s.objectionId,s.id.slice(2));
    assert.equal(s.claimId,undefined);
  }
});
