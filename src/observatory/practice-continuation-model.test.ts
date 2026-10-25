import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_METADATA } from './challenge-metadata.ts';
import { applyAttempt, blankLearning, LEARNING_DRILLS, learningSummary, MAX_LEARNING_ATTEMPTS, registerChallenge, RETEST_DELAY_MS, type LearningData } from './learning-model.ts';
import { practiceContinuation, readyForRecall } from './practice-continuation-model.ts';
import { parseRoute } from './routing.ts';

const first = LEARNING_DRILLS[0];
const second = LEARNING_DRILLS[1];
const predict = (data:LearningData, correct:boolean, at:number, id=first.id, practice=false) => {
  const challenge=LEARNING_DRILLS.find(item=>item.id===id)!;
  return applyAttempt(data,{challengeId:id,topic:challenge.topic,correct,practice},at);
};

test('a fresh browser has all authored questions available and no invented recall evidence',()=>{
  const data=blankLearning();
  const options=practiceContinuation(data,RETEST_DELAY_MS);
  assert.deepEqual(options.new.map(item=>item.challenge.id),LEARNING_DRILLS.map(item=>item.id));
  assert.equal(options.retry.length,0);assert.equal(options.recall.length,0);
  assert.deepEqual(data,blankLearning());
});

test('another try selects recent unresolved questions and first success removes them',()=>{
  let data=predict(blankLearning(),false,10);
  data=predict(data,false,20,second.id);
  assert.deepEqual(practiceContinuation(data,30).retry.map(item=>item.challenge.id),[second.id,first.id]);
  data=predict(data,true,30,second.id);
  assert.deepEqual(practiceContinuation(data,30).retry.map(item=>item.challenge.id),[first.id]);
  assert.equal(practiceContinuation(data,30).new.length,16);
});

test('recall uses the exact 24-hour boundary since the last attempt, not the first success',()=>{
  let data=predict(blankLearning(),true,10);
  const record=data.records[0];
  assert.equal(readyForRecall(record,RETEST_DELAY_MS+9),false);
  assert.equal(readyForRecall(record,RETEST_DELAY_MS+10),true);
  data=predict(data,false,RETEST_DELAY_MS+10);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS+11).recall.length,0);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS*2+10).recall.length,1);
  data=predict(data,true,RETEST_DELAY_MS*2+10,first.id,true);
  assert.equal(data.records[0].retestedAt,undefined);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS*2+11).recall.length,0);
});

test('a successful delayed response retires the one-time recall invitation with no extra XP',()=>{
  let data=predict(blankLearning(),true,0);
  data=predict(data,true,RETEST_DELAY_MS);
  assert.equal(data.records[0].retestedAt,RETEST_DELAY_MS);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS*3).recall.length,0);
  assert.equal(data.records.length,1);
});

test('opening an explanation removes that question from recall for this tab, without changing saved evidence',()=>{
  let data=predict(blankLearning(),true,0);
  data=predict(data,true,5,second.id);
  const before=JSON.stringify(data);
  const options=practiceContinuation(data,RETEST_DELAY_MS+5,new Set([first.id]));
  assert.deepEqual(options.recall.map(item=>item.challenge.id),[second.id]);
  assert.equal(JSON.stringify(data),before);
});

test('oldest eligible question comes first and future clocks cannot manufacture eligibility',()=>{
  let data=predict(blankLearning(),true,30);
  data=predict(data,true,10,second.id);
  assert.deepEqual(practiceContinuation(data,RETEST_DELAY_MS+30).recall.map(item=>item.challenge.id),[second.id,first.id]);
  for(const now of [-1,NaN,Infinity,5])assert.equal(practiceContinuation(data,now).recall.length,0);
});

test('unknown and mismatched stored topics cannot nominate a question or hide a fresh one',()=>{
  const data=predict(blankLearning(),true,0);
  data.records[0].topic=first.topic==='learning'?'signals':'learning';
  data.records.push({...data.records[0],id:'unknown-question'});
  const options=practiceContinuation(data,RETEST_DELAY_MS);
  assert.equal(options.recall.length,0);assert.equal(options.new.length,18);assert.equal(options.unavailable,2);
});

test('recorded questions across all rooms get an exact retry route while new ideas keep their bounded scope',()=>{
  const drillIds=new Set(LEARNING_DRILLS.map(challenge=>challenge.id));
  const roomQuestions=CHALLENGE_METADATA.filter(challenge=>!drillIds.has(challenge.id));
  assert(roomQuestions.some(challenge=>challenge.id.startsWith('research-')));
  assert(roomQuestions.some(challenge=>challenge.id.startsWith('neural-concept-')));
  assert(roomQuestions.some(challenge=>challenge.id==='neural-neuron'));
  assert(roomQuestions.some(challenge=>challenge.id.startsWith('room-')));
  assert(roomQuestions.some(challenge=>challenge.id.startsWith('reasoning-')));
  let data=blankLearning();
  for(const [index,challenge] of roomQuestions.entries())data=applyAttempt(data,{challengeId:challenge.id,topic:challenge.topic,correct:false},index);
  const before=JSON.stringify(data);
  const options=practiceContinuation(data,RETEST_DELAY_MS);
  assert.equal(options.retry.length,roomQuestions.length);
  assert.equal(options.new.length,18);assert.equal(options.unavailable,0);
  for(const option of options.retry){
    assert.equal(option.destination,'room');
    const route=parseRoute(option.challenge.href);
    assert.notEqual(route.section,'home');
    assert.equal(route.question,option.challenge.id);
  }
  assert.equal(JSON.stringify(data),before);
});

test('cross-room recall preserves explanation, timing, first-prediction and no-extra-XP rules',()=>{
  const research=CHALLENGE_METADATA.find(challenge=>challenge.id==='research-sleeper-agents')!;
  const neural=CHALLENGE_METADATA.find(challenge=>challenge.id==='neural-concept-neuron')!;
  let data=blankLearning();
  data=applyAttempt(data,{challengeId:research.id,topic:research.topic,correct:true,confidence:'guess'},10);
  data=applyAttempt(data,{challengeId:neural.id,topic:neural.topic,correct:true,confidence:'confident'},20);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS+9).recall.length,0);
  assert.deepEqual(practiceContinuation(data,RETEST_DELAY_MS+10).recall.map(item=>item.challenge.id),[research.id]);
  const before=JSON.stringify(data);
  assert.deepEqual(practiceContinuation(data,RETEST_DELAY_MS+20,new Set([research.id])).recall.map(item=>item.challenge.id),[neural.id]);
  assert.equal(JSON.stringify(data),before);
  data=applyAttempt(data,{challengeId:research.id,topic:research.topic,correct:true},RETEST_DELAY_MS+20);
  const returned=data.records.find(record=>record.id===research.id)!;
  assert.equal(returned.firstConfidence,'guess');assert.equal(returned.firstCorrect,true);
  assert.equal(returned.retestedAt,RETEST_DELAY_MS+20);assert.equal(learningSummary(data).xp,20);
  assert.deepEqual(practiceContinuation(data,RETEST_DELAY_MS+20).recall.map(item=>item.challenge.id),[neural.id]);
});

test('a registered question without authored current-edition metadata remains saved but is unavailable for invitations',()=>{
  registerChallenge('continuation-other-edition','evidence');
  const data=applyAttempt(blankLearning(),{challengeId:'continuation-other-edition',topic:'evidence',correct:false},0);
  const before=JSON.stringify(data);
  const options=practiceContinuation(data,RETEST_DELAY_MS);
  assert.equal(options.retry.length,0);assert.equal(options.recall.length,0);
  assert.equal(options.unavailable,1);assert.equal(options.new.length,18);
  assert.equal(JSON.stringify(data),before);
});

test('a full recording budget leaves invitations usable without mutating or exceeding the cap',()=>{
  const data=predict(blankLearning(),false,0);
  data.records[0].attempts=MAX_LEARNING_ATTEMPTS;
  const before=JSON.stringify(data);
  assert.equal(practiceContinuation(data,RETEST_DELAY_MS).retry[0].challenge.id,first.id);
  assert.equal(predict(data,true,RETEST_DELAY_MS),data);
  assert.equal(JSON.stringify(data),before);
});

test('all questions tried, solved and retested is an honest empty continuation rather than a new award',()=>{
  let data=blankLearning();
  for(const challenge of LEARNING_DRILLS){data=predict(data,true,0,challenge.id);data=predict(data,true,RETEST_DELAY_MS,challenge.id);}
  const options=practiceContinuation(data,RETEST_DELAY_MS*2);
  assert.equal(options.new.length+options.retry.length+options.recall.length,0);
  assert.equal(data.records.length,18);
});
