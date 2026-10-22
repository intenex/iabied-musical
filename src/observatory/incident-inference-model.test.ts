import assert from 'node:assert/strict';
import test from 'node:test';
import { INFERENCE_RECORDS, INFERENCE_SOURCE_LENSES, INFERENCE_TESTS, INFERENCE_DIAGNOSTICS, inferenceRecord } from './incident-inference-content.ts';
import { INFERENCE_INCIDENT, incidentInferenceContext, incidentInferenceHref, evidenceForIncidentStep, type IncidentInferenceContext } from './incident-inference-model.ts';
import { getIncidentStepEvidence } from './research/incident-evidence.ts';
import { getStudy } from './research/index.ts';

test('changing the proposed conclusion never changes or synthesizes the historical observation', () => {
  const study = getStudy(INFERENCE_INCIDENT)!;
  assert.equal(INFERENCE_RECORDS.length, study.incident!.sequence.length);
  for (const item of INFERENCE_RECORDS) {
    const bounded = inferenceRecord(item.id, 'bounded');
    const enduring = inferenceRecord(item.id, 'enduring');
    assert.equal(bounded.record, enduring.record);
    assert.equal(item.evidence, getIncidentStepEvidence(INFERENCE_INCIDENT, study.incident!.sequence[item.step].title));
    assert.equal(evidenceForIncidentStep(item.step), item.id);
    assert.notEqual(enduring.connection.role, 'supports', 'no historical record proves persistence after a changed assignment');
    assert.ok(item.evidence.sources.every(source => new URL(source.url).protocol === 'https:'));
    assert.ok(item.evidence.observer && item.evidence.basis && item.evidence.limitation);
  }
  assert.equal(inferenceRecord('access', 'bounded').connection.role, 'insufficient', 'isolated access cannot establish a sustained project');
  assert.equal(inferenceRecord('adaptation', 'bounded').connection.role, 'supports');
  assert.equal(inferenceRecord('adaptation', 'enduring').connection.role, 'compatible');
  assert.deepEqual(Object.keys(INFERENCE_DIAGNOSTICS).sort(), INFERENCE_RECORDS.map(record=>record.id).sort());
  assert.equal(new Set(Object.values(INFERENCE_DIAGNOSTICS).map(item=>item.title)).size,4,'each observation has a distinct diagnostic mechanism');
  assert.match(INFERENCE_DIAGNOSTICS.adaptation.caption,/Blocked remote requests.*two distinct local techniques/);
  assert.match(INFERENCE_DIAGNOSTICS.access.caption,/one record needs the surrounding action pattern/);
});

test('context is a small allowlist, without unknown incident, judgment, destination or arbitrary values', () => {
  assert.equal(incidentInferenceContext({ incident: 'unreviewed-incident', inference: 'bounded' }), undefined);
  assert.deepEqual(incidentInferenceContext({ incident: INFERENCE_INCIDENT, inference: 'enduring', evidence: 'adaptation' }), { incident: INFERENCE_INCIDENT, inference: 'enduring', evidence: 'adaptation' });
  assert.deepEqual(incidentInferenceContext({ incident: INFERENCE_INCIDENT, inference: 'certain', evidence: '<script>' }), { incident: INFERENCE_INCIDENT });
  assert.deepEqual(incidentInferenceContext({ incident: INFERENCE_INCIDENT, inference: 'bounded', evidence: 'expansion', position: 'persuasive' } as never), { incident: INFERENCE_INCIDENT, inference: 'bounded', evidence: 'expansion' });
});

test('incident handoffs retain the selected question and preserve existing learning and journey context', () => {
  const context: IncidentInferenceContext = { incident: INFERENCE_INCIDENT, inference: 'enduring', evidence: 'coordination' };
  const href = incidentInferenceHref('#/map/agency?journey=first&stop=case&practice=transfer&question=reasoning-test', context);
  const params = new URLSearchParams(href.split('?')[1]);
  for (const [key, value] of Object.entries({ journey: 'first', stop: 'case', practice: 'transfer', question: 'reasoning-test', ...context })) assert.equal(params.get(key), value);
  assert.equal(href.split('?')[0], '#/map/agency');
  assert.equal(incidentInferenceHref('https://example.org', context), 'https://example.org');
  assert.equal(incidentInferenceHref('#/map/agency'), '#/map/agency');
  assert.equal(incidentInferenceHref('#/map/agency', { incident: 'invented' } as never), '#/map/agency');
});

test('different source scopes and proposed future checks remain explicit', () => {
  assert.notEqual(INFERENCE_SOURCE_LENSES.platform.question, INFERENCE_SOURCE_LENSES.behavior.question);
  assert.match(INFERENCE_SOURCE_LENSES.platform.motive, /inferred/);
  assert.match(INFERENCE_SOURCE_LENSES.behavior.limit, /excluded.*OpenAI.*compromise/);
  assert.equal(new Set(INFERENCE_TESTS.map(item => item.id)).size, 3);
  assert.match(INFERENCE_TESTS.find(item => item.id === 'task')!.why, /rule out/);
  assert.match(INFERENCE_TESTS.find(item => item.id === 'repeat')!.why, /both|Both/);
  assert.match(INFERENCE_TESTS.find(item => item.id === 'access')!.why, /missing access/);
});
