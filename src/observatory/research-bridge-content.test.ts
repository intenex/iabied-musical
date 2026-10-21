import assert from 'node:assert/strict';
import test from 'node:test';
import { ARGUMENT_CLAIMS } from './content.ts';
import { RESEARCH_STUDIES } from './research/index.ts';
import { RESEARCH_CONNECTION_GRAPH as graph, type ResearchConnection } from './research-connections-model.ts';
import { PREMISE_BRIDGES, READING_BRIDGES, BRIDGE_INFERENCE_CHECKS, bridgeSummary, getResearchBridge, getResearchBridgeByEndpoints, researchBridgeId } from './research-bridge-content.ts';

test('every real edge has exactly one authored explanation, with no extra associations', () => {
  const realPremises = graph.connections.filter(edge => edge.kind === 'premise-relevance').map(edge => edge.kind === 'premise-relevance' ? `${edge.studyId}|${edge.claimId}` : '').sort();
  const authoredPremises = Object.entries(PREMISE_BRIDGES).flatMap(([studyId, claims]) => Object.keys(claims).map(claimId => `${studyId}|${claimId}`)).sort();
  const realReading = graph.connections.filter(edge => edge.kind === 'related-reading').map(edge => edge.kind === 'related-reading' ? [...edge.studyIds].sort().join('|') : '').sort();
  assert.deepEqual(authoredPremises, realPremises);
  assert.deepEqual(Object.keys(READING_BRIDGES).sort(), realReading);
  assert.equal(realPremises.length, RESEARCH_STUDIES.reduce((sum,study)=>sum+new Set(study.claimIds).size,0));
  assert.ok(realReading.length >= 53, 'the original reading relationships remain represented');
  assert.equal(new Set(graph.connections.map(researchBridgeId)).size, graph.connections.length);
});

test('bridges retain exact endpoints, original links, reading depth and direction of metadata authorship', () => {
  for (const edge of graph.connections) {
    const bridge = getResearchBridge(edge)!;
    assert.ok(bridge, researchBridgeId(edge));
    assert.equal(bridge.id, researchBridgeId(edge));
    assert.equal(bridge.kind, edge.kind);
    assert.equal(bridge.endpoints.length, 2);
    assert.equal(bridge.endpoints[0].kind, 'study');
    assert.deepEqual(bridge.authoredBy, edge.kind === 'related-reading' ? edge.authoredBy : [edge.studyId]);
    if (edge.kind === 'premise-relevance') assert.deepEqual(bridge.endpoints.map(endpoint => endpoint.id), [edge.studyId, edge.claimId]);
    else assert.deepEqual(bridge.endpoints.map(endpoint => endpoint.id), edge.studyIds);
    for (const endpoint of bridge.endpoints) {
      if (endpoint.kind === 'study') {
        const source = RESEARCH_STUDIES.find(study => study.id === endpoint.id)!;
        assert.equal(endpoint.question, source.question);
        assert.equal(endpoint.method, source.method);
        assert.equal(endpoint.boundary, source.limitation);
        assert.equal(endpoint.readingDepth, source.readingDepth);
        assert.equal(endpoint.reviewedOn, source.reviewedOn);
        assert.deepEqual(endpoint.sources, [source.source, ...(source.additionalSources ?? [])]);
        assert.equal(endpoint.href, `#/research/${source.id}`);
      } else {
        const source = ARGUMENT_CLAIMS.find(claim => claim.id === endpoint.id)!;
        assert.equal(endpoint.method, source.claim);
        assert.equal(endpoint.boundary, source.uncertainty);
        assert.equal(endpoint.readingDepth, undefined);
        assert.deepEqual(endpoint.assumptions, source.premises);
        assert.deepEqual(endpoint.sources, source.sources);
        assert.equal(endpoint.href, `#/map/${source.id}`);
      }
      assert.ok(endpoint.question.endsWith('?'));
      assert.ok(endpoint.sources.length > 0);
      for (const source of endpoint.sources) assert.ok(new URL(source.url).protocol === 'https:');
    }
  }
});

test('each rationale and inference boundary is authored distinctly, not a generic fallback', () => {
  const connections = new Set<string>(), boundaries = new Set<string>();
  for (const edge of graph.connections) {
    const bridge = getResearchBridge(edge)!;
    assert.ok(bridge.relation.length >= 15 && bridge.relation.length <= 100, bridge.id);
    assert.ok(bridge.connection.length >= 90 && bridge.connection.length <= 430, bridge.id);
    assert.ok(bridge.inference.length >= 55 && bridge.inference.length <= 260, bridge.id);
    assert.ok(!/informs this premise|editorial reading link|relevant to the question/i.test(bridge.relation));
    assert.ok(!connections.has(bridge.connection), `repeated rationale ${bridge.id}`);
    assert.ok(!boundaries.has(bridge.inference), `repeated boundary ${bridge.id}`);
    connections.add(bridge.connection); boundaries.add(bridge.inference);
    assert.equal(bridgeSummary(edge), bridge.relation);
  }
});

test('reverse navigation preserves one explanation, while unauthored links have no rationale', () => {
  for (const edge of graph.connections) {
    const bridge = getResearchBridge(edge)!;
    const [a, b] = bridge.endpoints;
    assert.deepEqual(getResearchBridgeByEndpoints(a, b), bridge);
    assert.deepEqual(getResearchBridgeByEndpoints(b, a), bridge);
    if (edge.kind === 'related-reading') assert.deepEqual(getResearchBridge({ ...edge, studyIds: [edge.studyIds[1], edge.studyIds[0]], authoredBy: ['fabricated'] }), bridge);
  }
  const unauthored: ResearchConnection[] = [
    { kind: 'premise-relevance', studyId: 'toy-superposition', claimId: 'policy' },
    { kind: 'related-reading', studyIds: ['toy-superposition', 'ai-benefits-productivity'], authoredBy: ['toy-superposition'] },
    { kind: 'related-reading', studyIds: ['missing', 'ai-control'], authoredBy: [] },
  ];
  for (const edge of unauthored) assert.equal(getResearchBridge(edge), undefined);
  assert.equal(getResearchBridgeByEndpoints({ kind: 'claim', id: 'policy' }, { kind: 'claim', id: 'race' }), undefined);
  assert.equal(getResearchBridgeByEndpoints({ kind: 'study', id: 'ai-control' }, { kind: 'study', id: 'ai-control' }), undefined);
});

test('weak reading associations disclose that no combined or direct experiment was performed', () => {
  for (const pair of [
    ['ai-control', 'shutdown-resistance'], ['ai-control', 'sleeper-probes'], ['ai-control', 'researcher-sandbagging'],
    ['circuit-tracing', 'interp-illusions'], ['covert-sandbagging', 'noise-injection'],
  ]) {
    const bridge = getResearchBridgeByEndpoints({ kind: 'study', id: pair[0] }, { kind: 'study', id: pair[1] })!;
    assert.match(bridge.inference, /not test|not evaluate|not directly|not a direct|not a head-to-head/);
  }
  assert.match(getResearchBridgeByEndpoints({ kind: 'study', id: 'international-safety-2026' }, { kind: 'claim', id: 'policy' })!.inference, /does not recommend policies/);
  assert.match(getResearchBridgeByEndpoints({ kind: 'study', id: 'evaluation-awareness' }, { kind: 'claim', id: 'testing-gap' })!.inference, /do not classify.*alignment failure/);
});


test('selected inference checks refer only to real bridges and offer one warranted choice', () => {
  const real = new Set(graph.connections.map(researchBridgeId));
  assert.equal(Object.keys(BRIDGE_INFERENCE_CHECKS).length, 20);
  for (const [id, check] of Object.entries(BRIDGE_INFERENCE_CHECKS)) {
    assert.ok(real.has(id), id);
    assert.ok(check.question.endsWith('?'));
    assert.equal(check.choices.length, 2);
    assert.notEqual(check.choices[0], check.choices[1]);
    assert.ok(check.warranted === 0 || check.warranted === 1);
  }
});
