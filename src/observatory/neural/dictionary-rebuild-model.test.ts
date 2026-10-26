import test from 'node:test';
import assert from 'node:assert/strict';
import {createDictionary,dictionaryData,trainDictionary,type Vec3} from './dictionary-model.ts';
import {dictionaryRebuildTrace,dictionaryRebuildPosition,dictionaryRoomProject} from './dictionary-rebuild-model.ts';
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-11,`${a} != ${b}`);

test('the continuous room path uses every actual decoder contribution on every input',()=>{
  for(const coupling of [0,1]){
    const data=dictionaryData(coupling),initial=createDictionary(),trained=trainDictionary(initial,data.train,.035,0,600).model;
    for(const model of [initial,trained])for(const {h} of data.heldout){
      const trace=dictionaryRebuildTrace(model,h);
      assert.deepEqual(trace.path[6],trace.forward.reconstructed);
      for(let j=0;j<6;j++){
        const middle=dictionaryRebuildPosition(trace.path,2+j+.37);
        for(let k=0;k<3;k++)close(middle[k],trace.path[j][k]+trace.contributions[j][k]*.37);
      }
      assert.deepEqual(dictionaryRebuildPosition(trace.path,0),model.decoderBias);
      assert.deepEqual(dictionaryRebuildPosition(trace.path,8),trace.forward.reconstructed);
    }
  }
});

test('each omission removes only its real contribution and keeps scale, target, and strengths fixed',()=>{
  const data=dictionaryData(),model=trainDictionary(createDictionary(),data.train,.035,0,400).model;
  for(const {h} of data.heldout){
    const full=dictionaryRebuildTrace(model,h);
    for(let j=0;j<6;j++){
      const without=dictionaryRebuildTrace(model,h,j);
      assert.equal(without.extent,full.extent);assert.deepEqual(without.forward.z,full.forward.z);
      for(let k=0;k<3;k++)close(without.path[6][k],full.path[6][k]-full.contributions[j][k]);
      for(const point of without.path)assert.ok(point.every(n=>Math.abs(n)<=full.extent));
      assert.deepEqual(dictionaryRoomProject(h,without.extent),dictionaryRoomProject(h,full.extent));
    }
  }
});

test('all three coordinates move the drawing and the alternate view reveals a projected collision',()=>{
  for(const view of ['left','right'] as const){
    const origin=dictionaryRoomProject([0,0,0],1,view);
    for(const axis of [0,1,2]){const point:Vec3=[0,0,0];point[axis]=1;assert.notDeepEqual(dictionaryRoomProject(point,1,view),origin);}
  }
  // A vector in the first projection's null space still has visible displacement in the second.
  const hidden:Vec3=[.72,(.27*.72+.38*.88)/.92,.88];
  const a=dictionaryRoomProject(hidden,1,'left'),o=dictionaryRoomProject([0,0,0],1,'left');
  close(a[0],o[0]);close(a[1],o[1]);assert.notDeepEqual(dictionaryRoomProject(hidden,1,'right'),dictionaryRoomProject([0,0,0],1,'right'));
});
