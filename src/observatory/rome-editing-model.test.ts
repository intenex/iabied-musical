import test from 'node:test';
import assert from 'node:assert/strict';
import {ROME_BASE,ROME_NEW_VALUE,ROME_TARGET,romeKey,romeProbe,romeRankOne,romeScores,romeWeights,romeWinners} from './rome-editing-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-11,`${a} differs from ${b}`);
test('rank-one update writes the chosen value and leaves perpendicular keys untouched',()=>{
  for(const key of [[1,0],[.6,.8],[-2,3]] as const){
    const delta=romeRankOne(ROME_BASE,key,[.2,1.7,-.4]);
    const edited=ROME_BASE.map((row,i)=>row.map((x,j)=>x+delta[i][j])) as unknown as typeof ROME_BASE;
    romeScores(edited,key).forEach((x,i)=>near(x,[.2,1.7,-.4][i]));
    const perpendicular=[-key[1],key[0]] as const;
    romeScores(delta,perpendicular).forEach(x=>near(x,0));
    near(delta[0][0]*delta[1][1]-delta[0][1]*delta[1][0],0);
  }
  assert.deepEqual(romeScores(romeWeights(1),ROME_TARGET),ROME_NEW_VALUE);
  assert.deepEqual(ROME_BASE,[[1,0],[0,0],[0,1]]);
});
test('all linked keys and intermediate weights match explicit scalar equations on one fixed scale',()=>{
  for(let s=0;s<=90;s++)for(let a=0;a<=100;a++)for(const id of ['original','paraphrase','neighbor'] as const){
    const shared=s/100,amount=a/100,result=romeProbe(id,shared,amount),[x,y]=romeKey(id,shared);
    const independent=[(1-amount)*x,2*amount*x,y];
    result.after.forEach((value,i)=>{near(value,independent[i]);assert.ok(value>=0&&value<=2);});
    result.before.forEach((value,i)=>near(value,[x,0,y][i]));
    result.change.forEach((value,i)=>near(value,[-amount*x,2*amount*x,0][i]));
  }
});
test('the edited answer transfers while an originally correct neighboring answer can change or tie',()=>{
  for(let s=0;s<=90;s++)assert.equal(romeProbe('neighbor',s/100,0).answer,'Cedar');
  assert.equal(romeProbe('original',.7,1).answer,'Birch');
  assert.equal(romeProbe('paraphrase',.7,1).answer,'Birch');
  assert.equal(romeProbe('neighbor',.7,1).answer,'Birch');
  assert.equal(romeProbe('neighbor',.5,1).answer,'Tie: Birch / Cedar');
  assert.equal(romeProbe('neighbor',0,1).answer,'Cedar');
  assert.deepEqual(romeProbe('neighbor',0,1).change,[0,0,0]);
  assert.equal(romeWinners([1,1,0]),'Tie: Alder / Birch');
});
test('bounded controls reject invalid numbers and rank-one update rejects the zero key',()=>{
  assert.deepEqual(romeWeights(-5),romeWeights(0));assert.deepEqual(romeWeights(3),romeWeights(1));
  assert.deepEqual(romeKey('neighbor',-1),[0,1]);assert.deepEqual(romeKey('neighbor',2),[.9,1]);
  for(const n of [NaN,Infinity,-Infinity]){assert.throws(()=>romeWeights(n),RangeError);assert.throws(()=>romeKey('neighbor',n),RangeError);}
  assert.throws(()=>romeRankOne(ROME_BASE,[0,0],ROME_NEW_VALUE),RangeError);
});
