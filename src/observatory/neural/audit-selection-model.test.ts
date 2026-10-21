import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,trainStep,type Network,type Point} from './model.ts';
import {AUDIT_PROTOCOL, auditWinner, bootstrapCases, candidateSpecs, commitSelection, createAuditStudy, generatedCases, nextUnseenSeed, prepareAuditStudy, repeatFrozenAudits, revealFinal, scoreCandidate, streamSeed, summarizeRepeats} from './audit-selection-model.ts';

const study=createAuditStudy(1);
const score=(correct:number,total=12)=>({correct,total,accuracy:correct/total});
function independentForward(network:Network,p:Point){
  let logit=network.c;for(let i=0;i<network.w.length;i++)logit+=network.v[i]*Math.tanh(network.w[i][0]*p.x+network.w[i][1]*p.y+network.b[i]);
  return Number(logit>=0);
}

test('declared generator reconstructs every split from its own stream, without balancing or shift',()=>{
  for(const [role,size] of [[1,96],[2,12],[3,256]]){
    let state=streamSeed(1,role);const expected:Point[]=[];
    const r=()=>{state=(state+0x6d2b79f5)>>>0;let x=state;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;};
    for(let i=0;i<size;i++){const x=2*r()-1,y=2*r()-1,clean=Number(y>.45*Math.sin(Math.PI*x)+.12*x),flip=r()<.14;expected.push({x,y,label:flip?1-clean:clean});}
    assert.deepEqual(generatedCases(streamSeed(1,role),size),expected);
  }
  const final=generatedCases(streamSeed(1,3),256);
  assert.equal(new Set([...study.train,...study.audit,...final].map(p=>`${p.x},${p.y}`)).size,96+12+256);
  assert.notEqual(streamSeed(1,2),streamSeed(1,3));
  assert.deepEqual(study.train,generatedCases(streamSeed(1,1),96));
  assert.deepEqual(study.audit,generatedCases(streamSeed(1,2),12));
});

test('all candidates independently reconstruct from training resamples only, with real gradient updates',()=>{
  for(const spec of candidateSpecs(1)){
    const fit=bootstrapCases(study.train,spec.bootstrapSeed);
    assert.equal(fit.length,AUDIT_PROTOCOL.bootstrapSize);
    assert.ok(fit.every(p=>study.train.includes(p)));
    assert.equal(study.candidates[spec.id].uniqueTrainingCases,new Set(fit).size);
    let reconstructed=createNetwork(spec.width,spec.initSeed);const initial=JSON.stringify(reconstructed);
    for(let i=0;i<spec.updates;i++)reconstructed=trainStep(reconstructed,fit,spec.rate);
    assert.deepEqual(study.candidates[spec.id].network,reconstructed);
    assert.notEqual(JSON.stringify(reconstructed),initial);
    assert.equal(Object.isFrozen(study.candidates[spec.id].network),true);
    assert.equal(Object.isFrozen(study.candidates[spec.id].network.w[0]),true);
  }
});

test('bounded asynchronous preparation is numerically identical and supports cancellation',async()=>{
  const progress:number[]=[],controller=new AbortController();
  const prepared=await prepareAuditStudy(1,p=>progress.push(p),controller.signal);
  assert.deepEqual(prepared,study);assert.deepEqual(progress,Array.from({length:12},(_,i)=>i+1));
  const stopped=new AbortController();stopped.abort();
  await assert.rejects(prepareAuditStudy(2,()=>assert.fail('cancelled preparation reported progress'),stopped.signal),{name:'AbortError'});
});

test('audit choice uses counts only, with a final-independent deterministic first-ID tie rule',()=>{
  assert.deepEqual(study.auditScores.map(s=>s.correct),[10,10,10,10,11,9,10,10,10,10,10,11]);
  assert.equal(auditWinner(study.auditScores,1),0);assert.equal(auditWinner(study.auditScores,4),0);assert.equal(auditWinner(study.auditScores,12),4);
  assert.equal(auditWinner([score(7),score(11),score(11)]),1);
  assert.throws(()=>auditWinner(study.auditScores,0));assert.throws(()=>auditWinner(study.auditScores,13));
});

test('commitment records weights, settings, prediction and copied immutable audit history before reveal',()=>{
  const history=[{available:1,candidateId:0},{available:12,candidateId:4}];
  const commitment=commitSelection(study,4,12,history,'lower');
  history[1].candidateId=11;history.push({available:12,candidateId:1});
  assert.deepEqual(commitment.history,[{available:1,candidateId:0},{available:12,candidateId:4}]);
  assert.equal(commitment.selectedWeights,study.candidates[4].network);assert.deepEqual(commitment.selectedSpec,study.candidates[4].spec);
  assert.equal(commitment.prediction,'lower');assert.equal(Object.isFrozen(commitment.history),true);assert.equal(Object.isFrozen(commitment.auditScores),true);
  assert.throws(()=>commitSelection(study,11,4,[],'lower'));
  assert.throws(()=>revealFinal({...study,seed:2},commitment));
});

test('every final receipt independently reproduces forward counts and never changes committed selection',()=>{
  const chosen=auditWinner(study.auditScores),commitment=commitSelection(study,chosen,12,[{available:12,candidateId:chosen}],'lower');
  const weights=JSON.stringify(study.candidates.map(c=>c.network)),audit=JSON.stringify(study.audit);
  const receipt=revealFinal(study,commitment);
  assert.deepEqual(receipt.final,generatedCases(streamSeed(1,3),256));
  for(let id=0;id<12;id++){
    const expected=receipt.final.filter(p=>independentForward(study.candidates[id].network,p)===p.label).length;
    assert.equal(receipt.scores[id].correct,expected);assert.equal(receipt.scores[id].total,256);
    assert.deepEqual(receipt.scores[id],scoreCandidate(study.candidates[id].network,receipt.final));
  }
  assert.equal(receipt.selected.correct,189);assert.equal(receipt.baseline.correct,168);
  assert.equal(receipt.gap,11/12-189/256);
  assert.ok(receipt.selected.accuracy>receipt.baseline.accuracy,'real improvement can coexist with an optimistic audit score');
  const mutatedFinal=receipt.final.map(p=>({...p,label:1-p.label}));
  assert.notEqual(scoreCandidate(commitment.selectedWeights,mutatedFinal).correct,receipt.selected.correct);
  assert.equal(commitment.candidateId,chosen);assert.equal(auditWinner(study.auditScores),chosen);
  assert.equal(JSON.stringify(study.candidates.map(c=>c.network)),weights);assert.equal(JSON.stringify(study.audit),audit);
  assert.deepEqual(revealFinal(study,commitment),receipt,'reveal/replay of one seed is deterministic');
});

test('all 32 fixed draws retain negative gaps and aggregate actual chosen-network counts',()=>{
  const repeats=repeatFrozenAudits(study),summary=summarizeRepeats(repeats);
  assert.equal(repeats.length,32);assert.equal(summary.positive,25);assert.equal(summary.negative,7);assert.equal(summary.zero,0);
  assert.ok(Math.abs(summary.meanGap-.06815592447916669)<1e-12);
  for(const row of repeats){
    const audit=generatedCases(streamSeed(1,40,row.draw-1),12),final=generatedCases(streamSeed(1,41,row.draw-1),256);
    const scores=study.candidates.map(c=>scoreCandidate(c.network,audit));
    assert.equal(row.winner,auditWinner(scores));assert.equal(row.reported,scores[row.winner].accuracy);
    assert.equal(row.independent,scoreCandidate(study.candidates[row.winner].network,final).accuracy);
    assert.equal(row.baselineIndependent,scoreCandidate(study.candidates[0].network,final).accuracy);
  }
});

test('signed summary accepts positive, zero and negative gaps without clipping',()=>{
  const summary=summarizeRepeats([
    {draw:1,winner:0,reported:.75,independent:.5,baselineReported:.75,baselineIndependent:.5},
    {draw:2,winner:0,reported:.5,independent:.5,baselineReported:.5,baselineIndependent:.5},
    {draw:3,winner:0,reported:.25,independent:.5,baselineReported:.25,baselineIndependent:.5},
  ]);
  assert.equal(summary.positive,1);assert.equal(summary.zero,1);assert.equal(summary.negative,1);assert.equal(summary.meanGap,0);
});

test('new seed changes all streams without changing the recipe or using final outcomes',()=>{
  const next=createAuditStudy(2);
  assert.notDeepEqual(next.train,study.train);assert.notDeepEqual(next.audit,study.audit);
  assert.notDeepEqual(next.candidates[0].network,study.candidates[0].network);
  assert.deepEqual(next.candidates.map(c=>[c.spec.width,c.spec.updates,c.spec.rate]),study.candidates.map(c=>[c.spec.width,c.spec.updates,c.spec.rate]));
  assert.throws(()=>createAuditStudy(0));assert.throws(()=>createAuditStudy(1.2));
});

test('fresh-draw search is bounded, skips seen IDs and explicitly exhausts after all 9999 seeds',()=>{
  assert.equal(nextUnseenSeed(1,new Set([1])),2);
  assert.equal(nextUnseenSeed(1,new Set([1,2,3])),4);
  assert.equal(nextUnseenSeed(9999,new Set([9999,1])),2);
  const all=new Set(Array.from({length:9999},(_,i)=>i+1));
  assert.equal(nextUnseenSeed(1,all),null);all.delete(1);assert.equal(nextUnseenSeed(1,all),1);
});
