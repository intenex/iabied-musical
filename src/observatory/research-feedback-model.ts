/** A finite executable analogy, not an AI or an empirical research-speed model. */
export type ResearchTool = Readonly<{ reuse: boolean; multiply: boolean }>;
export type ResearchChange = 'reuse' | 'multiply' | 'shortcut';
export type ResearchSettings = Readonly<{ returnTool: boolean; thoroughCheck: boolean }>;
export type WorkKind = 'add' | 'multiply' | 'reuse' | 'read';
export type SquareTrial = { input: number; output: number; work: number; kind: WorkKind; expression: string };
export type SquareBatch = { trials: SquareTrial[]; work: number };
export type SquareCheck = { input: number; expected: number; actual: number; passed: boolean; oracleWork: number; candidateWork: number };
export type Verification = { cases: SquareCheck[]; passed: boolean; work: number };
export type ResearchProposal = {
  change: ResearchChange; before: ResearchTool; proposed: ResearchTool;
  baseline: SquareBatch; demonstration: SquareBatch; proposalWork: number;
};
export type ResearchReceipt = ResearchProposal & {
  round: number; settings: ResearchSettings; verification: Verification;
  after: ResearchTool; installed: boolean; useful: boolean; totalWork: number;
  nextRoundWork: number;
};
export type ResearchState = {
  settings: ResearchSettings; tool: ResearchTool; round: number;
  phase: 'ready' | 'proposed' | 'checked' | 'settled';
  proposal: ResearchProposal | null; verification: Verification | null;
  receipts: ResearchReceipt[];
};

export const RESEARCH_INPUTS = [4, 4, 4, 4, 4, 4] as const;
export const RESEARCH_CHANGES = {
  reuse: { name: 'Remember an exact answer', short: 'Reuse', mark: '↶', description: 'Count the first square. Look up the same size when it returns.' },
  multiply: { name: 'Multiply instead of adding rows', short: 'Multiply', mark: '×', description: 'Replace the first row-by-row count with one multiplication.' },
  shortcut: { name: 'Assume every square is 4 × 4', short: 'Shortcut', mark: '!', description: 'Return 16 without looking. It looks good on these six easy trials.' },
} as const;

export function toolName(tool: ResearchTool): string {
  return tool.multiply ? tool.reuse ? 'Multiply + reuse' : 'Multiply' : tool.reuse ? 'Count + reuse' : 'Count every row';
}
export function changedTool(tool: ResearchTool, change: ResearchChange): ResearchTool {
  return change === 'reuse' ? { ...tool, reuse: true } : change === 'multiply' ? { ...tool, multiply: true } : { ...tool };
}

/** Count the actual primitive arithmetic/answer-reading operations performed here.
 * Cache lookup counts one token only when it returns an answer. Bookkeeping,
 * allocation, input handling and screen drawing are outside this declared metric. */
export function squareBatch(tool: ResearchTool, inputs: readonly number[], shortcut = false): SquareBatch {
  const answers = new Map<number, number>();
  const trials: SquareTrial[] = [];
  for (const n of inputs) {
    if (!Number.isInteger(n) || n < 0 || n > 8) throw new Error('This finite workshop accepts integer sizes 0–8 only.');
    if (shortcut) {
      trials.push({ input: n, output: 16, work: 1, kind: 'read', expression: 'read 16' });
    } else if (tool.reuse && answers.has(n)) {
      trials.push({ input: n, output: answers.get(n)!, work: 1, kind: 'reuse', expression: `reuse ${answers.get(n)}` });
    } else {
      let output = 0;
      if (tool.multiply) output = n * n;
      else for (let row = 0; row < n; row++) output += n;
      trials.push({ input: n, output, work: tool.multiply ? 1 : n, kind: tool.multiply ? 'multiply' : 'add', expression: tool.multiply ? `${n} × ${n}` : n ? Array.from({ length: n }, () => n).join(' + ') : '0' });
      if (tool.reuse) answers.set(n, output);
    }
  }
  return { trials, work: trials.reduce((total, trial) => total + trial.work, 0) };
}

/** Independent oracle: enumerate cells, instead of calling the proposed tool.
 * Run every declared case, with a fresh candidate cache for each case. */
export function verifyResearchChange(proposal: ResearchProposal, thorough = false): Verification {
  const sizes = thorough ? [4, 3, 2, 1, 0, 5, 6, 7, 8] : [4, 3, 2, 1, 0];
  const cases = sizes.map(input => {
    let expected = 0, oracleWork = 0;
    for (let row = 0; row < input; row++) for (let column = 0; column < input; column++) { expected += 1; oracleWork++; }
    const candidate = squareBatch(proposal.proposed, [input], proposal.change === 'shortcut');
    const actual = candidate.trials[0].output;
    return { input, expected, actual, passed: actual === expected, oracleWork, candidateWork: candidate.work };
  });
  return { cases, passed: cases.every(test => test.passed), work: cases.reduce((total, test) => total + test.oracleWork + test.candidateWork + 1, 0) };
}

/** Explain the existing metric without changing the executed work or totals. */
export function verificationWork(check: Verification) {
  const oracle = check.cases.reduce((total, test) => total + test.oracleWork, 0);
  const comparisons = check.cases.length;
  const candidate = check.cases.reduce((total, test) => total + test.candidateWork, 0);
  return { oracle, comparisons, fixed: oracle + comparisons, candidate, total: check.work };
}

export function makeResearchProposal(tool: ResearchTool, change: ResearchChange): ResearchProposal {
  const proposed = changedTool(tool, change);
  const baseline = squareBatch(tool, RESEARCH_INPUTS);
  const demonstration = squareBatch(proposed, RESEARCH_INPUTS, change === 'shortcut');
  return { change, before: { ...tool }, proposed, baseline, demonstration, proposalWork: baseline.work + demonstration.work };
}

export function startResearch(settings: ResearchSettings = { returnTool: true, thoroughCheck: false }): ResearchState {
  return { settings: { ...settings }, tool: { reuse: false, multiply: false }, round: 1, phase: 'ready', proposal: null, verification: null, receipts: [] };
}
export function nextResearchChange(tool: ResearchTool): ResearchChange | null {
  return !tool.reuse ? 'reuse' : !tool.multiply ? 'multiply' : null;
}
export function proposeResearch(state: ResearchState, change: ResearchChange = nextResearchChange(state.tool) ?? 'shortcut'): ResearchState {
  if (state.phase !== 'ready' && state.phase !== 'settled') return state;
  return { ...state, round: state.phase === 'settled' ? state.round + 1 : state.round, phase: 'proposed', proposal: makeResearchProposal(state.tool, change), verification: null };
}
export function checkResearch(state: ResearchState): ResearchState {
  if (state.phase !== 'proposed' || !state.proposal) return state;
  return { ...state, phase: 'checked', verification: verifyResearchChange(state.proposal, state.settings.thoroughCheck) };
}
export function settleResearch(state: ResearchState): ResearchState {
  if (state.phase !== 'checked' || !state.proposal || !state.verification) return state;
  const { proposal, verification } = state;
  const useful = proposal.demonstration.work < proposal.baseline.work;
  const installed = verification.passed && useful && state.settings.returnTool && proposal.change !== 'shortcut';
  const after = installed ? { ...proposal.proposed } : { ...state.tool };
  const receipt: ResearchReceipt = {
    ...proposal, round: state.round, settings: { ...state.settings }, verification,
    after, installed, useful, totalWork: proposal.proposalWork + verification.work,
    nextRoundWork: squareBatch(after, RESEARCH_INPUTS).work,
  };
  return { ...state, phase: 'settled', tool: after, receipts: [...state.receipts, receipt].slice(-6) };
}

/** Same next candidate, same checker, same six trials: only the returned tool differs. */
export function researchComparison(receipt: ResearchReceipt) {
  const change = nextResearchChange(receipt.after) ?? 'multiply';
  const closed = makeResearchProposal(receipt.before, change);
  const returned = makeResearchProposal(receipt.after, change);
  const check = verifyResearchChange(returned, receipt.settings.thoroughCheck);
  const closedCheck = verifyResearchChange(closed, receipt.settings.thoroughCheck);
  return { change, closed: closed.proposalWork, returned: returned.proposalWork, check: check.work, closedCheck: closedCheck.work };
}
