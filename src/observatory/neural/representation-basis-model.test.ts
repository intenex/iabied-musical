import test from 'node:test';
import assert from 'node:assert/strict';
import {representationBasis,representationBasisExtent,type BasisMode} from './representation-basis-model.ts';
import {N,D,initialize,forward,createRun,trainChunk} from './representation-model.ts';

function close(actual:number,expected:number,tolerance=2e-11){assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} != ${expected}`);}
function closeVector(actual:ArrayLike<number>,expected:ArrayLike<number>,tolerance=2e-11){assert.equal(actual.length,expected.length);for(let i=0;i<actual.length;i++)close(actual[i],expected[i],tolerance);}
/** Independent reference: construct the complete 5×5 Gram matrix in the original
 * basis. No rotation helper or production readout is used in this calculation. */
function gramReadout(theta:ArrayLike<number>,input:ArrayLike<number>){
  return Array.from({length:N},(_,i)=>{
    const gramRow=Array.from({length:N},(_,j)=>theta[i]*theta[j]+theta[N+i]*theta[N+j]);
    return Math.max(0,theta[D*N+i]+gramRow.reduce((sum,value,j)=>sum+value*input[j],0));
  });
}
const fixture=[1,0,1,-1,0, 0,1,1,0,-2, .1,-.2,.3,-.4,.5];

test('known quarter-turn changes coordinates while preserving each reconstructed answer',()=>{
  const result=representationBasis(fixture,[.8,.4,0,0,0],90);
  closeVector(result.original.h,[.8,.4]);closeVector(result.rotated.h,[-.4,.8]);
  closeVector(result.directions[0],[0,1]);closeVector(result.directions[1],[-1,0]);
  closeVector(result.output,[.9,.2,1.5,0,0]);closeVector(result.rotated.output,result.output);
  assert.ok(result.rotationDifference<1e-14);close(result.effect,0);
});

test('rotation preserves independent Gram readouts across seeds, trained checkpoints, angles and collisions',()=>{
  const inputs=[[0,0,0,0,0],[1,0,0,0,0],[1,1,1,1,1],[.1,.9,.7,.4,.2],[0,0,1,0,1]];
  const angles=[0,.1,17,44.7,90,180,271.5,359.9,360,-32,1024];
  for(let seed=1;seed<=8;seed++){
    const run=createRun({seed,p:seed%2?.05:1});trainChunk(run,32);
    for(const theta of [initialize(seed),run.theta])for(const input of inputs){
      const expected=gramReadout(theta,input);
      for(const angle of angles){const result=representationBasis(theta,input,angle);closeVector(result.output,expected);closeVector(result.rotated.output,expected);assert.ok(result.rotationDifference<2e-11);}
    }
  }
});

test('coordinate erasure follows the chosen axis, with independently known orientation-dependent answers',()=>{
  const input=[.8,.4,0,0,0],atZero=representationBasis(fixture,input,0,{mode:'coordinate',coordinate:0}),atNinety=representationBasis(fixture,input,90,{mode:'coordinate',coordinate:0});
  closeVector(atZero.hidden,[0,.4]);closeVector(atZero.output,[.1,.2,.7,0,0]);
  closeVector(atNinety.hidden,[0,.8]);closeVector(atNinety.output,[.9,0,1.1,0,.5]);
  close(atZero.interventionDifference,0);close(atNinety.interventionDifference,.8);
  close(atZero.effect,.8);close(atNinety.effect,.5);
});

test('coordinate erasure equals an independent rank-one projection in the original basis',()=>{
  for(let seed=1;seed<=6;seed++)for(const angle of [0,13,45,90,163,270])for(const coordinate of [0,1] as const){
    const theta=initialize(seed),input=[.2,1,0,.6,.7],h=forward(theta,input).h,r=angle*Math.PI/180;
    // Coordinate 1 is the original-basis direction (cos θ, −sin θ);
    // coordinate 2 is (sin θ, cos θ). Remove its rank-one projection.
    const axis=coordinate===0?[Math.cos(r),-Math.sin(r)]:[Math.sin(r),Math.cos(r)],amount=h[0]*axis[0]+h[1]*axis[1],remaining=[h[0]-amount*axis[0],h[1]-amount*axis[1]];
    const expected=Array.from({length:N},(_,i)=>Math.max(0,theta[10+i]+theta[i]*remaining[0]+theta[5+i]*remaining[1]));
    closeVector(representationBasis(theta,input,angle,{mode:'coordinate',coordinate}).output,expected);
  }
});

test('subtracting a known signal equals rerunning a zeroed input and stays invariant across angles',()=>{
  for(let seed=1;seed<=8;seed++)for(let feature=0;feature<N;feature++){
    const theta=initialize(seed),input=[.8,.4,.5,0,1],without=input.map((value,j)=>j===feature?0:value),expected=gramReadout(theta,without);
    for(const angle of [0,.3,45,90,176,315,360]){
      const result=representationBasis(theta,input,angle,{mode:'signal',feature});
      closeVector(result.output,expected);closeVector(result.referenceOutput,expected);assert.ok(result.interventionDifference<2e-11);
    }
  }
});

test('zero-effect cases are real: an absent signal, zero coordinate, dropped directions and zero input',()=>{
  const absent=representationBasis(fixture,[.8,.4,0,0,0],27,{mode:'signal',feature:2});close(absent.effect,0);
  const zeroCoordinate=representationBasis(fixture,[0,1,0,0,0],0,{mode:'coordinate',coordinate:0});close(zeroCoordinate.effect,0);
  const dropped=fixture.slice();dropped[0]=0;dropped[5]=0;
  close(representationBasis(dropped,[1,.5,0,0,0],66,{mode:'signal',feature:0}).effect,0);
  for(const mode of ['intact','coordinate','signal'] as BasisMode[])closeVector(representationBasis(fixture,[0,0,0,0,0],173,{mode}).output,[.1,0,.3,0,.5]);
});

test('extent fits partial sums, learned arrows and every intervened state for all angles without rescaling',()=>{
  // Near-cancellation makes intermediate sums longer than the final sum.
  const theta=[6,-5,1,0,0, 0,0,4,-4,0, 0,0,0,0,0],input=[1,1,1,1,1],extent=representationBasisExtent(theta,input);
  for(const angle of [0,22,80,155,272,359])for(const mode of ['intact','coordinate','signal'] as BasisMode[])for(let feature=0;feature<5;feature++)for(const coordinate of [0,1] as const){
    const result=representationBasis(theta,input,angle,{mode,feature,coordinate});let sum=[0,0];
    for(const contribution of result.contributions){sum=sum.map((value,c)=>value+contribution[c]);assert.ok(Math.hypot(...sum)<extent);}
    for(const direction of result.directions)assert.ok(Math.hypot(...direction)<extent);
    assert.ok(Math.hypot(...result.hidden)<extent);
  }
  close(extent,representationBasisExtent(theta,input));assert.ok(extent>=6*1.15);
});

test('inspection never mutates source weights, input, training optimizer state or update count',()=>{
  const run=createRun({seed:3});trainChunk(run,32);
  const before={theta:run.theta.slice(),m:run.m.slice(),v:run.v.slice(),updates:run.updates},input=Object.freeze([1,.4,.2,0,.7]);
  for(const mode of ['intact','coordinate','signal'] as BasisMode[])representationBasis(run.theta,input,71,{mode,feature:2,coordinate:1});
  assert.deepEqual(run.theta,before.theta);assert.deepEqual(run.m,before.m);assert.deepEqual(run.v,before.v);assert.equal(run.updates,before.updates);assert.deepEqual(input,[1,.4,.2,0,.7]);
});

test('invalid shapes, non-finite values and unknown interventions fail before producing a display',()=>{
  const input=[1,0,0,0,0];
  assert.throws(()=>representationBasis(fixture,input,Infinity));assert.throws(()=>representationBasis(fixture,input,NaN));
  assert.throws(()=>representationBasis([1,2],input,0));assert.throws(()=>representationBasis(fixture,[1,0],0));
  assert.throws(()=>representationBasis(fixture,input,0,{coordinate:2 as 0}));assert.throws(()=>representationBasis(fixture,input,0,{feature:5}));
  assert.throws(()=>representationBasis(fixture,input,0,{mode:'invented' as BasisMode}));
});
