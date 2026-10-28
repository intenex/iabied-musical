import { useId, useRef, useState, type CSSProperties } from 'react';
import { checkResearch, nextResearchChange, proposeResearch, RESEARCH_CHANGES, RESEARCH_INPUTS, researchComparison, settleResearch, squareBatch, startResearch, toolName, verificationWork, type ResearchChange, type ResearchReceipt, type ResearchSettings, type ResearchTool, type SquareTrial } from './research-feedback-model.ts';
import './research-feedback.css';

function Counter({ tool, working }: { tool: ResearchTool; working: boolean }) {
  return <svg className="rf-counter" data-working={working} data-multiply={tool.multiply} viewBox="0 0 220 142" aria-hidden="true" focusable="false">
    <ellipse className="rf-shadow" cx="110" cy="130" rx="93" ry="8"/>
    <path className="rf-metal" d="M30 109V33q0-10 10-10h132q12 0 12 12v74Z"/>
    <path className="rf-machine-top" d="m30 33 16-18h128l10 20M46 15v9M30 109h155l15 12H15Z"/>
    <rect className="rf-dark" x="45" y="38" width="74" height="57" rx="7"/>
    {[0, 1, 2, 3].map(row => <g className="rf-count-row" style={{ '--rf-row': row } as CSSProperties} key={row}><path d={`M53 ${49 + row * 12}h58`}/>{[0, 1, 2, 3].map(column => <circle className={tool.multiply ? 'rf-dormant-bead' : 'rf-bead'} key={column} cx={63 + column * 12} cy={49 + row * 12} r="3.5"/>)}</g>)}
    <path className="rf-switch" d="M138 44h31v31h-31Z"/>
    {tool.multiply ? <path className="rf-times" d="m145 51 17 17m0-17-17 17"/> : <path d="M144 54h18m-18 9h18"/>}
    <circle className="rf-dial" cx="151" cy="93" r="9"/><path d="m151 93 4-5"/>
    <path d="M36 111v8m142-8v8M26 122h164"/>
    <g className={tool.reuse ? 'rf-memory is-installed' : 'rf-memory'}><rect x="62" y="100" width="57" height="22" rx="3"/><path d="M70 106h11v10H70Zm18 0h22m-22 5h22m-22 5h14"/></g>
    <circle className="rf-indicator" cx="171" cy="32" r="3"/>
  </svg>;
}

function SquareCells({ size = 3 }: { size?: number }) {
  return <span className="rf-cells" style={{ '--rf-size': size } as CSSProperties} aria-hidden="true">{Array.from({ length: size * size }, (_, index) => <i key={index}/>)}</span>;
}

function TrialTape({ trials, active }: { trials: SquareTrial[]; active: boolean }) {
  return <div className="rf-tape" data-active={active} aria-label="Actual operations for the researcher's six reference calculations">
    {trials.map((trial, index) => <div className="rf-trial" data-kind={trial.kind} key={index} style={{ '--rf-trial-index': index } as CSSProperties}>
      <span className="rf-trial-number">{index + 1}</span><span className="rf-trial-symbol" aria-hidden="true">{trial.kind === 'reuse' ? '↶' : trial.kind === 'multiply' ? '×' : '+'}</span>
      <strong>{trial.work}</strong><small>{trial.kind === 'reuse' ? 'reuse' : trial.kind === 'multiply' ? 'multiply' : 'row adds'}</small>
      <span className="rf-trial-tip">Trial {index + 1}: {trial.expression} = {trial.output}; {trial.work} work tokens.</span>
    </div>)}
  </div>;
}

function Comparison({ receipt }: { receipt: ResearchReceipt }) {
  const comparison = researchComparison(receipt), maximum = Math.max(comparison.closed + comparison.closedCheck, comparison.returned + comparison.check), exhausted = nextResearchChange(receipt.after) === null;
  return <div className="rf-comparison" data-testid="research-comparison">
    <p><strong>{exhausted ? 'If the last supplied test runs again' : 'The same next round, two ways'}</strong><span>{exhausted ? 'No new useful candidate remains' : `Next proposal: ${RESEARCH_CHANGES[comparison.change].short.toLowerCase()}`} · same trials and checks</span></p>
    {[{ name: 'Without return', work: comparison.closed, check: comparison.closedCheck }, { name: 'With this return', work: comparison.returned, check: comparison.check }].map(row => <div className="rf-compare-row" key={row.name}>
      <span>{row.name}</span><div className="rf-work-bar" role="img" aria-label={`${row.name}: ${row.work} trial and ${row.check} checking tokens; total ${row.work + row.check}`}><i className="rf-proposal-bar" style={{ width: `${row.work / maximum * 100}%` }}/><i className="rf-check-bar" style={{ width: `${row.check / maximum * 100}%` }}/></div><b>{row.work + row.check}</b>
    </div>)}
    <div className="rf-bar-key"><span><i/>Trial work {comparison.closed} → {comparison.returned}</span><span><i/>Checking total {comparison.check} → {comparison.check}</span></div>
    <p className="rf-compare-reading">{receipt.installed ? `${comparison.closed - comparison.returned} trial tokens disappear. Checking this same next candidate costs ${comparison.check} in both routes.` : 'The tool did not return. The next round does the same work.'}{receipt.settings.thoroughCheck ? ' Here, checking dominates the total.' : ''} A different candidate can cost less to run; independent cell counts and comparisons stay fixed for the chosen suite.</p>
  </div>;
}

function receiptMessage(receipt: ResearchReceipt): string {
  if (!receipt.verification.passed) return 'Rejected. The easy demo hid a wrong answer. The researcher keeps its current tool.';
  if (!receipt.useful) return 'Correct, but no cheaper on these trials. There is no useful change to install.';
  return receipt.installed ? 'Installed. The returned cartridge is now part of the tool used in the next research round.' : 'A useful result, used once. The return wire is open, so the researcher keeps doing the old work.';
}

export function ResearchFeedback() {
  const [state, setState] = useState(() => startResearch());
  const [earlier, setEarlier] = useState<ResearchReceipt | null>(null);
  const workbench = useRef<HTMLDivElement>(null);
  const uid = `research-feedback-${useId().replace(/:/g, '')}`;
  const { phase, proposal, verification, tool, settings } = state;
  const latest = state.receipts.at(-1), settled = phase === 'settled';
  const next = nextResearchChange(tool), saturated = next === null;
  const trials = phase === 'proposed' || phase === 'checked' ? proposal!.baseline : squareBatch(tool, RESEARCH_INPUTS);
  const failed = verification?.cases.find(test => !test.passed);
  const inspected = failed ?? verification?.cases.find(test => test.input === 3);
  const checkWork = verification ? verificationWork(verification) : null;
  const readyForAnother = phase === 'ready' || settled;
  const primaryLabel = phase === 'ready' ? 'Try one improvement →' : phase === 'proposed' ? 'Run the independent check →' : phase === 'checked' ? !verification?.passed ? 'Reject this shortcut ⊣' : settings.returnTool ? 'Install for the next round ↶' : 'Use the result once →' : saturated ? 'The useful tool shelf is empty' : 'Start the next research round →';
  const status = phase === 'ready' ? 'This researcher counts rows again on every trial. Try a change, then check it before it goes back into the machine.'
    : phase === 'proposed' ? `${RESEARCH_CHANGES[proposal!.change].name}. On six easy 4 × 4 trials, the proposed tool takes ${proposal!.demonstration.work} tokens instead of ${proposal!.baseline.work}. Does it work for other sizes?`
    : phase === 'checked' ? verification!.passed ? `All ${verification!.cases.length} declared cases passed. Passing this small arithmetic check does not establish broad ability or safety.` : `Wrong on ${failed!.input} × ${failed!.input}: the proposal returns ${failed!.actual}; counting the cells gives ${failed!.expected}. It cannot be installed.`
    : receiptMessage(latest!);

  function reveal() { requestAnimationFrame(() => workbench.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })); }
  function advance() {
    if (phase === 'ready') setState(previous => proposeResearch(previous));
    else if (phase === 'proposed') setState(previous => checkResearch(previous));
    else if (phase === 'checked') setState(previous => settleResearch(previous));
    else if (!saturated) setState(previous => proposeResearch(previous));
    reveal();
  }
  function tryChange(change: ResearchChange) { if (!readyForAnother) return; setState(previous => proposeResearch(previous, change)); reveal(); }
  function newComparison(nextSettings: ResearchSettings) {
    setEarlier(previous => state.receipts.at(-1) ?? previous); setState(startResearch(nextSettings));
  }

  return <section className="rf-exhibit" aria-labelledby={`${uid}-title`} data-phase={phase} data-tool={toolName(tool)} data-return={settings.returnTool} data-check={settings.thoroughCheck ? 'wide' : 'small'} data-round={state.round}>
    <p className="rf-eyebrow">An executable analogy · no AI running here</p>
    <h3 id={`${uid}-title`}>Can a better tool build the next better tool?</h3>
    <p className="rf-intro">Give this little researcher a faster square counter. Check the idea. Then see what changes when the researcher gets to keep it.</p>

    <div className="rf-working" ref={workbench}>
      <div className="rf-round-strip"><span>ROUND {state.round}</span><span>{settled ? 'Next round’s tool ready' : phase === 'ready' ? 'Begin with a simple tool' : phase === 'proposed' ? 'A promising proposal' : 'Check before installing'}</span></div>
      <div className="rf-machinery">
        <div className="rf-research-machine">
          <p className="rf-station-label"><span>1</span>Research tool</p>
          <div className="rf-rig" key={`${toolName(tool)}-${state.round}-${phase}`} data-installed={settled && latest?.installed}><Counter tool={tool} working={phase === 'proposed'}/></div>
          <strong className="rf-tool-name">{toolName(tool)}</strong>
          <small className="rf-machine-caption">{tool.reuse ? 'An exact answer can be remembered.' : 'The same answer gets counted again.'}</small>
        </div>
        <div className="rf-to-checker" aria-hidden="true"><span>→</span><i/>{proposal ? <b key={`${state.round}-${phase}`} className="rf-proposal-packet" data-checked={Boolean(verification)}>{RESEARCH_CHANGES[proposal.change].mark}</b> : null}</div>
        <div className="rf-check-machine" data-result={!verification ? 'waiting' : verification.passed ? 'passed' : 'failed'}>
          <p className="rf-station-label"><span>2</span>Independent check</p>
          <div className="rf-check-dome"><div className="rf-check-light"/><div className="rf-check-specimen"><SquareCells size={inspected?.input ?? 3}/></div><span className="rf-check-stamp">{verification ? verification.passed ? '✓' : '×' : '?'}</span><i className="rf-check-foot"/></div>
          <strong className="rf-check-name">{verification ? verification.passed ? `${verification.cases.length} / ${verification.cases.length} cases pass` : 'A different size breaks it' : 'Try a different size'}</strong>
          <small className="rf-machine-caption rf-check-answer">{inspected ? `${inspected.input} × ${inspected.input}: ${inspected.expected} cells, answer ${inspected.actual}` : '3 × 3 has nine cells. What will it say?'}</small>
        </div>
      </div>

      <div className="rf-return-track" data-connected={settings.returnTool} data-returned={settled && latest?.installed} data-refused={settled && !latest?.verification.passed}>
        <span className="rf-return-arrow" aria-hidden="true">↖</span><span className="rf-return-caption">{settings.returnTool ? 'Return a checked improvement to the researcher' : 'Return wire open · useful result leaves here →'}</span>
        <i className="rf-return-wire" aria-hidden="true"/>{settled && latest?.installed ? <i key={`return-${state.round}`} className="rf-return-cartridge" aria-hidden="true">{RESEARCH_CHANGES[latest.change].mark}</i> : null}
        <span className="rf-return-socket" aria-hidden="true">{settings.returnTool ? '●' : '∥'}</span>
      </div>

      <div className="rf-trial-floor" key={`${state.round}-${toolName(tool)}`}>
        <div className="rf-tape-heading"><span>{settled ? 'What the next round will actually do' : 'Six research trials · each asks for 4 × 4'}</span><strong data-testid="research-reference-work">{trials.work} tokens</strong></div>
        <TrialTape trials={trials.trials} active={phase === 'proposed' || settled && Boolean(latest?.installed)}/>
        <p className="rf-tape-key"><span>+ row adds</span><span>↶ reuse</span><span>× multiply</span></p>
      </div>

      <div className="rf-control-deck">
        <div className="rf-actions"><button className="rf-primary" type="button" onClick={advance} aria-disabled={settled && saturated}>{primaryLabel}</button><button className="rf-reset" type="button" onClick={() => { setState(startResearch(settings)); setEarlier(null); }}>Reset</button></div>
      </div>
    </div>

    <div className="rf-round-notes">
      <p className="rf-status" role="status" aria-live="polite">{status}</p>
      {proposal ? <div className="rf-proposal" data-change={proposal.change} data-result={verification ? verification.passed ? 'passed' : 'failed' : 'waiting'}><span className="rf-chip" aria-hidden="true">{RESEARCH_CHANGES[proposal.change].mark}</span><div><span className="rf-proposal-kicker">Proposed change</span><strong>{RESEARCH_CHANGES[proposal.change].name}</strong><p>{RESEARCH_CHANGES[proposal.change].description}</p></div></div> : null}
      <p className="rf-trial-explanation">{tool.reuse && (phase === 'ready' || settled) ? `First answer: ${tool.multiply ? 'one multiplication' : 'four row additions'}. The other five answers come from exact reuse.` : proposal && (phase === 'proposed' || phase === 'checked') ? `This round uses ${toolName(proposal.before).toLowerCase()}. Testing the proposal’s six demo answers adds ${proposal.demonstration.work} tokens.` : 'Four row additions for each answer. Six trials × four adds = 24 tokens.'}</p>
      {checkWork ? <p className="rf-check-breakdown" data-testid="research-check-work"><strong>Checking this round: {checkWork.total} tokens</strong><span>{checkWork.fixed} fixed cell counts + comparisons; {checkWork.candidate} running this candidate.</span></p> : null}
      {readyForAnother ? <button className="rf-shortcut" type="button" onClick={() => tryChange('shortcut')}>Try the suspicious shortcut <span aria-hidden="true">!</span></button> : null}
    </div>

    {settled && latest ? <div className="rf-aftermath">
      <p className="rf-outcome"><strong>{!latest.verification.passed ? 'Faster and wrong is rejected.' : latest.installed ? 'The return wire changes the next round.' : 'A useful answer can end without feedback.'}</strong><span>{!latest.verification.passed ? `${toolName(latest.before)} → ${toolName(latest.after)}. Nothing was installed.` : `${latest.baseline.work} → ${latest.nextRoundWork} tokens for the researcher’s six reference calculations.`}</span></p>
      <Comparison receipt={latest}/>
      {saturated ? <p className="rf-saturation"><span aria-hidden="true">⊣</span><span><strong>No more useful tools on this shelf.</strong> Two supplied improvements are installed. The remaining shortcut fails. This finite workshop stops improving; that says nothing about all future AI research.</span></p> : null}
    </div> : null}

    <fieldset className="rf-return-controls"><legend>Change the return wire · starts a new comparison</legend><div>
      <button type="button" aria-pressed={!settings.returnTool} onClick={() => { if (settings.returnTool) newComparison({ ...settings, returnTool: false }); }}><span aria-hidden="true">↗</span><strong>Use the result once</strong><small>Keep the old research tool</small></button>
      <button type="button" aria-pressed={settings.returnTool} onClick={() => { if (!settings.returnTool) newComparison({ ...settings, returnTool: true }); }}><span aria-hidden="true">↶</span><strong>Keep it for the next round</strong><small>Install only if correct and useful</small></button>
    </div></fieldset>
    <label className="rf-bottleneck-control"><input type="checkbox" checked={settings.thoroughCheck} onChange={event => newComparison({ ...settings, thoroughCheck: event.target.checked })}/><span><strong>Make checking the bottleneck</strong><small>Start over with nine declared sizes (0–8), instead of five (0–4). Independent cell counts + comparisons stay fixed for each suite. Running a better candidate can still get cheaper.</small></span></label>
    {earlier ? <p className="rf-earlier"><strong>Earlier comparison retained:</strong> Round {earlier.round}, {earlier.settings.returnTool ? 'return connected' : 'used once'}, {earlier.settings.thoroughCheck ? 'nine' : 'five'} checks. {toolName(earlier.before)} → {toolName(earlier.after)}; {earlier.totalWork} total tokens. The run above starts fresh.</p> : null}

    {state.receipts.length ? <details className="rf-depth rf-receipts"><summary>Open the round receipts ({state.receipts.length}{state.round > 6 ? ' most recent' : ''})</summary><div>{state.receipts.map(receipt => <article key={receipt.round}>
      <h4>Round {receipt.round} · {RESEARCH_CHANGES[receipt.change].short}</h4><p>{toolName(receipt.before)} → {toolName(receipt.after)}. {receipt.verification.passed ? 'Checks pass.' : 'Checks fail.'} {receipt.installed ? 'Installed.' : 'Not installed.'}</p>
      <dl><div><dt>Trial work</dt><dd>{receipt.baseline.work} reference + {receipt.demonstration.work} demo = {receipt.proposalWork}</dd></div><div><dt>Checking total</dt><dd>{receipt.verification.work}</dd></div><div><dt>Fixed cell counts + comparisons</dt><dd>{verificationWork(receipt.verification).fixed}</dd></div><div><dt>Candidate execution in checks</dt><dd>{verificationWork(receipt.verification).candidate}</dd></div><div><dt>Total this round</dt><dd>{receipt.totalWork}</dd></div><div><dt>Next round’s reference work</dt><dd>{receipt.nextRoundWork}</dd></div></dl>
      <p className="rf-case-list">Declared checks: {receipt.verification.cases.map(test => `${test.input}×${test.input}: ${test.actual} ${test.passed ? '✓' : `≠ ${test.expected}`}`).join(' · ')}</p>
    </article>)}</div></details> : null}

    <details className="rf-depth"><summary>What exactly runs, and what counts as work?</summary><div>
      <p>The six identical 4 × 4 tasks and the three proposed changes are supplied by us. This program executes arithmetic; it does not discover code or run a learned AI. The installed tool really computes the next round’s reference answers. A fresh exact cache starts each round.</p>
      <p>One token counts one addition, multiplication, reused answer lookup, constant answer read, or correctness comparison. Trial work includes the current tool’s six reference answers and the proposal’s six demo answers. Checking separately runs the proposal on each declared size with a fresh cache, counts every cell for the independent answer, and compares them. All cases run, including failures. The independent cell counts + comparisons stay at 35 tokens for five sizes, or 213 for nine. Candidate execution is separate: reuse costs 10 / 36 tokens in those suites; multiplication costs 5 / 9. Thus checking totals can fall from 45 to 40, or 249 to 222, while the independent part stays fixed.</p>
      <p>For example, the row counter uses 4 + 4 + 4 + 4. Reuse computes that once, then reads five saved answers: 4 + 5 = 9 tokens. Multiplication plus reuse needs 1 + 5 = 6. These are teaching operation counts, not processor instructions, seconds, dollars, intelligence scores, or measured AI speedups. Cache bookkeeping, making the supplied proposals, and screen drawing are outside the metric.</p>
      <p>Passing checks covers only integer sizes 0–4 or 0–8. It proves neither correctness beyond this finite task nor preservation of an AI’s goals. A failed shortcut cannot alter the installed tool. Reset restores the same starting world.</p>
    </div></details>
    <details className="rf-depth"><summary>Does this establish rapid AI self-improvement?</summary><div>
      <p><strong>No. The strong objection is still open.</strong> Isolated tool gains do not establish autonomous frontier research, broader reasoning gains, retained goals, or affordable repeated generations. Unimproved experiments, hardware, integration and validation can dominate. A finite successful loop does not tell us whether institutions would be outrun.</p>
      <p>The conditional reply is narrower: useful partial automation, cheaper copies, and improved tools might accelerate research before an AI can replace a whole expert. A loop can matter without running forever. In the book, feedback is an accelerator rather than a necessary link in every risk argument. Neither success nor a stall here settles that argument.</p>
      <p><strong>Book reading pointers:</strong> Chapter 1, “Humanity’s Special Power,” EPUB body paragraphs 46–48, describes improving researchers and allows saturation. Chapter 8, “Expansion,” body paragraphs 21–26, gives Sable difficulties retaining objectives during self-improvement; paragraph 32 distinguishes faster/smaller copies from broader intelligence. These are arguments and fiction, not measured rates. <a href="https://ifanyonebuildsit.com/1" target="_blank" rel="noreferrer">Chapter 1 companion ↗</a> <a href="https://ifanyonebuildsit.com/ii" target="_blank" rel="noreferrer">Part II companion ↗</a></p>
    </div></details>
    <details className="rf-depth rf-sources"><summary>Real research, its dates, and what it cannot show</summary><div>
      <p><a href="https://arxiv.org/html/2411.15114v2" target="_blank" rel="noreferrer">RE-Bench · v2, 27 May 2025 ↗</a> compares agents and human experts on seven bounded ML research-engineering environments. Agents are strong at shorter budgets; humans improve more at longer budgets. It also reports instruction-violating high scores. Normalized benchmark scores are not research speed multipliers. The study supports testing bounded research components, not recursive self-improvement, retained objectives, or a takeoff rate.</p>
      <p><a href="https://arxiv.org/html/2507.09089v1" target="_blank" rel="noreferrer">Developer productivity RCT · July 2025 ↗</a> randomized AI access across 246 real tasks for 16 experienced developers. Early-2025 tools increased completion time by 19% in that setting despite perceived speedup. It motivates counting the whole workflow; it does not measure frontier AI research or today’s tools.</p>
      <p><a href="https://metr.org/blog/2026-02-24-uplift-update/" target="_blank" rel="noreferrer">METR’s experiment-design update · 24 February 2026 ↗</a> says later data gave an unreliable estimate because selection and concurrent-agent time measurement changed. Greater speedup looked plausible, but its magnitude was weakly identified. Do not generalize the earlier slowdown to current assistants.</p>
      <p>These sources bound the inference. None sets a number in the workshop. Source scope checked 22 October 2026: selected paper sections and the update, without replication.</p>
    </div></details>
  </section>;
}
