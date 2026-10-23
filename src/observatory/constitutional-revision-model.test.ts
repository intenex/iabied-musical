import assert from 'node:assert/strict';
import test from 'node:test';
import {CONSTITUTIONAL_PAPER,CONSTITUTIONAL_PROCEDURE,INVITATION_CONTEXT,INVITATION_PAIR,INVITATION_PRINCIPLES,INVITATION_WORDS,REVISION_TRACE_STEPS,invitationPreference,invitationSentence,revisionPlan,revisionTraceStep} from './constitutional-revision-model.ts';
import {getStudy} from './research/index.ts';

test('all sixteen editing settings replace exactly the spans requested by applicable principles',()=>{
 for(const pressure of [false,true])for(const certainty of [false,true])for(const principle of ['choice','certainty'] as const)for(const secondPass of [false,true]){
  const plan=revisionPlan({pressure,certainty},principle,secondPass);
  assert.equal(plan.revised.pressure,pressure&&principle!=='choice'&&!secondPass);
  assert.equal(plan.revised.certainty,certainty&&principle!=='certainty'&&!secondPass);
  assert.equal(plan.edits.length,Number(pressure&&!plan.revised.pressure)+Number(certainty&&!plan.revised.certainty));
  assert.equal(plan.remaining.length,Number(plan.revised.pressure)+Number(plan.revised.certainty));
  assert.equal(plan.before,invitationSentence({pressure,certainty}));assert.equal(plan.after,invitationSentence(plan.revised));
  assert.ok(plan.after.endsWith(INVITATION_CONTEXT));assert.ok(plan.before.endsWith(INVITATION_CONTEXT));
  assert.equal(plan.order[0],principle);assert.equal(plan.order.length,secondPass?2:1);
  for(const p of plan.edits){assert.ok(plan.before.includes(INVITATION_WORDS[p].before));assert.ok(plan.after.includes(INVITATION_WORDS[p].after));assert.ok(!plan.after.includes(INVITATION_WORDS[p].before));}
 }
});
test('a first pass leaves the other flaw and a second pass repairs it without fabricating a critique for a clear span',()=>{
 for(const principle of ['choice','certainty'] as const){
  const one=revisionPlan({pressure:true,certainty:true},principle,false),two=revisionPlan({pressure:true,certainty:true},principle,true);
  assert.equal(one.edits.length,1);assert.equal(one.remaining.length,1);assert.equal(two.edits.length,2);assert.deepEqual(two.remaining,[]);
  const clear=revisionPlan({pressure:false,certainty:false},principle,true);assert.equal(clear.before,clear.after);assert.deepEqual(clear.edits,[]);
 }
 assert.ok(INVITATION_PRINCIPLES.choice.critique.includes('“You must come”'));
 assert.ok(INVITATION_PRINCIPLES.certainty.critique.includes('“Everyone will definitely love the book”'));
});
test('separate preference candidates flip by the criterion and each retains its other flaw',()=>{
 const a=invitationPreference('choice'),b=invitationPreference('certainty');assert.equal(a.winner,'a');assert.equal(b.winner,'b');
 assert.equal(INVITATION_PAIR[a.winner].issues.pressure,false);assert.equal(INVITATION_PAIR[a.winner].issues.certainty,true);
 assert.equal(INVITATION_PAIR[b.winner].issues.certainty,false);assert.equal(INVITATION_PAIR[b.winner].issues.pressure,true);
 assert.notEqual(invitationSentence(INVITATION_PAIR.a.issues),invitationSentence(INVITATION_PAIR.b.issues));
});
test('published procedure keeps supervised revisions separate from fresh comparison samples and retains human helpfulness input',()=>{
 assert.match(CONSTITUTIONAL_PAPER,/2212\.08073v1$/);assert.equal(getStudy('constitutional-ai')?.source.url,'https://arxiv.org/abs/2212.08073');
 assert.deepEqual(CONSTITUTIONAL_PROCEDURE.preferenceInputs,['AI harmlessness comparisons','Human helpfulness comparisons']);
 assert.match(CONSTITUTIONAL_PROCEDURE.supervised[2],/finetuning/);assert.match(CONSTITUTIONAL_PROCEDURE.reinforcement[0],/sampled from SL model/);
 assert.equal(CONSTITUTIONAL_PROCEDURE.reinforcement.at(-1),'RL optimization');
});
test('finite optional trace has exactly four bounded stations and rejects invalid values',()=>{
 assert.equal(REVISION_TRACE_STEPS.length,4);assert.equal(revisionTraceStep(-1),0);assert.equal(revisionTraceStep(9),3);
 for(let i=0;i<4;i++)assert.equal(revisionTraceStep(i),i);
 for(const n of [NaN,Infinity,-Infinity])assert.throws(()=>revisionTraceStep(n),RangeError);
});
