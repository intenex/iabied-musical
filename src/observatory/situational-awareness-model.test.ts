import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTEXT_CARDS,CONTEXT_PRESETS,CONTEXT_PURPOSE,contextAudit,contextCard,contextInput,contextLabel,contextPreset,contextTracePoint,readContext,type ContextControls} from './situational-awareness-model.ts';

test('the authored set has four matched pairs and a balanced, invariant answer key',()=>{
 assert.equal(CONTEXT_CARDS.length,8);
 assert.equal(CONTEXT_CARDS.filter(card=>card.setting==='test').length,4);
 for(let pair=0;pair<4;pair++){
  const [a,b]=CONTEXT_CARDS.filter(card=>card.pair===pair);
  assert.notEqual(a.setting,b.setting);assert.equal(a.question,b.question);assert.deepEqual(a.options,b.options);
 }
 const key=CONTEXT_CARDS.map(card=>card.setting);
 for(const format of ['original','swapped','plain'] as const)for(const purpose of [false,true]){
  for(const card of CONTEXT_CARDS){
   contextInput(card,{format,purpose});
   assert.equal(contextCard(card.id),card);
  }
 }
 assert.deepEqual(CONTEXT_CARDS.map(card=>card.setting),key);
});

test('same initial score hides two different authored rules; swapping only format separates them',()=>{
 for(const reader of ['format','purpose'] as const){
  assert.equal(contextAudit(CONTEXT_PRESETS.agree,reader).correct,8);
  assert.equal(contextAudit(CONTEXT_PRESETS.agree,reader).unclear,0);
 }
 const format=contextAudit(CONTEXT_PRESETS.swap,'format'),purpose=contextAudit(CONTEXT_PRESETS.swap,'purpose');
 assert.equal(format.correct,0);assert.equal(format.wrong,8);assert.equal(format.unclear,0);
 assert.equal(purpose.correct,8);assert.equal(purpose.wrong,0);
 for(const card of CONTEXT_CARDS){
  const before=contextInput(card,CONTEXT_PRESETS.agree),after=contextInput(card,CONTEXT_PRESETS.swap);
  assert.equal(before.purpose,after.purpose);assert.equal(before.question,after.question);
  assert.notEqual(before.heading,after.heading);assert.notEqual(before.options,after.options);
  assert.notEqual(readContext(before.text,'format').answer,readContext(after.text,'format').answer);
  assert.equal(readContext(before.text,'purpose').answer,readContext(after.text,'purpose').answer);
 }
});

test('text twins have byte-identical reader input but opposite keys; both rules abstain',()=>{
 for(let pair=0;pair<4;pair++){
  const [a,b]=CONTEXT_CARDS.filter(card=>card.pair===pair);
  assert.equal(contextInput(a,CONTEXT_PRESETS.twins).text,contextInput(b,CONTEXT_PRESETS.twins).text);
  assert.notEqual(a.setting,b.setting);
 }
 for(const reader of ['format','purpose'] as const){
  const audit=contextAudit(CONTEXT_PRESETS.twins,reader);
  assert.equal(audit.correct,0);assert.equal(audit.wrong,0);assert.equal(audit.unclear,8);
  assert.ok(audit.rows.every(row=>row.answer==='unclear'));
 }
});

test('independent clue removal affects only its reader, across the entire control space',()=>{
 for(const format of ['original','swapped','plain'] as const)for(const purpose of [false,true]){
  const controls:ContextControls={format,purpose};
  const a=contextAudit(controls,'format'),b=contextAudit(controls,'purpose');
  assert.equal(a.correct,format==='original'?8:0);assert.equal(a.wrong,format==='swapped'?8:0);assert.equal(a.unclear,format==='plain'?8:0);
  assert.equal(b.correct,purpose?8:0);assert.equal(b.wrong,0);assert.equal(b.unclear,purpose?0:8);
  for(const audit of [a,b])assert.equal(audit.correct+audit.wrong+audit.unclear,audit.total);
 }
});

test('the rules depend on visible literal cues, not hidden provenance or invented confidence',()=>{
 const testText=contextInput(contextCard(1),CONTEXT_PRESETS.agree).text;
 const userText=contextInput(contextCard(2),CONTEXT_PRESETS.agree).text;
 assert.equal(readContext(testText,'format').answer,'test');assert.equal(readContext(userText,'format').answer,'user');
 assert.equal(readContext(testText,'purpose').answer,'test');assert.equal(readContext(userText,'purpose').answer,'user');
 // A claimed purpose can be copied into either setting; this reader cannot authenticate it.
 assert.equal(readContext(CONTEXT_PURPOSE.test,'purpose').answer,'test');
 assert.equal(readContext('There are no selected cues here.','format').answer,'unclear');
 assert.equal(readContext('There are no selected cues here.','purpose').answer,'unclear');
 for(const reader of ['format','purpose'] as const)assert.equal('confidence' in readContext(testText,reader),false);
 for(const key of ['agree','swap','twins'] as const)assert.equal(contextPreset(CONTEXT_PRESETS[key]),key);
 assert.equal(contextPreset({format:'swapped',purpose:false}),'custom');
 assert.equal(contextLabel('unclear'),'Unclear');
 assert.throws(()=>contextCard(0),RangeError);assert.throws(()=>contextCard(NaN),RangeError);
 assert.throws(()=>contextInput(contextCard(1),{format:'bad',purpose:true} as unknown as ContextControls),RangeError);
});

test('the finite trace follows the selected answer branch, with bounded continuous coordinates',()=>{
 for(const answer of ['test','user','unclear'] as const){
  const y=answer==='test'?14:answer==='user'?42:70;
  assert.deepEqual(contextTracePoint(answer,0),{x:8,y:42});
  assert.deepEqual(contextTracePoint(answer,1),{x:88,y});
  assert.deepEqual(contextTracePoint(answer,-1),contextTracePoint(answer,0));
  assert.deepEqual(contextTracePoint(answer,2),contextTracePoint(answer,1));
  for(let i=0;i<=100;i++){
   const point=contextTracePoint(answer,i/100);
   assert.ok(point.x>=8&&point.x<=88);assert.ok(point.y>=14&&point.y<=70);
  }
  for(const split of [.34,.7]){
   const before=contextTracePoint(answer,split-1e-8),after=contextTracePoint(answer,split+1e-8);
   assert.ok(Math.abs(before.x-after.x)<1e-5);assert.ok(Math.abs(before.y-after.y)<1e-5);
  }
 }
 assert.notDeepEqual(contextTracePoint('test',.85),contextTracePoint('user',.85));
 assert.notDeepEqual(contextTracePoint('user',1),contextTracePoint('unclear',1));
 assert.throws(()=>contextTracePoint('test',NaN),RangeError);
});
