import assert from 'node:assert/strict';
import test from 'node:test';
import { INCIDENT_STUDIES } from './incidents.ts';
import { findStudies, getStudy, READING_TRAILS } from './index.ts';
import { buildGuideContext } from '../../../server/observatory/context.ts';

test('incident records preserve setting, access, chronology, impact and limits at their evidence boundary',()=>{
  assert.equal(INCIDENT_STUDIES.length,9);
  for(const study of INCIDENT_STUDIES){
    const incident=study.incident!;
    assert.ok(incident,study.id);
    assert.ok(['real-world-incident','authorized-demonstration','controlled-evaluation'].includes(incident.classification));
    assert.equal(study.evidence,incident.classification==='real-world-incident'?'incident':'experiment',study.id);
    for(const date of [incident.occurredOn,incident.disclosedOn])assert.match(date,/20\d{2}/,study.id);
    for(const field of [incident.environment,incident.access,incident.trigger,incident.impact,incident.response,incident.evidenceBasis])assert.ok(field.length>15,study.id);
    assert.ok(incident.sequence.length>=3,study.id);
    for(const step of incident.sequence){assert.ok(step.title.length>8);assert.ok(step.detail.length>35);}
    assert.ok(!study.visual.values,'incident replays must not manufacture measurements');
    assert.equal(study.readingDepth,'primary-report');
    assert.equal(study.reviewedOn,'2026-10-22');
  }
});

test('the two requested intrusions remain distinct and independently discoverable',()=>{
  const hf=getStudy('hugging-face-agent-intrusion')!, cluster=getStudy('openai-research-cluster')!;
  assert.ok(findStudies({query:'Hugging Face hack',evidence:'incident'}).includes(hf));
  assert.ok(findStudies({query:'OpenAI own cluster',evidence:'incident'}).includes(cluster));
  assert.match(hf.limitation,/scorer/);
  assert.match(hf.incident!.evidenceBasis,/did not audit/);
  assert.match(cluster.limitation,/METR.*excluded/);
  assert.match(cluster.incident!.impact,/did not cause the Hugging Face breach/);
  assert.ok(!findStudies({evidence:'incident'}).some(study=>study.incident?.classification!=='real-world-incident'));
});

test('demonstrations, a bounded field trial and uncertain operator attribution keep their qualifications',()=>{
  assert.equal(getStudy('github-mcp-injection')!.incident!.classification,'authorized-demonstration');
  assert.equal(getStudy('echoleak-copilot')!.incident!.classification,'authorized-demonstration');
  assert.equal(getStudy('project-vend')!.incident!.classification,'controlled-evaluation');
  assert.match(getStudy('project-vend')!.incident!.environment,/real office shop/);
  assert.match(getStudy('rathbun-reputational-attack')!.limitation,/not independently established/);
  assert.match(getStudy('ai-orchestrated-espionage')!.limitation,/Humans chose targets/);
  assert.ok(READING_TRAILS.find(trail=>trail.id==='incidents')?.ids.includes('hugging-face-agent-intrusion'));
});

test('the guide retrieves requested incident names and retains the source limitation',()=>{
  for(const [question,id] of [['What happened in the Hugging Face hack?','hugging-face-agent-intrusion'],['Did agents take over OpenAI own cluster?','openai-research-cluster'],['What happened in the Replit database deletion?','replit-production-deletion']]){
    const context=buildGuideContext({mode:'explain',messages:[{role:'user',content:question}]});
    assert.equal(context.sources.find(source=>source.researchId)?.researchId,id,question);
    const packet=JSON.parse(context.system.split('SOURCE_DATA_JSON_START\n')[1].split('\nSOURCE_DATA_JSON_END')[0]);
    assert.equal(packet.research.find((record:{id:string})=>record.id===`R:${id}`).limitation,getStudy(id)!.limitation);
  }
});
