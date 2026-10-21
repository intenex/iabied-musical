import test from 'node:test';
import assert from 'node:assert/strict';
import { ARGUMENT_CLAIMS } from './content.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, type ResearchStudy } from './research/index.ts';
import {
  RESEARCH_CONNECTION_GRAPH as graph, buildResearchConnections, claimsForStudy, connectionPage,
  filterConnectionStudies, relatedStudies, studiesForClaim,
} from './research-connections-model.ts';

test('every graph connection is authored and every authored connection is represented', () => {
  assert.deepEqual(graph.invalidReferences, []);
  const keys = new Set<string>();
  for (const edge of graph.connections) {
    const key = JSON.stringify(edge.kind === 'premise-relevance' ? [edge.kind, edge.studyId, edge.claimId] : [edge.kind, ...edge.studyIds]);
    assert.ok(!keys.has(key), `duplicate ${key}`); keys.add(key);
    if (edge.kind === 'premise-relevance') {
      assert.ok(RESEARCH_STUDIES.find(study => study.id === edge.studyId)?.claimIds.includes(edge.claimId));
      assert.ok(ARGUMENT_CLAIMS.some(claim => claim.id === edge.claimId));
    } else {
      assert.equal(edge.studyIds.length, 2); assert.notEqual(...edge.studyIds);
      assert.ok(edge.authoredBy.length > 0);
      for (const author of edge.authoredBy) {
        assert.ok(edge.studyIds.includes(author));
        assert.ok(RESEARCH_STUDIES.find(study => study.id === author)?.relatedIds?.includes(edge.studyIds.find(id => id !== author)!));
      }
    }
  }
  for (const study of RESEARCH_STUDIES) {
    assert.deepEqual(claimsForStudy(graph, study.id).map(claim => claim.id).sort(), [...study.claimIds].sort());
    for (const id of study.relatedIds ?? []) assert.ok(relatedStudies(graph, study.id).some(other => other.id === id));
  }
});

test('category, shared premise and date do not fabricate related-reading edges', () => {
  const first = { ...RESEARCH_STUDIES[0], id: 'first', relatedIds: [] };
  const second = { ...first, id: 'second' };
  const synthetic = buildResearchConnections([first, second], ARGUMENT_CLAIMS);
  assert.deepEqual(relatedStudies(synthetic, 'first'), []);
  assert.equal(synthetic.connections.filter(edge => edge.kind === 'related-reading').length, 0);
});

test('one-way and reciprocal suggestions become one navigable edge with exact authorship', () => {
  const first = { ...RESEARCH_STUDIES[0], id: 'first', relatedIds: ['second', 'second'] };
  const second = { ...first, id: 'second', relatedIds: [] };
  const oneWay = buildResearchConnections([first, second], ARGUMENT_CLAIMS);
  assert.deepEqual(relatedStudies(oneWay, 'second').map(study => study.id), ['first']);
  assert.deepEqual(oneWay.connections.filter(edge => edge.kind === 'related-reading'), [{ kind: 'related-reading', studyIds: ['first', 'second'], authoredBy: ['first'] }]);
  const reciprocal = buildResearchConnections([first, { ...second, relatedIds: ['first'] }], ARGUMENT_CLAIMS);
  assert.deepEqual(reciprocal.connections.filter(edge => edge.kind === 'related-reading'), [{ kind: 'related-reading', studyIds: ['first', 'second'], authoredBy: ['first', 'second'] }]);
});

test('dangling and self references are reported and never drawn', () => {
  const study: ResearchStudy = { ...RESEARCH_STUDIES[0], id: 'only', claimIds: ['missing-claim', ARGUMENT_CLAIMS[0].id], relatedIds: ['missing-study', 'only'] };
  const synthetic = buildResearchConnections([study], ARGUMENT_CLAIMS);
  assert.equal(synthetic.invalidReferences.length, 3);
  assert.equal(synthetic.connections.length, 1);
  assert.deepEqual(relatedStudies(synthetic, 'only'), []);
});

test('filters and premise neighborhoods use actual corpus membership', () => {
  for (const category of RESEARCH_CATEGORIES) {
    const visible = filterConnectionStudies(graph, category.id);
    assert.deepEqual(visible, RESEARCH_STUDIES.filter(study => study.category === category.id));
    for (const claim of ARGUMENT_CLAIMS) assert.deepEqual(studiesForClaim(graph, claim.id, visible), visible.filter(study => study.claimIds.includes(claim.id)));
  }
  assert.ok(filterConnectionStudies(graph, 'all', '  MISGENERALIZATION  ').some(study => study.id === 'goal-misgeneralization'));
  assert.deepEqual(filterConnectionStudies(graph, 'all', 'no_such_result_zzz'), []);
});

test('pagination keeps every result accessible, clamps stale pages, and bounds node count', () => {
  const studies = studiesForClaim(graph, 'research');
  assert.ok(studies.length > 4);
  const pages = Array.from({ length: Math.ceil(studies.length / 4) }, (_, page) => connectionPage(studies, page, 4));
  assert.deepEqual(pages.flatMap(page => page.items), studies);
  assert.ok(pages.every(page => page.items.length <= 4));
  assert.equal(connectionPage(studies, 100, 4).page, pages.length - 1);
  assert.deepEqual(connectionPage([], 7), { items: [], page: 0, pages: 1, total: 0 });
});
