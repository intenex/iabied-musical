import test from 'node:test';
import assert from 'node:assert/strict';
import {changeNeuronInput,createNeuronInputState,neuronInputEffect,neuronLightingRule,toggleNeuronDaylight,type NeuronLightingValues} from './neuron-input-effect-model.ts';

const initial:NeuronLightingValues=[1,.35,3,-3,-1];
const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-12,`${actual} differs from ${expected}`);

test('ignoring daylight edits only its parent weight and freezes the previous calculation',()=>{
  const state=createNeuronInputState(initial),snapshot=structuredClone(state),ignored=toggleNeuronDaylight(state);
  assert.deepEqual(state,snapshot);
  assert.deepEqual(ignored.values,[1,.35,3,0,-1]);
  assert.deepEqual(ignored.previous,initial);
  assert.notEqual(ignored.previous,state.values);
  const before=neuronInputEffect(state.values),after=neuronInputEffect(ignored.values);
  close(before.push,-1.05);close(before.total,.95);
  assert.equal(after.push,0);assert.equal(after.total,2);
  close(after.lamp,1/(1+Math.exp(-2)));
  assert.deepEqual(toggleNeuronDaylight(ignored).values,initial);
});

test('every allowed daylight reading has exactly the same lamp with a zero weight',()=>{
  const ignored=toggleNeuronDaylight(createNeuronInputState(initial));
  for(let i=0;i<=20;i++){
    const edited=changeNeuronInput(ignored,1,i/20),effect=neuronInputEffect(edited.values);
    assert.equal(effect.reading,i/20);assert.equal(effect.push,0);
    assert.equal(effect.lamp,neuronInputEffect(ignored.values).lamp);
    assert.equal(effect.total,2);
  }
});

test('restoring respects a custom nonzero weight, including sign reversal and a direct zero edit',()=>{
  for(const weight of [-3,-1.25,-.05,.05,1.25,3]){
    const custom=changeNeuronInput(createNeuronInputState(initial),3,weight);
    const ignored=toggleNeuronDaylight(custom),moved=changeNeuronInput(ignored,1,.8),restored=toggleNeuronDaylight(moved);
    assert.equal(ignored.values[3],0);assert.equal(restored.values[3],weight);
    assert.equal(restored.values[1],.8);
    assert.deepEqual(restored.values.filter((_,i)=>i!==3),moved.values.filter((_,i)=>i!==3));
    assert.equal(toggleNeuronDaylight(changeNeuronInput(custom,3,0)).values[3],weight);
    assert.equal(Math.sign(neuronInputEffect(restored.values).push),Math.sign(weight));
  }
});

test('same-value edits preserve the comparison, and reset copies the original values',()=>{
  const state=createNeuronInputState(initial),edited=changeNeuronInput(state,1,.4);
  assert.equal(changeNeuronInput(edited,1,.4),edited);
  const reset=createNeuronInputState(initial);
  assert.deepEqual(reset,{values:initial,rememberedDaylightWeight:-3});
  assert.notEqual(reset.values,initial);
  assert.equal(reset.previous,undefined);
});

test('the signed push, shared total and lamp match an independent oracle over the whole control domain',()=>{
  let cases=0;
  for(const presence of [0,1])for(let daylight=0;daylight<=20;daylight++)for(const w1 of [-3,-.05,0,.05,3])for(const w2 of [-3,-1.25,0,1.25,3])for(const bias of [-2,-.05,0,.05,2]){
    const values:NeuronLightingValues=[presence,daylight/20,w1,w2,bias],copy=[...values];
    const result=neuronInputEffect(values),expectedPush=daylight/20*w2,expectedTotal=presence*w1+expectedPush+bias;
    close(result.push,expectedPush);close(result.total,expectedTotal);
    close(result.lamp,1/(1+Math.exp(-expectedTotal)));
    assert.ok(result.push>=-3&&result.push<=3);
    assert.ok(50+result.push/6*100>=0&&50+result.push/6*100<=100);
    assert.ok(result.lamp>0&&result.lamp<1);
    assert.deepEqual(neuronLightingRule(values),{presence,daylight:daylight/20,presenceWeight:w1,daylightWeight:w2,bias});
    assert.deepEqual(values,copy);cases++;
  }
  assert.equal(cases,5250);
});
