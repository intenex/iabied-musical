import test from 'node:test';
import assert from 'node:assert/strict';
import {transformerTrace} from './model.ts';
import {transformerNeuronTest} from './transformer-neuron-test-model.ts';

const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-12,`${actual} != ${expected}`);

test('unchanged comparison matches every existing transformer setting exactly',()=>{
  for(const query of [[4,0],[0,4]])for(let a=0;a<=40;a++)for(let m=0;m<=40;m++)for(const residual of [true,false]){
    const trace=transformerTrace(query,a*.05,m*.05,residual);
    for(const unit of [0,1]){
      const result=transformerNeuronTest(trace.mixed,m*.05,unit);
      assert.deepEqual(result.original.write,trace.mlp);
      assert.deepEqual(result.original.final,trace.final);
      assert.deepEqual(result.original.logits,trace.logits);
      assert.deepEqual(result.original.probs,trace.probs);
    }
  }
});

test('zeroing one activation preserves its peer, input and the original residual path',()=>{
  const input=[1,1],snapshot=[...input],gain=1.3;
  // Independently calculate both positive hidden values: h1=.7, h2=.5.
  for(const unit of [0,1]){
    const result=transformerNeuronTest(input,gain,unit),h=unit===0?[0,.5]:[.7,0];
    const write=[(.35*h[0]-.2*h[1])*gain,(-.1*h[0]+.6*h[1])*gain];
    assert.deepEqual(result.hidden,h);
    assert.deepEqual(result.removed.write,write);
    assert.deepEqual(result.removed.final,[input[0]+write[0],input[1]+write[1]]);
    result.contribution.forEach((value,k)=>close(result.original.write[k]-result.removed.write[k],value));
    assert.deepEqual(input,snapshot);
    close(result.removed.probs.reduce((sum,value)=>sum+value,0),1);
    close(result.delta.reduce((sum,value)=>sum+value,0),0);
  }
});

test('inactive-neuron and zero-gain controls have exactly no output effect',()=>{
  const trace=transformerTrace([4,0]);
  const inactive=transformerNeuronTest(trace.mixed,1,1);
  assert.equal(inactive.activation,0);
  assert.deepEqual(inactive.original,inactive.removed);
  assert.deepEqual(inactive.delta,[0,0,0,0]);
  const blocked=transformerNeuronTest([1,1],0,0);
  assert.ok(blocked.activation>0);
  blocked.original.write.forEach((value,index)=>close(value,blocked.removed.write[index]));
  assert.deepEqual(blocked.original.final,blocked.removed.final);
  assert.deepEqual(blocked.original.probs,blocked.removed.probs);
});

test('removing an active neuron redistributes probability rather than subtracting a causal share',()=>{
  const object=transformerTrace([4,0]),active=transformerNeuronTest(object.mixed,1,0);
  assert.ok(active.delta[0]<0); // h1 supports opens in this context.
  assert.ok(active.delta[2]>0); // Removing it raises blue through the changed readout and softmax.
  const color=transformerTrace([0,4]),other=transformerNeuronTest(color.mixed,1,1);
  assert.ok(other.activation>0);
  assert.ok(other.delta[2]<0);
  assert.ok(other.delta.some(value=>value>0));
});

test('invalid intervention requests are rejected',()=>{
  for(const unit of [-1,2,.5,NaN])assert.throws(()=>transformerNeuronTest([0,0],1,unit),RangeError);
  assert.throws(()=>transformerNeuronTest([0],1,0),RangeError);
  assert.throws(()=>transformerNeuronTest([0,NaN],1,0),RangeError);
  assert.throws(()=>transformerNeuronTest([0,0],Infinity,0),RangeError);
});
