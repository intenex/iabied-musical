import assert from 'node:assert/strict';
import test from 'node:test';
import {forward} from './model.ts';
import {cornerNetwork,cornerResults,dividingNetwork,FOUR_CORNERS} from './network-shape-model.ts';

test('the exact existing four-corner weights separate all four target points',()=>{
  assert.deepEqual(cornerNetwork(),FOUR_CORNERS);
  for(const corner of cornerResults(cornerNetwork()))assert.equal(Number(corner.p>=.5),corner.target);
});
test('removing the hidden bends cancels every input, not just the target corners',()=>{
  const network=cornerNetwork(true);
  for(const [x,y] of [[-1,-1],[1,1],[-.27,.83],[.12,-.94],[0,0]]){
    const result=forward(network,x,y);
    assert.ok(Math.abs(result.logit+15)<1e-12);
    assert.ok(result.p<.000001);
  }
  assert.deepEqual(cornerResults(network).map(c=>Number(c.p>=.5)),[0,0,0,0]);
});
test('the turn-and-slide boundary is the zero of the actual neuron sum',()=>{
  for(const angle of [0,23,90,178,240,359]){
    const radians=angle*Math.PI/180,offset=.17,network=dividingNetwork(angle,offset);
    const x=offset*Math.cos(radians),y=offset*Math.sin(radians);
    assert.ok(Math.abs(forward(network,x,y).p-.5)<1e-12);
    for(const shift of [-.1,.1])assert.equal(forward(network,x+shift*Math.cos(radians),y+shift*Math.sin(radians)).p>.5,shift>0);
  }
});
