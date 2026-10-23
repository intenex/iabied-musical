import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {INSIDER_CONDITIONS,INSIDER_PHASES,insiderFlowPoint,insiderSource,nextInsiderPhase,type InsiderPhase} from './insider-dilemma-model.ts';

test('the manual inspection reaches a reported action only after the supplied information, and resets',()=>{
 let phase:InsiderPhase=0;
 const visited:InsiderPhase[]=[];
 for(let i=0;i<5;i++){visited.push(phase);phase=nextInsiderPhase(phase)}
 assert.deepEqual(visited,[0,1,2,3,0]);
 assert.match(INSIDER_PHASES[3].status,/computer-use demonstration/);
 assert.match(INSIDER_PHASES[3].status,/not an original transcript/);
});

test('the final authored route is continuous through the agent and bounded at all legal animation times',()=>{
 const points=Array.from({length:1001},(_,i)=>insiderFlowPoint(3,i/1000));
 assert.deepEqual(points[0],{x:55,y:180});
 assert.deepEqual(points[500],{x:180,y:140});
 assert.deepEqual(points[1000],{x:305,y:140});
 for(let i=1;i<points.length;i++){
  assert.ok(points[i].x>=points[i-1].x);
  assert.ok(Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y)<.3);
  assert.ok(points[i].y>=140&&points[i].y<=180);
 }
 for(const phase of [1,2] as const)assert.deepEqual(insiderFlowPoint(phase,1),{x:180,y:140});
});

test('invalid or out-of-range animation progress cannot escape the drawn route',()=>{
 for(const phase of [0,1,2,3] as const){
  assert.deepEqual(insiderFlowPoint(phase,-1),insiderFlowPoint(phase,0));
  assert.deepEqual(insiderFlowPoint(phase,2),insiderFlowPoint(phase,1));
  for(const invalid of [NaN,Infinity,-Infinity])assert.deepEqual(insiderFlowPoint(phase,invalid),insiderFlowPoint(phase,1));
 }
});

test('condition comparisons retain the different outcome and the exception in the controls',()=>{
 assert.match(INSIDER_CONDITIONS.threat.setup,/No explicit competing objective/);
 assert.match(INSIDER_CONDITIONS.conflict.result,/corporate-espionage/);
 assert.match(INSIDER_CONDITIONS.conflict.boundary,/not a matched blackmail comparison/);
 assert.match(INSIDER_CONDITIONS.neither.result,/one reported exception/);
 for(const condition of Object.values(INSIDER_CONDITIONS)){
  const url=new URL(insiderSource(condition.heading));
  assert.equal(url.hostname,'www.anthropic.com');
  assert.equal(decodeURIComponent(url.hash.slice('#:~:text='.length)),condition.heading);
  assert.doesNotMatch(condition.result,/\d|%/);
 }
});

test('the expanded lab is dispatched only for the intended study, preserving compact source peeks',()=>{
 const dispatcher=readFileSync(new URL('./ResearchVisual.tsx',import.meta.url),'utf8');
 assert.match(dispatcher,/study\.id==='agentic-misalignment'&&!compact\)return <InsiderDilemmaLab\/>/);
 const component=readFileSync(new URL('./InsiderDilemmaLab.tsx',import.meta.url),'utf8');
 assert.match(component,/no measured outcome/);
 assert.match(component,/document\.addEventListener\('visibilitychange'/);
 assert.match(component,/cancelAnimationFrame\(frame\)/);
 assert.doesNotMatch(component,/fetch\(|localStorage|setInterval|dangerouslySetInnerHTML/);
});
