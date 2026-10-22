import assert from 'node:assert/strict';
import { checkResearch, makeResearchProposal, proposeResearch, RESEARCH_INPUTS, researchComparison, settleResearch, squareBatch, startResearch, verificationWork, verifyResearchChange } from '../../src/observatory/research-feedback-model.ts';

const round = (state: ReturnType<typeof startResearch>, change?: 'reuse' | 'multiply' | 'shortcut') => settleResearch(checkResearch(proposeResearch(state, change)));
const initial = startResearch();
assert.equal(squareBatch(initial.tool, RESEARCH_INPUTS).work, 24);
const installed = round(initial);
assert.deepEqual(initial.tool, { reuse: false, multiply: false }, 'Transitions do not mutate earlier worlds');
assert.deepEqual(installed.tool, { reuse: true, multiply: false });
assert.equal(installed.receipts[0].proposalWork, 33);
assert.equal(installed.receipts[0].verification.work, 45);
assert.equal(installed.receipts[0].totalWork, 78);
assert.equal(installed.receipts[0].nextRoundWork, 9);
assert.deepEqual(squareBatch(installed.tool, RESEARCH_INPUTS).trials.map(trial => trial.work), [4, 1, 1, 1, 1, 1]);
const next = proposeResearch(installed);
assert.equal(next.proposal?.baseline.work, 9, 'The actual installed evaluator is called in the next research procedure');
assert.equal(next.proposal?.change, 'multiply');
const finished = settleResearch(checkResearch(next));
assert.equal(finished.receipts[1].proposalWork, 15);
assert.equal(finished.receipts[1].verification.work, 40);
assert.equal(finished.receipts[1].nextRoundWork, 6);
assert.deepEqual(verificationWork(installed.receipts[0].verification), { oracle: 30, comparisons: 5, fixed: 35, candidate: 10, total: 45 });
assert.deepEqual(verificationWork(finished.receipts[1].verification), { oracle: 30, comparisons: 5, fixed: 35, candidate: 5, total: 40 });
assert.deepEqual(finished.tool, { reuse: true, multiply: true });
const redundant = round(finished, 'reuse');
assert.equal(redundant.receipts.at(-1)?.installed, false, 'A correct but useless repeated proposal cannot manufacture another gain');
assert.equal(redundant.receipts.at(-1)?.useful, false);
assert.equal(squareBatch(redundant.tool, RESEARCH_INPUTS).work, 6);

for (const state of [initial, installed, finished]) {
  for (const thoroughCheck of [false, true]) {
    const original = { ...state, settings: { ...state.settings, thoroughCheck } };
    const bad = round(original, 'shortcut'), receipt = bad.receipts.at(-1)!;
    assert.deepEqual(bad.tool, original.tool, 'A rejected shortcut leaves the researcher unchanged');
    assert.equal(receipt.demonstration.work, 6);
    assert.ok(receipt.demonstration.trials.every(trial => trial.output === 16));
    assert.equal(receipt.verification.passed, false);
    const failure = receipt.verification.cases.find(test => !test.passed)!;
    assert.deepEqual([failure.input, failure.actual, failure.expected], [3, 16, 9]);
    assert.equal(receipt.verification.cases.length, thoroughCheck ? 9 : 5, 'Even rejected candidates run the full declared suite');
  }
}

const oneOff = round(startResearch({ returnTool: false, thoroughCheck: false }));
assert.deepEqual(oneOff.tool, initial.tool);
assert.equal(oneOff.receipts[0].verification.passed, true);
assert.equal(oneOff.receipts[0].nextRoundWork, 24);
const oneOffNext = proposeResearch(oneOff, 'multiply');
assert.equal(oneOffNext.proposal?.baseline.work, 24);
const comparison = researchComparison(installed.receipts[0]);
assert.deepEqual(comparison, { change: 'multiply', closed: 30, returned: 15, check: 40, closedCheck: 40 });
const high = round(startResearch({ returnTool: true, thoroughCheck: true }));
assert.deepEqual(verificationWork(high.receipts[0].verification), { oracle: 204, comparisons: 9, fixed: 213, candidate: 36, total: 249 });
assert.deepEqual(verificationWork(round(high).receipts[1].verification), { oracle: 204, comparisons: 9, fixed: 213, candidate: 9, total: 222 });
const highComparison = researchComparison(high.receipts[0]);
assert.deepEqual(highComparison, { change: 'multiply', closed: 30, returned: 15, check: 222, closedCheck: 222 });
assert.equal(highComparison.closed - highComparison.returned, comparison.closed - comparison.returned);
assert.ok(highComparison.check > highComparison.closed * 7, 'Fixed checking can dominate despite cheaper proposal work');

// Exhaust the finite input domain for every possible installed tool, with repeats.
for (const reuse of [false, true]) for (const multiply of [false, true]) {
  const tool = { reuse, multiply };
  const batch = squareBatch(tool, [0, 1, 2, 3, 4, 5, 6, 7, 8, 4, 0]);
  assert.deepEqual(batch.trials.map(trial => trial.output), [0, 1, 4, 9, 16, 25, 36, 49, 64, 16, 0]);
  for (const change of ['reuse', 'multiply'] as const) {
    const candidate = makeResearchProposal(tool, change);
    assert.ok(verifyResearchChange(candidate, true).passed);
  }
}
assert.throws(() => squareBatch(initial.tool, [9]));
assert.deepEqual(checkResearch(initial), initial);
assert.deepEqual(settleResearch(initial), initial, 'Installation cannot skip the checker');
const proposed = proposeResearch(initial);
assert.deepEqual(settleResearch(proposed), proposed);
assert.deepEqual(startResearch(), initial, 'Reset is deterministic');
console.log(JSON.stringify({ passed: true, paths: ['returned reuse → actual next round → multiplication → finite saturation', 'misleading shortcut rejected at every installed state', 'one-off assistance', 'fixed checker bottleneck', 'all integer inputs 0–8'], operationCounts: { initial: 24, reused: 9, saturated: 6 }, evidence: 'Local executable arithmetic analogy only; no AI-speed estimate.' }, null, 2));
