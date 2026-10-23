import assert from 'node:assert/strict';
import test from 'node:test';
import {findStudies,getStudy} from './index.ts';
import {getIncidentStepEvidence} from './incident-evidence.ts';
import {buildGuideContext} from '../../../server/observatory/context.ts';
import {getResearchBridgeByEndpoints} from '../research-bridge-content.ts';

test('the compromised release is discoverable as an incident while attempted destruction stays distinct from execution',()=>{
  const study=getStudy('amazon-q-compromised-release')!;
  assert.ok(findStudies({query:'Amazon Q',evidence:'incident'}).includes(study));
  assert.equal(study.incident!.classification,'real-world-incident');
  assert.match(study.takeaway,/syntax error prevented.*running/);
  assert.match(study.incident!.impact,/compromised extension was distributed.*no changes/);
  assert.match(study.limitation,/not a demonstrated agent wiping customer systems/);
  assert.ok(study.additionalSources?.some(source=>new URL(source.url).hostname==='research.jfrog.com'));
  const delivery=getIncidentStepEvidence(study.id,'Ship altered assistant code')!;
  const execution=getIncidentStepEvidence(study.id,'Separate delivery from execution')!;
  assert.match(delivery.limitation,/desired action.*not an observed record/);
  assert.match(execution.limitation,/not evidence that an agent refused/);
  const comparison=getResearchBridgeByEndpoints({kind:'study',id:study.id},{kind:'study',id:'replit-production-deletion'})!;
  assert.match(comparison.inference,/instruction is not a deletion record/);
});

test('the extortion account retains human direction, target uncertainty and reconstructed-example labels',()=>{
  const study=getStudy('claude-data-extortion')!;
  assert.ok(findStudies({query:'GTG-2002',evidence:'incident'}).includes(study));
  assert.match(study.finding,/17 targeted.*criminal supplied the objective/);
  assert.match(study.limitation,/without public independent victim logs/);
  assert.match(study.limitation,/not a confirmed count of successful breaches or ransom payments/);
  assert.match(study.limitation,/example notes are simulated/);
  assert.match(getIncidentStepEvidence(study.id,'Supply the criminal objective')!.limitation,/not a verbatim recovered instruction file/);
  assert.match(getIncidentStepEvidence(study.id,'Prepare tailored demands')!.limitation,/not evidence of money received/);
  const comparison=getResearchBridgeByEndpoints({kind:'study',id:study.id},{kind:'study',id:'ai-orchestrated-espionage'})!;
  assert.match(comparison.inference,/separate campaigns.*automation estimate does not apply/);
});

test('local guide retrieval returns each incident with its actual evidence boundary, without an AI request',()=>{
  for(const [question,id] of [['Did Amazon Q delete customer files?','amazon-q-compromised-release'],['What happened in GTG-2002 data extortion?','claude-data-extortion']]){
    const context=buildGuideContext({mode:'explain',messages:[{role:'user',content:question}]});
    assert.equal(context.sources.find(source=>source.researchId)?.researchId,id,question);
    const packet=JSON.parse(context.system.split('SOURCE_DATA_JSON_START\n')[1].split('\nSOURCE_DATA_JSON_END')[0]);
    assert.equal(packet.research.find((item:{id:string})=>item.id===`R:${id}`).limitation,getStudy(id)!.limitation);
    assert.equal(context.sources.find(source=>source.researchId===id)?.url,getStudy(id)!.source.url);
  }
});
