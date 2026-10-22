import assert from 'node:assert/strict';
import test from 'node:test';
import {findStudies} from './research/index.ts';
import {RESEARCH_SEARCH_PATHS,suggestedResearchPaths} from './research-search-paths.ts';

test('every curated question reaches source records while preserving the meaning of its explicit filter',()=>{
  for(const path of RESEARCH_SEARCH_PATHS){
    const results=findStudies(path);assert.ok(results.length>0,path.id);assert.ok(results.some(study=>study.id===path.startWith),path.id);
    if(path.category)assert.ok(results.every(study=>study.category===path.category));
    if(path.evidence==='incident')assert.ok(results.every(study=>study.incident?.classification==='real-world-incident'));
  }
});
test('ordinary visitor wording offers related starting points rather than changing the query or claiming an answer',()=>{
  for(const [question,id] of [['Can AI lie to us?','deception'],['Can we turn it off?','shutdown'],['How do we look inside AI?','inside'],['hacks','incidents'],['Can AI help people?','benefits'],['How do we catch its mistakes?','oversight']]){
    assert.ok(suggestedResearchPaths(question).some(path=>path.id===id),question);
    assert.ok(suggestedResearchPaths(question).length<=2);
  }
  assert.deepEqual(suggestedResearchPaths('Hugging Face'),[]);
  assert.deepEqual(suggestedResearchPaths('policy studies'),[]);
  assert.deepEqual(suggestedResearchPaths(''),[]);
});
