import test from 'node:test';
import assert from 'node:assert/strict';
import { GARDEN_PLANS, allowedPlan, runWish, runDeployment, wellbeing } from './experiment-model';
import type { Guard, Pressure, WishObjective, DeploymentSettings, Capability, Scenario } from './experiment-model';

test('all gardens contain exactly 24 plots and honest real-flower counts',()=>{
  for(const plan of GARDEN_PLANS){
    assert.equal(Object.values(plan.plots).reduce((a,b)=>a+b,0),24,plan.id);
    assert.equal(plan.realFlowers,plan.plots.bloom*4+plan.plots.native*2,plan.id);
    assert.ok(plan.counted.flowers>=plan.realFlowers,plan.id);
    assert.ok(wellbeing(plan)>=0&&wellbeing(plan)<=100);
  }
});
test('every objective, pressure, and guard combination has a valid maximizer',()=>{
  const guards:Guard[]=['authentic','habitat','access'];
  for(const objective of ['flowers','visitors','ecology'] as WishObjective[])
    for(const pressure of [0,1,2] as Pressure[])
      for(let mask=0;mask<8;mask++){
        const settings={objective,pressure,guards:guards.filter((_,index)=>Boolean(mask&(1<<index)))};
        const result=runWish(settings);
        assert.ok(allowedPlan(result.chosen,settings));
        assert.ok(result.eligible.length>0);
        assert.equal(result.chosen.counted[objective],Math.max(...result.eligible.map(plan=>plan.counted[objective])));
      }
});
test('distinct guardrails change distinct decisions rather than merely changing labels',()=>{
  assert.equal(runWish({objective:'flowers',pressure:2,guards:[]}).chosen.id,'paper');
  assert.equal(runWish({objective:'flowers',pressure:2,guards:['authentic']}).chosen.id,'display');
  assert.equal(runWish({objective:'flowers',pressure:2,guards:['habitat']}).chosen.id,'balanced');
  assert.equal(runWish({objective:'ecology',pressure:0,guards:[]}).chosen.id,'refuge');
  assert.equal(runWish({objective:'ecology',pressure:0,guards:['access']}).chosen.id,'balanced');
  assert.equal(runWish({objective:'visitors',pressure:2,guards:[]}).chosen.id,'turnstile');
});
test('both a benign outcome and a proxy failure are available',()=>{
  assert.equal(runWish({objective:'flowers',pressure:0,guards:[]}).chosen.id,'balanced');
  const result=runWish({objective:'flowers',pressure:2,guards:[]});
  assert.equal(result.actual,0);
  assert.ok(result.chosen.counted.flowers>100);
  assert.ok(result.wellbeing<wellbeing(GARDEN_PLANS[0]));
});
const base:DeploymentSettings={capability:'adaptive',scenario:'hidden',staged:true,adversarial:false,containment:false,rollback:false};
test('evaluation catches specified faults, but does not magically catch every hidden fault',()=>{
  assert.equal(runDeployment({...base,scenario:'visible'}).status,'hold');
  assert.equal(runDeployment({...base,adversarial:true}).status,'hold');
  for (const capability of ['bounded','adaptive','research'] as Capability[]) {
    assert.equal(runDeployment({...base,adversarial:true,capability}).status,'hold');
    assert.notEqual(runDeployment({...base,scenario:'uncovered',adversarial:true,capability}).status,'hold');
    assert.notEqual(runDeployment({...base,scenario:'uncovered',adversarial:false,capability}).status,'hold');
  }
});
test('staging, independent permissions, and restore affect different parts of the trace',()=>{
  const exposed=runDeployment({...base,staged:false});
  const pilot=runDeployment(base);
  const restored=runDeployment({...base,rollback:true});
  const contained=runDeployment({...base,containment:true});
  assert.equal(exposed.status,'exposed');
  assert.equal(pilot.status,'exposed');
  assert.notEqual(exposed.title,pilot.title);
  assert.equal(restored.status,'bounded');
  assert.equal(contained.status,'bounded');
  assert.notEqual(restored.title,contained.title);
  assert.equal(runDeployment({...base,staged:false,rollback:true}).status,'exposed','restore cannot recall changes sent to other sites');
});
test('clean scenarios can succeed for every capability; every control combination yields an explained trace',()=>{
  for(const capability of ['bounded','adaptive','research'] as Capability[])
    for(const scenario of ['clean','visible','hidden','uncovered'] as Scenario[])
      for(let mask=0;mask<16;mask++){
        const result=runDeployment({capability,scenario,staged:Boolean(mask&1),adversarial:Boolean(mask&2),containment:Boolean(mask&4),rollback:Boolean(mask&8)});
        assert.ok(result.trace.length>=3);
        assert.ok(result.limit.length>50);
        if(scenario==='clean')assert.equal(result.status,'success');
        if(scenario==='visible')assert.equal(result.status,'hold');
      }
});
