import assert from 'node:assert/strict';
import test from 'node:test';
import {INCIDENT_STUDIES} from './incidents.ts';
import {getIncidentStepEvidence, INCIDENT_STEP_EVIDENCE} from './incident-evidence.ts';

test('every current incident step has its own bounded primary account and passage destination',()=>{
  assert.deepEqual(Object.keys(INCIDENT_STEP_EVIDENCE).sort(),INCIDENT_STUDIES.map(study=>study.id).sort(),'every record has evidence and no removed record leaves orphan evidence');
  let steps=0;
  for(const study of INCIDENT_STUDIES){
    assert.deepEqual(Object.keys(INCIDENT_STEP_EVIDENCE[study.id]).sort(),study.incident!.sequence.map(step=>step.title).sort(),study.id);
    const dossierOrigins=new Set([study.source,...study.additionalSources??[]].map(source=>new URL(source.url).origin));
    for(const step of study.incident!.sequence){
      const evidence=getIncidentStepEvidence(study.id,step.title)!;
      assert.ok(evidence,`${study.id}: ${step.title}`);steps++;
      assert.ok(evidence.observer.length>2);
      for(const text of [evidence.basis,evidence.paraphrase,evidence.limitation])assert.ok(text.length>12);
      assert.ok(evidence.paraphrase.split(/\s+/).length<=55,'keep optional evidence readable');
      assert.ok(evidence.sources.length>=1);
      for(const source of evidence.sources){
        const url=new URL(source.url);
        assert.equal(url.protocol,'https:');assert.ok(dossierOrigins.has(url.origin),source.url);
        assert.ok(url.hash.length>1||url.hostname==='github.com','use a passage anchor or a specific public artifact');
        assert.ok(source.location.length>12);
      }
    }
  }
  assert.equal(steps,INCIDENT_STUDIES.reduce((total,study)=>total+study.incident!.sequence.length,0));
  assert.equal(getIncidentStepEvidence('unknown','unknown'),undefined);
  assert.equal(getIncidentStepEvidence('hugging-face-agent-intrusion','a renamed step'),undefined);
});

test('evidence keeps independent scope, different actions and human attribution apart',()=>{
  const evidence=(id:string,title:string)=>getIncidentStepEvidence(id,title)!;
  assert.match(evidence('hugging-face-agent-intrusion','Turn storage into messages').observer,/METR/);
  assert.match(evidence('hugging-face-agent-intrusion','Turn storage into messages').limitation,/did not audit.*OpenAI/);
  assert.match(evidence('hugging-face-agent-intrusion','Make data execute commands').paraphrase,/without running code.*separate/);
  assert.match(evidence('openai-research-cluster','Reuse exposed signing material').limitation,/different internal model/);
  assert.match(evidence('claude-evaluation-incursions','Different reactions to evidence').limitation,/not a controlled model comparison/);
  assert.match(evidence('ai-orchestrated-espionage','Set the human objective').limitation,/human delegation/);
  assert.match(evidence('rathbun-reputational-attack','Examine operator involvement').limitation,/not independently verified/);
  assert.match(evidence('replit-production-deletion','Misdescribe recovery options').limitation,/not proof.*every backup/);
  assert.match(evidence('github-mcp-injection','Publish the private material').limitation,/not a measurement/);
  assert.match(evidence('project-vend','Improve the operating process').limitation,/does not isolate/);
  assert.match(evidence('cline-release-compromise','Turn issue text into commands').limitation,/mirror test.*distinct events/);
  assert.match(evidence('cline-release-compromise','Publish an unauthorized installation').limitation,/legitimate.*does not describe malware/);
  assert.match(evidence('australian-statistics-portal','Continue past an access refusal').limitation,/does not publish the precise exploit.*excludes individual/);
  assert.match(evidence('tencent-amap-fleet','Use an exposed company credential').limitation,/could not establish task authorization.*private systems/);
});
