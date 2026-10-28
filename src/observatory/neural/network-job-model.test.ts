import assert from 'node:assert/strict';
import test from 'node:test';
import {cornerNetwork,cornerResults,SHAPE_CORNERS} from './network-shape-model.ts';
import {networkHiddenSignalScale,networkJobResult,networkWithDisconnectedRoutes,nextNetworkRouteStop,networkRoutePhase} from './network-job-model.ts';

test('disconnecting a route leaves stored weights and hidden calculations intact',()=>{
  const original=cornerNetwork(),before=JSON.stringify(original),cut=networkWithDisconnectedRoutes(original,[0]);
  assert.equal(JSON.stringify(original),before);
  assert.deepEqual(cut.v,[0,3]);
  for(const pair of SHAPE_CORNERS){
    const full=networkJobResult(original,pair.x,pair.y,pair.target),shown=networkJobResult(cut,pair.x,pair.y,pair.target);
    assert.deepEqual(shown.h,full.h);
    assert.ok(Math.abs(shown.logit-(full.logit-full.contributions[0]))<1e-12);
  }
});
test('the causal challenge really changes mixed-pair decisions without changing inputs',()=>{
  const original=cornerNetwork();
  for(const pair of SHAPE_CORNERS.filter(pair=>pair.target===0)){
    assert.equal(networkJobResult(original,pair.x,pair.y,pair.target).prediction,0);
    for(const route of [0,1])assert.equal(networkJobResult(networkWithDisconnectedRoutes(original,[route]),pair.x,pair.y,pair.target).prediction,1);
  }
  assert.equal(cornerResults(original).filter(pair=>Number(pair.p>=.5)===pair.target).length,4);
  assert.equal(cornerResults(networkWithDisconnectedRoutes(original,[0])).filter(pair=>Number(pair.p>=.5)===pair.target).length,2);
});
test('both disconnected routes leave only the actual final offset',()=>{
  const network=networkWithDisconnectedRoutes(cornerNetwork(),[0,1]);
  for(const pair of SHAPE_CORNERS){const result=networkJobResult(network,pair.x,pair.y,pair.target);assert.equal(result.logit,3);assert.ok(result.contributions.every(value=>value===0));}
});
test('manual route controls visit every displayed causal stage and can replay',()=>{
  let progress=0;
  assert.equal(networkRoutePhase(progress),0);
  for(const phase of [1,2,3,4]){progress=nextNetworkRouteStop(progress);assert.equal(networkRoutePhase(progress),phase);}
  assert.equal(nextNetworkRouteStop(progress),0);
});

test('hidden signal meters share a pair-independent bound for straight and tanh activations',()=>{
  const source=cornerNetwork();
  for(const linear of [false,true]){
    const network={...source,linear},scale=networkHiddenSignalScale(network);
    assert.equal(scale,linear?9:1);
    for(const x of [-1,-.5,0,.5,1])for(const y of [-1,-.5,0,.5,1]){
      const run=networkJobResult(network,x,y,0);
      for(const value of run.h){assert.ok(Math.abs(value)<=scale);assert.ok((value/scale+1)/2>=0&&(value/scale+1)/2<=1);}
      assert.equal(networkHiddenSignalScale(network),scale);
    }
  }
  const zero={...source,linear:true,w:[[0,0],[0,0]],b:[0,0]};
  assert.equal(networkHiddenSignalScale(zero),1);
  const custom={...source,linear:true,w:[[.25,-.5],[-2,1]],b:[.125,-.75]};
  assert.equal(networkHiddenSignalScale(custom),3.75);
  for(const pair of SHAPE_CORNERS)for(const value of networkJobResult(custom,pair.x,pair.y,pair.target).h)assert.ok(Math.abs(value)<=3.75);
});
