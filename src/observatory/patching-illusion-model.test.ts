import assert from 'node:assert/strict';
import {test} from 'node:test';
import {illusionPatch, illusionTrace} from './patching-illusion-model.ts';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);

test('the two section 3.3 patches have the same output but different exact contributions',()=>{
 const ordinary=illusionPatch(1,5,'none'),direct=illusionPatch(1,5,'h3'),mixed=illusionPatch(1,5,'mixed');
 assert.deepEqual(ordinary.hidden,[1,0,1]);assert.deepEqual(ordinary.contributions,[0,0,1]);
 assert.deepEqual(direct.hidden,[1,0,5]);assert.deepEqual(direct.contributions,[0,0,5]);
 close(mixed.hidden[0],3);close(mixed.hidden[1],2);assert.equal(mixed.hidden[2],1);
 close(mixed.contributions[1],4);assert.equal(mixed.contributions[2],1);
 close(direct.output,5);close(mixed.output,5);
});
test('projection preserves the orthogonal component and matches the donor projection at every offered angle and input',()=>{
 for(let base=-4;base<=6;base++)for(let donor=-4;donor<=6;donor++)for(let angle=0;angle<=90;angle++){
  const r=illusionPatch(base,donor,'mixed',angle),[c,s]=r.direction;
  close(r.hidden[0]*c+r.hidden[1]*s,donor*c);
  close(-s*r.hidden[0]+c*r.hidden[1],-s*base);
  close(r.output,base+(donor-base)*Math.sin(2*angle*Math.PI/180));
  assert.equal(r.hidden[2],base);
  assert.equal(r.contributions[0],0);
 }
});
test('endpoint interventions fail for different reasons; identical inputs make every intervention uninformative',()=>{
 const disconnected=illusionPatch(1,5,'mixed',0),dormant=illusionPatch(1,5,'mixed',90);
 assert.deepEqual(disconnected.hidden,[5,0,1]);assert.equal(disconnected.output,1);
 assert.deepEqual(dormant.hidden,[1,0,1]);assert.equal(dormant.output,1);
 for(const mode of ['none','h3','mixed'] as const)for(const input of [-4,0,6])for(const angle of [0,30,45,90]){
  const r=illusionPatch(input,input,mode,angle);assert.deepEqual(r.hidden,[input,0,input]);assert.equal(r.changed,false);
 }
});
test('signed contributions reverse with the donor, including a patch that cancels the ordinary route',()=>{
 const cancel=illusionPatch(4,0,'mixed');close(cancel.contributions[1],-4);assert.equal(cancel.contributions[2],4);close(cancel.output,0);
 const reverse=illusionPatch(5,1,'mixed');close(reverse.hidden[1],-2);close(reverse.output,1);
});
test('trace is bounded and finite; invalid model and trace parameters are rejected',()=>{
 assert.deepEqual(illusionTrace(-2),{progress:0,fraction:0});
 assert.deepEqual(illusionTrace(.25),{progress:.25,fraction:.25});
 assert.deepEqual(illusionTrace(.75),{progress:.75,fraction:.75});
 assert.deepEqual(illusionTrace(2),{progress:1,fraction:1});
 for(const n of [NaN,Infinity,-Infinity]){assert.throws(()=>illusionPatch(n,1,'mixed'));assert.throws(()=>illusionTrace(n));}
 assert.throws(()=>illusionPatch(1,5,'mixed',91));
});
