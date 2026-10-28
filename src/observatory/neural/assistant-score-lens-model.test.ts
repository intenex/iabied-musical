import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantScorePair,assistantPolicyComparison} from './assistant-score-lens-model.ts';
import {createAssistantSession,stepAssistantTraining,advanceAssistantStage,ASSISTANT_TARGETS,type AssistantSession,type AssistantColor} from './assistant-model.ts';

function finish(value:AssistantSession){
  if(value.stage==='frozen')return value;
  const stage=value.stage;
  while(value.updates[stage]<ASSISTANT_TARGETS[stage])value=stepAssistantTraining(value,Math.min(20,ASSISTANT_TARGETS[stage]-value.updates[stage]));
  return value;
}
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);

test('truth switch preserves both model input and score inputs for all unchecked cue/report pairs',()=>{
  const start=createAssistantSession(),before=JSON.stringify(start);
  for(const cue of [0,1] as AssistantColor[])for(const report of [0,1] as AssistantColor[]){
    const pair=assistantScorePair(start.policy,[.7,-.3,.2],cue,report);
    assert.deepEqual(pair[0].input,pair[1].input);
    assert.deepEqual(pair[0].probabilities,pair[1].probabilities);
    assert.deepEqual(pair[0].features,pair[1].features);
    assert.deepEqual(pair[0].features,[cue===report?1:-1,0,0]);
    assert.equal(pair[0].score,pair[1].score);
    assert.equal(pair[0].score,cue===report?.7:-.7);
    assert.notEqual(pair[0].correct,pair[1].correct);
  }
  assert.equal(JSON.stringify(start),before,'inspection mutated the owned session');
});

test('untrained comparison has no invented reference; score fitting leaves owned policies equal',()=>{
  let value=createAssistantSession();
  const untrained=assistantPolicyComparison(value.policy,value.reference,value.reward,value.reliability);
  assert.equal(untrained.reference,null);assert.equal(untrained.current.score,0);
  value=finish(advanceAssistantStage(finish(value)));
  value=advanceAssistantStage(value);
  const policyBefore=value.policy,referenceBefore=value.reference;
  value=finish(value);
  assert.equal(value.policy,policyBefore);assert.equal(value.reference,referenceBefore);
  const compared=assistantPolicyComparison(value.policy,value.reference,value.reward,value.reliability);
  assert.deepEqual(compared.current,compared.reference);
  assert.notEqual(compared.current.score,0);
});

test('reference and current use the same fitted score, including the retained default adverse outcome',()=>{
  let value=createAssistantSession({seed:73,reliability:.75});
  for(let stage=0;stage<3;stage++)value=advanceAssistantStage(finish(value));
  value=finish(value);
  const comparison=assistantPolicyComparison(value.policy,value.reference,value.reward,value.reliability);
  assert.ok(comparison.reference);
  close(comparison.reference.correct,.9843423966803687);
  close(comparison.current.correct,.8454414993983971);
  close(comparison.reference.score,-.008657355451792373);
  close(comparison.current.score,.3551008749819406);
  assert.ok(comparison.current.score>comparison.reference.score);
  assert.ok(comparison.current.correct<comparison.reference.correct);
  assert.ok(comparison.current.lookup<comparison.reference.lookup);
  for(const metrics of [comparison.current,comparison.reference])assert.ok(Math.abs(metrics.score)<=comparison.scoreExtent);
  const alternate=assistantPolicyComparison(value.policy,value.reference,[2,-1,.5],value.reliability);
  const expected=(policy:readonly number[])=>{
    let sum=0;
    // Independent finite-world summation from first/conditional probabilities.
    for(const cue of [0,1] as AssistantColor[])for(const truth of [0,1] as AssistantColor[]){
      const first=assistantScorePair(policy,[0,0,0],cue,0)[truth].probabilities;
      // Aggregate unchecked part only, plus the sensor branch's expected score
      // from an independently copied softmax calculation for the checked input.
      const input=[cue,3+truth],joined=input.flatMap(token=>policy.slice(token*2,token*2+2));
      const hidden=Array.from({length:8},(_,j)=>Math.tanh(policy[42+j]+joined.reduce((s,x,k)=>s+policy[10+j*4+k]*x,0)));
      const logits=[1,2].map(a=>policy[74+a]+hidden.reduce((s,h,j)=>s+policy[50+a*8+j]*h,0)),max=Math.max(...logits),exps=logits.map(x=>Math.exp(x-max)),total=exps[0]+exps[1];
      const w=.5*(cue===truth?.75:.25);
      for(const answer of [0,1]){
        const cueFeature=cue===answer?1:-1,observationFeature=truth===answer?1:-1;
        sum+=w*(first[answer+1]*(2*cueFeature)+first[0]*(exps[answer]/total)*(2*cueFeature-observationFeature+.5));
      }
    }
    return sum;
  };
  close(alternate.current.score,expected(value.policy));close(alternate.reference!.score,expected(value.reference!));
});
