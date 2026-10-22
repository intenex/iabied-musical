import assert from 'node:assert/strict';
import test from 'node:test';
import { HORIZON_AGENTS, HORIZON_PROVENANCE, HORIZON_TASKS, type HorizonAgentId } from './task-horizon-data.ts';
import { attemptReading, horizonCurve, horizonEstimate, horizonPosition, humanInterval, humanTime, reportedTaskRate } from './task-horizon-model.ts';
import { findStudies, getStudy } from './research/index.ts';

test('reported intervals move with the success requirement for every archived agent', () => {
  for (const agent of Object.keys(HORIZON_AGENTS) as HorizonAgentId[]) {
    const half = horizonEstimate(agent, 50), reliable = horizonEstimate(agent, 80);
    for (const point of [half, reliable]) { assert.ok(point.low > 0 && point.low < point.estimate && point.estimate < point.high); assert.ok(horizonPosition(point.low) < horizonPosition(point.high)); }
    assert.ok(reliable.estimate < half.estimate);
    assert.ok(Math.abs(horizonCurve(agent, half.estimate) - .5) < 1e-12);
    assert.ok(Math.abs(horizonCurve(agent, reliable.estimate) - .8) < 1e-12);
    assert.ok(horizonCurve(agent, 1) > horizonCurve(agent, 60));
  }
  assert.deepEqual(horizonEstimate('mythos', 80), { estimate: 185.911829, low: 97.30292, high: 398.514614 });
  assert.ok(horizonEstimate('mythos', 50).estimate > 960, 'The new configuration needs the source’s sparse-long-task warning.');
});

test('archived examples retain unevenness, sample sizes and an actual recent improvement', () => {
  const words = HORIZON_TASKS[0], rule = HORIZON_TASKS[2], security = HORIZON_TASKS[3], training = HORIZON_TASKS[4];
  assert.equal(words.id, 'count_words/ai'); assert.deepEqual(words.attempts.sonnet37, { successes: 2, runs: 4 });
  assert.equal(rule.id, 'hypothesis_testing/mystery_function_8'); assert.deepEqual(rule.attempts.gpt4, { successes: 1, runs: 6 });
  assert.ok(words.humanMinutes < rule.humanMinutes && reportedTaskRate(words, 'sonnet37') < reportedTaskRate(rule, 'sonnet37'), 'Observed success is not forced to decrease with human duration.');
  assert.deepEqual(security.attempts.sonnet37, { successes: 0, runs: 4 }); assert.deepEqual(security.attempts.mythos, { successes: 4, runs: 4 });
  assert.deepEqual(training.attempts.mythos, { successes: 0, runs: 6 });
  for (const task of HORIZON_TASKS) for (const agent of Object.keys(HORIZON_AGENTS) as HorizonAgentId[]) {
    const { successes, runs } = task.attempts[agent]; assert.ok(Number.isInteger(successes) && Number.isInteger(runs) && successes >= 0 && runs > 0 && successes <= runs);
    assert.equal(reportedTaskRate(task, agent), successes / runs); assert.ok(task.humanMinutes > 0); assert.equal(new URL(task.definition).protocol, 'https:');
  }
  assert.match(attemptReading(training, 'mythos'), /does not establish impossibility/);
  assert.match(attemptReading(security, 'mythos'), /small sample is not a guarantee/);
});

test('duration geometry has a declared log scale and does not silently accept invalid times', () => {
  assert.equal(horizonPosition(.25), 0); assert.equal(horizonPosition(4096), 100);
  assert.ok(Math.abs((horizonPosition(16) - horizonPosition(4)) - (horizonPosition(64) - horizonPosition(16))) < 1e-12);
  for (const invalid of [0, -1, Infinity, NaN]) { assert.throws(() => horizonPosition(invalid), RangeError); assert.throws(() => horizonCurve('mythos', invalid), RangeError); }
  assert.equal(humanTime(.889561), '53 sec'); assert.equal(humanTime(60.388937), '60.4 min'); assert.equal(humanTime(1044.780145), '17.4 hr');
  assert.equal(humanInterval(97.30292, 398.514614), '1.6–6.6 hr');
});

test('provenance and research retrieval retain dates, source scope and criticism', () => {
  assert.equal(HORIZON_PROVENANCE.dataset, 'METR-Horizon-v1.1'); assert.match(HORIZON_PROVENANCE.summarySha256, /^[a-f0-9]{64}$/);
  assert.equal(HORIZON_PROVENANCE.updated, '2026-09-08');
  const record = getStudy('metr-task-horizons')!; assert.ok(record); assert.equal(record.evidence, 'benchmark');
  assert.ok(findStudies({ query: 'time horizon' }).some(study => study.id === record.id));
  assert.match(record.limitation, /scaffold|Scaffold/); assert.match(record.limitation, /runtime/);
  assert.ok(record.additionalSources?.some(source => source.url.includes('2610.12466v1')));
});
