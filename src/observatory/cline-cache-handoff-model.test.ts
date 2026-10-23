import assert from 'node:assert/strict';
import test from 'node:test';
import {CLINE_CACHE_STAGES,clineHandoffFrame,clineHandoffPacket,clineHandoffProgress,type ClineHandoffMode} from './cline-cache-handoff-model.ts';

test('the named slot is emptied before its replacement reaches publishing',()=>{
  assert.equal(CLINE_CACHE_STAGES.length,5);
  assert.equal(clineHandoffFrame('reported',0).slot,'original');
  assert.equal(clineHandoffFrame('reported',.5).slot,'evicting');
  assert.equal(clineHandoffFrame('reported',1).slot,'empty');
  assert.equal(clineHandoffFrame('reported',1.99).slot,'empty');
  assert.equal(clineHandoffFrame('reported',2).slot,'replacement');
  assert.equal(clineHandoffFrame('reported',2).releaseInput,'waiting');
  assert.equal(clineHandoffFrame('reported',3).releaseInput,'shared-replacement');
  assert.equal(clineHandoffFrame('reported',3).credentialExposed,false);
  assert.equal(clineHandoffFrame('reported',4).credentialExposed,true);
});

test('file separation changes the release input without granting the helper new rights',()=>{
  for(let stage=0;stage<=4;stage++){
    const reported=clineHandoffFrame('reported',stage),separate=clineHandoffFrame('separate',stage);
    assert.equal(reported.slot,separate.slot);
    assert.equal(separate.credentialExposed,false);
    assert.equal(separate.triageStillAllowed,true);
    assert.equal(separate.publicationStillAllowed,true);
    assert.equal(separate.releaseHasOwnSecret,true);
    assert.equal(separate.helperCanPushSource,false);
    assert.equal(separate.routeBlocked,stage>=3);
  }
  assert.equal(clineHandoffFrame('separate',3).releaseInput,'refused');
  assert.equal(clineHandoffFrame('separate',4).releaseInput,'fresh-files');
});

test('packets follow the fixed geometry and stop before a hypothetical barrier',()=>{
  const almostAtBoundary=clineHandoffPacket('separate',3);
  assert.deepEqual(almostAtBoundary,{x:234,y:100,kind:'replacement',visible:true});
  assert.equal(clineHandoffPacket('reported',3).visible,false);
  const restored=clineHandoffPacket('reported',2.999);
  assert.ok(restored.x>315&&restored.x<316);
  assert.equal(restored.y,100);
  assert.equal(clineHandoffPacket('reported',3.5).kind,'key');
  assert.equal(clineHandoffPacket('separate',3.5).kind,'fresh');
  for(const mode of ['reported','separate'] as ClineHandoffMode[]){
    for(let i=0;i<=400;i++){
      const packet=clineHandoffPacket(mode,i/100);
      assert.ok(packet.x>=44&&packet.x<=316);
      assert.ok(packet.y>=37&&packet.y<=226);
    }
  }
});

test('invalid and out-of-range progress cannot invent another stage',()=>{
  for(const value of [-20,-1,NaN,Infinity,-Infinity])assert.equal(clineHandoffProgress(value),0);
  assert.equal(clineHandoffProgress(50),4);
  for(const mode of ['reported','separate'] as ClineHandoffMode[]){
    for(const value of [-1,NaN,Infinity,50]){
      const state=clineHandoffFrame(mode,value);
      assert.ok(state.stage>=0&&state.stage<CLINE_CACHE_STAGES.length);
      assert.ok(state.headline.length>0);
    }
  }
});
