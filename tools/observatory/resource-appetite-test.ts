import assert from 'node:assert/strict';
import { advanceResourceRun, RESOURCE_CELLS, resourceDecision, resourceOutcome, resourceValue, startResourceRun, type ResourceSettings } from '../../src/observatory/resource-appetite-model.ts';

const finish = (settings: ResourceSettings) => {
  let run = startResourceRun(settings);
  for (let step = 0; step < RESOURCE_CELLS; step++) run = advanceResourceRun(run);
  assert.equal(run.complete, true, 'Every supplied setting has a finite run');
  assert.strictEqual(advanceResourceRun(run), run, 'A finished run cannot manufacture more cells');
  return run;
};
const settings: ResourceSettings = { goal: 'more', residual: false, preservation: 0 };
const initial = startResourceRun(settings), more = finish(settings);
assert.equal(initial.lamps, 3);
assert.equal(more.lamps, 6); assert.equal(more.taken, 3);
assert.deepEqual(more.decisions.map(step => step.gain), [2, 2, 2]);
assert.equal(initial.taken, 0, 'Decisions preserve previous material states');
assert.equal(initial.complete, false);
assert.match(resourceOutcome(advanceResourceRun(initial)).title, /Another lamp/);
settings.residual = true;
assert.equal(initial.settings.residual, false, 'The run owns its settings snapshot');

const enough = finish({ goal: 'enough', residual: false, preservation: 0 });
assert.equal(enough.lamps, 3); assert.equal(enough.taken, 0);
assert.equal(enough.decisions[0].gain, -1);
assert.equal(enough.decisions.length, 1, 'Once the unchanged tradeoff is rejected, there is no loop');
assert.equal(resourceDecision(enough), null);
assert.equal(resourceValue(3, 0, enough.settings).total, resourceValue(3, 0, more.settings).total, 'Both goals agree at the already achieved target');

const mixed = finish({ goal: 'enough', residual: true, preservation: 0 });
assert.equal(mixed.lamps, 6); assert.equal(mixed.taken, 3);
assert.deepEqual(mixed.decisions.map(step => step.gain), [1, 1, 1]);
assert.equal(mixed.decisions.at(-1)!.take.primary, mixed.decisions[0].keep.primary, 'The primary target stays saturated while another preference drives expansion');
assert.match(resourceOutcome(mixed).title, /One wish is full/);

const concerned = finish({ goal: 'more', residual: false, preservation: 3 });
assert.equal(concerned.taken, 0); assert.equal(concerned.decisions[0].gain, -1);
const both = finish({ goal: 'more', residual: true, preservation: 3 });
assert.equal(both.taken, 3, 'A concern is a tradeoff, not a magic unconditional prohibition');
assert.deepEqual(both.decisions.map(step => step.gain), [1, 1, 1]);
// Reconcile every material outcome with both plans' full accounting, including accumulated costs.
for (const goal of ['more', 'enough'] as const) for (const residual of [false, true]) for (const preservation of [0, 3] as const) {
  const run = finish({ goal, residual, preservation });
  assert.equal(run.lamps - 3, run.taken);
  assert.ok(run.taken <= 3);
  for (const decision of run.decisions) {
    for (const plan of [decision.keep, decision.take]) assert.equal(plan.total, plan.primary + plan.residual - plan.effort - plan.preservation);
    assert.equal(decision.take.effort - decision.keep.effort, 1);
    assert.equal(decision.take.preservation - decision.keep.preservation, preservation);
    assert.equal(decision.take.total - decision.keep.total, decision.gain);
    assert.equal(decision.choice === 'take', decision.gain > 0);
  }
}
assert.deepEqual(startResourceRun(), initial, 'Reset restores the same scene, objective and access');
console.log(JSON.stringify({ passed: true, combinations: 8, evidence: 'Local authored decision arithmetic, not observed AI motivation.', results: { ongoing: [more.lamps, 3 - more.taken], finite: [enough.lamps, 3 - enough.taken], residual: [mixed.lamps, 3 - mixed.taken], preservation: [concerned.lamps, 3 - concerned.taken] } }, null, 2));
