import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,forward,trainStep,type Network} from './model.ts';
import {parcelMechanismTrace} from './parcel-mechanism-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-11,`${a} != ${b}`);
function learned(width=4,linear=false){let network=createNetwork(width,21,linear);for(let i=0;i<100;i++)network=trainStep(network,dataset('shortcut','train'),.4);return network;}

test('the exact same trained sorter reads two supplied widths, with every real route and bias included',()=>{
  for(const width of [2,4,6])for(const linear of [false,true])for(const point of [[.3,.8],[-.3,-.7],[.317,.8123],[0,.4]] as [number,number][]){
    const network=learned(width,linear),snapshot=JSON.stringify(network),trace=parcelMechanismTrace(network,point);
    assert.deepEqual(trace.inputs,[point,[point[0],-point[1]]]);
    assert.equal(trace.runs[0].reading.weightKg,trace.runs[1].reading.weightKg);assert.equal(trace.runs[0].reading.rule,trace.runs[1].reading.rule);
    assert.equal(trace.ablated,-1);assert.equal(trace.routes.length,width);assert.equal(trace.outputBias,network.c);
    trace.runs.forEach((run,index)=>{
      assert.deepEqual(run.calculation,forward(network,...trace.inputs[index]));
      near(run.contributions.reduce((sum,part)=>sum+part,trace.outputBias),run.calculation.logit);
      assert.equal(run.decision,Number(run.calculation.p>=.5));
    });
    trace.routes.forEach(route=>near(route.deltaContribution,(route.after-route.before)*route.weight));
    near(trace.sumDelta,trace.deltaLogit);assert.equal(JSON.stringify(network),snapshot);
  }
});

test('temporary activation replacement equals direct forward ablation and retains all other routes',()=>{
  const network=learned(),point:[number,number]=[.3,.8],snapshot=JSON.stringify({network,point}),ordinary=parcelMechanismTrace(network,point);
  for(let unit=0;unit<network.w.length;unit++){
    const trace=parcelMechanismTrace(network,point,unit);
    assert.equal(trace.ablated,unit);assert.equal(trace.routes[unit].before,0);assert.equal(trace.routes[unit].after,0);assert.equal(trace.routes[unit].deltaContribution,0);
    trace.runs.forEach((run,index)=>{
      assert.deepEqual(run.calculation,forward(network,...trace.inputs[index],unit));
      assert.deepEqual(run.ordinary,ordinary.runs[index].ordinary);
      assert.equal(run.reading.rule,ordinary.runs[index].reading.rule);
      run.contributions.forEach((part,j)=>{if(j===unit)near(part,0);else assert.equal(part,ordinary.runs[index].contributions[j]);});
    });
    near(trace.sumDelta,trace.deltaLogit);assert.equal(trace.outputBias,ordinary.outputBias);
  }
  assert.equal(JSON.stringify({network,point}),snapshot);
  assert.deepEqual(parcelMechanismTrace(network,point),ordinary);
});

test('trace snapshots own deep-frozen copies and do not freeze or mutate live learner state',()=>{
  const network=learned(),point:[number,number]=[.3,.8],trace=parcelMechanismTrace(network,point),snapshot=JSON.stringify(trace);
  assert.ok(Object.isFrozen(trace));assert.ok(Object.isFrozen(trace.network.w[0]));assert.ok(Object.isFrozen(trace.runs[0].calculation.h));assert.ok(Object.isFrozen(trace.inputs[0]));
  assert.equal(Object.isFrozen(network),false);assert.equal(Object.isFrozen(network.w[0]),false);
  network.w[0][0]+=3;network.v[1]-=2;point[0]=-.5;
  assert.equal(JSON.stringify(trace),snapshot);
});

test('zero width mirror, rule cutoff, zero outgoing weights and cancelling routes remain honest',()=>{
  const network:Network={w:[[1,0],[1,0],[0,1]],b:[0,0,0],v:[1,-1,0],c:.25,linear:false};
  for(const point of [[0,.8],[Number.EPSILON,.4],[.3,0],[.3,.8]] as [number,number][]){
    const trace=parcelMechanismTrace(network,point);
    assert.equal(trace.deltaLogit,0);assert.equal(trace.sumDelta,0);assert.equal(trace.changedLanes,0);
    if(Math.abs(point[0])<1e-12)assert.equal(trace.runs[0].reading.rule,null);
    if(point[1]===0){assert.equal(trace.sameInput,true);assert.deepEqual(trace.runs[0].calculation,trace.runs[1].calculation);}
  }
  for(const invalid of [-2,3,1.5,NaN])assert.equal(parcelMechanismTrace(network,[.3,.8],invalid).ablated,-1);
});
