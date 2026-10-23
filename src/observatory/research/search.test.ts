import test from 'node:test';
import assert from 'node:assert/strict';
import {findStudies,RESEARCH_STUDIES} from './index.ts';

const ids=(query:string)=>findStudies({query}).map(study=>study.id);
test('ordinary possessives and punctuation still find the named incident',()=>{
  for(const query of ["OpenAI's cluster",'OpenAI’s cluster','OPENAI CLUSTER','OpenAI’s cluster?'])assert.deepEqual(ids(query),['openai-research-cluster'],query);
  for(const query of ['Hugging Face hack','Hugging-Face hack','Hugging‑Face hack','Hugging Face: hack?'])assert.deepEqual(ids(query),['hugging-face-agent-intrusion'],query);
  assert.deepEqual(ids('chain-of-thought'),ids('chain of thought'));
});
test('normalization retains all-word search and explicit filters and ordering',()=>{
  assert.deepEqual(ids('Hugging-Face quokka-unmentioned'),[]);
  assert.equal(ids('   ').length,RESEARCH_STUDIES.length);
  const query='chain-of-thought';
  const expected=findStudies({query}).filter(study=>study.category==='control'&&study.signal==='mixed');
  assert(expected.length>0,'The filter case must exercise real matching records');
  assert.deepEqual(findStudies({query,category:'control',signal:'mixed'}),expected);
  const incident=findStudies({query:"OpenAI's cluster",evidence:'incident'});
  assert.deepEqual(incident.map(study=>study.id),['openai-research-cluster']);
  assert.deepEqual(findStudies({query:"OpenAI's cluster",evidence:'theory'}),[]);
  const sorted=findStudies({query,sort:'oldest'});
  assert(sorted.every((study,index)=>index===0||study.year>=sorted[index-1].year));
  assert.deepEqual([...sorted].map(study=>study.id).sort(),[...ids(query)].sort());
});
