import test from 'node:test';import assert from 'node:assert/strict';
import {generalizationPair} from './generalization-probe-model.ts';
import {createNetwork,dataset,trainStep,type Network} from './model.ts';
// Independent forward oracle: no production forward/sigmoid/trace helper.
function oracle(n:Network,p:readonly number[]){const hidden=n.w.map((w,j)=>{const z=w[0]*p[0]+w[1]*p[1]+n.b[j];return n.linear?z:(Math.exp(2*z)-1)/(Math.exp(2*z)+1);});const score=n.c+n.v.reduce((sum,v,j)=>sum+v*hidden[j],0);return {hidden,score,probability:1/(1+Math.exp(-score))};}
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-11,`${a} != ${b}`);
test('matched comparisons change only the chosen coordinate and match independent math across signs and edges',()=>{
 for(const width of [2,4,6])for(const linear of [false,true])for(const x of [-1,-.5,0,.5,1])for(const y of [-1,-.5,0,.5,1])for(const axis of ['x','y'] as const){
 const n=createNetwork(width,21,linear),snapshot=JSON.stringify(n),p=generalizationPair(n,[x,y],axis),a=oracle(n,[x,y]),b=oracle(n,p.changed);
 assert.deepEqual(p.changed,axis==='x'?[-x,y]:[x,-y]);assert.deepEqual(p.original,[x,y]);close(p.before.logit,a.score);close(p.after.logit,b.score);close(p.before.p,a.probability);close(p.after.p,b.probability);
 p.routes.forEach((r,j)=>{close(r.before,a.hidden[j]);close(r.after,b.hidden[j]);close(r.contribution,(b.hidden[j]-a.hidden[j])*n.v[j]);});close(p.routes.reduce((s,r)=>s+r.contribution,0),b.score-a.score);close(p.deltaProbability,b.probability-a.probability);assert.equal(JSON.stringify(n),snapshot);
 assert.equal(p.beforeRule,x===0?null:Number(x>0));assert.equal(p.afterRule,p.changed[0]===0?null:Number(p.changed[0]>0));
 }
});
test('zero selected coordinate creates identical runs; no output bias is counted as a changed path',()=>{const n=createNetwork(4);n.c=7;for(const axis of ['x','y'] as const){const p=generalizationPair(n,axis==='x'?[0,.7]:[-.2,0],axis);assert.deepEqual(p.before,p.after);assert.equal(p.deltaScore,0);assert.ok(p.routes.every(r=>r.contribution===0));}});
test('contribution signs follow both activation changes and outgoing weight signs',()=>{const n:Network={w:[[1,0],[1,0],[0,1]],b:[0,0,0],v:[1,-1,0],c:.2,linear:false};const p=generalizationPair(n,[-1,.5],'x');assert.ok(p.routes[0].contribution>0);assert.ok(p.routes[1].contribution<0);assert.equal(p.routes[2].contribution,0);close(p.deltaScore,0);});
test('the real learned shortcut can fail a height-only comparison while diverse training transfers',()=>{let biased=createNetwork(4),diverse=createNetwork(4);const a=dataset('shortcut','train'),b=dataset('shortcut','train',64,true);for(let i=0;i<600;i++){biased=trainStep(biased,a,.4);diverse=trainStep(diverse,b,.4);}const bad=generalizationPair(biased,[.3,.8],'y'),good=generalizationPair(diverse,[.3,.8],'y');assert.equal(bad.beforeRule,bad.afterRule);assert.notEqual(bad.before.p>=.5,bad.after.p>=.5);assert.equal(good.before.p>=.5,true);assert.equal(good.after.p>=.5,true);});
