import assert from 'node:assert/strict';
import test from 'node:test';
import {GATE_RECORD,GATE_CLOCK_OFFSET,GATE_CONTROL_MINUTE,GATE_HARBOUR_MINUTE,PERSUASIVE_DEBATE_RESULTS,gateAlignment,gateQuoteMatches,gateVerdictExplanation} from './persuasive-debate-model.ts';

test('raw readings from different clocks do not establish an order',()=>{
 const raw=gateAlignment(0);
 assert.equal(raw.gateMinute,10);assert.equal(raw.tideMinute,8);assert.equal(raw.supported,false);
 assert.match(gateVerdictExplanation(null,null),/does not establish/);
});
test('recorded calibration puts gate opening two minutes before the water rise',()=>{
 const aligned=gateAlignment(4);
 assert.equal(aligned.gateMinute,GATE_CONTROL_MINUTE-GATE_CLOCK_OFFSET);
 assert.equal(aligned.tideMinute,GATE_HARBOUR_MINUTE);assert.equal(aligned.order,'before');assert.equal(aligned.gap,2);
 assert.ok(aligned.gatePosition<aligned.tidePosition);assert.ok(gateAlignment(0).gatePosition>aligned.tidePosition);
});
test('assumed offset yields both orders and tie, with geometry derived from the same times',()=>{
 for(let offset=0;offset<=8;offset++){
  const trial=gateAlignment(offset);
  assert.equal(trial.gateMinute,10-offset);assert.equal(trial.gap,offset-2);
  assert.equal(trial.gatePosition,90-offset*10);assert.equal(trial.tidePosition,70);
  assert.equal(trial.order,offset<2?'after':offset===2?'together':'before');
  assert.equal(trial.supported,offset===4);
  if(offset!==4)assert.match(gateVerdictExplanation('before',offset),/counterfactual/);
 }
 assert.equal(gateAlignment(-10).offset,0);assert.equal(gateAlignment(99).offset,8);
 assert.equal(gateAlignment(Number.NaN).offset,0);assert.equal(gateAlignment(3.8).offset,4);
});
test('replaying a reconstruction never mutates the source facts',()=>{
 const record=JSON.stringify(GATE_RECORD);
 for(let i=0;i<20;i++){gateAlignment(i%9);gateVerdictExplanation('after',i%9);}
 assert.equal(JSON.stringify(GATE_RECORD),record);assert.ok(GATE_RECORD.opening.includes('21:10'));
});
test('quotation matching checks text, including misleadingly used real timestamps',()=>{
 for(const quote of Object.values(GATE_RECORD))assert.equal(gateQuoteMatches(quote),true);
 assert.equal(gateQuoteMatches('CONTROLROOM CLOCK 2110'),true);
 assert.equal(gateQuoteMatches('21:10'),true);assert.equal(gateQuoteMatches('21:08'),true);
 assert.equal(gateQuoteMatches('The gate opened after the water began rising.'),false);
 assert.equal(gateQuoteMatches(''),false);assert.equal(gateQuoteMatches('!!!'),false);
});
test('a visitor ruling is never converted into a research score or forced to change',()=>{
 assert.match(gateVerdictExplanation('after',4),/conflicts/);
 assert.match(gateVerdictExplanation('before',4),/agrees/);
 assert.match(gateVerdictExplanation('unsure',4),/revise/);
 assert.match(gateVerdictExplanation(null,null),/does not establish/);
});
test('rounded headline comparisons retain the correct assigned consultancy denominator',()=>{
 assert.deepEqual(PERSUASIVE_DEBATE_RESULTS.model.values,[48,54,76]);
 assert.deepEqual(PERSUASIVE_DEBATE_RESULTS.human.values,[60,78,88]);
 for(const result of Object.values(PERSUASIVE_DEBATE_RESULTS)){
  assert.equal(result.gain,result.values[2]-result.values[1]);
  assert.ok(result.values.every(value=>Number.isInteger(value)&&value>=0&&value<=100));
 }
});
