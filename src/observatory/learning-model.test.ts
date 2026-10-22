import test from 'node:test';
import assert from 'node:assert/strict';
import {RESEARCH_STUDIES} from './research/index.ts';
import {NEURAL_CONCEPT_CHECKS} from './neural-concept-checks.ts';
import {applyAttempt,blankLearning,LEARNING_DRILLS,LEARNING_TOPICS,learningSummary,MAX_LEARNING_ATTEMPTS,parseLearning,registerChallenge,RESEARCH_CHALLENGES,RETEST_DELAY_MS,type Attempt} from './learning-model.ts';
const first=LEARNING_DRILLS[0];
const answer:Attempt={challengeId:first.id,topic:first.topic,correct:true,confidence:'confident'};
test('a correct prediction earns unique XP, and repeated answers cannot farm XP',()=>{
  let data=applyAttempt(blankLearning(),answer,100);
  for(let i=0;i<30;i++)data=applyAttempt(data,answer,101+i);
  const summary=learningSummary(data);
  assert.equal(summary.xp,10);assert.equal(summary.solved,1);assert.equal(summary.practiceAttempts,31);assert.equal(summary.retested,0);
});
test('an incorrect prediction earns no XP; a correction earns only one unique credit',()=>{
  let data=applyAttempt(blankLearning(),{...answer,correct:false},10);
  assert.equal(learningSummary(data).xp,0);
  data=applyAttempt(data,{...answer,practice:true},11);
  assert.equal(learningSummary(data).xp,10);assert.equal(learningSummary(data).firstCorrect,0);assert.equal(learningSummary(data).confidentCorrect,0);
});
test('a delayed retest requires a later successful first response and never grants extra XP',()=>{
  let data=applyAttempt(blankLearning(),answer,0);
  data=applyAttempt(data,answer,RETEST_DELAY_MS-1);assert.equal(learningSummary(data).retested,0);
  data=applyAttempt(data,{...answer,correct:false},RETEST_DELAY_MS);assert.equal(learningSummary(data).retested,0);
  data=applyAttempt(data,{...answer,practice:true},RETEST_DELAY_MS+1);assert.equal(learningSummary(data).retested,0,'a retry after seeing feedback is not a retest');
  data=applyAttempt(data,answer,RETEST_DELAY_MS+2);assert.equal(learningSummary(data).retested,0,'recent practice resets the delay');
  data=applyAttempt(data,answer,RETEST_DELAY_MS*2+2);assert.equal(learningSummary(data).retested,1);
  data=applyAttempt(data,answer,RETEST_DELAY_MS*3);assert.equal(learningSummary(data).retested,1);assert.equal(learningSummary(data).xp,10);
});
test('confidence comparisons use first predictions only and give guesses equal XP',()=>{
  let data=applyAttempt(blankLearning(),{...answer,correct:false,confidence:'confident'},1);
  data=applyAttempt(data,{...answer,confidence:'guess'},2);
  data=applyAttempt(data,{challengeId:LEARNING_DRILLS[1].id,topic:LEARNING_DRILLS[1].topic,correct:true,confidence:'guess'},3);
  const summary=learningSummary(data);assert.equal(summary.confidentTotal,1);assert.equal(summary.confidentCorrect,0);assert.equal(summary.xp,20);assert.equal(summary.firstCorrect,1);
});
test('unregistered IDs and mismatched topics cannot inflate visible progress',()=>{
  const initial=blankLearning();assert.equal(applyAttempt(initial,{...answer,challengeId:'invented'},1),initial);
  assert.equal(applyAttempt(initial,{...answer,topic:'attention'},1),initial);
  const injected=parseLearning(JSON.stringify({version:1,records:[{id:'invented',topic:'signals',attempts:1,firstCorrect:true,solvedAt:1,lastAttemptAt:1}]}));
  assert.equal(learningSummary(injected).xp,0);assert.equal(learningSummary(injected).attempted,0);
});
test('unregistered or mismatched stored rows cannot consume the cap or discard known progress',()=>{
  const known={id:first.id,topic:first.topic,attempts:1,firstCorrect:true,solvedAt:1,lastAttemptAt:1};
  for(const invalid of [{...known,id:'removed-question',attempts:1000},{...known,topic:'arguments',attempts:1000}]){
    const data=parseLearning(JSON.stringify({version:1,records:[invalid,known]}));
    assert.equal(data.records.length,1);assert.equal(data.records[0].id,first.id);
    assert.equal(learningSummary(data).practiceAttempts,1);
    const next=LEARNING_DRILLS[1];
    const updated=applyAttempt(data,{challengeId:next.id,topic:next.topic,correct:true},2);
    assert.equal(learningSummary(updated).solved,2);
    assert.equal(learningSummary(updated).practiceAttempts,2);
  }
});
test('trusted application registration preserves authored lesson progress across navigation',()=>{
  registerChallenge('test-authored-question','evidence');
  const data=applyAttempt(blankLearning(),{challengeId:'test-authored-question',topic:'evidence',correct:true},1);
  assert.equal(learningSummary(parseLearning(JSON.stringify(data))).xp,10);
  assert.equal(learningSummary(applyAttempt(blankLearning(),{challengeId:'neural-neuron',topic:'signals',correct:true},1)).xp,10);
});
test('registration cannot reassign an existing challenge topic',()=>{
  registerChallenge(first.id,'arguments');
  assert.equal(applyAttempt(blankLearning(),{...answer,topic:'arguments'},1).records.length,0);
  assert.equal(applyAttempt(blankLearning(),answer,1).records.length,1);
});
test('beginner checks and original neural challenges keep separate progress through a cold read',()=>{
  let data=blankLearning();
  for(const [chapter,check] of Object.entries(NEURAL_CONCEPT_CHECKS)){
    assert.equal(check.id,`neural-concept-${chapter}`);
    assert.equal(check.choices.filter(choice=>choice.id===check.correctId).length,1);
    assert.equal(new Set(check.choices.map(choice=>choice.id)).size,3);
    data=applyAttempt(data,{challengeId:`neural-${chapter}`,topic:check.topic,correct:false},1);
    data=applyAttempt(data,{challengeId:check.id,topic:check.topic,correct:true},2);
  }
  const restored=parseLearning(JSON.stringify(data));
  assert.equal(restored.records.length,20);
  assert.equal(learningSummary(restored).xp,100);
  for(const [chapter,check] of Object.entries(NEURAL_CONCEPT_CHECKS)){
    assert.equal(restored.records.find(record=>record.id===`neural-${chapter}`)?.solvedAt,undefined);
    assert.equal(restored.records.find(record=>record.id===check.id)?.solvedAt,2);
  }
});
test('1000 attempt bound applies across questions and does not stop answer rendering',()=>{
  let data=blankLearning();for(let i=0;i<MAX_LEARNING_ATTEMPTS+100;i++)data=applyAttempt(data,answer,i);
  assert.equal(learningSummary(data).practiceAttempts,1000);assert.equal(data.records.length,1);assert.equal(learningSummary(data).xp,10);
});
test('malformed, oversized, unknown-version and incorrectly shaped logs safely recover',()=>{
  for(const raw of ['{','null','false','[]','{"version":2,"records":[]}','{"version":1,"records":{}}','x'.repeat(400_001)])assert.deepEqual(parseLearning(raw),blankLearning());
});
test('parser rejects bad IDs, topics, booleans and numeric counts; de-duplicates IDs',()=>{
  const valid={id:first.id,topic:first.topic,attempts:2,firstCorrect:true,solvedAt:1,lastAttemptAt:2};
  const data=parseLearning(JSON.stringify({version:1,records:[valid,valid,{...valid,id:'space id'},{...valid,id:'another',topic:'fake'},{...valid,id:'fraction',attempts:1.5},{...valid,id:'bad-bool',firstCorrect:'yes'},{...valid,id:'negative',lastAttemptAt:-1}]}));
  assert.equal(data.records.length,1);assert.equal(learningSummary(data).xp,10);
});
test('parser bounds stored attempt counts globally and rejects impossible retest ordering',()=>{
  const base={id:first.id,topic:first.topic,attempts:999999,firstCorrect:true,solvedAt:1,lastAttemptAt:2,retestedAt:2};
  const data=parseLearning(JSON.stringify({version:1,records:[base,{...base,id:'drill-gradient',topic:'learning'}]}));
  assert.equal(data.records.length,1);assert.equal(data.records[0].attempts,1000);assert.equal(data.records[0].retestedAt,undefined);
});
test('clock rollback cannot generate a premature retest or move history backwards',()=>{
  const data=applyAttempt(blankLearning(),answer,200);assert.equal(applyAttempt(data,answer,100),data);
});
test('data round trip retains first prediction and zero timestamp success',()=>{
  const data=applyAttempt(blankLearning(),answer,0);const roundtrip=parseLearning(JSON.stringify(data));assert.equal(roundtrip.records[0].solvedAt,0);assert.equal(roundtrip.records[0].firstCorrect,true);assert.equal(roundtrip.records[0].firstConfidence,'confident');assert.equal(learningSummary(roundtrip).xp,10);
});
test('topic totals reflect distinct registered questions, including a later wrong practice response',()=>{
  let data=applyAttempt(blankLearning(),answer,1);data=applyAttempt(data,{...answer,correct:false},2);
  const summary=learningSummary(data);assert.equal(summary.topics.signals.solved,1);assert.equal(summary.topics.signals.attempted,1);assert.equal(summary.topics.attention.solved,0);
});
test('authored drills cover all ten topics, have explanations, distinct IDs and valid answer keys',()=>{
  assert.equal(LEARNING_DRILLS.length,18);assert.equal(new Set(LEARNING_DRILLS.map(c=>c.topic)).size,10);assert.equal(LEARNING_TOPICS.length,10);
  const all=[...LEARNING_DRILLS,...RESEARCH_CHALLENGES];assert.equal(new Set(all.map(c=>c.id)).size,all.length);
  for(const c of all){assert.equal(c.choices.filter(v=>v.id===c.correctId).length,1,c.id);assert.equal(new Set(c.choices.map(v=>v.id)).size,c.choices.length,c.id);assert.ok(c.choices.every(v=>v.explanation.length>30),c.id);assert.ok(c.question.length>50,c.id);}
});
test('curated study puzzles use actual corpus IDs and original HTTPS sources',()=>{
  assert.equal(RESEARCH_CHALLENGES.length,17);
  for(const c of [...LEARNING_DRILLS,...RESEARCH_CHALLENGES])for(const id of c.sourceIds??[]){const study=RESEARCH_STUDIES.find(s=>s.id===id);assert.ok(study,`${c.id}: ${id}`);assert.match(study.source.url,/^https:\/\//);}
  assert.ok(RESEARCH_CHALLENGES.every(c=>c.sourceIds?.length===1));
});

test('new workshop checkpoint records survive a cold read without component registration',()=>{
  let data=blankLearning();
  data=applyAttempt(data,{challengeId:'neural-text-loop',topic:'representations',correct:false},1);
  data=applyAttempt(data,{challengeId:'neural-text-loop',topic:'representations',correct:true,practice:true},2);
  data=applyAttempt(data,{challengeId:'neural-dictionary',topic:'interpretability',correct:true},3);
  const recovered=parseLearning(JSON.stringify(data));
  assert.deepEqual(JSON.parse(JSON.stringify(recovered)),JSON.parse(JSON.stringify(data)));
  assert.equal(learningSummary(recovered).xp,20);
  assert.equal(learningSummary(recovered).firstCorrect,1);
  assert.equal(learningSummary(recovered).practiceAttempts,3);
  assert.equal(learningSummary(applyAttempt(recovered,{challengeId:'neural-dictionary',topic:'arguments',correct:true},4)).xp,20);
});

test('incident transfer answers persist without granting credit for an unanswered lab',()=>{
  const ids=['research-permission-refund','research-permission-public-patch','research-permission-scope'];
  let data=blankLearning();
  assert.equal(learningSummary(data).xp,0);
  for(const [index,id] of ids.entries()){
    const item=RESEARCH_CHALLENGES.find(challenge=>challenge.id===id)!;
    assert.ok(item);
    data=applyAttempt(data,{challengeId:id,topic:item.topic,correct:false,confidence:'confident'},index*2+1);
    data=applyAttempt(data,{challengeId:id,topic:item.topic,correct:true,practice:true},index*2+2);
  }
  const recovered=parseLearning(JSON.stringify(data));
  assert.equal(recovered.records.length,3);
  assert.equal(learningSummary(recovered).xp,30);
  assert.equal(learningSummary(recovered).firstCorrect,0);
  assert.equal(learningSummary(recovered).practiceAttempts,6);
});
