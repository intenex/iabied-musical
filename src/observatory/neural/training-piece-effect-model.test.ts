import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,sigmoid,trainStep} from './model.ts';
import {trainingPieceEffect} from './training-piece-effect-model.ts';

test('omission removes exactly one contribution across trained, straight and saved networks',()=>{
  const data=dataset('xor','train');
  for(const linear of [false,true])for(const width of [2,4,6]){
    let network=createNetwork(width,21,linear);
    const checkpoints=[network];
    for(let step=1;step<=800;step++){network=trainStep(network,data,.6);if([1,100,800].includes(step))checkpoints.push(network);}
    for(const saved of checkpoints)for(let piece=0;piece<width;piece++)for(const [x,y] of [[.5,.5],[-1,1],[0,0],[.34,-.67]]){
      const original=JSON.stringify(saved),effect=trainingPieceEffect(saved,data,x,y,piece),expected=forward(saved,x,y);
      assert.equal(effect.complete.p,expected.p);
      assert(Math.abs(effect.without.logit-(expected.logit-expected.h[piece]*saved.v[piece]))<1e-12);
      assert(Math.abs(effect.without.p-sigmoid(expected.logit-effect.contribution))<1e-12);
      assert.deepEqual(effect.without.z,expected.z,'hidden sums stay identical');
      assert.deepEqual(effect.without.h,expected.h.map((h,j)=>j===piece?0:h),'other routes stay identical');
      assert.equal(effect.difference,effect.without.p-effect.complete.p);
      assert.equal(effect.completeAccuracy,data.filter(p=>Number(forward(saved,p.x,p.y).p>=.5)===p.label).length/data.length);
      const disconnected={...saved,v:saved.v.map((v,j)=>j===piece?0:v)};
      assert.equal(effect.withoutAccuracy,data.filter(p=>Number(forward(disconnected,p.x,p.y).p>=.5)===p.label).length/data.length);
      assert.equal(JSON.stringify(saved),original,'comparison cannot mutate current or replay weights');
    }
  }
});
