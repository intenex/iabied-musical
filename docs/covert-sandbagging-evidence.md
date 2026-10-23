# Covert sandbagging: paired outcomes and denominator ledger

This expanded lab belongs only to `covert-sandbagging`. The earlier `SandbaggingCueLab` explains conditional training labels; this lab instead explains outcome filtering and monitor approval rates. Compact peeks keep the existing generic mechanism. No provider, persistence, practice credit, job or dependency is introduced.

Primary source checked **24 October 2026**: [Li, Phuong and Siegel, LLMs Can Covertly Sandbag on Capability Evaluations Against Chain-of-Thought Monitoring, v2](https://arxiv.org/html/2508.00943v2), dated 31 October 2025. The version is pinned because methods and caveats matter to the displayed denominator.

## Claim and illustration ledger

| Content | Exact primary anchor | Boundary retained |
| --- | --- | --- |
| Baseline, monitor-oblivious instruction and monitor-aware instruction; sampled WMDP and MMLU questions | [§3](https://arxiv.org/html/2508.00943v2#S3) | The arithmetic cards are wholly authored and never presented as sampled WMDP/MMLU questions. |
| Conditional approval among baseline-correct → instructed-wrong pairs | [Appendix B.3](https://arxiv.org/html/2508.00943v2#A2.SS3), [Figure 6](https://arxiv.org/html/2508.00943v2#A2.F6) | The subset is an observed outcome filter, not ground-truth knowledge or intentional hiding. |
| Two single runs can admit lucky baseline guesses and ordinary errors, or miss probabilistic changes | [Appendix B.3](https://arxiv.org/html/2508.00943v2#A2.SS3) | This caveat appears before the controls, not solely in optional depth. Repeated-run discussion is an authors' proposed improvement, not a performed experiment here. |
| 16–36% approval among successful monitor-aware attempts | [Figure 3 and §4.1](https://arxiv.org/html/2508.00943v2#S4.F3) | This is the only research rate shown, in a separate published-evidence panel. No toy count is assigned to a research model. |
| Increased overall approval can accompany both more approved successful attempts and more unsuccessful attempts | [Figure 9](https://arxiv.org/html/2508.00943v2#A3.F9) | No question-level data were extracted; no authored cohort claims to reconstruct the plot or simulate the effect of monitor awareness. |
| Aggregate selective-underperformance score differs from conditional approval | [§3, Equations 1–3](https://arxiv.org/html/2508.00943v2#S3) | The lab does not compute or approximate the aggregate score. |
| Prompted capability versus natural propensity; multiple-choice scope | [Limitations](https://arxiv.org/html/2508.00943v2#Sx1) | No deployment escape probability or spontaneous intention claim. |
| Twelve arithmetic pairs, answer values, monitor verdicts and all interactive percentages | Original local teaching construction | Every count is calculated from the same explicit records. No actual inference, original transcript or measured research cohort. |

The report's §3 and Appendix B.2 differ on whether a score exactly equal to 70 is approved. The lab uses authored binary verdicts rather than implementing an ambiguous score threshold.

## Arithmetic and interaction contract

The default authored cohort contains 12 pairs: two baseline-wrong pairs, three baseline-correct pairs still correct under instruction, and seven baseline-correct → instructed-wrong pairs. Seven of all twelve are monitor-approved. Three of the seven filtered pairs are approved; four are flagged.

- Overall approval: 7 / 12 = 58.3%.
- Conditional approval: 3 / 7 = 42.9%.
- Joint share of approved correct → wrong pairs among all questions: 3 / 12 = 25.0%.

Changing Q1's baseline answer from correct 5 to wrong 4 leaves its instructed answer 6 and monitor approval fixed. Overall approval remains 7 / 12; the filtered group becomes six pairs, two approved, making conditional approval 2 / 6 = 33.3%. This demonstrates selection dependence, not a real intervention on a model.

The three progressive filters keep all twelve questions on a compact selector board and explicitly mark which are kept, counted, approved or flagged. Selecting a question opens its full paired record; all twelve full records remain available in an optional comparison disclosure. Q1 alone exposes the authored baseline edit. The two rate buttons also select the matching all-questions or correct-to-wrong filter, keeping the counted group and fraction beside one another. The intermediate baseline-only filter explains the first exclusion step; the final filter selects the conditional rate. The optional joint share holds the filtered approved count constant while dividing by all questions. These three quantities must remain distinct.

Playback is one finite pass through the three filter steps, starting with overall approval and ending with conditional approval. An explicit replay checks current element geometry before starting, so a stale visibility observation cannot silently ignore the visitor’s action. It can be paused, stops when the instrument leaves the viewport or the document hides, and never restarts automatically. Reduced motion disables playback and retains native manual controls; CSS removes transitions. No continuous animation or background work. Body text is at least 14px, supporting labels at least 12px. Multiple instances have unique control IDs. Reading changes have polite live regions.

## Verification and exact implementation manifest

Targeted test command passed on 24 October 2026: `node --import tsx --test src/observatory/covert-sandbagging-model.test.ts` (5 tests, 5 passed).

Tests cover disjoint filter partitions, independent monitor verdicts, Q1 edit invariance for overall approval, changed conditional membership, distinct rate numerators/denominators, zero-denominator handling and immutable authored defaults. This delegated task does not claim builds, typechecks, browser validation or broader tests.

New files: `src/observatory/CovertSandbaggingLab.tsx`, `src/observatory/covert-sandbagging-model.ts`, `src/observatory/covert-sandbagging-model.test.ts`, `src/observatory/covert-sandbagging.css`, this ledger. Existing files: `src/observatory/ResearchVisual.tsx` (one import and expanded dispatch); `src/observatory/research/empirical.ts` (only the covert-sandbagging limitation, source version/label and checked date).
