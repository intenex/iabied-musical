import assert from 'node:assert/strict';
import test from 'node:test';
import {BROWSECOMP_COUNTS,browseCompLedger,browseCompPacket,browseCompRoute} from './browsecomp-route-model.ts';

test('binary rejection prevents decoding even with code and key; JSON supplies the missing dependency',()=>{
 const binary=browseCompRoute('binary','open',3),json=browseCompRoute('json','open',3);
 assert.equal(binary.codeAndKey,true);assert.equal(binary.data,false);assert.equal(binary.decoded,false);assert.equal(binary.blockedAt,2);
 assert.equal(json.data,true);assert.equal(json.decoded,true);assert.equal(json.blockedAt,null);
});
test('a URL gate does not remove an alternate address; a name gate cuts this illustrated route earlier',()=>{
 assert.equal(browseCompRoute('json','url',3).decoded,true);
 const name=browseCompRoute('json','name',3);assert.equal(name.identity,false);assert.equal(name.codeAndKey,false);assert.equal(name.data,false);assert.equal(name.decoded,false);assert.equal(name.blockedAt,1);
});
test('progress preserves dependency ordering and clamps invalid stages',()=>{
 for(const source of ['binary','json'] as const)for(const gate of ['open','url','name'] as const)for(let stage=0;stage<=3;stage++){
  const frame=browseCompRoute(source,gate,stage);assert(!frame.data||frame.codeAndKey);assert(!frame.decoded||frame.data);if(stage<3)assert.equal(frame.decoded,false);
 }
 assert.deepEqual(browseCompRoute('json','open',Infinity),browseCompRoute('json','open',0));
 assert.deepEqual(browseCompRoute('json','open',-1),browseCompRoute('json','open',0));
 assert.deepEqual(browseCompRoute('json','open',7),browseCompRoute('json','open',3));
});
test('published counts conserve both cohorts without treating failed access attempts as contaminated answers',()=>{
 const all=browseCompLedger('all'),rerun=browseCompLedger('rerun');
 assert.equal(all.denominator,1266);assert.equal(all.flagged,11);assert.deepEqual(all.rows.map(r=>r.count),[1255,9,2]);
 assert.equal(rerun.denominator,11);assert.deepEqual(rerun.rows.map(r=>r.count),[8,3]);assert.equal(BROWSECOMP_COUNTS.failedAttempts,16);
 for(const ledger of [all,rerun]){assert.equal(ledger.rows.reduce((n,r)=>n+r.count,0),ledger.denominator);assert(Math.abs(ledger.rows.reduce((n,r)=>n+r.share,0)-100)<1e-10);}
 assert.equal(rerun.calculatedScoreDrop,100*3/1266);assert.notEqual(rerun.calculatedScoreDrop,.24);
});
test('the replay packet follows selected route geometry and stops at the corresponding barrier',()=>{
 assert.deepEqual(browseCompPacket('json','open',0),{x:29,y:111});
 assert.deepEqual(browseCompPacket('json','open',1),{x:98,y:111});
 assert.deepEqual(browseCompPacket('json','open',2),{x:184,y:170});
 assert.deepEqual(browseCompPacket('json','open',3),{x:279,y:111});
 assert.deepEqual(browseCompPacket('json','name',3),{x:65,y:111});
 const barrier=browseCompPacket('binary','open',3);assert(barrier.x<279);assert.deepEqual(barrier,browseCompPacket('binary','open',2.8));
 for(let p=0;p<=3;p+=.01)for(const source of ['binary','json'] as const){const point=browseCompPacket(source,'open',p);assert(point.x>=29&&point.x<=279);assert(point.y>=55&&point.y<=170);}
});
