import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,forward,metrics,trainStep} from './model.ts';
import {parcelDeliveryRoute,parcelHeavyScoreLabel,parcelInputs,parcelLane,parcelMeasurements,parcelReadout,parcelSampleIndex,parcelWeightLabel} from './generalization-parcels-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);

test('parcel units retain every original training and held-out input and the exact rule',()=>{
  for(const points of [dataset('shortcut','train'),dataset('shortcut','train',64,true),dataset('shortcut','test',96)])for(const point of points){
    const reading=parcelMeasurements([point.x,point.y]),input=parcelInputs(reading.weightKg,reading.widthCm);
    near(input[0],point.x);near(input[1],point.y);assert.equal(reading.rule,point.label);
    assert.equal(reading.weightKg>5,Boolean(point.label));assert.ok(reading.widthCm>=10&&reading.widthCm<=50);
  }
  assert.deepEqual(parcelInputs(1,10),[-1,-1]);assert.deepEqual(parcelInputs(9,50),[1,1]);
});

test('the cutoff agrees with the shared probe including keyboard residue and close rounded weights',()=>{
  for(const x of [0,Number.EPSILON,-Number.EPSILON,9e-13,-9e-13]){
    const reading=parcelMeasurements([x,.8]);
    assert.equal(reading.rule,null);assert.equal(parcelWeightLabel(reading.weightKg,reading.rule),'5 kg');
  }
  assert.equal(parcelMeasurements([1e-11,0]).rule,1);assert.equal(parcelMeasurements([-1e-11,0]).rule,0);
  assert.equal(parcelLane(null),'At the 5 kg cutoff');assert.equal(parcelWeightLabel(5),'5 kg');
  assert.equal(parcelWeightLabel(5.00001),'Just over 5 kg');assert.equal(parcelWeightLabel(4.99999),'Just under 5 kg');
});

test('rounded heavy-lane scores do not contradict the real decision threshold',()=>{
  const read=parcelReadout(createNetwork(4,21),[-.2,-.3]).original;
  assert.ok(read.score<.5);assert.equal(read.decision,0);
  assert.equal((read.score*100).toFixed(1),'50.0');assert.equal(parcelHeavyScoreLabel(read.score),'Just under 50%');
  assert.equal(parcelHeavyScoreLabel(.50001),'Just over 50%');assert.equal(parcelHeavyScoreLabel(.5),'50.0%');
  assert.equal(parcelHeavyScoreLabel(.125),'12.5%');assert.equal(parcelHeavyScoreLabel(.875),'87.5%');
});

test('parcel motion follows the drawn cubic to the selected lane and stays finite',()=>{
  for(const decision of [0,1]){
    const destination=decision?243:77,start=parcelDeliveryRoute(decision,0),middle=parcelDeliveryRoute(decision,.5),end=parcelDeliveryRoute(decision,1);
    assert.equal(start.path,`M160 83C160 137 ${destination} 137 ${destination} 193`);
    assert.equal(start.x,160);assert.equal(start.bottom,83);assert.equal(end.x,destination);assert.equal(end.bottom,193);
    near(middle.x,(160+destination)/2);near(middle.bottom,(83+3*137+3*137+193)/8);
    let previous=83;
    for(let step=0;step<=100;step++){
      const route=parcelDeliveryRoute(decision,step/100);
      assert.equal(route.path,start.path);assert.ok(Number.isFinite(route.x)&&Number.isFinite(route.bottom));
      assert.ok(route.x>=Math.min(160,destination)&&route.x<=Math.max(160,destination));
      assert.ok(route.bottom>=previous&&route.bottom<=193);previous=route.bottom;
      near(route.x+parcelDeliveryRoute(1-decision,step/100).x,320);
    }
    assert.deepEqual(parcelDeliveryRoute(decision,-1),start);assert.deepEqual(parcelDeliveryRoute(decision,2),end);
  }
});

test('a resized parcel preserves its weight and rule and reads the actual fixed network twice',()=>{
  for(const linear of [false,true])for(const width of [2,4,6])for(const point of [[-.3,-.8],[.3,.8],[0,.4],[.7,0]] as [number,number][]){
    const network=createNetwork(width,21,linear),before=JSON.stringify(network),read=parcelReadout(network,point);
    assert.equal(read.original.weightKg,read.resized.weightKg);assert.equal(read.original.rule,read.resized.rule);
    assert.equal(read.original.widthCm+read.resized.widthCm,60);
    assert.equal(read.original.score,forward(network,...point).p);assert.equal(read.resized.score,forward(network,point[0],-point[1]).p);
    assert.equal(read.original.decision,Number(read.original.score>=.5));assert.equal(read.resized.decision,Number(read.resized.score>=.5));
    assert.equal(read.sameBox,point[1]===0);assert.equal(JSON.stringify(network),before);
  }
});

test('record selection is exact and does not turn a custom or resized input into a held-out record',()=>{
  const held=dataset('shortcut','test',96),before=JSON.stringify(held);
  held.forEach((point,index)=>assert.equal(parcelSampleIndex(held,[point.x,point.y]),index));
  assert.equal(parcelSampleIndex(held,[held[0].x,held[0].y+1e-9]),-1);
  assert.equal(parcelSampleIndex(held,[held[0].x,-held[0].y]),-1);assert.equal(JSON.stringify(held),before);
});

test('the same parcel exposes the actual shortcut after identical training without using held-out gradients',()=>{
  const biased=dataset('shortcut','train'),varied=dataset('shortcut','train',64,true),held=dataset('shortcut','test',96),snapshot=JSON.stringify({biased,varied,held});
  let first=createNetwork(4,21),second=createNetwork(4,21);
  for(let i=0;i<100;i++){first=trainStep(first,biased,.4);second=trainStep(second,varied,.4);}
  const a=parcelReadout(first,[.3,.8]),b=parcelReadout(second,[.3,.8]);
  assert.equal(a.original.weightKg,6.2);assert.equal(a.original.widthCm,46);assert.equal(a.resized.widthCm,14);
  assert.equal(a.original.decision,1);assert.equal(a.resized.decision,0);assert.equal(b.original.decision,1);assert.equal(b.resized.decision,1);
  assert.equal(metrics(first,biased).accuracy,1);assert.equal(metrics(second,varied).accuracy,1);
  assert.ok(metrics(second,held).accuracy>metrics(first,held).accuracy);
  assert.equal(JSON.stringify({biased,varied,held}),snapshot);
});
