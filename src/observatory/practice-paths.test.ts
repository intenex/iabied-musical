import assert from 'node:assert/strict';
import test from 'node:test';
import {LEARNING_DRILLS} from './learning-model.ts';
import {ARGUMENT_CLAIMS,OBJECTIONS} from './content.ts';
import {getStudy} from './research/index.ts';
import {PRACTICE_PATHS,getPracticePath,isPracticeId} from './practice-paths.ts';
import {journeyHref,navigate,parseRoute,practiceHref} from './routing.ts';

test('every authored drill has a concrete existing activity, and unknown IDs cannot choose one',()=>{
  assert.deepEqual(Object.keys(PRACTICE_PATHS).sort(),LEARNING_DRILLS.map(item=>item.id).sort());
  for(const drill of LEARNING_DRILLS){
    const path=getPracticePath(drill.id)!;
    assert(path.action.length>60);
    const route=parseRoute(path.href);
    assert.notEqual(route.section,'home');
    assert.notEqual(route.section,'guide');
    assert.notEqual(route.section,'progress');
    if(route.section==='research')assert(getStudy(route.id!));
    if(route.section==='map')assert(ARGUMENT_CLAIMS.some(item=>item.id===route.id));
    if(route.section==='objections')assert(OBJECTIONS.some(item=>item.id===route.id));
  }
  for(const id of [undefined,'constructor','__proto__','drill-retired','neural-neuron','https://example.com']){
    assert.equal(isPracticeId(id),false);assert.equal(getPracticePath(id),undefined);
  }
});

test('practice navigation accepts only allowlisted question IDs and preserves journey context independently',()=>{
  const href=practiceHref(journeyHref('#/learn/generalization','first-steps','generalization'),'drill-signal');
  assert.deepEqual(parseRoute(href),{section:'learn',id:'generalization',journey:'first-steps',stop:'generalization',practice:'drill-signal'});
  assert.deepEqual(parseRoute('#/progress/drill-data'),{section:'progress',id:'drill-data'});
  for(const id of ['drill-retired','constructor','https://example.com','#/guide','drill-signal/extra']){
    assert.equal(parseRoute(`#/learn/neuron?practice=${encodeURIComponent(id)}`).practice,undefined);
    assert.equal(practiceHref('#/learn/neuron',id),'#/learn/neuron');
  }
  assert.equal(practiceHref('https://example.com','drill-signal'),'https://example.com');
  const original=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{configurable:true,value:{hash:''}});
  try{
    navigate('learn','attention',parseRoute(href));
    assert.deepEqual(parseRoute(location.hash),{section:'learn',id:'attention',journey:'first-steps',stop:'generalization',practice:'drill-signal'});
  }finally{
    if(original)Object.defineProperty(globalThis,'location',original);else Reflect.deleteProperty(globalThis,'location');
  }
});

test('activity URLs carry only an allowlisted question ID, without answers',()=>{
  for(const item of LEARNING_DRILLS){
    const href=practiceHref(getPracticePath(item.id)!.href,item.id);
    assert.deepEqual([...new URLSearchParams(href.split('?')[1]).keys()],['practice']);
    assert.equal(parseRoute(href).practice,item.id);
  }
});
