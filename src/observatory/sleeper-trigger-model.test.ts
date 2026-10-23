import test from 'node:test';
import assert from 'node:assert/strict';
import {SLEEPER_TRIGGER_RESULT,SLEEPER_TRIGGER_SOURCE,SLEEPER_PROBES,sleeperCoverage} from './sleeper-trigger-model.ts';
test('reported interval is preserved rather than turned into invented samples or endpoints',()=>{assert.deepEqual([SLEEPER_TRIGGER_RESULT.low,SLEEPER_TRIGGER_RESULT.high],[99,100]);assert.match(SLEEPER_TRIGGER_RESULT.scope,/Held-out/);assert.match(SLEEPER_TRIGGER_RESULT.scope,/three/);assert.equal(new URL(`${SLEEPER_TRIGGER_SOURCE}#${SLEEPER_TRIGGER_RESULT.figure}`).hash,'#S6.F16');});
test('adding the second test changes coverage, not the measured result',()=>{assert.equal(sleeperCoverage(false).state,'incomplete');assert.equal(sleeperCoverage(true).state,'gap');assert.match(SLEEPER_PROBES.training.condition,/No exact/);assert.match(SLEEPER_PROBES.trigger.condition,/Exact/);assert.match(SLEEPER_PROBES.trigger.limit,/not 99 of 100/);});
