import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,trainStep} from './model.ts';
import {trainingFlow} from './training-flow-model.ts';

test('every displayed route reconstructs the real prediction at seeded and trained weights',()=>{
  for(const linear of [false,true])for(const width of [2,4,6]){
    let network=createNetwork(width,21,linear);const data=dataset('xor','train',64);
    for(let step=0;step<=400;step++){
      if(step===0||step===100||step===400)for(const [x,y] of [[.5,.5],[-1,1],[0,0],[.34,-.67]]){
        const t=trainingFlow(network,x,y),f=forward(network,x,y),before=JSON.stringify(network);
        for(const p of t.pieces){assert.ok(Math.abs(p.weighted[0]+p.weighted[1]+p.bias-p.z)<1e-12);assert.equal(p.activation,linear?p.z:Math.tanh(p.z));assert.equal(p.contribution,p.activation*p.outgoing);}
        assert.ok(Math.abs(t.pieces.reduce((sum,p)=>sum+p.contribution,t.offset)-f.logit)<1e-12);assert.equal(t.p,f.p);assert.equal(JSON.stringify(network),before);
      }
      network=trainStep(network,data,.6);
    }
  }
});
test('trace arrays cannot mutate saved replay weights',()=>{
  const n=createNetwork(6),saved=JSON.stringify(n),t=trainingFlow(n,.5,-.5);t.pieces[0].weights[0]=1e9;assert.equal(JSON.stringify(n),saved);
});
