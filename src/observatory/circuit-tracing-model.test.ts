import test from 'node:test';
import assert from 'node:assert/strict';
import {CIRCUIT_BIOLOGY,CIRCUIT_PROMPT,CIRCUIT_REPORTED,circuitEvidence,circuitFrame,type CircuitNode} from './circuit-tracing-model.ts';

test('the separate intervention changes the reported completion while preserving the Dallas prompt',()=>{
 const original=circuitFrame('original'),swapped=circuitFrame('california');
 assert.equal(original.prompt,swapped.prompt);assert.equal(original.prompt,CIRCUIT_PROMPT);assert.match(swapped.prompt,/Dallas/);assert.doesNotMatch(swapped.prompt,/Oakland|California/);
 assert.equal(original.completion,'Austin');assert.equal(swapped.completion,'Sacramento');
 assert.equal(original.intervention,null);assert.equal(swapped.intervention,CIRCUIT_REPORTED.california);
 assert.equal(CIRCUIT_REPORTED.california.suppressed,'Texas');assert.equal(CIRCUIT_REPORTED.california.injected,'California');assert.equal(CIRCUIT_REPORTED.california.donorCity,'Oakland');
 assert.equal(circuitFrame('original').completion,'Austin','returning to the original condition is reversible');
});

test('the simplified graph preserves converging routes, the shortcut, and direct output paths',()=>{
 const graph=circuitFrame('original').edges;
 const has=(from:CircuitNode,to:CircuitNode)=>graph.some(edge=>edge.from===from&&edge.to===to);
 assert.ok(has('dallas','state'));assert.ok(has('capital','capitalType'));
 assert.ok(has('state','austinFeatures'));assert.ok(has('capitalType','austinFeatures'));
 assert.ok(has('state','output'));assert.ok(has('capitalType','output'));assert.ok(has('austinFeatures','output'));
 assert.equal(graph.find(edge=>edge.kind==='shortcut')?.from,'dallas');assert.equal(graph.find(edge=>edge.kind==='shortcut')?.to,'austinFeatures');
 const swapped=circuitFrame('california').edges;
 assert.deepEqual(swapped,graph,'the separate report adds no edges to the original circuit');
 assert.equal(new Set(swapped.map(edge=>edge.id)).size,swapped.length);
});

test('original edge endpoints retain their Texas and Austin identities in both conditions',()=>{
 const original=circuitFrame('original'),swapped=circuitFrame('california');
 assert.deepEqual(swapped.nodes,original.nodes);
 assert.equal(swapped.nodes.find(node=>node.id==='state')?.label,'Texas');
 assert.equal(swapped.nodes.find(node=>node.id==='output')?.label,'Austin');
 assert.equal(swapped.nodes.find(node=>node.id==='austinFeatures')?.label,'Promote Austin');
 assert.ok(swapped.nodes.every(node=>!/California|Sacramento/.test(node.label)));
 for(const edge of swapped.edges){assert.ok(swapped.nodes.some(node=>node.id===edge.from));assert.ok(swapped.nodes.some(node=>node.id===edge.to));}
});

test('inspection keeps original nodes distinct from the separate intervention receipt',()=>{
 assert.match(circuitEvidence('austinFeatures').detail,/no post-swap activation measurements/);
 assert.match(circuitEvidence('swappedOutput').detail,/not a newly traced route or a measured effect size/);
 assert.equal(circuitEvidence('intervention').source,`${CIRCUIT_BIOLOGY}#dives-tracing-swap`);
 assert.match(circuitEvidence('state').detail,/several Texas-related features/);
 assert.equal(circuitEvidence('output').title,'Original completion: Austin');
 for(const node of ['dallas','capital','state','capitalType','austinFeatures','output','intervention','swappedOutput'] as const){const receipt=circuitEvidence(node);assert.ok(receipt.title&&receipt.detail&&receipt.location);assert.match(receipt.source,/^https:\/\/transformer-circuits\.pub\/2025\/attribution-graphs\/biology\.html#dives-tracing/);}
});
