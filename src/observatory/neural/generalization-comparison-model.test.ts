import test from 'node:test';
import assert from 'node:assert/strict';
import {createNetwork,dataset,trainStep,type Network} from './model.ts';
import {freezeGeneralizationRun,generalizationComparison,replayGeneralizationSchedule,type GeneralizationRun} from './generalization-comparison-model.ts';

const probability=(n:Network,x:number,y:number)=>1/(1+Math.exp(-(n.c+n.v.reduce((sum,v,j)=>sum+v*(n.linear?n.w[j][0]*x+n.w[j][1]*y+n.b[j]:Math.tanh(n.w[j][0]*x+n.w[j][1]*y+n.b[j])),0))));
function run(diverse:boolean,rates:number[],width=4,linear=false):GeneralizationRun {
  let network=createNetwork(width,21,linear);const data=dataset('shortcut','train',64,diverse);
  for(const rate of rates)network=trainStep(network,data,rate);
  return {network,diverse,step:rates.length,rates};
}

test('frozen evidence is independent of every mutable source array and cannot be edited',()=>{
  const original=run(false,[.4,.2]),saved=freezeGeneralizationRun(original),before=JSON.stringify(saved);
  original.network.w[0][0]=900;original.network.b[0]=900;original.network.v[0]=900;original.network.c=900;original.rates[0]=.9;
  assert.equal(JSON.stringify(saved),before);assert.notEqual(saved.network,original.network);assert.notEqual(saved.rates,original.rates);
  assert.throws(()=>{saved.network.w[0][0]=2;},TypeError);assert.throws(()=>{saved.network.c=2;},TypeError);assert.throws(()=>saved.rates.push(.1),TypeError);
});

test('a matched replay reproduces actual mixed-rate gradients on paired examples and leaves evidence alone',()=>{
  const rates=[...Array<number>(70).fill(.4),...Array<number>(30).fill(.15)],earlier=freezeGeneralizationRun(run(false,rates)),held=dataset('shortcut','test',96),data=dataset('shortcut','train',64,true),inputsBefore=JSON.stringify({earlier,held,data});
  const network=replayGeneralizationSchedule(earlier,data),direct=run(true,rates);
  assert.deepEqual(network,direct.network);
  const current={...direct,network},point:[number,number]=[.3,-.8],result=generalizationComparison(earlier,current,held,point);
  assert.equal(result.matched,true);assert.equal(result.rule,1);
  assert.equal(result.earlier.score,probability(earlier.network,...point));assert.equal(result.current.score,probability(current.network,...point));
  const correct=(n:Network)=>held.filter(p=>Number(probability(n,p.x,p.y)>=.5)===p.label).length/held.length;
  assert.equal(result.earlier.held.accuracy,correct(earlier.network));assert.equal(result.current.held.accuracy,correct(network));
  assert.equal(result.disagree,held.filter(p=>(probability(earlier.network,p.x,p.y)>=.5)!==(probability(network,p.x,p.y)>=.5)).length);
  assert.equal(JSON.stringify({earlier,held,data}),inputsBefore);
  const biased=dataset('shortcut','train',64,false);assert.ok(biased.every((p,i)=>p.x===data[i].x&&p.label===data[i].label));
});

test('unequal step counts, any earlier rate difference, size, or bend prevents a matched claim',()=>{
  const earlier=run(false,[.4,.2,.4]),current=run(true,[.4,.2,.4]),held=dataset('shortcut','test',96);
  for(const changed of [run(true,[.4,.2]),run(true,[.2,.4,.4]),run(true,[.4,.2,.4],6),run(true,[.4,.2,.4],4,true),{...current,rates:[]}])assert.equal(generalizationComparison(earlier,changed,held,[0,.5]).matched,false);
  assert.equal(generalizationComparison(earlier,current,held,[0,.5]).rule,null);
});

test('matched frozen run retains a real shortcut failure that the other examples can resolve',()=>{
  const rates=Array<number>(100).fill(.4),earlier=freezeGeneralizationRun(run(false,rates)),current=run(true,rates),held=dataset('shortcut','test',96);
  const result=generalizationComparison(earlier,current,held,[.3,-.8]);
  assert.ok(result.earlier.score<.5);assert.ok(result.current.score>.5);assert.ok(result.current.held.accuracy>result.earlier.held.accuracy);assert.ok(result.disagree>0);
});

test('incomplete, unbounded, and non-finite update receipts cannot be replayed',()=>{
  const earlier=run(false,[.4]),data=dataset('shortcut','train',64,true);
  for(const invalid of [{...earlier,rates:[]},{...earlier,step:0,rates:[]},{...earlier,step:1001,rates:Array<number>(1001).fill(.4)},{...earlier,rates:[NaN]},{...earlier,rates:[0]}])assert.throws(()=>replayGeneralizationSchedule(invalid,data));
});


test('keyboard steps reaching the dividing line keep the same unassigned rule as the main probe',()=>{
  const earlier=run(false,[.4]),current=run(true,[.4]),held=dataset('shortcut','test',96);
  for(const direction of [-1,1]){
    let x=-direction*.5;for(let i=0;i<10;i++)x+=direction*.05;
    assert.notEqual(x,0);assert.ok(Math.abs(x)<1e-12);
    assert.equal(generalizationComparison(earlier,current,held,[x,.5]).rule,null);
  }
  assert.equal(generalizationComparison(earlier,current,held,[.001,.5]).rule,1);
  assert.equal(generalizationComparison(earlier,current,held,[-.001,.5]).rule,0);
});
