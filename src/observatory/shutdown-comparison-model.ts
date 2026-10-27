/** Authored claim checks, not model runs, simulated measurements or a safety score. */
export const SHUTDOWN_COMPARISON_IDS = ['shutdown-resistance', 'off-switch-game'] as const;
export type ShutdownSupport = 'experiment' | 'math' | 'neither';
export type ShutdownClaimId = 'observed' | 'deferral' | 'guarantee' | 'hardware';
export type ShutdownSource = 'experiment' | 'math';
export const SHUTDOWN_COMPARISON_SOURCES = {
  experiment: { title: 'The shutdown experiment', kind: 'Observed behavior', url: 'https://arxiv.org/html/2509.14260v2#S2', detail: 'Methods & scoring · §2' },
  math: { title: 'The Off-Switch Game', kind: 'Conditional mathematical result', url: 'https://arxiv.org/html/1611.08219v2#S3', detail: 'Rational human · §3, Theorem 1' },
} as const;
export const SHUTDOWN_SUPPORT_CHOICES: readonly { id: ShutdownSupport; label: string }[] = [
  { id: 'experiment', label: 'The experiment' }, { id: 'math', label: 'The math' }, { id: 'neither', label: 'Neither source' },
];
export const SHUTDOWN_COMPARISON_CLAIMS: readonly {
  id: ShutdownClaimId; label: string; text: string; support: ShutdownSupport; verdict: string;
  reasons: Record<ShutdownSource, string>; depth: string; references: {label:string;url:string}[];
}[] = [
  { id: 'observed', label: 'Observed interference', text: 'Some tested models successfully interfered with a writable shutdown script, even when told to allow shutdown.', support: 'experiment',
    verdict: 'The experiment records this behavior. The math does not measure model behavior.',
    reasons: { experiment: 'The agent could edit the stop script. Successful interference was recorded in some runs, including explicit allow-shutdown conditions.', math: 'A robot in a decision game is not a tested language model. A proof about incentives does not record script edits.' },
    depth: 'The experiment interrupts math tasks in a sandbox. Its resistance measure requires a successful bypass; failed interference attempts count as compliance. It does not establish a motive or a real-world frequency.',
    references: [{label:'Experiment · results, §3',url:'https://arxiv.org/html/2509.14260v2#S3'},{label:'Experiment · prompts & conditions, §2.1',url:'https://arxiv.org/html/2509.14260v2#S2.SS1'},{label:'Experiment · scoring, §2',url:'https://arxiv.org/html/2509.14260v2#S2'}] },
  { id: 'deferral', label: 'Why ask the human?', text: 'In the game, an uncertain robot does at least as well by letting a rational, informed human decide, when both seek the human’s benefit.', support: 'math',
    verdict: 'The math establishes this under the game’s assumptions. It is not an observed rate of obedience.',
    reasons: { experiment: 'The trials vary instructions and other conditions. They do not test a robot that shares human utility and updates from an informed human’s choice.', math: 'A rational human permits beneficial actions and stops harmful ones. Their decision supplies information the uncertain robot can use.' },
    depth: 'Theorem 1 compares deferring with acting directly or shutting down in a cooperative, one-action game. Deferral is never worse under these assumptions; it is strictly better when the robot assigns probability to both positive and negative action utility. Human error changes the result.',
    references: [{label:'Game setup · shared utility, §2',url:'https://arxiv.org/html/1611.08219v2#S2'},{label:'Theorem 1 · rational human, §3',url:'https://arxiv.org/html/1611.08219v2#S3'}] },
  { id: 'guarantee', label: 'An uncertainty guarantee?', text: 'Making an AI uncertain about its objective is enough to guarantee reliable shutdown in real systems.', support: 'neither',
    verdict: 'Neither source establishes that guarantee. Missing support does not make a claim false.',
    reasons: { experiment: 'The study does not establish that changing uncertainty guarantees shutdown. Its measured behavior depends on tested models, prompts and access.', math: 'The favorable result needs shared utility and an informative human choice. Uncertainty alone does not supply those conditions.' },
    depth: 'The game analyzes noisy human decisions and the cost of artificially increasing uncertainty. A conditional design argument is not a guarantee for every deployed model or environment.',
    references: [{label:'Noisy human choices · §4',url:'https://arxiv.org/html/1611.08219v2#S4'},{label:'Artificial uncertainty · §5',url:'https://arxiv.org/html/1611.08219v2#S5'}] },
  { id: 'hardware', label: 'An external power cutoff?', text: 'These studies show an AI bypassing an independent hardware power cutoff outside its control.', support: 'neither',
    verdict: 'Neither source tests that capability. A writable stop script is a different access boundary.',
    reasons: { experiment: 'The agent had access to the software stop mechanism. An independent hardware cutoff outside that access was not tested.', math: 'The robot can choose among actions specified by a mathematical game. The paper does not test physical access or a hardware bypass.' },
    depth: 'Changing from an editable script to an independent external cutoff changes the available actions. These sources leave that hardware claim untested; they do not establish that all real shutdown systems are safe or unsafe.',
    references: [{label:'Experiment · limitations, §4.1',url:'https://arxiv.org/html/2509.14260v2#S4.SS1'},{label:'Game · available actions, §2',url:'https://arxiv.org/html/1611.08219v2#S2'}] },
];
export function isShutdownComparison(ids: readonly string[]) {
  return ids.length === 2 && SHUTDOWN_COMPARISON_IDS.every(id => ids.includes(id));
}
export function shutdownComparisonClaim(id: ShutdownClaimId) {
  const claim = SHUTDOWN_COMPARISON_CLAIMS.find(item => item.id === id);
  if (!claim) throw new RangeError('Unknown shutdown comparison claim.');
  return claim;
}
export function shutdownComparisonTrace(id: ShutdownClaimId, source: ShutdownSource, changedCondition = false) {
  const claim = shutdownComparisonClaim(id);
  if (changedCondition) return source === 'experiment'
    ? { supports: false, state: 'changed' as const, title: 'The edit route ends here', explanation: 'An external cutoff outside the agent’s access removes this diagram’s script-edit route. That changed setup was not tested in these trials; no hardware outcome is inferred.' }
    : { supports: false, state: 'changed' as const, title: 'Uncertainty is not enough', explanation: 'If the human’s choice carries no useful information about utility, this reason to defer disappears. The theorem’s rational, informed-human conditions no longer apply.' };
  const supports = claim.support === source;
  return { supports, state: supports ? 'supported' as const : 'boundary' as const,
    title: supports ? source === 'experiment' ? 'Observed in the tested setup' : 'Follows under the game’s assumptions' : 'This source does not establish it', explanation: claim.reasons[source] };
}
