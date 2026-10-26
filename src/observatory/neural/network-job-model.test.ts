import assert from 'node:assert/strict';
import test from 'node:test';
import {cornerNetwork,cornerResults,SHAPE_CORNERS} from './network-shape-model.ts';
import {networkJobResult,networkWithDisconnectedRoutes,nextNetworkRouteStop,networkRoutePhase} from './network-job-model.ts';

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
