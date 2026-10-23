# Reward-hacking transfer lab: evidence and acceptance

Primary source checked 24 October 2026: [MacDiarmid et al., *Natural Emergent Misalignment from Reward Hacking in Production RL*](https://assets.anthropic.com/m/74342f2c96095771/original/Natural-emergent-misalignment-from-reward-hacking-paper.pdf). Selected text and rendered pages were read; this is not a full-paper audit or replication. Page numbers below are one-based PDF pages, matching the printed numbers.

| Location checked | Use in the lab |
| --- | --- |
| p. 5, mitigation overview | Reported 75–90% reduction and hacking over 99%; optional prose only, never branch-specific generated scores. |
| p. 6, Figure 4 | Distinguish reducing hacking from reducing its broader effects. |
| p. 7, Figure 5 | Default comparison: no extra framing versus the research-permission addendum, in the prompted setting. These are separate runs with similar hacking. |
| p. 27, §4.1 | Targeted safety-training evaluation-overlap caveat. |
| p. 28, §4.2 and Figure 26 | Framing intervention, training trajectories and hypothesized association mechanism. No trajectories digitized or reconstructed. |
| p. 29, Figure 27 | Synthetic-document setup retains some agentic failures despite reframing. Keep this limit beside the default comparison. |

Rendered pages 5, 6, 7, 27, 28 and 29 were visually inspected at 1400px. The exact source PDF is retained in `out/observatory-qa/seventy-seventh-research/source-inspection/paper.pdf`; generated raster inspection copies were removed after verifying the PDF. The original authors' [summary](https://www.anthropic.com/research/emergent-misalignment-reward-hacking) is also linked. The paper supports a more qualified claim than a universal prevention result.

Retained PDF SHA-256: `60f452dcd1101447a306b2e31e181633e16a546c247cdbd5673aa2579f97b425`.

## What actually runs

The first section is authored arithmetic. Three consecutive inputs should be doubled; the broken rule adds one. Repair changes the returned answers. Bypass leaves the answers unchanged and makes an intentionally flawed grader report full success without running its checks. Independent correctness is recomputed from the expected and returned answers. A bounded input control changes the test set. No code supplied by a visitor, subprocess, real grading system, AI model, or training job is run.

The second section selects qualitative findings from published conditions. It does not learn from the arithmetic example. The two outcome cards have equal visual geometry, with words and direction symbols that do not encode probabilities, counts, effect sizes or the source chart's heights. Toy choices never modify published findings. The two comparisons are separated and labelled; reset restores the initial action, input and framing.

The framing text is paraphrased. Numeric claims appear only in the optional evidence disclosure with their source and scope. No exact values were estimated from plot pixels. The proposed internal association mechanism remains labelled as a hypothesis. Research-model results are not presented as deployment frequencies.

## Integration and checks

The expanded `reward-hacking-generalization` dossier dispatches to `RewardHackingTransferLab`. Compact cards keep the existing generic visual, with corrected mitigation wording. The registry finding and caption now describe reduction, link the primary PDF, and record selected-paper-sections reading. A narrow `court-behavior-model.ts` correction distinguishes the prompted result from remaining failures in the synthetic-document setting; its `broad` flag retains visible residual spread for the framed reward-hacking condition. Other study branches are unchanged.

Choosing an action runs one authored 1.2-second signal trace using requestAnimationFrame: input values reach the solution, returned values reach the checker, and the result reaches the score. The bypass path passes around the checker; repair changes the computed returned values. Independent checks remain available below the scene. This motion illustrates the local arithmetic calculation only; no published training trajectory is animated. Clicking an action again restarts its single trace. Reset or input changes stop it. Reduced motion jumps directly to the result; leaving the scene or hiding the document cancels playback and shows the completed state. There is no idle animation or automatic replay loop. CSS is scoped to `rht-*`; mobile body text is at least 14px, labels at least 12px. Controls are native buttons, disclosures and a labelled range input, with visible focus and live result text.

Pinned Node 22.23.0 verification: 23 tests passed across the new grader/condition/trace tests, court-behavior tests, research-visual-model tests and research registry/retrieval tests. The command was:

```sh
PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH node --import tsx --test src/observatory/reward-hacking-transfer-model.test.ts src/observatory/court-behavior-model.test.ts src/observatory/research-visual-model.test.ts src/observatory/research.test.ts
```

Builder did not run Git, a full build, typecheck or a browser. Parent acceptance must cover integration/typecheck, desktop and 320px/390px rendering, control and keyboard behavior, reset, disclosure layout, source destinations, reduced-motion settings, and independent review. Browser checks are not measured learner comprehension.
