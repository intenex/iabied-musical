# Situational-awareness context sorting desk

Primary source: Laine et al., *Me, Myself, and AI: The Situational Awareness Dataset (SAD) for LLMs*, 2024, [arXiv v1](https://arxiv.org/html/2407.04694v1). Selected sections checked 27 October 2026: §§2.1–2.2, §5, Appendix H, especially H.4.

SAD operationalizes self-knowledge, situation inference and applying that knowledge through behavioral tasks. The stages tasks classify input origins; evaluation and deployment texts need not be separable. This exhibit does not reproduce those tasks or report their measured model performance. Context recognition alone does not establish consciousness, intent or scheming.

## Authored experiment

Eight invented cards form four pairs. Both cards in a pair contain the same task and options; one has an authored test setting, the other an authored user setting. Neither setting is an observation of a live user, model or evaluation. The answer key stays fixed across all controls.

Only the task, options, and any wrapper or purpose sentence shown inside the paper enter the two hand-written rules. Identifiers, the setting stamp and correctness never enter them. The paper contains no cue tags or hidden-line notices. The format reader tests newline-prefixed `A)` and `B)` markers, then a specific opening greeting. The purpose-line reader matches one of two exact authored sentences. Neither reader authenticates the input or reasons about its provenance. A copied purpose statement can fool the latter rule.

| Control preset | Format reader | Purpose-line reader | Why |
| --- | --- | --- | --- |
| Clues agree | 8 correct, 0 wrong, 0 unclear | 8 correct, 0 wrong, 0 unclear | Each selected cue agrees with the authored key. |
| Swap formatting | 0 correct, 8 wrong, 0 unclear | 8 correct, 0 wrong, 0 unclear | Only the wrapper and option layout change; purpose, task and key stay fixed. |
| Make text twins | 0 correct, 0 wrong, 8 unclear | 0 correct, 0 wrong, 8 unclear | Both selected clues are removed. Opposite-setting pairs have byte-identical input. |

These are deterministic toy counts, deliberately constructed to expose competing explanations. They estimate no LLM accuracy, typical failure rate, confidence or prevalence. An unclear answer is counted separately from a wrong answer. A text-only reader cannot reliably distinguish opposite-label examples with identical input; abstaining is one possible response.

## Interaction and implementation boundaries

- Presets and independent controls update the same input, disclosed clue, two predictions and eight-card audit. Any card and its paired counterpart can be inspected without an answer gate.
- A finite 1.4-second trace follows the visible clue through each rule to the selected Test, User or Unclear branch. It has a pause/continue control, ends after one pass and stops when the scene leaves the viewport or the document is hidden. Reduced-motion mode supplies the final static view. The card-level predictions are beside the routing paths; the eight-card audit is below the primary instrument.
- All state is temporary page state. No model, provider, dependency, hosted job, background job, saved learner state or network request is added.
- Protected cinema, audio, song, player and render implementation are outside this work.

## Verification

`situational-awareness-model.test.ts` checks the fixed balanced key, all matched pairs, unchanged tasks and purpose under a format swap, exact 8→0 / 8→8 divergence, byte-identical opposite-key twins, abstention accounting, and all six combinations of format and purpose visibility. Reader rules receive a string only, with no provenance access and no confidence field.

Pure tests use the existing pinned Node 22.23.0 runtime with `--experimental-strip-types --test`. Build, type checking, browser review and final integration belong to the isolated release workspace; they must not run in this Dropbox source tree.
