import test from 'node:test';
import assert from 'node:assert/strict';
import {patchAngleFromPoint,patchDirectionGeometry} from './patch-direction-geometry.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
test('the displayed plane recovers the existing three-coordinate patch exactly',()=>{
  for(const degrees of [0,1,17,45,72,89,90])for(const amount of [0,.25,.65,1]){
    const g=patchDirectionGeometry(degrees,amount);
    near(g.copied[0],g.patched.hidden[2]);
    near(g.copied[1]/Math.SQRT2,g.patched.hidden[0]);
    near(g.copied[1]/Math.SQRT2,g.patched.hidden[1]);
    near(g.copied[0]+Math.SQRT2*g.copied[1],g.patched.output);
    near((g.shadow[0]-g.projection[0])*g.planeDirection[0]+(g.shadow[1]-g.projection[1])*g.planeDirection[1],0);
    near(g.projection[0]*amount,g.copied[0]);near(g.projection[1]*amount,g.copied[1]);
    near(Math.hypot(...g.planeDirection),1);
    near(g.outside.reduce((sum,v,i)=>sum+v*g.direction[i],0),0);
  }
});
test('a donor shadow is explicitly distinct from the full donor state',()=>{
  const g=patchDirectionGeometry(45,1);near(g.shadow[0],1);near(g.shadow[1],1/Math.SQRT2);
  near(g.outside[0],.5);near(g.outside[1],-.5);near(g.outside[2],0);
  near(g.patched.output,1+3/(2*Math.SQRT2));
  assert.equal(g.patched.outsideOrdinary,true);assert.equal(patchDirectionGeometry(45,0).patched.outsideOrdinary,false);
});
test('pointer angles clamp to the two allowed directions',()=>{
  assert.equal(patchAngleFromPoint(1,0),0);assert.equal(patchAngleFromPoint(0,1),90);
  assert.equal(patchAngleFromPoint(1,1),45);assert.equal(patchAngleFromPoint(-1,1),90);
  assert.equal(patchAngleFromPoint(1,-1),0);assert.equal(patchAngleFromPoint(0,0),0);
  assert.throws(()=>patchAngleFromPoint(NaN,1),RangeError);
});
