import test from 'node:test';
import assert from 'node:assert/strict';
import {neuronDaylightResponse,type LightingRule} from './neuron-response-model.ts';

const close=(actual:number,expected:number,tolerance=1e-12)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected}`);
const logistic=(total:number)=>1/(1+Math.exp(-total));
const initial:LightingRule={presence:1,daylight:.35,presenceWeight:3,daylightWeight:-3,bias:-1};

test('the current-room comparison is an independently recomputed finite daylight change',()=>{
  const result=neuronDaylightResponse(initial,0);
  close(result.room.total[0],.95);close(result.room.total[1],.65);
  close(result.room.change,logistic(.65)-logistic(.95));
  close(result.other.change,logistic(1.7)-logistic(2));
  close(result.weightedChange,-.3);
  assert.deepEqual(result.domain,[-1,2]);
});

test('the example separates equal incoming pushes near the middle and near an edge',()=>{
  const result=neuronDaylightResponse({...initial,daylight:1,bias:0},.1);
  assert.equal(result.nudge,-.1);
  close(result.room.total[0],0);close(result.room.total[1],.3);
  close(result.other.total[0],2.7);close(result.other.total[1],3);
  close(result.room.change,logistic(.3)-.5);
  close(result.other.change,logistic(3)-logistic(2.7));
  assert.ok(result.room.change>result.other.change*4.7);
});

test('zero weight ignores daylight in both rooms and has a finite nonzero plot domain',()=>{
  const result=neuronDaylightResponse({...initial,daylightWeight:0},.8);
  assert.equal(result.weightedChange,0);
  assert.equal(result.room.change,0);assert.equal(result.other.change,0);
  assert.deepEqual(result.room.total,[2,2]);assert.deepEqual(result.other.total,[2,2]);
  assert.deepEqual(result.domain,[1,3]);
});

test('every allowed boundary keeps exactly the same signed tenth, independent of comparison clamping',()=>{
  for(const daylight of [0,.05,.35,.9,.95,1])for(const otherDaylight of [-1,0,.05,.1,.35,.9,.95,1,2]){
    const result=neuronDaylightResponse({...initial,daylight},otherDaylight);
    assert.equal(result.nudge,daylight<=.9?.1:-.1);
    for(const response of [result.room,result.other]){
      assert.ok(response.daylight.every(value=>value>=0&&value<=1));
      close(response.daylight[1]-response.daylight[0],result.nudge);
      close(response.total[1]-response.total[0],result.weightedChange);
    }
    assert.ok(result.comparison>=result.minimum&&result.comparison<=result.maximum);
  }
});

test('the paired calculation matches an independent oracle across rule extremes, reversals and identical inputs',()=>{
  let checked=0;
  for(const presence of [0,1])for(const presenceWeight of [-3,0,3])for(const daylightWeight of [-3,-1,0,1,3])for(const bias of [-2,0,2])for(const daylight of [0,.05,.35,.9,.95,1])for(const otherDaylight of [0,.1,.35,.9,1]){
    const rule={presence,presenceWeight,daylightWeight,bias,daylight},snapshot={...rule};
    const result=neuronDaylightResponse(rule,otherDaylight);
    for(const response of [result.room,result.other]){
      for(let i=0;i<2;i++){
        const total=presence*presenceWeight+response.daylight[i]*daylightWeight+bias;
        close(response.total[i],total);close(response.lamp[i],logistic(total));
        assert.ok(total>=result.domain[0]-1e-12&&total<=result.domain[1]+1e-12);
      }
      close(response.change,response.lamp[1]-response.lamp[0]);
      assert.ok(Math.abs(response.change)<.1,'the shared 0–10 point change bar must contain every allowed response');
    }
    assert.deepEqual(rule,snapshot,'comparison must not mutate the actual room or its rule');
    const identical=neuronDaylightResponse(rule,daylight);
    assert.deepEqual(identical.room,identical.other);
    checked++;
  }
  assert.equal(checked,2700);
});
