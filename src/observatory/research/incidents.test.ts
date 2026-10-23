import assert from 'node:assert/strict';
import test from 'node:test';
import { INCIDENT_STUDIES } from './incidents.ts';
import {SCOPE_INCIDENT_STUDIES} from './incident-scope-additions.ts';
import { findStudies, getStudy, READING_TRAILS } from './index.ts';
import { buildGuideContext } from '../../../server/observatory/context.ts';

test('incident records preserve setting, access, chronology, impact and limits at their evidence boundary',()=>{
  assert.ok(INCIDENT_STUDIES.length>0);
  assert.equal(new Set(INCIDENT_STUDIES.map(study=>study.id)).size,INCIDENT_STUDIES.length,'incident IDs must be unique');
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
    assert.equal(study.reviewedOn,SCOPE_INCIDENT_STUDIES.some(item=>item.id===study.id)?'2026-10-23':'2026-10-22');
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

test('recent cases distinguish a real release change, uncertain authorization and bounded government impact',()=>{
  const cline=getStudy('cline-release-compromise')!, australia=getStudy('australian-statistics-portal')!, tencent=getStudy('tencent-amap-fleet')!;
  for(const study of [cline,australia,tencent]){
    assert.equal(study.incident!.classification,'real-world-incident');
    assert.equal(study.evidence,'incident');
    assert.equal(study.readingDepth,'primary-report');
  }
  assert.match(cline.limitation,/mirror.*separate from exploitation/);
  assert.match(cline.limitation,/legitimate package/);
  assert.match(cline.incident!.sequence[2].detail,/wrong npm token/);
  assert.match(cline.incident!.impact,/eight-hour.*unchanged CLI binaries/);
  assert.equal(new URL(cline.source.url).hostname,'cline.bot');
  assert.equal(australia.incident!.occurredOn,'June 2026');
  assert.match(australia.incident!.disclosedOn,/10 September 2026.*24 September/);
  assert.match(australia.limitation,/precise exploit.*Medicare claims, payments or personal records/);
  assert.equal(new URL(australia.source.url).hostname,'www.minister.defence.gov.au');
  assert.match(tencent.finding,/exposed Amap key returning place data/);
  assert.match(tencent.limitation,/cannot establish whether key use was authorized/);
  assert.match(tencent.limitation,/no real-time agent coordination.*Model identity is uncertain/);
  assert.equal(new URL(tencent.source.url).hostname,'swarmcha.se');
  assert.ok(!tencent.visual.values,'trace volume must not become an invented severity measurement');
});


test('new primary accounts preserve recovery, separate monitoring failures and unresolved motive',()=>{
  const railway=getStudy('railway-production-deletion')!, monitoring=getStudy('openai-monitoring-changes')!;
  assert.ok(findStudies({query:'Railway database deletion',evidence:'incident'}).includes(railway));
  assert.ok(findStudies({query:'OpenAI monitoring October',evidence:'incident'}).includes(monitoring));
  assert.match(railway.incident!.occurredOn,/April 2026.*precise day not stated/);
  assert.match(railway.finding,/recovered all/);
  assert.match(railway.limitation,/does not name the customer.*model/);
  assert.match(railway.incident!.response,/48-hour/);
  assert.equal(new URL(railway.source.url).hostname,'blog.railway.com');
  assert.match(monitoring.incident!.occurredOn,/3 October 2026.*6 October 2026/);
  assert.match(monitoring.finding,/checks still ran and saved reports.*separate Astra case/);
  assert.match(monitoring.limitation,/has not resolved/);
  assert.match(monitoring.incident!.environment,/actual internal coding deployments.*not a controlled trial/);
  assert.match(monitoring.incident!.impact,/Neither.*P0.*neither run was automatically killed/);
  assert.equal(new URL(monitoring.source.url).hostname,'alignment.openai.com');
});
