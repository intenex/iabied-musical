import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SCIENCE_RACKS,SCIENCE_TESTED,SCIENCE_SOURCES,INITIAL_SCIENCE_BENCH,selectScienceRack,openScienceRack,compareScienceRacks,SCIENCE_RECEIPTS} from './science-benefits-model.ts';
import {getStudy,READING_TRAILS} from './research/index.ts';

test('the three selected sets preserve the original aggregate observations, not rates or invented compounds',()=>{
 assert.equal(SCIENCE_TESTED,240);assert.deepEqual(SCIENCE_RACKS.map(r=>[r.id,r.hits]),[['score',40],['novelty',9],['low',0]]);
 const component=readFileSync(new URL('./ScienceBenefits.tsx',import.meta.url),'utf8');
 assert.match(component,/not randomized comparisons/);assert.match(component,/80% growth inhibition at 50 µM in LB/);assert.match(component,/no molecular identities or scores/);
 assert.match(component,/Clinical isolates are bacteria from patients/);assert.match(component,/11 JULY 2026/);assert.match(component,/Suppression is not eradication/);
 assert.match(SCIENCE_RECEIPTS.patients.detail,/do not establish human safety or efficacy/);assert.match(SCIENCE_RECEIPTS.nothing.detail,/can be useful before/);
});
test('changing an objective preserves opened receipts; reset closes them without mutating the initial state',()=>{
 const initial=structuredClone(INITIAL_SCIENCE_BENCH);let state=openScienceRack(INITIAL_SCIENCE_BENCH);
 state=selectScienceRack(state,'novelty');assert.deepEqual(state.opened,['score']);state=openScienceRack(state);assert.deepEqual(state.opened,['score','novelty']);
 assert.equal(openScienceRack(state),state);state=selectScienceRack(state,'low');state=openScienceRack(state);assert.deepEqual(state.opened,['score','novelty','low']);
 assert.deepEqual(compareScienceRacks(INITIAL_SCIENCE_BENCH).opened,['score','novelty','low']);assert.deepEqual(INITIAL_SCIENCE_BENCH,initial);
});
test('scientific benefit records retain experiment/benchmark distinctions, dates and explicit editorial policy bridges',()=>{
 const study=getStudy('ai-antibiotic-discovery')!,af=getStudy('alphafold-structure-prediction')!;
 assert.equal(study.evidence,'experiment');assert.equal(af.evidence,'benchmark');assert.equal(study.signal,'progress');
 assert.equal(study.source.url,SCIENCE_SOURCES.discovery.url);assert.equal(study.additionalSources![0].url,SCIENCE_SOURCES.followup.url);
 assert.match(study.additionalSources![0].label,/11 July 2026/);assert.deepEqual(study.claimIds,['policy','race']);
 assert.ok(READING_TRAILS.find(trail=>trail.id==='choices')!.ids.includes(study.id));
});
