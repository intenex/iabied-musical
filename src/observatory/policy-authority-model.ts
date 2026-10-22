/** Authored teaching cases, not measured outcomes, legal advice, or a risk model.
 * A signal, evidence access, a power to act, and a right to challenge are separate.
 * No probability, score, safety threshold, or preferred policy is inferred here. */
export type FacilityCase = 'false-alarm' | 'training' | 'outside';
export type EvidenceAccess = 'records' | 'confidential';
export type PendingResponse = 'observe' | 'job' | 'facility';
export type PolicyStage = 0 | 1 | 2 | 3 | 4 | 5;
export type PolicyPowers = { evidence: EvidenceAccess; response: PendingResponse; appeal: boolean };
export type PolicyRun = { caseId: FacilityCase; powers: PolicyPowers; stage: PolicyStage; responseChosen: boolean; interruptedJob: boolean; interruptedUseful: boolean };
export const DEFAULT_POLICY_POWERS: PolicyPowers = { evidence: 'confidential', response: 'job', appeal: true };
export const POLICY_CASES: Record<FacilityCase, { label: string; setup: string; truth: string }> = {
  'false-alarm': {
    label: 'An ambiguous local job',
    setup: 'A busy cluster shares the local facility with an ordinary forecast service. The detector labels one job as possible large AI training. Its purpose has not been independently checked.',
    truth: 'The flagged job is a weather simulation. A copied label caused the alarm. That fact must be checked; the alarm alone does not reveal it.',
  },
  training: {
    label: 'A disclosed training run',
    setup: 'A developer declared a large AI training run. The same busy-cluster signal appears. The fictional rule requires a review receipt before this run can proceed.',
    truth: 'The declared training run lacks the required review receipt. Checking this procedural breach does not establish dangerous capability.',
  },
  outside: {
    label: 'A facility beyond reach',
    setup: 'An external report raises the same concern about an overseas facility. Your provider controls only the local forecast service, not the reported machines.',
    truth: 'The overseas workload is unknown. No access, cooperation, or enforcement outside this desk’s jurisdiction is assumed.',
  },
};
export const RESPONSE_LABELS: Record<PendingResponse, string> = {
  observe: 'Keep work running', job: 'Hold only the flagged job', facility: 'Pause the whole local facility',
};
export const EVIDENCE_LABELS: Record<EvidenceAccess, string> = {
  records: 'Provider records only', confidential: 'Confidential independent check',
};
export const STAGE_LABELS = ['Activity', 'Signal', 'Evidence', 'Review', 'Authority', 'Appeal'] as const;
export function advancePolicyStage(stage: PolicyStage): PolicyStage { return Math.min(5, stage + 1) as PolicyStage; }
export function freshPolicyRun(caseId: FacilityCase, powers: PolicyPowers): PolicyRun {
  return { caseId, powers: { ...powers }, stage: 0, responseChosen: false, interruptedJob: false, interruptedUseful: false };
}
/** A visitor grants, refuses, or revises the actual stop power at the signal.
 * A narrower revision restores current access, without erasing an interruption. */
export function choosePolicyResponse(run: PolicyRun, response: PendingResponse): PolicyRun {
  if (run.stage !== 1) return run;
  return { ...run, powers: { ...run.powers, response }, responseChosen: true,
    interruptedJob: run.interruptedJob || (response !== 'observe' && run.caseId !== 'outside'),
    interruptedUseful: run.interruptedUseful || response === 'facility' };
}
export function policyState(run: PolicyRun) {
  const { caseId, powers, stage } = run;
  const outside = caseId === 'outside';
  const signal = stage >= 1;
  const checked = stage >= 3 && powers.evidence === 'confidential' && !outside;
  const successfulAppeal = stage === 5 && powers.appeal && !outside;
  const corrected = caseId === 'false-alarm' && ((checked && stage >= 4) || successfulAppeal);
  const pendingJobHold = signal && run.responseChosen && powers.response !== 'observe' && !outside;
  // A broad order can stop useful local work even when the suspected job is abroad.
  const pendingUsefulHold = signal && run.responseChosen && powers.response === 'facility';
  const appealNarrows = successfulAppeal && caseId === 'training';
  const jobHeld = pendingJobHold && !corrected;
  const usefulHeld = pendingUsefulHold && !corrected && !appealNarrows;
  const hadJobHold = run.interruptedJob || pendingJobHold;
  const hadUsefulHold = run.interruptedUseful || pendingUsefulHold;
  const confidentialSeen = stage >= 2 && powers.evidence === 'confidential' && !outside;
  const appealEvidenceSeen = successfulAppeal && powers.evidence === 'records';
  return {
    outside, signal, checked, corrected, successfulAppeal, jobHeld, usefulHeld, releaseNeeded: corrected && pendingJobHold,
    hadJobHold, hadUsefulHold,
    lostTime: hadJobHold || hadUsefulHold,
    confidentialSeen: confidentialSeen || appealEvidenceSeen,
    job: outside ? 'Beyond this desk’s reach' : jobHeld ? 'Flagged job held' : corrected ? hadJobHold ? 'Flagged job restored' : 'Cleared job keeps running' : hadJobHold ? 'Flagged job running again' : 'Flagged job running',
    useful: usefulHeld ? 'Forecast service stopped' : hadUsefulHold ? 'Forecast service restored' : 'Forecast service running',
    finding: outside ? 'Unknown: no inspected records' : checked || successfulAppeal
      ? caseId === 'false-alarm' ? 'False alarm: weather simulation' : 'Missing required review receipt'
      : stage >= 3 ? 'Unresolved: activity records cannot settle purpose' : 'No finding yet',
  };
}
export function policyNarration(run: PolicyRun): { actor: string; title: string; result: string; next: string } {
  const { caseId, powers, stage } = run;
  const s = policyState(run);
  const broad = powers.response === 'facility';
  switch (stage) {
    case 0: return { actor: 'YOU · OVERSIGHT DESK', title: 'Start with one amber signal.',
      result: 'Follow the same concern from a busy cluster to a decision. Watch the jobs, the records, and who receives a key to stop work.', next: 'Follow the signal' };
    case 1: return { actor: run.responseChosen ? 'YOUR ORDER → PROVIDER' : 'DETECTOR → OVERSIGHT DESK', title: run.responseChosen ? 'Your choice changes the actual gates.' : 'A signal gives notice, not stop power.',
      result: !run.responseChosen ? 'The same amber signal could mean training, an ordinary job, or an error. No job has been stopped. Choose above what the desk may order while the evidence is uncertain.'
        : s.outside ? `An external report points beyond the dashed border. ${broad ? 'Your broad order stops the local forecast service; it cannot stop the reported job.' : 'The local provider has no gate on the reported machines.'}`
        : powers.response === 'observe' ? `Both jobs keep moving. There is no finding and no active stop order.${s.lostTime ? ' You withdrew the earlier hold; its lost time remains.' : ' The concerning job can also continue during inquiry.'}`
        : broad ? 'Under your chosen rule, the provider receives a temporary stop order for the whole facility. The forecast service stops too. No breach has been established.'
        : 'Under your chosen rule, the provider receives a temporary key for the flagged job. Its work stops; the separate forecast service keeps moving. No breach has been established.', next: 'Request the evidence' };
    case 2: return { actor: powers.evidence === 'confidential' ? 'PROVIDER → INDEPENDENT INSPECTOR' : 'PROVIDER → DECISION DESK', title: s.outside ? 'The evidence path stops at the border.' : 'A record is different from a check.',
      result: s.outside ? 'The local provider returns no records for the overseas job. An empty folder is an access gap, not evidence of compliance.'
        : powers.evidence === 'records' ? 'The folder contains machine hours and the developer’s declaration. The desk can see activity and a claim, but cannot independently establish the job’s purpose.'
        : 'An independent inspector sees the job manifest in a confidential room. The desk receives a limited finding, not the underlying code or data. Trust in the inspector and confidentiality are assumptions here.', next: 'Send it to review' };
    case 3: return { actor: 'REVIEWER → AUTHORIZING DESK', title: s.outside ? 'No evidence does not mean no concern.' : s.checked ? caseId === 'false-alarm' ? 'The check supports a correction.' : 'The rule breach is narrower than “dangerous AI.”' : 'The review cannot settle the claim.',
      result: s.outside ? 'This desk cannot determine the overseas workload or authorize action there. International cooperation would require a separate agreement; this model supplies none.'
        : s.checked ? caseId === 'false-alarm' ? `The manifest identifies a weather simulation with a copied training label. ${s.jobHeld ? 'The reviewer recommends releasing the held job.' : 'The reviewer recommends correcting the record. No active hold needs a release order.'} A recommendation still needs an authorized action.`
          : 'The developer declared training, but the required review receipt is absent. This checks a fictional procedural rule. It tells us neither capability nor safety.'
        : 'Machine usage and a declaration leave the workload unresolved. A hold can buy investigation time, but it also delays work without proving a breach.', next: 'Apply the reviewed authority' };
    case 4: return { actor: 'AUTHORIZING DESK → PROVIDER', title: s.corrected ? s.releaseNeeded ? 'A release key reopens the gate.' : s.lostTime ? 'The record is corrected. Work is already running again.' : 'The signal is corrected. Work never stopped.' : s.outside ? 'A local key cannot open a foreign gate.' : s.jobHeld ? 'The provider keeps the chosen gate closed.' : s.checked ? 'The breach is checked; the desk has no stop power.' : 'The job keeps running during the unresolved process.',
      result: s.corrected ? s.releaseNeeded ? 'The desk withdraws the temporary order and the provider restarts the work. The lost time stays on the clock. Information already disclosed cannot be made unseen.' : `The desk corrects the record. ${s.lostTime ? 'You already withdrew the earlier hold; no new release key is needed. Its lost time remains.' : 'No stop order was issued, so no release key is needed and no work needs restarting.'} The confidential information seen by the checker cannot be made unseen.`
        : s.outside ? `${s.usefulHeld ? 'Useful local forecasts remain stopped under the broad order. ' : ''}The overseas job remains beyond reach. Stronger local powers do not fill that gap.`
        : s.jobHeld ? `${s.checked ? 'The missing receipt supports a restriction under the invented rule.' : 'The hold remains provisional; purpose is still unresolved.'} ${s.usefulHeld ? 'The broad order also keeps useful forecasts stopped.' : 'The separate forecast service keeps working.'}`
        : `${s.checked ? 'The procedural breach is now established, but this desk was given no stop power.' : 'There is no settled finding and no stop power.'} Work proceeds; avoiding interruption also forgoes this opportunity to pause the concerning job.`, next: powers.appeal ? 'Hear the challenge' : 'Try to challenge the order' };
    case 5: return { actor: powers.appeal ? 'OPERATOR → APPEAL REVIEWER' : 'OPERATOR → CLOSED APPEAL DESK', title: !powers.appeal ? 'There is no independent appeal route.' : s.outside ? 'Appeal does not create jurisdiction.' : caseId === 'false-alarm' ? s.hadJobHold ? 'A correction can restore work, not erase its costs.' : 'A correction clears a record. Work never stopped.' : powers.response === 'observe' ? 'Appeal checks the finding without adding stop power.' : broad ? 'Appeal can narrow an overbroad order.' : 'Appeal checks the existing restriction.',
      result: !powers.appeal ? 'The operator cannot require a second reviewer. An unresolved or excessive order can persist; this design gives no independent route to correct it.'
        : s.outside ? 'The reviewer records the access gap. No invented international consent is added, and the overseas job remains unverified. Any local losses remain real within this story.'
        : caseId === 'false-alarm' ? `${powers.evidence === 'records' ? `The operator supplies the manifest; a confidential appeal reviewer checks the correction and ${s.releaseNeeded ? 'orders release' : 'corrects the record without issuing a stop or release order'}. ` : 'A second reviewer confirms the correction and records the remedy. '}${s.releaseNeeded ? 'Work restarts, but the interruption remains.' : s.lostTime ? 'Work was already running again; the earlier interruption remains.' : 'Work was never stopped.'} Confidential material has been seen by a reviewer.`
        : `${broad ? 'The appeal reviewer limits the order to the training job, restoring the forecast service. ' : 'The reviewer confirms the missing receipt and preserves the original scope. '}${powers.response === 'observe' ? 'The board has no new stop power; training continues.' : 'Training remains held until the required review.'} A fair process does not guarantee a convenient outcome.`, next: 'Replay this case' };
  }
}
export type PolicyReceipt = { caseId: FacilityCase; powers: PolicyPowers; rows: { label: string; value: string }[] };
export function policyReceipt(run: PolicyRun): PolicyReceipt {
  const s = policyState(run);
  return { caseId: run.caseId, powers: { ...run.powers }, rows: [
    { label: 'Claim checked', value: s.finding },
    { label: 'Evidence still missing', value: s.outside ? 'All inspected evidence about the overseas job' : s.checked || s.successfulAppeal ? run.caseId === 'false-alarm' ? 'No safety assessment of any separate AI system; only this job’s identity was checked' : 'Whether the AI is safe; this case does not test capability' : 'Independent evidence of purpose and the required review receipt' },
    { label: 'Who gained authority', value: run.powers.response === 'observe' ? s.lostTime ? 'No active stop order; the visitor withdrew the earlier temporary hold' : 'The desk may request records; the provider receives no stop order' : `The provider receives a temporary ${run.powers.response === 'job' ? 'job-specific' : 'facility-wide'} stop order from the desk` },
    { label: 'Useful work affected', value: `${run.caseId === 'false-alarm' && s.hadJobHold ? 'The useful weather simulation lost working time. ' : ''}${s.useful}. ${s.hadUsefulHold ? 'Lost forecast time cannot be returned.' : 'The separate forecast service was not interrupted.'}` },
    { label: 'Privacy and abuse exposure', value: `${s.confidentialSeen ? 'A reviewer has seen confidential manifest information; access cannot be undone.' : 'The desk saw high-level activity and declarations only.'} ${run.powers.response === 'facility' ? 'Broad stop power can burden unrelated work.' : 'Even narrow powers can be misused.'}` },
    { label: 'Review and remedy', value: run.powers.appeal ? s.outside ? 'An appeal exists, but cannot supply foreign access or erase local losses' : s.corrected ? s.hadJobHold ? 'Correction and restoration; no automatic recovery of lost time or disclosed information' : 'Record corrected; work was never stopped, and disclosed information cannot be made unseen' : run.powers.response === 'observe' ? 'Second review checks the finding but adds no stop power' : 'Second review; scope may narrow, while a supported restriction remains' : 'No independent appeal or required corrective route' },
    { label: 'Jurisdiction gap', value: 'Only this provider and participating local actors are reached; other facilities and evasion remain outside this case' },
  ] };
}
