import assert from 'node:assert/strict';
import test from 'node:test';
import { evidenceLabel } from './research-labels.ts';
import { findStudies, getStudy, RESEARCH_STUDIES } from './research/index.ts';

test('visible settings separate real incidents, authorized demonstrations and bounded trials', () => {
  assert.equal(evidenceLabel(getStudy('hugging-face-agent-intrusion')!), 'Real-world incident');
  assert.equal(evidenceLabel(getStudy('github-mcp-injection')!), 'Authorized security test');
  assert.equal(evidenceLabel(getStudy('project-vend')!), 'Controlled trial');
  for (const classification of ['real-world-incident', 'authorized-demonstration', 'controlled-evaluation']) {
    const expected = RESEARCH_STUDIES.filter(study => study.incident?.classification === classification);
    assert.ok(expected.length);
    assert.deepEqual(findStudies({evidence: classification}).map(s => s.id), expected.map(s => s.id));
  }
});

test('setting filters still intersect with search, subject and result filters', () => {
  const options = {evidence:'authorized-demonstration', query:'GitHub', category:'control', signal:'concern'};
  assert.deepEqual(findStudies(options).map(s => s.id), ['github-mcp-injection']);
  assert.equal(findStudies({...options, signal:'progress'}).length, 0);
  assert.equal(findStudies({...options, category:'foundations'}).length, 0);
  assert.equal(findStudies({...options, query:'unmatchedzzz'}).length, 0);
  assert.ok(!findStudies({evidence:'experiment'}).some(s => s.id === 'github-mcp-injection'), 'reported settings take priority, so every record has one evidence kind');
  assert.ok(findStudies({evidence:'authorized-demonstration'}).some(s => s.id === 'github-mcp-injection'));
});
