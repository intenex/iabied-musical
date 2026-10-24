import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,metrics,trainStep,type Network} from './model.ts';
import {trainingExampleTradeoff} from './training-example-tradeoff-model.ts';

test('every example uses the exact training objective and their mean reconciles with the full batch',()=>{
  for(const task of ['xor','line','shortcut'] as const)for(const width of [2,4,6])for(const linear of [false,true]){
    const data=dataset(task,'train',64);let before=createNetwork(width,21,linear);
    for(const checkpoint of [0,40,400]){
      for(let i=0;i<checkpoint;i++)before=trainStep(before,data,.6);
      const snapshot=JSON.stringify({before,data}),after=trainStep(before,data,.6),afterSnapshot=JSON.stringify(after);
      const result=trainingExampleTradeoff(before,after,data);
      assert.equal(result.beforeLoss,metrics(before,data).loss);assert.equal(result.afterLoss,metrics(after,data).loss);
      assert.ok(Math.abs(result.examples.reduce((sum,row)=>sum+row.difference,0)/data.length-result.difference)<1e-13);
      assert.equal(result.lower+result.higher+result.same,data.length);
      for(const [index,row] of result.examples.entries()){
        assert.equal(row.index,index);assert.equal(row.dot,data[index]);
        assert.equal(row.beforeScore,forward(before,data[index].x,data[index].y).p);
        assert.equal(row.afterScore,forward(after,data[index].x,data[index].y).p);
        assert.equal(row.beforeLoss,metrics(before,[data[index]]).loss);assert.equal(row.afterLoss,metrics(after,[data[index]]).loss);
        assert.ok(Number.isFinite(row.difference));assert.ok(Math.abs(row.difference)<=result.extent);
      }
      assert.equal(JSON.stringify({before,data}),snapshot);assert.equal(JSON.stringify(after),afterSnapshot);
    }
  }
});

test('the default real update lowers mean XOR loss while worsening 26 of the 64 training examples',()=>{
  const before=createNetwork(6),data=dataset('xor','train',64),after=trainStep(before,data,.6),result=trainingExampleTradeoff(before,after,data);
  assert.ok(result.afterLoss<result.beforeLoss);assert.equal(result.lower,38);assert.equal(result.higher,26);assert.equal(result.same,0);
  assert.ok(Math.abs(result.difference-(-.017539269404405866))<1e-14);
});

test('identity and tiny changes are counted with the declared numerical tolerance, not rounded scores',()=>{
  const data=dataset('xor','train',64),before=createNetwork(6),same=trainingExampleTradeoff(before,before,data);
  assert.equal(same.lower,0);assert.equal(same.higher,0);assert.equal(same.same,64);assert.equal(same.difference,0);
  const tiny=trainingExampleTradeoff(before,trainStep(before,data,1e-15),data);
  assert.equal(tiny.same,64);assert.ok(tiny.examples.every(row=>Math.abs(row.difference)<=1e-12));
  const small=trainingExampleTradeoff(before,trainStep(before,data,1e-7),data);
  assert.ok(small.lower>0&&small.higher>0);assert.ok(small.examples.every(row=>Math.abs(row.difference)<.000005));
});

test('stable cross-entropy stays finite when displayed sigmoid scores saturate',()=>{
  const before:Network={w:[],b:[],v:[],c:1000,linear:false},after={...before,c:-1000};
  const data=[{x:0,y:0,label:0},{x:0,y:0,label:1}],result=trainingExampleTradeoff(before,after,data);
  assert.equal(result.beforeLoss,500);assert.equal(result.afterLoss,500);assert.equal(result.difference,0);
  assert.equal(result.higher,1);assert.equal(result.lower,1);assert.equal(result.same,0);
  assert.deepEqual(result.examples.map(row=>row.difference),[-1000,1000]);
});
