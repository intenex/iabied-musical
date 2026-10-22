import assert from 'node:assert/strict';
import {test} from 'node:test';
import {courtRecord,emptyCourtReading,firstCourtRecord,type CourtReading} from './court-inference-model.ts';
import type {CourtExhibitDefinition} from './court-exhibit-types.ts';

const exhibit:CourtExhibitDefinition={
  id:'review',choices:[{id:'limited',label:'Limited test',short:'A limited finding'}],
  evidence:[{id:'source-a',label:'First study',title:'Study',setup:'Setup',observed:'Finding',location:'Section 1',url:'https://example.org/a',kind:'test'},{id:'source-b',label:'Second study',title:'Study',setup:'Setup',observed:'Finding',location:'Section 2',url:'https://example.org/b',kind:'test'}],
  respond:(_choice,source)=>({title:'Limited',supported:'Tested',bridge:'Compare',missing:'New test',request:`Compare ${source}`,boundary:'No forecast'}),render:()=>null,
};

test('placements keep independent source, interpretation and private-reason snapshots',()=>{
  const draft:CourtReading={choice:'limited',source:'source-b',note:'My first reason'};
  const forConcern=courtRecord(draft,exhibit);
  draft.note='My challenge';draft.source='source-a';
  const forChallenge=courtRecord(draft,exhibit);
  assert.equal(forConcern.note,'My first reason');assert.equal(forConcern.sourceUrl,'https://example.org/b');assert.equal(forConcern.request,'Compare source-b');
  assert.equal(forChallenge.note,'My challenge');assert.equal(forChallenge.sourceUrl,'https://example.org/a');
  forChallenge.note='Edited placement';assert.equal(draft.note,'My challenge');assert.equal(forConcern.note,'My first reason');
});

test('unexamined and invalid readings remain open and use the current exhibit source',()=>{
  const unopened=courtRecord(emptyCourtReading('source-a'),exhibit);
  assert.equal(unopened.choice,'');assert.equal(unopened.interpretation,'No interpretation selected');
  assert.equal(unopened.sourceUrl,'https://example.org/a');
  const stale=courtRecord({choice:'foreign-choice',source:'foreign-source',note:'Keep this'},exhibit);
  assert.equal(stale.choice,'');assert.equal(stale.source,'source-a');assert.equal(stale.note,'Keep this');
  assert.equal(stale.request,'What evidence would move my view?');
});

test('first-exhibit compatibility keeps the installed-backdoor evidence distinct',()=>{
  const record=firstCourtRecord({choice:'all',source:'sleeper-agents',note:'Try another defense'});
  assert.equal(record.interpretation,'Failure of every safeguard');assert.equal(record.sourceUrl,'https://arxiv.org/html/2401.05566#S1');
  assert.match(record.request,/Which safeguard changes/);
});
