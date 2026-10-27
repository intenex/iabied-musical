import assert from 'node:assert/strict';
import test from 'node:test';
import { NIST_CASES,NIST_DEFAULT,NIST_SAFEGUARDS,nistActionLink,nistFrame,nistIncidentPlan,type NistSettings } from './nist-incident-model.ts';

test('all 64 fictional configurations terminate and obey ownership, source, test, and escalation dependencies',()=>{
 for(const id of ['old-map','invented-source'] as const)for(let bits=0;bits<32;bits++){
  const settings=Object.fromEntries(NIST_SAFEGUARDS.map((item,i)=>[item.id,Boolean(bits&(1<<i))])) as NistSettings;
  const plan=nistIncidentPlan(id,settings),last=plan.events.at(-1)!;
  assert.ok(plan.events.length>=2&&plan.events.length<=12);
  assert.equal(plan.events[0].station,'report');
  assert.ok(plan.gap.length>20);
  if(!settings.owner){assert.equal(plan.outcome,'unassigned');assert.equal(last.exposure,'original');assert.ok(!plan.events.some(e=>e.station==='repair'));}
  else if(!settings.source){assert.equal(plan.outcome,'untraced');assert.equal(last.revision,0);assert.equal(last.exposure,settings.hold?'held':'original');}
  else if(!settings.variants){assert.equal(plan.outcome,'narrow-test');assert.equal(last.test,'one-pass');assert.equal(last.exposure,settings.hold?'held':'candidate-one');}
  else if(!settings.revisit){assert.equal(plan.outcome,'unresolved-test');assert.equal(last.test,'variant-fail');assert.equal(last.revision,1);assert.equal(last.exposure,settings.hold?'held':'original');}
  else {assert.equal(plan.outcome,'scoped-recheck');assert.equal(last.revision,2);assert.equal(last.test,'two-pass');assert.equal(last.exposure,'candidate-two');}
 }
});
test('escalation actually returns through source, correction, and tests, retaining failed evidence',()=>{
 const plan=nistIncidentPlan('old-map',{owner:true,source:true,variants:true,hold:true,revisit:true});
 assert.deepEqual(plan.events.map(e=>e.station),['report','owner','hold','source','repair','test','review','source','repair','test','review']);
 assert.equal(plan.events[5].test,'variant-fail');assert.equal(plan.events[9].test,'two-pass');
 assert.equal(plan.events[7].revision,1);assert.equal(plan.events[8].revision,2);
 assert.equal(plan.events[2].exposure,'held');assert.equal(plan.events[9].exposure,'held');
 assert.equal(plan.events[10].exposure,'candidate-two');
});
test('case choice changes diagnosis, failed wording, and second correction rather than just a label',()=>{
 const s={...NIST_DEFAULT,variants:true,revisit:true};
 const a=nistIncidentPlan('old-map',s),b=nistIncidentPlan('invented-source',s);
 for(const i of [0,3,4,5,7,8,10])assert.notEqual(a.events[i].detail,b.events[i].detail);
 assert.match(a.events[3].detail,/real visitor booklet/);assert.match(b.events[3].detail,/no such entry/);
 assert.match(a.events[7].detail,/afternoon index/);assert.match(b.events[7].detail,/group-visit template/);
 assert.match(a.gap,/untested/);assert.match(b.gap,/untested/);
});
test('containment changes exposure without inventing diagnosis or test success',()=>{
 const a=nistIncidentPlan('old-map',NIST_DEFAULT),b=nistIncidentPlan('old-map',{...NIST_DEFAULT,hold:true});
 assert.equal(a.outcome,b.outcome);assert.equal(a.events.at(-1)!.test,b.events.at(-1)!.test);
 assert.equal(a.events.at(-1)!.exposure,'candidate-one');assert.equal(b.events.at(-1)!.exposure,'held');
 const s={...NIST_DEFAULT,owner:false,hold:true};assert.equal(nistIncidentPlan('old-map',s).events.at(-1)!.exposure,'original');
});
test('each test result matches its declared candidate correction in both testing modes and after recheck',()=>{
 assert.match(NIST_CASES['old-map'].firstFix,/today’s closure notice/);
 assert.match(NIST_CASES['invented-source'].firstFix,/otherwise show the desk notice/);
 for(const variants of [false,true])for(const id of ['old-map','invented-source'] as const){
  const expected=id==='old-map'?'the closure notice':'the desk notice';
  const unexpected=id==='old-map'?'the desk notice':'the closure notice';
  const plan=nistIncidentPlan(id,{...NIST_DEFAULT,variants,revisit:true});
  const tests=plan.events.filter(event=>event.station==='test');
  assert.equal(tests.length,variants?2:1);
  for(const event of tests){
   assert.ok(event.brief.includes(expected));assert.ok(event.detail.includes(expected));
   assert.ok(!event.brief.includes(unexpected));assert.ok(!event.detail.includes(unexpected));
   if(event.revision===1&&variants)assert.match(event.detail,/still produces the original wrong answer/);
  }
 }
});
test('source actions link to verified physical PDF pages and boundary language remains explicit',()=>{
 for(const action of NIST_SAFEGUARDS){assert.ok(action.page>0);assert.equal(action.pdfPage,action.page+3);assert.match(nistActionLink(action.pdfPage),new RegExp(`#page=${action.pdfPage+1}$`));}
 assert.match(NIST_CASES['old-map'].source,/real source can still be stale/);
 const all=nistIncidentPlan('old-map',{owner:true,source:true,variants:true,hold:true,revisit:true});
 assert.match(all.events[9].detail,/not a deployment evaluation/);
 assert.match(all.events.at(-1)!.detail,/report stays available/);
});
test('bounded frame rejects nonfinite positions and malformed lengths',()=>{
 assert.equal(nistFrame(-4,3),0);assert.equal(nistFrame(99,3),2);assert.equal(nistFrame(1.9,3),1);
 for(const x of [NaN,Infinity,-Infinity])assert.throws(()=>nistFrame(x,3),RangeError);
 for(const n of [0,-1,1.2,NaN])assert.throws(()=>nistFrame(0,n),RangeError);
});
