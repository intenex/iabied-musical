import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRoute,journeyHref,practiceHref} from './routing.ts';
import {incidentInferenceHref} from './incident-inference-model.ts';

test('authored incident selections survive source-to-claim links and trail or practice context',()=>{
  const href=incidentInferenceHref('#/map/agency',{incident:'hugging-face-agent-intrusion',inference:'enduring',evidence:'adaptation'});
  const route=parseRoute(practiceHref(journeyHref(href,'first-steps','wish'),'drill-premise'));
  assert.equal(route.section,'map');assert.equal(route.id,'agency');
  assert.equal(route.incident,'hugging-face-agent-intrusion');assert.equal(route.inference,'enduring');assert.equal(route.evidence,'adaptation');
  assert.equal(route.journey,'first-steps');assert.equal(route.stop,'wish');assert.equal(route.practice,'drill-premise');
});
test('an unknown incident cannot carry a claim or selected record into a room',()=>{
  const invalid=parseRoute('#/map/agency?incident=unknown&inference=enduring&evidence=access');
  assert.equal(invalid.incident,undefined);assert.equal(invalid.inference,undefined);assert.equal(invalid.evidence,undefined);
  const bounded=parseRoute('#/map/agency?incident=hugging-face-agent-intrusion&inference=evil&evidence=https://example.org');
  assert.equal(bounded.incident,'hugging-face-agent-intrusion');assert.equal(bounded.inference,undefined);assert.equal(bounded.evidence,undefined);
});
test('question routes select only known exercises and retain independent return context',()=>{
  const href=journeyHref('#/learn/attention?question=neural-attention','inside-networks','attention');
  assert.equal(parseRoute(href).question,'neural-attention');
  for(const id of ['', 'invented', '../drill-signal', 'https://example.org', 'x'.repeat(1000)]) assert.equal(parseRoute(`#/learn/attention?question=${encodeURIComponent(id)}`).question,undefined);
  assert.equal(parseRoute('#/map/generalization?question=reasoning-camera').question,'reasoning-camera');
  assert.deepEqual(parseRoute('#/map/agency'),{section:'map',id:'agency'});
});
