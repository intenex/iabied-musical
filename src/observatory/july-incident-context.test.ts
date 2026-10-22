import assert from 'node:assert/strict';
import test from 'node:test';
import {JULY_INCIDENT_CONTEXT} from './july-incident-context.ts';
import {INCIDENT_STUDIES} from './research/incidents.ts';
import {findStudies} from './research/index.ts';

test('July reading context points to existing distinct cases and their canonical primary sources',()=>{
  assert.deepEqual(Object.keys(JULY_INCIDENT_CONTEXT).sort(),['hugging-face-agent-intrusion','openai-research-cluster']);
  const canonical=new Set(INCIDENT_STUDIES.flatMap(study=>[study.source,...study.additionalSources??[]]).map(source=>source.url));
  for(const [id,context] of Object.entries(JULY_INCIDENT_CONTEXT)){
    assert.notEqual(context.otherId,id);
    assert.ok(INCIDENT_STUDIES.some(study=>study.id===context.otherId));
    for(const item of [...context.timeline,...context.accounts,context.response]){
      for(const source of item.sources){
        const destination=new URL(source.url);const base=source.url.slice(0,source.url.indexOf('#'));
        assert.ok(canonical.has(base),`not a canonical source: ${base}`);
        assert.ok(destination.hash.length>1,'each explanation links to a passage or PDF page');
      }
    }
  }
});

test('the chronology does not turn separate attempts or restricted review into a single confirmed path',()=>{
  const cluster=JULY_INCIDENT_CONTEXT['openai-research-cluster'];
  assert.match(cluster.timeline[0].limit,/no evidence.*ran it.*separate attempt/);
  assert.match(cluster.timeline[1].text,/one run.*separate run/i);
  assert.match(cluster.accounts[1].text,/excluded.*OpenAI/);
  assert.match(cluster.accounts[1].limit,/neither independently confirms nor refutes/);
  assert.match(cluster.response.limit,/did not review/);
  const hf=JULY_INCIDENT_CONTEXT['hugging-face-agent-intrusion'];
  assert.match(hf.accounts[0].text,/inferred/);
  assert.match(hf.accounts[1].text,/rather than stealing answer keys/);
  assert.match(hf.accounts[1].limit,/does not dispute.*unauthorized access/);
  assert.match(hf.response.limit,/did not certify/);
});

test('common headline spellings reach canonical incidents without duplicate records',()=>{
  assert.ok(findStudies({query:'HuggingFace',evidence:'incident'}).some(study=>study.id==='hugging-face-agent-intrusion'));
  assert.ok(findStudies({query:'OpenAI cluster hack',evidence:'incident'}).some(study=>study.id==='openai-research-cluster'));
  assert.equal(INCIDENT_STUDIES.filter(study=>study.id==='hugging-face-agent-intrusion').length,1);
  assert.equal(INCIDENT_STUDIES.filter(study=>study.id==='openai-research-cluster').length,1);
});
