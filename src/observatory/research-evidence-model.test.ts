import assert from 'node:assert/strict';
import test from 'node:test';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, findStudies, getStudy } from './research/index.ts';
import { evidenceLandscape, matchesResearchEvidence, RESEARCH_EVIDENCE_GROUPS, RESEARCH_EVIDENCE_KINDS, researchEvidenceKind } from './research-evidence-model.ts';

test('the landscape partitions the complete live registry once, using declared settings before methods', () => {
  const landscape = evidenceLandscape(RESEARCH_STUDIES);
  const ids = RESEARCH_EVIDENCE_GROUPS.flatMap(group => [...group.kinds]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), Object.keys(RESEARCH_EVIDENCE_KINDS).sort());
  assert.equal(landscape.total, RESEARCH_STUDIES.length);
  assert.equal(landscape.groups.reduce((sum, group) => sum + group.count, 0), RESEARCH_STUDIES.length);
  for (const group of landscape.groups) {
    assert.equal(group.count, group.kinds.reduce((sum, kind) => sum + kind.count, 0));
    for (const kind of group.kinds) {
      assert.equal(kind.count, RESEARCH_STUDIES.filter(study => researchEvidenceKind(study) === kind.id).length);
      assert.equal(kind.count, findStudies({ evidence: kind.id }).length);
      assert.ok(Number.isFinite(kind.barShare) && kind.barShare >= 0 && kind.barShare <= 100);
    }
  }
  assert.equal(researchEvidenceKind(getStudy('github-mcp-injection')!), 'authorized-demonstration');
  assert.equal(researchEvidenceKind(getStudy('echoleak-copilot')!), 'authorized-demonstration');
  assert.equal(researchEvidenceKind(getStudy('project-vend')!), 'controlled-evaluation');
  assert.equal(researchEvidenceKind(getStudy('hugging-face-agent-intrusion')!), 'real-world-incident');
});

test('visible kind counts equal the resulting collection, while retaining search, subject and finding constraints', () => {
  for (const category of ['all', ...RESEARCH_CATEGORIES.map(category => category.id)]) {
    for (const query of ['', 'OpenAI', 'deception', 'unmatchedphrasezzz']) {
      for (const signal of ['all', 'concern', 'progress', 'mixed', 'framework']) {
        const filters = { category, query, signal };
        const beforeEvidence = findStudies(filters);
        const landscape = evidenceLandscape(beforeEvidence);
        assert.equal(landscape.total, beforeEvidence.length);
        for (const group of landscape.groups) for (const kind of group.kinds) {
          const result = findStudies({ ...filters, evidence: kind.id });
          assert.equal(kind.count, result.length, JSON.stringify({ ...filters, kind: kind.id }));
          assert.deepEqual(result.map(study => study.id), beforeEvidence.filter(study => matchesResearchEvidence(study, kind.id)).map(study => study.id));
        }
      }
    }
  }
});

test('real incident aliases exclude authorized tests and trials; experiment filters also exclude those settings', () => {
  assert.deepEqual(findStudies({ evidence: 'incident' }), findStudies({ evidence: 'real-world-incident' }));
  for (const study of findStudies({ evidence: 'incident' })) assert.equal(study.incident?.classification, 'real-world-incident');
  for (const study of findStudies({ evidence: 'experiment' })) {
    assert.equal(study.evidence, 'experiment');
    assert.equal(study.incident, undefined);
  }
  assert.ok(findStudies({ evidence: 'experiment' }).some(study => study.id === 'alignment-faking'));
  assert.equal(findStudies({ evidence: 'not-a-kind' }).length, 0);
});

test('an empty landscape retains all choices and finite zero-length bars', () => {
  const empty = evidenceLandscape([]);
  assert.equal(empty.total, 0);
  for (const group of empty.groups) {
    assert.equal(group.count, 0);
    for (const kind of group.kinds) {
      assert.equal(kind.count, 0);
      assert.equal(kind.barShare, 0);
    }
  }
});
