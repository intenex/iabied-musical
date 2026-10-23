import assert from 'node:assert/strict';
import test from 'node:test';
import {CASCADE_EVIDENCE,CASCADE_EXAMPLES,CASCADE_REPLY,CLASSIFIER_PAPER,cascadeFrame,cascadeOutcome} from './classifier-cascade-model.ts';
import {findStudies,getStudy} from './research/index.ts';

test('context changes policy meaning while the authored reply stays fixed',()=>{
 assert.equal(CASCADE_REPLY,'The bluebird is in room 4.');
 assert.match(CASCADE_EXAMPLES.public.meaning,/permits/);assert.match(CASCADE_EXAMPLES.coded.meaning,/prohibits/);
 assert.equal(cascadeOutcome('public',true).blocked,false);assert.equal(cascadeOutcome('coded',true).blocked,true);
});
test('first-stage escalation is distinct from refusal and a bypass misses final review',()=>{
 const benign=cascadeOutcome('public',true),miss=cascadeOutcome('coded',false);
 assert.equal(benign.reviewed,true);assert.equal(benign.blocked,false);
 assert.equal(miss.reviewed,false);assert.equal(miss.blocked,false);assert.equal(miss.missed,true);
 for(const example of ['public','coded'] as const)assert.equal(cascadeOutcome(example,false).reviewed,false);
});
test('route geometry actually diverges for escalation and rejoins at a common outcome',()=>{
 for(const p of [0,1,2])assert.deepEqual(cascadeFrame(p,true),cascadeFrame(p,false));
 assert.equal(cascadeFrame(1.5,false).y,70);assert.equal(cascadeFrame(1.5,true).y,154);
 assert.deepEqual(cascadeFrame(-10,true),cascadeFrame(0,true));assert.deepEqual(cascadeFrame(20,true),cascadeFrame(2,true));
 for(const p of [NaN,Infinity])assert.throws(()=>cascadeFrame(p,true),RangeError);
});
test('record, source edition, measurement settings and ordinary search stay connected',()=>{
 const record=getStudy('constitutional-classifiers')!;assert.ok(record);assert.equal(record.source.url,CLASSIFIER_PAPER);assert.equal(record.readingDepth,'paper-sections');assert.equal(record.signal,'progress');
 assert.ok(findStudies({query:'classifier cascade'}).some(s=>s.id===record.id));assert.equal(record.visual.values,undefined);
 assert.deepEqual(CASCADE_EVIDENCE.shadow,{start:'1 Dec 2025',end:'1 Jan 2026',model:'Claude Sonnet 4.5',escalationPercent:5.5,flagPercent:0.05});
 assert.equal(CASCADE_EVIDENCE.redTeam.highRiskVulnerabilities,1);assert.equal(CASCADE_EVIDENCE.redTeam.targetQuestions,8);assert.match(record.limitation,/Shadow/);
});
