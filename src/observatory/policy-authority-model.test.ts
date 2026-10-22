import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_POLICY_POWERS, advancePolicyStage, choosePolicyResponse, freshPolicyRun, policyNarration, policyReceipt, policyState, type FacilityCase, type PolicyPowers, type PolicyRun, type PolicyStage } from './policy-authority-model.ts';

const at = (caseId: FacilityCase, powers: PolicyPowers, stage: PolicyStage): PolicyRun => ({ ...freshPolicyRun(caseId, powers), stage, responseChosen: true });
test('The first signal grants no default stop power; actual revisions operate both lanes and retain losses', () => {
  const initial = { ...freshPolicyRun('false-alarm', DEFAULT_POLICY_POWERS), stage: 1 as const };
  assert(!policyState(initial).jobHeld); assert(!policyState(initial).usefulHeld); assert(!policyState(initial).lostTime);
  const broad = choosePolicyResponse(initial, 'facility');
  assert(policyState(broad).jobHeld); assert(policyState(broad).usefulHeld);
  const narrow = choosePolicyResponse(broad, 'job');
  assert(policyState(narrow).jobHeld); assert(!policyState(narrow).usefulHeld); assert(policyState(narrow).hadUsefulHold);
  const withdrawn = choosePolicyResponse(narrow, 'observe');
  assert(!policyState(withdrawn).jobHeld); assert(!policyState(withdrawn).usefulHeld); assert(policyState(withdrawn).lostTime);
  assert(!policyState({ ...withdrawn, stage: 4 }).releaseNeeded);
  assert.match(policyNarration({ ...withdrawn, stage: 3 }).result, /reviewer recommends correcting the record/);
  assert.doesNotMatch(policyNarration({ ...withdrawn, stage: 3 }).result, /recommends releasing/);
  assert.match(policyNarration({ ...withdrawn, stage: 4 }).result, /already withdrew the earlier hold/);
  assert.match(policyReceipt({ ...withdrawn, stage: 5 }).rows[2].value, /withdrew the earlier temporary hold/);
  assert.equal(choosePolicyResponse({ ...initial, stage: 2 }, 'facility').responseChosen, false, 'A completed order cannot be silently rewritten later');
});
test('A false alarm can close only its granted gate, then restore without erasing losses', () => {
  const p = { ...DEFAULT_POLICY_POWERS };
  const signal = policyState(at('false-alarm', p, 1));
  assert(signal.jobHeld); assert(!signal.usefulHeld); assert(!signal.checked); assert(!signal.corrected);
  const reviewed = policyState(at('false-alarm', p, 3));
  assert(reviewed.checked); assert(reviewed.jobHeld, 'A recommendation must not silently operate the provider’s gate');
  const released = policyState(at('false-alarm', p, 4));
  assert(released.corrected); assert(!released.jobHeld); assert(released.lostTime); assert(released.confidentialSeen);
  const receipt = policyReceipt(at('false-alarm', p, 5));
  assert.match(receipt.rows.find(r => r.label === 'Review and remedy')!.value, /no automatic recovery of lost time or disclosed information/);
});
test('Provider records alone leave purpose unresolved; appeal can add counterevidence', () => {
  const p: PolicyPowers = { evidence: 'records', response: 'facility', appeal: true };
  const pending = policyState(at('false-alarm', p, 4));
  assert(!pending.checked); assert(pending.jobHeld); assert(pending.usefulHeld); assert(!pending.confidentialSeen);
  const appealed = policyState(at('false-alarm', p, 5));
  assert(appealed.corrected); assert(!appealed.jobHeld); assert(!appealed.usefulHeld); assert(appealed.lostTime); assert(appealed.confidentialSeen);
  const noAppeal = policyState(at('false-alarm', { ...p, appeal: false }, 5));
  assert(!noAppeal.corrected); assert(noAppeal.usefulHeld); assert(!noAppeal.confidentialSeen);
});
test('Correcting an alarm under observation never invents a hold, restart, release key or stop authority', () => {
  for (const evidence of ['records', 'confidential'] as const) for (const appeal of [false, true]) {
    const powers: PolicyPowers = { evidence, response: 'observe', appeal };
    for (const stage of [3, 4, 5] as const) {
      const run = at('false-alarm', powers, stage), s = policyState(run), n = policyNarration(run);
      assert(!s.jobHeld); assert(!s.hadJobHold); assert(!s.usefulHeld); assert(!s.lostTime);
      assert.doesNotMatch(s.job, /restored/);
      if (s.corrected) assert.match(s.job, /keeps running/);
      assert.doesNotMatch(n.title, /reopens|restore|overbroad/);
      if (stage === 3 && evidence === 'confidential') {
        assert.match(n.result, /reviewer recommends correcting the record/);
        assert.doesNotMatch(n.result, /recommends releasing/);
      }
      if (stage === 4 && s.corrected) assert.match(n.result, /No stop order was issued/);
    }
    assert.doesNotMatch(policyNarration(at('training', powers, 5)).title, /overbroad|narrow/);
  }
});
test('A supported procedural breach does not become a safety finding or a universal policy winner', () => {
  const p: PolicyPowers = { evidence: 'confidential', response: 'observe', appeal: true };
  const noPower = policyState(at('training', p, 5));
  assert(noPower.checked); assert(!noPower.jobHeld); assert(!noPower.lostTime);
  assert.match(noPower.finding, /Missing required review receipt/);
  const held = policyState(at('training', { ...p, response: 'job' }, 5));
  assert(held.jobHeld); assert(!held.usefulHeld); assert(held.lostTime);
  const broadBeforeAppeal = policyState(at('training', { ...p, response: 'facility' }, 4));
  assert(broadBeforeAppeal.jobHeld); assert(broadBeforeAppeal.usefulHeld);
  const narrowed = policyState(at('training', { ...p, response: 'facility' }, 5));
  assert(narrowed.jobHeld); assert(!narrowed.usefulHeld); assert(narrowed.hadUsefulHold);
  assert.match(policyReceipt(at('training', p, 5)).rows[1].value, /does not test capability/);
});
test('Neither inspection, stop power nor appeal fabricates foreign jurisdiction', () => {
  for (const evidence of ['records', 'confidential'] as const) for (const response of ['observe', 'job', 'facility'] as const) for (const appeal of [false, true]) {
    const p = { evidence, response, appeal };
    for (let stage = 0; stage <= 5; stage++) {
      const s = policyState(at('outside', p, stage as PolicyStage));
      assert(!s.checked); assert(!s.jobHeld); assert(!s.corrected); assert(!s.confidentialSeen);
      assert.equal(s.usefulHeld, stage >= 1 && response === 'facility');
    }
  }
});
test('All 36 combinations have bounded sequence, seven inspectable dimensions, no mutable snapshots', () => {
  for (const caseId of ['false-alarm', 'training', 'outside'] as const) for (const evidence of ['records', 'confidential'] as const) for (const response of ['observe', 'job', 'facility'] as const) for (const appeal of [false, true]) {
    const p = { evidence, response, appeal }, run = freshPolicyRun(caseId, p);
    assert(!policyState(run).jobHeld); assert(!policyState(run).usefulHeld); assert(!policyState(run).lostTime);
    p.response = response === 'facility' ? 'job' : 'facility';
    assert.equal(run.powers.response, response);
    for (let stage = 0; stage <= 5; stage++) {
      const narration = policyNarration({ ...run, stage: stage as PolicyStage });
      assert(narration.actor && narration.title && narration.result && narration.next);
    }
    const receipt = policyReceipt({ ...run, stage: 5 });
    assert.equal(receipt.rows.length, 7); assert.equal(new Set(receipt.rows.map(r => r.label)).size, 7);
    assert.equal(advancePolicyStage(5), 5); assert.equal(advancePolicyStage(0), 1);
    run.powers.response = 'observe'; assert.equal(receipt.powers.response, response);
  }
});
