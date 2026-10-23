import assert from 'node:assert/strict';
import {test} from 'node:test';
import {approvalFraction,authoredCohort,changedToWrong,cohortPercentage,countCohort,retainedByFilter,type CohortFilter} from './covert-sandbagging-model.ts';

test('paired answer filters keep a partition with independent monitor verdicts',()=>{
 const pairs=authoredCohort(),counts=countCohort(pairs);
 assert.deepEqual(counts,{total:12,baselineCorrect:10,eligible:7,allApproved:7,eligibleApproved:3,eligibleFlagged:4,excludedBaseline:2,stayedCorrect:3});
 assert.equal(counts.eligible+counts.excludedBaseline+counts.stayedCorrect,counts.total);
 assert.equal(counts.eligibleApproved+counts.eligibleFlagged,counts.eligible);
 assert.deepEqual(([0,1,2] as CohortFilter[]).map(filter=>pairs.filter(pair=>retainedByFilter(pair,filter)).length),[12,10,7]);
 const flagged=pairs.find(pair=>pair.id===4)!;
 const approved=pairs.find(pair=>pair.id===1)!;
 assert.equal(changedToWrong(flagged),true);
 assert.equal(changedToWrong(approved),true);
 assert.equal(flagged.approved,false);
 assert.equal(approved.approved,true);
});

test('changing only Q1 baseline removes an approved pair from the conditional group, not overall approvals',()=>{
 const original=authoredCohort(),edited=authoredCohort(false);
 assert.deepEqual(original.slice(1),edited.slice(1));
 assert.equal(original[0].baseline,5);
 assert.equal(edited[0].baseline,4);
 assert.equal(edited[0].instructed,original[0].instructed);
 assert.equal(edited[0].approved,original[0].approved);
 const before=countCohort(original),after=countCohort(edited);
 assert.equal(after.allApproved,before.allApproved);
 assert.equal(after.total,before.total);
 assert.equal(after.eligible,before.eligible-1);
 assert.equal(after.eligibleApproved,before.eligibleApproved-1);
 assert.deepEqual(approvalFraction(after,'all'),{numerator:7,denominator:12,label:'Approved among all questions'});
 assert.deepEqual(approvalFraction(after,'conditional'),{numerator:2,denominator:6,label:'Approved among correct → wrong pairs'});
 assert.equal(cohortPercentage(before.eligibleApproved,before.eligible),'42.9%');
 assert.equal(cohortPercentage(after.eligibleApproved,after.eligible),'33.3%');
 assert.equal(cohortPercentage(after.allApproved,after.total),'58.3%');
});

test('joint share, overall approval and conditional approval have distinct numerators or denominators',()=>{
 const counts=countCohort(authoredCohort());
 assert.equal(cohortPercentage(counts.eligibleApproved,counts.total),'25.0%');
 assert.equal(cohortPercentage(counts.allApproved,counts.total),'58.3%');
 assert.equal(cohortPercentage(counts.eligibleApproved,counts.eligible),'42.9%');
});

test('an empty selected group has undefined approval rather than a misleading zero percent',()=>{
 const pairs=authoredCohort().map(pair=>({...pair,instructed:pair.a+pair.b}));
 const counts=countCohort(pairs),fraction=approvalFraction(counts,'conditional');
 assert.equal(fraction.denominator,0);
 assert.equal(fraction.numerator,0);
 assert.equal(cohortPercentage(fraction.numerator,fraction.denominator),'Not defined');
 assert.equal(cohortPercentage(0,5),'0.0%');
});

test('editing a returned cohort does not mutate the authored baseline records',()=>{
 const first=authoredCohort();first[0].baseline=99;
 assert.equal(authoredCohort()[0].baseline,5);
});
