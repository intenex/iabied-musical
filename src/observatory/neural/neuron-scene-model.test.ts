import test from 'node:test';
import assert from 'node:assert/strict';
import {neuronScene,neuronSceneChange,neuronSceneStep} from './neuron-scene-model.ts';
import {changeNeuronInput,createNeuronInputState,type NeuronLightingValues} from './neuron-input-effect-model.ts';

const initial:NeuronLightingValues=[1,.35,3,-3,-1];

test('the primary action changes only daylight and gives the real expected lamp consequence',()=>{
  const start=createNeuronInputState(initial),scene=neuronScene(start.values);
  assert.equal(scene.nextDaylight,.9);
  const sunny=changeNeuronInput(start,1,scene.nextDaylight),result=neuronScene(sunny.values);
  assert.deepEqual(sunny.values,[1,.9,3,-3,-1]);
  assert.deepEqual(sunny.previous,initial);
  assert.equal(result.nextDaylight,.1);
  assert.ok(result.lamp<scene.lamp);
  assert.ok(Math.abs(result.total-(-.7))<1e-12);
  assert.equal(neuronSceneChange(sunny.values,sunny.previous),'More daylight makes the lamp dimmer. The negative daylight weight lowers the total.');
  const dark=changeNeuronInput(sunny,1,result.nextDaylight);
  assert.ok(neuronScene(dark.values).lamp>result.lamp);
  assert.match(neuronSceneChange(dark.values,dark.previous),/Less daylight makes the lamp brighter/);
});

test('the scene respects the whole editable rule and describes reversed or ignored weights truthfully',()=>{
  for(const presence of [0,1])for(const daylight of [0,.1,.35,.5,.9,1])for(const w1 of [-3,0,3])for(const w2 of [-3,0,3])for(const bias of [-2,0,2]){
    const values:NeuronLightingValues=[presence,daylight,w1,w2,bias],copy=[...values],current=neuronScene(values);
    const state=changeNeuronInput(createNeuronInputState(values),1,current.nextDaylight),after=neuronScene(state.values);
    const expected=presence*w1+daylight*w2+bias;
    assert.ok(Math.abs(current.total-expected)<1e-12);
    assert.ok(Math.abs(current.lamp-1/(1+Math.exp(-expected)))<1e-12);
    assert.equal(current.presencePush,presence*w1);assert.equal(current.bias,bias);
    assert.deepEqual(values,copy);
    if(w2===0){assert.equal(after.lamp,current.lamp);assert.match(neuronSceneChange(state.values,state.previous),/stayed the same/);}
    else if(w2>0)assert.match(neuronSceneChange(state.values,state.previous),/positive daylight weight/);
    else assert.match(neuronSceneChange(state.values,state.previous),/negative daylight weight/);
  }
});

test('a signal pass remains in the four real calculation steps, including both endpoints',()=>{
  assert.equal(neuronSceneStep(-1),0);assert.equal(neuronSceneStep(0),0);
  assert.equal(neuronSceneStep(.24999),0);assert.equal(neuronSceneStep(.25),1);
  assert.equal(neuronSceneStep(.5),2);assert.equal(neuronSceneStep(.75),3);
  assert.equal(neuronSceneStep(1),3);assert.equal(neuronSceneStep(2),3);
});

test('fresh example instructions follow the actual next sunlight action',()=>{
  assert.match(neuronSceneChange(initial),/^Let in more daylight/);
  assert.match(neuronSceneChange([1,1,3,-3,0]),/^Make it darker outside/);
});
