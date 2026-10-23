import test from 'node:test';
import assert from 'node:assert/strict';
import {createAttentionTextModel,createAttentionTextTraining,trainAttentionTextChunk,AT_DATA} from './attention-text-model.ts';
import {sequenceForward} from './sequence-model.ts';
import {TEXT_FEATURE_DIM,TEXT_FEATURE_LATENTS,TEXT_FEATURE_LIMITS,TEXT_FEATURE_PARAMETERS,captureTextFeatureSnapshot,createTextFeatureDictionary,createTextFeatureRun,stepTextFeatureTraining,textFeatureForward,textFeatureGradient,textFeatureNormalize,textFeatureFitMetrics,textFeatureProbe,textFeatureReceipts,textFeatureInput,textFeatureOutputChange} from './text-feature-model.ts';

const close=(a:number,b:number,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} ≈ ${b}`);
function learnedSnapshot(){const state=createAttentionTextTraining();while(state.steps<400)trainAttentionTextChunk(state);return captureTextFeatureSnapshot(state.model,state.steps);}
const snapshot=learnedSnapshot();
function fit(updates=200){let run=createTextFeatureRun();while(run.steps<updates)run=stepTextFeatureTraining(run,snapshot,Math.min(10,updates-run.steps));return run;}

test('frozen language-model copy owns parameters and metadata; fitting uses unique input prefixes only',()=>{
  const source=createAttentionTextModel(),copied=captureTextFeatureSnapshot(source,0),weights=copied.model.weights.slice();
  assert.notEqual(copied.model.weights,source.weights);assert.notEqual(copied.model.index,source.index);assert.notEqual(copied.model.index.token,source.index.token);assert.notEqual(copied.model.config,source.config);
  source.weights.fill(0);assert.deepEqual(copied.model.weights,weights);
  assert.equal(copied.fit.length,38);assert.equal(copied.check.length,12);assert.equal(copied.overlap,12);
  const fitKeys=new Set(copied.fit.map(example=>example.key));assert.equal(fitKeys.size,copied.fit.length);
  assert.equal(new Set(copied.check.map(example=>example.key)).size,copied.check.length);
  assert.ok(copied.check.every(example=>!fitKeys.has(example.key)));
  assert.ok(copied.fit.every(example=>AT_DATA.training.some(row=>row.tokens.join(',')===example.key)));
  assert.ok(copied.check.every(example=>AT_DATA.heldout.some(row=>row.tokens.join(',')===example.key)));
  for(const example of [...copied.fit,...copied.check])assert.deepEqual(example.residual,Array.from(sequenceForward(copied.model,example.tokens).residual.slice(-12)));
  const normalized=copied.fit.map(example=>textFeatureNormalize(copied,example.residual));
  for(let k=0;k<12;k++)close(normalized.reduce((sum,row)=>sum+row[k],0)/normalized.length,0);
  close(normalized.flat().reduce((sum,x)=>sum+x*x,0)/(normalized.length*12),1);
});

test('every SAE parameter has the independently finite-differenced gradient of the stated objective',()=>{
  const dictionary=createTextFeatureDictionary(47),inputs=snapshot.fit.slice(0,7).map(example=>textFeatureNormalize(snapshot,example.residual)),epsilon=1e-6;
  for(const input of inputs)assert.ok(textFeatureForward(dictionary,input).pre.every(x=>Math.abs(x)>epsilon*5));
  const analytic=textFeatureGradient(dictionary,inputs);
  assert.equal(analytic.gradient.length,TEXT_FEATURE_PARAMETERS);
  for(let p=0;p<dictionary.length;p++){
    const original=dictionary[p];dictionary[p]=original+epsilon;const plus=textFeatureGradient(dictionary,inputs).loss;
    dictionary[p]=original-epsilon;const minus=textFeatureGradient(dictionary,inputs).loss;dictionary[p]=original;
    close(analytic.gradient[p],(plus-minus)/(2*epsilon),3e-8);
  }
});

test('bounded seeded fitting improves reconstruction and leaves model, old run and data untouched',()=>{
  const start=createTextFeatureRun(),before=start.dictionary.slice(),weights=snapshot.model.weights.slice(),data=JSON.stringify(snapshot.fit);
  const trained=fit(),again=fit(),initial=textFeatureFitMetrics(snapshot,start.dictionary),end=textFeatureFitMetrics(snapshot,trained.dictionary);
  assert.deepEqual(trained,again);assert.deepEqual(start.dictionary,before);assert.deepEqual(snapshot.model.weights,weights);assert.equal(JSON.stringify(snapshot.fit),data);
  assert.ok(end.loss<initial.loss*.1);assert.ok(end.mse<initial.mse*.01);assert.ok(end.mse>0);
  for(let j=0;j<TEXT_FEATURE_LATENTS;j++)close(Math.hypot(...trained.dictionary.slice(234+j*12,234+(j+1)*12)),1,1e-12);
  let run=createTextFeatureRun();assert.equal(stepTextFeatureTraining(run,snapshot,10,()=>true),run);
  for(const request of [0,-1,NaN,Infinity])assert.equal(stepTextFeatureTraining(run,snapshot,request),run);
  run=stepTextFeatureTraining(run,snapshot,1e9);assert.equal(run.steps,10);
  let calls=0;const cancelled=stepTextFeatureTraining(run,snapshot,10,()=>++calls>3);assert.equal(cancelled.steps,12);
  const nearCap={...trained,steps:TEXT_FEATURE_LIMITS.steps-2};const capped=stepTextFeatureTraining(nearCap,snapshot,1e6);assert.equal(capped.steps,1200);assert.equal(stepTextFeatureTraining(capped,snapshot),capped);
});

test('reconstruction and feature erasure pass through actual frozen patchResidual readouts',()=>{
  const trained=fit(),example=snapshot.check.find(row=>row.tokens.length===7)!,weights=snapshot.model.weights.slice();
  const f=textFeatureForward(trained.dictionary,textFeatureNormalize(snapshot,example.residual)),feature=f.strengths.indexOf(Math.max(...f.strengths));
  assert.ok(f.strengths[feature]>0);
  const probe=textFeatureProbe(snapshot,trained.dictionary,example.tokens,feature,.65),row=example.tokens.length-1;
  assert.deepEqual(probe.rebuild.final,sequenceForward(snapshot.model,example.tokens,{patchResidual:{layer:1,row,vector:probe.reconstructed}}).final);
  assert.deepEqual(probe.removed.final,sequenceForward(snapshot.model,example.tokens,{patchResidual:{layer:1,row,vector:probe.erased}}).final);
  assert.ok(probe.erasureChange.tv>1e-8,'a nonzero selected piece has an actual output effect in this fixture');
  for(const trace of [probe.original,probe.rebuild,probe.removed]){close(trace.final.reduce((sum,p)=>sum+p,0),1,1e-12);assert.ok(trace.final.every(p=>p>=0&&p<=1));}
  for(let k=0;k<TEXT_FEATURE_DIM;k++){
    close(probe.reconstructed[k]+probe.error[k],probe.residual[k],1e-12);
    close((probe.reconstructed[k]-.65*probe.contribution[k])+probe.error[k],probe.erased[k],1e-12);
    close(probe.removed.residual[row*12+k],probe.erased[k],1e-12);
  }
  for(let token=0;token<snapshot.model.config.vocab;token++){
    const contribution=probe.contribution.reduce((sum,value,k)=>sum+.65*value*snapshot.model.weights[snapshot.model.index.readout.offset+k*12+token],0);
    close(probe.original.logits[row*12+token]-probe.removed.logits[row*12+token],contribution,1e-10);
  }
  assert.deepEqual(snapshot.model.weights,weights);
  const zero=textFeatureProbe(snapshot,trained.dictionary,example.tokens,feature,0);
  assert.deepEqual(zero.removed.final,zero.original.final);assert.deepEqual(zero.erased,zero.residual);assert.equal(zero.erasureChange.kl,0);assert.equal(zero.erasureChange.tv,0);
  const quiet=trained.dictionary.slice();for(let k=0;k<12;k++)quiet[feature*12+k]=0;quiet[216+feature]=-1;
  const inactive=textFeatureProbe(snapshot,quiet,example.tokens,feature,1);assert.equal(inactive.activation,0);assert.deepEqual(inactive.removed.final,inactive.original.final);
});

test('receipts are actual fitted-prefix activations; captured examples are not semantic answer keys',()=>{
  const run=fit(),feature=4,receipts=textFeatureReceipts(snapshot,run.dictionary,feature);
  assert.equal(receipts.length,snapshot.fit.length);
  for(let i=0;i<receipts.length;i++){
    const row=receipts[i];assert.equal(row.example.split,'fit');close(row.activation,textFeatureForward(run.dictionary,textFeatureNormalize(snapshot,row.example.residual)).strengths[feature]);
    if(i)assert.ok(receipts[i-1].activation>=row.activation);
  }
  assert.equal(textFeatureInput(snapshot,snapshot.check[0].tokens),snapshot.check[0]);
  const custom=textFeatureInput(snapshot,[0,4,3]);assert.equal(custom.text,'bird key');assert.equal(custom.split,'new');assert.deepEqual(custom.residual,Array.from(sequenceForward(snapshot.model,custom.tokens).residual.slice(-12)));
  assert.deepEqual(textFeatureOutputChange(sequenceForward(snapshot.model,[0,4]),sequenceForward(snapshot.model,[0,4])),{kl:0,tv:0});
});

test('invalid model shapes, finite values, selected pieces, strengths and batches fail explicitly',()=>{
  assert.throws(()=>captureTextFeatureSnapshot({...createAttentionTextModel(),config:{...createAttentionTextModel().config,dim:2}},0));
  assert.throws(()=>captureTextFeatureSnapshot(createAttentionTextModel(),-1));
  const corrupt=createAttentionTextModel();corrupt.weights[0]=NaN;assert.throws(()=>captureTextFeatureSnapshot(corrupt,0));
  for(const feature of [-1,18,1.5])assert.throws(()=>textFeatureProbe(snapshot,createTextFeatureDictionary(),[0,3],feature));
  for(const strength of [-.1,1.1,NaN])assert.throws(()=>textFeatureProbe(snapshot,createTextFeatureDictionary(),[0,3],0,strength));
  assert.throws(()=>textFeatureGradient(createTextFeatureDictionary(),[]));
  assert.throws(()=>textFeatureForward(createTextFeatureDictionary(),[1]));
});
