import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,metrics,trainStep} from './model.ts';
import {changedExamples,exampleLoss} from './training-replay-model.ts';

test('replay ranks actual prediction movement without mutating checkpoints or labels',()=>{
  const data=dataset('xor','train',64),start=createNetwork(6);let latest=start;
  for(let i=0;i<800;i++)latest=trainStep(latest,data,.6);
  const original=JSON.stringify({start,latest,data}),changed=changedExamples(start,latest,data);
  assert.equal(changed.length,data.length);assert.equal(new Set(changed.map(p=>p.index)).size,data.length);
  for(let i=0;i<changed.length;i++){
    const row=changed[i];assert.equal(row.before,forward(start,row.point.x,row.point.y).p);assert.equal(row.after,forward(latest,row.point.x,row.point.y).p);
    assert.equal(row.towardAnswer,(row.after-row.before)*(row.point.label?1:-1));
    if(i)assert(Math.abs(changed[i-1].towardAnswer)>=Math.abs(row.towardAnswer));
    assert.equal(exampleLoss(latest,row.point),metrics(latest,[row.point]).loss);
  }
  assert.equal(JSON.stringify({start,latest,data}),original);
  assert.equal(exampleLoss(start,changed[0].point)>exampleLoss(latest,changed[0].point),true);
});
test('per-example error stays finite for saturated correct and incorrect scores',()=>{
  for(const logit of [-1000,1000])for(const label of [0,1]){
    const network={...createNetwork(2),v:[0,0],c:logit},point={x:0,y:0,label};
    assert(Number.isFinite(exampleLoss(network,point)));assert.equal(exampleLoss(network,point),metrics(network,[point]).loss);
  }
});
