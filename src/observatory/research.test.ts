import assert from 'node:assert/strict';
import test from 'node:test';
import { ARGUMENT_CLAIMS, OBJECTIONS } from './content.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES, READING_TRAILS, findStudies, getStudy } from './research/index.ts';
import { buildGuideContext } from '../../server/observatory/context.ts';

test('research records resolve to primary HTTPS sources, known premises and explicit evidence boundaries',()=>{
  assert.equal(new Set(RESEARCH_STUDIES.map(s=>s.id)).size,RESEARCH_STUDIES.length);
  for(const s of RESEARCH_STUDIES){
    assert.match(s.id,/^[a-z0-9-]+$/); assert.ok(RESEARCH_CATEGORIES.some(c=>c.id===s.category));
    assert.equal(new URL(s.source.url).protocol,'https:');
    for(const link of s.additionalSources??[])assert.equal(new URL(link.url).protocol,'https:');
    for(const field of [s.finding,s.method,s.limitation,s.question,s.whyItMatters,s.visual.caption])assert.ok(field.length>20,`${s.id} needs substantive context`);
    for(const id of s.claimIds)assert.ok(ARGUMENT_CLAIMS.some(c=>c.id===id),`${s.id} -> ${id}`);
    for(const id of s.relatedIds??[])assert.ok(getStudy(id),`${s.id} -> ${id}`);
    if(s.visual.values){assert.equal(s.visual.kind,'comparison');assert.equal(s.visual.values.length,s.visual.labels.length);assert.ok(s.visual.values.every(v=>Number.isFinite(v)&&v>=0));assert.ok(s.visual.unit);}
  }
  for(const trail of READING_TRAILS)for(const id of trail.ids)assert.ok(getStudy(id),`${trail.id} -> ${id}`);
});

test('research search and filters intersect, and ordering never relabels evidence strength',()=>{
  assert.ok(findStudies({query:'alignment faking'}).some(s=>s.id==='alignment-faking'));
  assert.ok(findStudies({query:'A move predictor'}).some(s=>s.id==='othello-world-model'));
  for (const study of RESEARCH_STUDIES) assert.ok(findStudies({query:`  ${study.shortTitle.toUpperCase()}  `}).some(found=>found.id===study.id), `Visible headline must find ${study.id}`);
  const controlled=findStudies({category:'control',signal:'progress'});
  assert.ok(controlled.length>0);assert.ok(controlled.every(s=>s.category==='control'&&s.signal==='progress'));
  assert.equal(findStudies({query:'thisphrasehasnomatchingresearch'}).length,0);
  const newest=findStudies({sort:'newest'});assert.ok(newest.every((s,i)=>!i||newest[i-1].year>=s.year));
});

test('source packets stay bounded across every research question and book premise; research citations retain limits',()=>{
  const queries=[...RESEARCH_STUDIES.map(s=>s.question),...OBJECTIONS.map(o=>o.steelman),...ARGUMENT_CLAIMS.map(c=>c.claim)];
  for(const query of queries){
    const result=buildGuideContext({mode:'explain',messages:[{role:'user',content:query}]});
    assert.ok(result.system.length<25000);
    const packet=JSON.parse(result.system.split('SOURCE_DATA_JSON_START\n')[1].split('\nSOURCE_DATA_JSON_END')[0]);
    assert.ok(JSON.stringify(packet).length<=18000);
    for(const source of result.sources.filter(s=>s.researchId)){
      const original=getStudy(source.researchId!)!;assert.ok(original);
      const record=packet.research.find((s:{id:string})=>s.id===source.id);assert.equal(record.limitation,original.limitation);assert.equal(record.readingDepth,original.readingDepth);
    }
  }
});

test('named studies and benchmark acronyms outrank generic claim overlap in guide retrieval',()=>{
  const cases=[['What happened in BrowseComp?','evaluation-awareness'],['What did the SAD benchmark measure?','situational-awareness'],['What does shutdown resistance show?','shutdown-resistance'],['Does alignment faking prove malicious goals?','alignment-faking'],['What does the new CoT-Control work show?','cot-controllability'],['What are the limits of weak-to-strong generalization?','weak-to-strong'],['How did the AI Control protocol work?','ai-control']];
  for(const [question,id] of cases){
    const result=buildGuideContext({mode:'explain',messages:[{role:'user',content:'Tell me about learned optimization and the theory of internal goals.'},{role:'assistant',content:'We examined that argument.'},{role:'user',content:question}]});
    assert.equal(result.sources.find(s=>s.researchId)?.researchId,id,question);
  }
});
