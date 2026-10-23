import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,forward,metrics,trainStep,type Network} from './model.ts';
import {LOSS_PREVIEW_MIN,LOSS_PREVIEW_MAX,PREDICTION_LOSS_AXIS,PREDICTION_LOSS_CURVE,predictionLoss,predictionLossMarker,previewPredictionLoss} from './prediction-loss-model.ts';
const close=(actual:number,expected:number,tolerance=1e-10)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);

test('saved loss matches real classifier metrics before and after actual training without mutation',()=>{
  const data=dataset('xor','train'),savedData=structuredClone(data);let network=createNetwork(6);
  for(const updates of [0,40,800]){
    if(updates)for(let step=0;step<updates;step++)network=trainStep(network,data,.6);
    const saved=structuredClone(network),costs=data.map(dot=>predictionLoss(forward(network,dot.x,dot.y).logit,dot.label));
    assert.equal(costs.reduce((sum,value)=>sum+value.loss,0)/data.length,metrics(network,data).loss);
    assert.deepEqual(network,saved);assert.deepEqual(data,savedData);
  }
});

test('both labels use probability assigned to their answer and recover the natural log cost',()=>{
  for(const label of [0,1])for(const q of [LOSS_PREVIEW_MIN,.01,.25,.5,.51,.99,LOSS_PREVIEW_MAX]){
    const preview=previewPredictionLoss(q,label);
    close(preview.targetProbability,q);close(preview.loss,-Math.log(q));
    close(preview.probability,label?q:1-q);
  }
  close(previewPredictionLoss(.01,1).loss-previewPredictionLoss(.02,1).loss,Math.log(2));
  assert.equal(previewPredictionLoss(.51,1).correct,true);
  assert.equal(previewPredictionLoss(.99,1).correct,true);
  assert.ok(previewPredictionLoss(.51,1).loss>previewPredictionLoss(.99,1).loss);
  assert.equal(previewPredictionLoss(.01,0).correct,false);
  assert.equal(previewPredictionLoss(.01,1).correct,false);
  assert.equal(previewPredictionLoss(.5,0).correct,false);
  assert.equal(previewPredictionLoss(.5,1).correct,true);
});

test('p minus label is the raw-sum derivative, distinct from the probability-chart derivative',()=>{
  for(const label of [0,1])for(const logit of [-5,-1,0,1,5]){
    const value=predictionLoss(logit,label),epsilon=1e-5;
    const finite=(predictionLoss(logit+epsilon,label).loss-predictionLoss(logit-epsilon,label).loss)/(2*epsilon);
    close(value.logitSlope,finite,1e-8);
  }
  const q=.25,epsilon=1e-6;
  const probabilitySlope=(previewPredictionLoss(q+epsilon,1).loss-previewPredictionLoss(q-epsilon,1).loss)/(2*epsilon);
  close(probabilitySlope,-1/q,1e-8);
  assert.notEqual(probabilitySlope,previewPredictionLoss(q,1).logitSlope);
});

test('extreme finite raw sums retain finite exact loss instead of deriving loss from rounded probability',()=>{
  for(const label of [0,1])for(const sign of [-1,1]){
    const logit=sign*1000,value=predictionLoss(logit,label);
    const network:Network={w:[[0,0]],b:[0],v:[0],c:logit,linear:false};
    assert.equal(value.loss,metrics(network,[{x:0,y:0,label}]).loss);
    assert.ok(Number.isFinite(value.loss));
    assert.equal(value.loss,sign===(label===1?1:-1)?0:1000);
  }
  const saturated=predictionLoss(40,1);
  assert.equal(saturated.probability,1);assert.ok(saturated.loss>0);
  assert.equal(predictionLoss(-40,1).targetProbability>0,true);
  assert.equal(predictionLoss(40,0).loss,40);
});

test('fixed chart window marks overflow explicitly and never assigns finite loss to probability zero',()=>{
  assert.equal(PREDICTION_LOSS_CURVE[0].loss,PREDICTION_LOSS_AXIS);
  assert.ok(PREDICTION_LOSS_CURVE[0].targetProbability>0);
  assert.equal(PREDICTION_LOSS_CURVE.at(-1)!.targetProbability,1);
  assert.equal(PREDICTION_LOSS_CURVE.at(-1)!.loss,0);
  for(const point of PREDICTION_LOSS_CURVE)close(point.loss,-Math.log(point.targetProbability));
  const overflow=predictionLossMarker(predictionLoss(-1000,1));
  assert.equal(overflow.overflow,true);assert.equal(overflow.y,0);assert.equal(overflow.x,0);
  for(const label of [0,1])for(const q of [LOSS_PREVIEW_MIN,.5,LOSS_PREVIEW_MAX]){
    const value=previewPredictionLoss(q,label),marker=predictionLossMarker(value);
    assert.equal(marker.overflow,false);close(marker.x,q*100);close(marker.y,100-value.loss/PREDICTION_LOSS_AXIS*100);
    assert.ok(marker.y>=0&&marker.y<=100);
  }
});

test('invalid probabilities, labels and nonfinite raw sums are rejected',()=>{
  for(const q of [0,1,-1,NaN,Infinity])assert.throws(()=>previewPredictionLoss(q,1));
  for(const z of [NaN,Infinity,-Infinity])assert.throws(()=>predictionLoss(z,1));
  for(const label of [-1,.5,2,NaN])assert.throws(()=>predictionLoss(0,label));
});
