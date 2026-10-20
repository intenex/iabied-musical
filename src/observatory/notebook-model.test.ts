import test from 'node:test';
import assert from 'node:assert/strict';
import { blankNotebook, notebookText, parseNotebook } from './notebook-model.ts';
import { parseRoute } from './routing.ts';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';

test('malformed or unsupported saved notebooks recover without trusting unknown data', () => {
  for (const raw of [null, '{broken', 'null', '[]', '{"version":2}', 'x'.repeat(100001)]) assert.deepEqual(parseNotebook(raw), blankNotebook());
  const restored = parseNotebook(JSON.stringify({version:1, positions:{good:'uncertain',bad:'convince-me','<script>':'persuasive'}, completed:['wish','wish',12,{}], reflections:27}));
  assert.deepEqual(restored, {version:1,positions:{good:'uncertain'},completed:['wish'],reflections:''});
});

test('notebook round-trips valid positions and notes, and export includes the actual reflection', () => {
  const n = {...blankNotebook(), positions:{generalization:'unconvinced' as const}, reflections:'I am not sure training implies goals.',completed:['wish']};
  assert.deepEqual(parseNotebook(JSON.stringify(n)), n);
  const exported = notebookText(n, {generalization:'Training behavior'});
  assert.ok(exported.includes('Training behavior: unconvinced'));
  assert.ok(exported.includes(n.reflections));
  assert.equal(parseNotebook(JSON.stringify({...n,reflections:'a'.repeat(20000)})).reflections.length,12000);
});

test('routes tolerate malformed links and preserve supported deep links', () => {
  assert.deepEqual(parseRoute('#/map/generalization'),{section:'map',id:'generalization'});
  assert.deepEqual(parseRoute('#/map/%E0%A4%A'),{section:'map',id:undefined});
  assert.equal(parseRoute('#/unknown').section,'home');
  assert.equal(parseRoute('#/lab/proxy').section,'wish');
  assert.equal(parseRoute('#/lab/oversight').section,'deployment');
});

test('every source and argument dependency resolves, with no dependency cycles', () => {
  const ids = new Set(ARGUMENT_CLAIMS.map(c=>c.id));
  assert.equal(ids.size,ARGUMENT_CLAIMS.length);
  assert.equal(new Set(OBJECTIONS.map(o=>o.id)).size,OBJECTIONS.length);
  for(const item of [...ARGUMENT_CLAIMS,...OBJECTIONS]) {
    assert.ok(item.locators.length>0,item.id+' requires a book locator');
    assert.ok(item.evidenceWouldChange.length>40,item.id+' requires a meaningful falsification prompt');
    for(const s of item.sources) assert.equal(new URL(s.url).protocol,'https:');
  }
  for(const o of OBJECTIONS) for(const id of o.claimIds) assert.ok(ids.has(id),`${o.id}: ${id}`);
  const visiting=new Set<string>(), visited=new Set<string>();
  function visit(id:string) {
    assert.ok(!visiting.has(id),`cycle at ${id}`); if(visited.has(id)) return;
    const c=ARGUMENT_CLAIMS.find(c=>c.id===id); assert.ok(c,`missing ${id}`);
    visiting.add(id); c.dependsOn.forEach(visit); visiting.delete(id); visited.add(id);
  }
  ARGUMENT_CLAIMS.forEach(c=>visit(c.id));
});
