import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,forward,trainStep,type Network} from './model.ts';
import {type GeneralizationRun} from './generalization-comparison-model.ts';
import {parcelRepairComparison,prepareParcelRepair} from './generalization-parcel-repair-model.ts';

function train(diverse:boolean,rates:number[],width=4,linear=false):GeneralizationRun{
  let network=createNetwork(width,21,linear);
  for(const rate of rates)network=trainStep(network,dataset('shortcut','train',64,diverse),rate);
  return {network,diverse,step:rates.length,rates};
}
const held=dataset('shortcut','test',96);
const accuracy=(network:Network)=>held.filter(point=>Number(forward(network,point.x,point.y).p>=.5)===point.label).length/held.length;

test('repair keeps exact inputs and immutable earlier evidence while replaying the complete real schedule',()=>{
  const rates=[...Array<number>(73).fill(.4),...Array<number>(27).fill(.15)],before=train(false,rates),point:[number,number]=[.30000000000000004,-.812345678901];
  const input=JSON.stringify({before,point}),{receipt,current}=prepareParcelRepair(before,point);
  assert.equal(JSON.stringify({before,point}),input);
  assert.deepEqual(receipt.point,point);assert.notEqual(receipt.point,point);assert.ok(Object.isFrozen(receipt.point));
  assert.deepEqual(current.network,train(true,rates).network);assert.deepEqual(current.rates,rates);
  assert.ok(Object.isFrozen(receipt.earlier.network));
  point[0]=.9;before.network.w[0][0]=100;before.rates[0]=.99;
  assert.equal(receipt.point[0],.30000000000000004);assert.equal(receipt.earlier.rates[0],.4);
  const comparison=parcelRepairComparison(receipt,current,held);
  assert.equal(comparison.matched,true);
  assert.equal(comparison.before.original.weightKg,comparison.after.original.weightKg);
  assert.equal(comparison.before.original.widthCm,comparison.after.original.widthCm);
  assert.equal(comparison.before.resized.widthCm,comparison.after.resized.widthCm);
  assert.equal(comparison.earlier.held.accuracy,accuracy(receipt.earlier.network));
  assert.equal(comparison.current.held.accuracy,accuracy(current.network));
});

test('the actual biased shortcut can improve on this retained pair without using held-out gradients',()=>{
  const {receipt,current}=prepareParcelRepair(train(false,Array<number>(100).fill(.4)),[.3,-.8]);
  const result=parcelRepairComparison(receipt,current,held);
  assert.equal(result.beforeCorrect,1);assert.equal(result.afterCorrect,2);assert.equal(result.outcome,'improved');
  assert.ok(result.current.held.accuracy>result.earlier.held.accuracy);
  const changedHeld=held.map(point=>({...point,label:1-point.label}));
  assert.equal(parcelRepairComparison(receipt,current,changedHeld).after.original.score,result.after.original.score);
  assert.equal(parcelRepairComparison(receipt,current,changedHeld).current.held.accuracy,1-result.current.held.accuracy);
});

test('unchanged, worse, changed-but-same-count, cutoff and coincident-box outcomes remain explicit',()=>{
  const {receipt,current}=prepareParcelRepair(train(false,[.4]),[.3,-.8]);
  assert.equal(parcelRepairComparison(receipt,{...current,network:receipt.earlier.network},held).outcome,'unchanged');
  const network=(v:number,c:number):Network=>({w:[[0,1]],b:[0],v:[v],c,linear:false});
  const earlier={network:network(10,0),diverse:false,step:1,rates:[.4]};
  const fixture={earlier,point:[.3,-.8] as const};
  assert.equal(parcelRepairComparison(fixture,{...earlier,diverse:true,network:network(-10,0)},held).outcome,'same-count');
  const good={...fixture,earlier:{...earlier,network:network(0,2)}};
  assert.equal(parcelRepairComparison(good,{...earlier,diverse:true,network:network(0,-2)},held).outcome,'worse');
  assert.equal(parcelRepairComparison({...fixture,point:[0,-.8]},current,held).outcome,'cutoff');
  assert.equal(parcelRepairComparison({...fixture,point:[.3,0]},current,held).before.sameBox,true);
});

test('extra training, a changed rate history, or another setup cannot claim a controlled comparison',()=>{
  const {receipt,current}=prepareParcelRepair(train(false,[.4,.2]),[.3,-.8]);
  for(const changed of [train(true,[.4,.2,.4]),train(true,[.2,.4]),train(true,[.4,.2],6),train(true,[.4,.2],4,true),{...current,diverse:false}])assert.equal(parcelRepairComparison(receipt,changed,held).matched,false);
});

test('repair rejects incomplete and unbounded receipts and a diverse baseline',()=>{
  const run=train(false,[.4]);
  for(const invalid of [{...run,step:0,rates:[]},{...run,rates:[]},{...run,step:1001,rates:Array<number>(1001).fill(.4)},{...run,rates:[NaN]},{...run,diverse:true}])assert.throws(()=>prepareParcelRepair(invalid,[.3,-.8]));
});
