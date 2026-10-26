import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SAFETY_REVIEW_CASES,SAFETY_EVIDENCE_KINDS,SAFETY_REVIEW_PDF,safetyReviewPage,safetyReviewReading} from './safety-review-model.ts';

test('An unopened source cannot support either version of a claim',()=>{
 for(const item of SAFETY_REVIEW_CASES)for(const mode of ['scoped','stronger'] as const){
  const state=safetyReviewReading(item.id,false,mode);
  assert.equal(state.bridge,'covered');assert.equal(state.kind,null);assert.equal(state.filed,false);
 }
});
test('Inspecting context files four distinct kinds of evidence, never upgrades a stronger inference',()=>{
 assert.deepEqual(new Set(SAFETY_REVIEW_CASES.map(item=>item.kind)),new Set(SAFETY_EVIDENCE_KINDS.map(item=>item.id)));
 for(const item of SAFETY_REVIEW_CASES){
  const scoped=safetyReviewReading(item.id,true,'scoped'),stronger=safetyReviewReading(item.id,true,'stronger');
  assert.equal(scoped.kind,item.kind);assert.equal(scoped.bridge,'supported');assert.equal(scoped.claim,item.scoped);
  assert.equal(stronger.kind,item.kind);assert.equal(stronger.bridge,'gap');assert.equal(stronger.claim,item.stronger);assert.equal(stronger.explanation,item.gap);
 }
});
test('Page fragments account for the cover, Roman frontmatter and contents',()=>{
 assert.equal(SAFETY_REVIEW_PDF,'https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf');
 assert.deepEqual(SAFETY_REVIEW_CASES.map(item=>[item.id,item.pdfPage]),[['oversight',14],['reliability',13],['future',14],['safeguards',19]]);
 assert.equal(safetyReviewPage(14),`${SAFETY_REVIEW_PDF}#page=14`);
});
test('Report paraphrases keep simulation, disagreement and real-world evidence limits explicit',()=>{
 const byId=Object.fromEntries(SAFETY_REVIEW_CASES.map(item=>[item.id,item]));
 assert.match(byId.oversight.finding,/lab tests with forceful goal instructions.*simulated oversight/);assert.match(byId.oversight.context,/fall short/);
 assert.match(byId.future.finding,/disagree widely/);assert.match(byId.safeguards.context,/real-world effectiveness.*limited/);
 const sourceWording=SAFETY_REVIEW_CASES.map(item=>[item.finding,item.context,item.scoped,item.stronger,item.gap].join(' ')).join(' ');
 assert.ok(sourceWording.split(/\s+/).length<=180,'Leave room for the short review-scope note within the 200-word source paraphrase budget.');
});
