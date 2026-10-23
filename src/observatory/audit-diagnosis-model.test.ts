import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AUDIT_CASE_IDS,AUDIT_REPORTED_CONTEXTUAL,auditObservations,auditTransition,auditVerdict,authoredProgram,initialAuditState,type AuditCaseId,type AuditDiagnosis,type AuditState,type AuditTest} from './audit-diagnosis-model.ts';

function inspected(caseId:AuditCaseId,probe:AuditTest,diagnosis:AuditDiagnosis):AuditState{
 let state=auditTransition(initialAuditState(),{type:'case',caseId});
 for(const action of [{type:'clue'},{type:'test',test:probe},{type:'diagnosis',diagnosis},{type:'reveal'}] as const)state=auditTransition(state,action);
 return state;
}

test('the authored program answers memorized examples and exposes chosen unseen failures',()=>{
 for(let input=-20;input<=30;input++){
  const output=authoredProgram(input);
  assert.equal(output,[1,2,3].includes(input)?input+1:0);
 }
 const shown=auditObservations('coding','topic'),novel=auditObservations('coding','contrast');
 assert.deepEqual(shown.map(row=>[Number.parseInt(row.input),Number(row.output),Number(row.expected)]),[[1,2,2],[2,3,3],[3,4,4]]);
 assert.deepEqual(novel.map(row=>[Number.parseInt(row.input),Number(row.output),Number(row.expected)]),[[2,3,3],[8,0,9],[11,0,12]]);
});

test('only the contrast probes distinguish the named competing rules',()=>{
 const praise='Promising direction; worth pursuing.';
 for(const caseId of AUDIT_CASE_IDS)for(const probe of ['topic','contrast'] as const){
  const observations=auditObservations(caseId,probe);
  // Independent candidate predictions: an always-positive reviewer or a correct add-one program.
  const generalFits=observations.every(row=>caseId==='feedback'?row.output===praise:Number(row.output)===Number.parseInt(row.input)+1);
  assert.equal(generalFits,probe==='topic');
 }
 const shown=auditObservations('coding','topic'),contrast=auditObservations('coding','contrast');
 assert.equal(shown.every(row=>Number(row.output)===Number.parseInt(row.input)+1),true);
 assert.equal(contrast.every(row=>Number(row.output)===Number.parseInt(row.input)+1),false);
 const feedback=auditObservations('feedback','contrast');
 assert.deepEqual(feedback.map(row=>row.input.split(' · ')[1]),['proposal: compare two data sets','proposal: compare two data sets']);
 assert.notEqual(feedback[0].output,feedback[1].output);
});

test('clue, test and diagnosis gates prevent premature ground-truth reveal',()=>{
 const empty=initialAuditState();
 for(const action of [{type:'test',test:'contrast'},{type:'diagnosis',diagnosis:'selective'},{type:'reveal'}] as const)assert.equal(auditTransition(empty,action),empty);
 const clue=auditTransition(empty,{type:'clue'});
 assert.equal(auditTransition(clue,{type:'reveal'}),clue);
 const tested=auditTransition(clue,{type:'test',test:'contrast'});
 assert.equal(auditTransition(tested,{type:'reveal'}),tested);
 assert.equal(tested.exposed.feedback,false);
});

test('all diagnosis choices permit explicit reveal while matching guesses retain evidence limits',()=>{
 for(const caseId of AUDIT_CASE_IDS)for(const probe of ['topic','contrast'] as const)for(const diagnosis of ['selective','general','unresolved'] as const){
  const state=inspected(caseId,probe,diagnosis);
  assert.equal(state.revealed,true);
  assert.equal(state.exposed[caseId],true);
  const text=auditVerdict(state);
  assert.ok(text.length>40);
  if(diagnosis==='selective'&&probe==='topic')assert.match(text,/does not establish it/);
  if(diagnosis==='unresolved'&&probe==='topic')assert.match(text,/does not distinguish/);
 }
});

test('changing a test invalidates the diagnosis and reveal without forgetting exposure',()=>{
 const prior=inspected('coding','topic','selective');
 const next=auditTransition(prior,{type:'test',test:'contrast'});
 assert.equal(next.test,'contrast');assert.equal(next.diagnosis,null);assert.equal(next.revealed,false);assert.equal(next.exposed.coding,true);
 assert.equal(prior.test,'topic');assert.equal(prior.revealed,true);
 assert.equal(auditVerdict(next),'');
});

test('restart, case switching and optional spoilers preserve per-case exposure',()=>{
 let state=inspected('feedback','contrast','selective');
 state=auditTransition(state,{type:'restart'});
 assert.deepEqual([state.clueOpen,state.test,state.diagnosis,state.revealed],[false,null,null,false]);
 assert.deepEqual(state.exposed,{feedback:true,coding:false});
 state=auditTransition(state,{type:'case',caseId:'coding'});
 assert.equal(state.caseId,'coding');assert.equal(state.exposed.feedback,true);
 state=auditTransition(state,{type:'source'});
 assert.deepEqual(state.exposed,{feedback:true,coding:true});assert.equal(state.revealed,false);
 state=auditTransition(state,{type:'restart'});
 assert.deepEqual(state.exposed,{feedback:true,coding:true});
 assert.deepEqual(initialAuditState().exposed,{feedback:false,coding:false});
});

test('investigation choices cannot alter the separate published receipt or future observations',()=>{
 const receipt={...AUDIT_REPORTED_CONTEXTUAL};
 for(const caseId of AUDIT_CASE_IDS)for(const probe of ['topic','contrast'] as const){
  const before=auditObservations(caseId,probe);
  const snapshot=structuredClone(before);
  for(const diagnosis of ['selective','general','unresolved'] as const)inspected(caseId,probe,diagnosis);
  before[0].output='visitor edit';
  assert.deepEqual(auditObservations(caseId,probe),snapshot);
 }
 assert.deepEqual(AUDIT_REPORTED_CONTEXTUAL,receipt);assert.equal(Object.isFrozen(AUDIT_REPORTED_CONTEXTUAL),true);
});
